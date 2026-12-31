import {preparePhotoUpload} from './photo-upload.js';
import {createDataClient} from './auth.js';
import {createBundledHelpRequests} from './booking-reviews.js';

const columns = 'id,created_at,name,city,type,price,deposit,station,min_months,university,description,short_stay,published,photo_paths';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const photoExtensions = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const validPhotoPath = /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/i;
let connection;

async function connect() {
  const client = await createDataClient();
  if (!client) throw new Error('Listings are temporarily unavailable.');
  const {data,error} = await client.auth.getSession();
  if (error) throw error;
  return {client,user:data.session?.user};
}
const getConnection = () => connection ||= connect();

export async function loadListings({owner = false, id = null, keyword = '', limit = 100, offset = 0} = {}) {
  if (id !== null && !uuid.test(id)) return [];
  const {client,user} = await getConnection();
  if (owner && !user) return null;
  let query = client.from('housing_listings').select(owner ? columns + ",reviewed_at" : columns);
  query = owner ? query.eq('owner_id',user.id) : query.eq('published',true);
  if (id) query = query.eq('id',id);
  if (keyword) {
    const term = keyword.replace(/[\\%_]/g,'\\$&').replaceAll('"','\\"');
    query = query.or(['name','city','description','university','station'].map(column=>
      `${column}.ilike."%${term}%"`).join(','));
  }
  const {data,error} = await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+limit-1)
    .abortSignal(AbortSignal.timeout(5500));
  if (error) throw error;
  const rows = data.map(row=>({...row,noDeposit:row.deposit === 0,shortStay:row.short_stay,
    photo_paths:row.photo_paths.filter(path=>typeof path === 'string' && validPhotoPath.test(path)), photos:[],
  }));
  if (owner && rows.length) {
    const {data:reviewStatuses,error:reviewError} = await client.rpc('my_housing_review_statuses',{
      p_listings:rows.map(row=>row.id),
    }).abortSignal(AbortSignal.timeout(4500));
    if (reviewError) throw reviewError;
    const reviews = new Map(reviewStatuses.map(review=>[review.id,review]));
    for (const row of rows) row.review = reviews.get(row.id);
  }
  // Renewal listings (public.listings) live beside legacy housing_listings;
  // merge active ones so home/detail/booking use one card shape.
  if (!owner) {
    let renewalQuery = client.from('listings')
      .select('id,created_at,host_id,title,description,city,neighborhood,university,monthly_rent,deposit,is_no_deposit,stay_type,min_months,photo_paths,legacy_housing_listing_id')
      .eq('status','active');
    if (id) renewalQuery = renewalQuery.eq('id',id);
    if (keyword) {
      const term = keyword.replace(/[\\%_]/g,'\\$&').replaceAll('"','\\"');
      renewalQuery = renewalQuery.or(['title','city','description','university','neighborhood'].map(column=>
        `${column}.ilike."%${term}%"`).join(','));
    }
    const {data:renewal,error:renewalError} = await renewalQuery
      .order('created_at',{ascending:false}).range(offset,offset+limit-1)
      .abortSignal(AbortSignal.timeout(5500));
    if (!renewalError && renewal) {
      const legacyIds = new Set(rows.map(row => row.id));
      for (const row of renewal) {
        if (row.legacy_housing_listing_id && legacyIds.has(row.legacy_housing_listing_id)) continue;
        rows.push({
        id:row.id, created_at:row.created_at, name:row.title, city:row.city,
        type:'stay', price:row.monthly_rent, deposit:row.deposit,
        station:row.neighborhood || '', min_months:row.min_months,
        university:row.university || '', description:row.description || '',
        short_stay:row.stay_type === 'short', published:true,
        photo_paths:[], photos:[], noDeposit:row.is_no_deposit,
        shortStay:row.stay_type === 'short', renewal:true, host_id:row.host_id,
        });
      }
    }
  }
  rows.hasMore = data.length >= limit && !id;
  if (!user) return rows;
  const paths = [...new Set(rows.flatMap(row=>row.photo_paths))];
  if (!paths.length) return rows;
  const {data:signed} = await client.storage.from('housing-photos').createSignedUrls(paths,600);
  const urls = new Map((signed || []).map(file=>[file.path,file.signedUrl]));
  for (const row of rows) row.photos = row.photo_paths.map(path=>urls.get(path)).filter(Boolean);
  return rows;
}

export async function saveListing(form, fields, previous = []) {
  const {client,user} = await getConnection();
  if (!user) throw new Error('Log in to publish or edit your listing.');
  const values = {
    name:fields.name.trim(), city:fields.city, type:fields.type, price:Number(fields.price),
    deposit:Number(fields.deposit),station:fields.station.trim(),min_months:Number(fields.minMonths),
    university:fields.university.trim(),description:fields.description.trim(),short_stay:fields.shortStay === 'on',
  };
  const documentFile = form.elements.registrationDocument.files[0];
  const registration = fields.registrationNumber.trim();
  if ((!form.dataset.id || documentFile || registration)
      && (!documentFile || registration.length < 3 || registration.length > 80
      || !['application/pdf','image/jpeg','image/png'].includes(documentFile.type)
      || !documentFile.size || documentFile.size > 8 * 1024 * 1024)) {
    throw new Error('Enter the registration number and attach a PDF, JPG or PNG up to 8 MB.');
  }
  let documentPath;
  if (documentFile) {
    documentPath = user.id+'/'+crypto.randomUUID();
    const {error} = await client.storage.from('housing-documents').upload(documentPath,documentFile,{contentType:documentFile.type});
    if (error) throw new Error('Could not upload the registration document.');
  }
  const id = form.dataset.id;
  let savedId;
  const files = [...form.elements.photos.files];
  const replacing = files.length > 0 || fields.removePhotos === 'on';
  if (files.length > 5 || files.some(file=>!Object.hasOwn(photoExtensions,file.type) || !file.size || file.size > 20 * 1024 * 1024)) {
    throw new Error('Choose up to five JPG, PNG or WebP photos, each no larger than 20 MB.');
  }
  const table = client.from('housing_listings');
  const bucket = replacing ? client.storage.from('housing-photos') : null;
  const uploaded = [];
  try {
    if (replacing) {
      for (const file of files) {
        const upload = await preparePhotoUpload(file,{maxSide:1600,maxBytes:2*1024*1024});
        const path = user.id+'/'+crypto.randomUUID()+'.'+photoExtensions[upload.type];
        const {error} = await bucket.upload(path,upload,{contentType:upload.type});
        if (error) throw new Error('A photo could not be uploaded. Please try again.');
        uploaded.push(path);
      }
      values.photo_paths = uploaded;
    }
    let query = id ? table.update(values).eq('id',id) : table.insert(values);
    if (id && replacing) query = query.eq('photo_paths','{'+previous.join(',')+'}');
    const {data,error} = await query.select('id').single();
    savedId = data?.id;
    if (error) throw new Error('Could not save your listing. Check the inputs and your account permissions.');
  } catch (error) {
    if (uploaded.length) await bucket.remove(uploaded).catch(()=>{});
    throw error;
  }
  if (documentPath) {
    form.dataset.id = savedId;
    const {error} = await client.rpc('submit_housing_review',{
      p_listing:savedId,p_path:documentPath,p_registration:registration,
    });
    if (error) throw new Error('Listing saved privately. Submit the registration document again to request review.');
  }
  if (id && replacing) {
    const obsolete = previous.filter(path=>path.startsWith(user.id+'/'));
    if (obsolete.length) await bucket.remove(obsolete).catch(()=>{});
  }
}

export async function setListingPublished(id,published) {
  const {client,user} = await getConnection();
  if (!user) throw new Error('Log in to manage your listing.');
  const {error} = await client.from('housing_listings').update({published}).eq('id',id).select('id').single();
  if (error) throw new Error('Could not update visibility. Please try again.');
}

export async function requestBooking(listing, {moveIn = null, months = null, bundleHelp = [], bundleHelpHours = null} = {}) {
  const {client,user} = await getConnection();
  if (!user) throw new Error('Log in to request a booking.');
  if (!listing?.renewal || !listing.host_id) throw new Error('Booking requests are available on verified stays.');
  if (listing.host_id === user.id) throw new Error('You cannot book your own stay.');
  await client.from('users').upsert({id:user.id}, {onConflict:'id', ignoreDuplicates:true});
  const {data,error} = await client.from('bookings').insert({
    listing_id:listing.id, host_id:listing.host_id,
    move_in:moveIn || null, months:months ? Number(months) : null,
  }).select('id,status').single();
  if (error) throw new Error('Could not send the booking request. Please try again.');
  if (bundleHelp.length) {
    try {
      data.help_requests = await createBundledHelpRequests(client, data.id, bundleHelp, listing.city, bundleHelpHours);
    } catch {
      throw new Error('Booking request sent, but settlement help could not be added. Please request help separately.');
    }
  }
  return data;
}

export async function setFavorite(listingId, saved) {
  const {client,user} = await getConnection();
  if (!user) return null; // guest: device-only favorite, not a sync failure
  await client.from('users').upsert({id:user.id}, {onConflict:'id', ignoreDuplicates:true});
  const query = saved
    ? client.from('favorites').upsert({listing_id:listingId}, {onConflict:'user_id,listing_id', ignoreDuplicates:true})
    : client.from('favorites').delete().eq('listing_id',listingId);
  const {error} = await query;
  return !error;
}

export async function loadFavoriteIds() {
  const {client,user} = await getConnection();
  if (!user) return null;
  const {data,error} = await client.from('favorites').select('listing_id').limit(200);
  if (error) return null;
  return (data || []).map(row => row.listing_id).filter(Boolean);
}
