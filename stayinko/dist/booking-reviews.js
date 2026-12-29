import {createDataClient} from './auth.js';
import {interfaceLanguage, phrase} from './language.js';

const t = english => phrase(english, interfaceLanguage());

export const BUNDLE_HELP_CATEGORIES = ['airport','paperwork','hospital','translation'];
const labels = {airport:'Airport pickup help',paperwork:'Paperwork help',
  hospital:'Hospital help',translation:'Translation help'};

export function bundleHelpFields() {
  return `<fieldset class="bundle-help"><legend>${t('Add settlement help')}</legend>`
    + BUNDLE_HELP_CATEGORIES.map(category =>
      `<label><input type="checkbox" name="bundleHelp" value="${category}"> ${t(labels[category])}</label>`).join('')
    + `<label>${t('Hours per help')} <input name="bundleHelpHours" type="number" min="0.5" max="40" step="0.5" value="2" inputmode="decimal"></label>`
    + `</fieldset>`;
}

export async function createBundledHelpRequests(client, bookingId, categories = [], region = '', hours = null) {
  const picked = [...new Set(categories)].filter(c => BUNDLE_HELP_CATEGORIES.includes(c));
  if (!picked.length) return [];
  const rows = picked.map(category => ({
    booking_id: bookingId, category, region: region || null,
    hours: Number(hours) >= 0.5 && Number(hours) <= 40 ? Number(hours) : null,
    details: 'Bundled with booking request.',
  }));
  const {data, error} = await client.from('help_requests').insert(rows).select('id,category,status');
  if (error) throw error;
  return data || [];
}

const esc = value => String(value ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function ratingSummary(reviews = []) {
  if (!reviews.length) return {count:0, average:null};
  const total = reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
  return {count:reviews.length, average:Math.round(total / reviews.length * 10) / 10};
}

// My > Booking requests: own bookings, bundled help status, review form.
export async function mountMyBookings(box) {
  const client = await createDataClient().catch(() => null);
  if (!client) { box.innerHTML = `<p>${t('Booking requests are temporarily unavailable.')}</p>`; return; }
  const {data:{session}} = await client.auth.getSession();
  if (!session?.user) { box.innerHTML = `<p>${t('Log in to see your booking requests.')}</p>`; return; }
  const user = session.user;
  const [{data:bookings, error}, {data:myReviews}] = await Promise.all([
    client.from('bookings')
      .select('id,listing_id,move_in,months,status,created_at,listings(title,city)')
      .eq('guest_id', user.id).order('created_at', {ascending:false}).limit(50),
    client.from('reviews').select('id,booking_id,listing_id,rating,body,created_at')
      .eq('author_id', user.id),
  ]);
  if (error) { box.innerHTML = `<p>${t('Could not load booking requests.')}</p>`; return; }
  if (!bookings?.length) {
    box.innerHTML = `<p>${t('No booking requests yet.')}</p>`; return;
  }
  const reviewByBooking = new Map((myReviews || []).map(r => [r.booking_id, r]));
  const {data:help} = await client.from('help_requests')
    .select('id,booking_id,category,status')
    .in('booking_id', bookings.map(b => b.id));
  const helpByBooking = new Map();
  for (const row of help || []) {
    if (!helpByBooking.has(row.booking_id)) helpByBooking.set(row.booking_id, []);
    helpByBooking.get(row.booking_id).push(row);
  }
  box.innerHTML = bookings.map(booking => {
    const review = reviewByBooking.get(booking.id);
    const bundled = helpByBooking.get(booking.id) || [];
    const canReview = !review && ['accepted','completed'].includes(booking.status);
    return `<article class="card booking-card">
      <h3>${esc(booking.listings?.title || t('Stay'))}</h3>
      <p>${esc(booking.listings?.city || '')} · ${t('Status')}: ${esc(booking.status)}`
      + `${booking.move_in ? ` · ${t('Move-in date')}: ${esc(booking.move_in)}` : ''}`
      + `${booking.months ? ` · ${esc(booking.months)} ${t('month(s)')}` : ''}</p>
      ${bundled.length ? `<p>${t('Settlement help')}: ${bundled.map(h =>
        `${esc(t(labels[h.category] || h.category))} (${esc(h.status)})`).join(', ')}</p>` : ''}
      ${review ? `<p>★ ${esc(review.rating)} — ${esc(review.body)}</p>` : ''}
      ${canReview ? `<form class="form" data-booking-review data-booking="${esc(booking.id)}"
          data-listing="${esc(booking.listing_id)}">
        <label>${t('Rating')}<select name="rating" required>
          ${[5,4,3,2,1].map(n => `<option value="${n}">${n}</option>`).join('')}
        </select></label>
        <label>${t('Your review')}<textarea name="body" maxlength="2000"></textarea></label>
        <button class="button">${t('Write a review')}</button>
        <output aria-live="polite"></output></form>` : ''}
    </article>`;
  }).join('');
  box.querySelectorAll('[data-booking-review]').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const output = form.querySelector('output');
      await client.from('users').upsert({id:user.id}, {onConflict:'id', ignoreDuplicates:true});
      const {error:insertError} = await client.from('reviews').insert({
        listing_id: form.dataset.listing, booking_id: form.dataset.booking,
        rating: Number(form.elements.rating.value),
        body: form.elements.body.value.trim(),
      });
      if (insertError) {
        output.textContent = t('Could not save your review. Please try again.');
        return;
      }
      output.textContent = t('Review saved.');
      await mountMyBookings(box);
    });
  });
}
