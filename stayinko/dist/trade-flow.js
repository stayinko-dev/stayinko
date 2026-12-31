import {createDataClient} from './auth.js';
import {interfaceLanguage, phrase} from './language.js?v=95';
import {helpQuote, trackEvent} from './settlement.js';
import {refreshUnreadBadges} from './unread-badges.js';

const t = english => phrase(english, interfaceLanguage());
const perHour = () => ({en:'/hour',ko:'/시간',ja:'/時間',zh:'/小时'}[interfaceLanguage()] || '/hour');
const langName = code => t(String(code || '').trim());
const esc = value => String(value ?? '').replace(/[&<>"]/g,
  c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export const HELP_CITIES = ['Seoul','Busan','Daejeon','Incheon','Gwangju'];
export const HELP_CATEGORIES = ['airport','paperwork','hospital','translation','settlement','other'];
const categoryLabels = {airport:'Airport pickup help',paperwork:'Paperwork help',
  hospital:'Hospital help',translation:'Translation help',
  settlement:'Arrival settlement package',other:'Other help'};


const HELP_PRESET_CATEGORIES = {airport:'airport',visa:'paperwork',medical:'hospital',housing:'other',campus:'other',daily:'translation',travel:'other',package:'settlement'};

export const HELP_CATEGORY_ITEMS = {"airport": ["Airport pickup & drop-off", "Airport to your stay", "SIM / eSIM purchase", "Currency exchange & transit card", "First-days arrival guide"], "visa": ["Alien registration card (ARC)", "Visa extension & change", "Immigration office accompaniment", "Community center tasks", "Bank account opening", "Phone identity verification"], "medical": ["Hospital appointments", "Hospital accompaniment & interpreting", "Dental / dermatology / eye care", "Emergency room guide", "Health checkups", "Pharmacy help"], "housing": ["Dorm & studio search", "Rental contract accompaniment", "Moving & luggage transport", "Furniture & daily goods shopping", "Internet installation", "Utilities & maintenance fees"], "campus": ["University admission & registration", "Course registration help", "Campus life guide", "Student ID issuance", "International student community", "Learning Korean"], "daily": ["Restaurants & shopping", "Public transport help", "Food delivery & ordering", "Laundry & cleaning", "Interpreting & translation", "Everyday problem solving"], "travel": ["Seoul & regional tours", "K-POP / K-Beauty experiences", "Korean traditional culture", "Weekend trips", "Rental cars & transport"], "package": ["BASIC package (1 day)", "STANDARD package (3 days)", "PREMIUM package (7 days)", "VIP package (1 month)"]};
export const HELP_CATEGORY_TITLES = {"airport": "AIRPORT & ARRIVAL", "visa": "VISA & GOVERNMENT", "medical": "MEDICAL & HEALTHCARE", "housing": "HOUSING & LIVING", "campus": "CAMPUS & STUDENT LIFE", "daily": "DAILY LIFE & LOCAL HELP", "travel": "TRAVEL & EXPERIENCE", "package": "ALL-IN-ONE PACKAGE"};
export const ALL_HELP_ITEMS = Object.values(HELP_CATEGORY_ITEMS).flat();
export function helperTopicChips(helper, catId = '') {
  const chosen = (helper?.help_items || []).filter(item => ALL_HELP_ITEMS.includes(item));
  if (catId && HELP_CATEGORY_ITEMS[catId])
    return chosen.filter(item => HELP_CATEGORY_ITEMS[catId].includes(item));
  return chosen;
}

// A category page lists only helpers who picked at least one of that
// category's sub-items. No category (or an unknown one) lists everyone.
export function helperMatchesHelpCategory(helper, catId = '') {
  if (!catId || !HELP_CATEGORY_ITEMS[catId]) return true;
  return helperTopicChips(helper, catId).length > 0;
}

export function helpPresetFromSearch(search = '') {
  const params = new URLSearchParams(search);
  const category = HELP_PRESET_CATEGORIES[params.get('cat')] || '';
  const item = String(params.get('item') || '').slice(0, 120);
  return {category, item};
}

export function helpRequestPayload(form, helperId) {
  const category = HELP_CATEGORIES.includes(form.category) ? form.category : 'other';
  const hours = Number(form.hours);
  return {
    helper_id: helperId || null,
    category,
    region: String(form.region || '').trim().slice(0,80) || null,
    preferred_at: form.preferredAt ? new Date(form.preferredAt).toISOString() : null,
    hours: Number.isFinite(hours) && hours >= 0.5 && hours <= 40 ? hours : null,
    details: String(form.details || '').trim().slice(0,2000),
  };
}

export function bookingActions(booking, userId) {
  if (!booking || !userId) return [];
  if (booking.host_id === userId && booking.status === 'requested') return ['accepted','declined'];
  if (booking.host_id === userId && booking.status === 'accepted') return ['completed'];
  if (booking.guest_id === userId && ['requested','accepted'].includes(booking.status)) return ['cancelled'];
  return [];
}

// Mirrors guard_help_status in the DB: helper accepts/completes,
// either side can cancel early, requester cannot complete.
export function helpActions(row, userId) {
  if (!row || !userId) return [];
  if (row.helper_id === userId && row.helper_id !== row.requester_id) {
    if (row.status === 'requested') return ['matched','cancelled'];
    if (row.status === 'matched') return ['completed','cancelled'];
    if (row.status === 'in_progress') return ['completed'];
    return [];
  }
  if (row.requester_id === userId && ['requested','matched'].includes(row.status))
    return ['cancelled'];
  return [];
}

// Open bundle help: booking-linked, no helper yet. Only a verified
// helper who is not the requester can claim it (DB RPC enforces this too).
export function canClaimBundle(row, userId, isVerifiedHelper) {
  return Boolean(row && userId && isVerifiedHelper
    && !row.helper_id
    && row.status === 'requested'
    && (!row.requester_id || row.requester_id !== userId));
}

export function bookingNextStep(booking, userId) {
  if (!booking || !userId) return '';
  const host = booking.host_id === userId;
  if (booking.status === 'requested') return host
    ? 'Next: approve or decline this request, or message the guest first.'
    : 'Next: the host reviews your request. Message the host here — no payment is taken yet.';
  if (booking.status === 'accepted') return host
    ? 'Next: message the guest to arrange move-in, then mark it completed.'
    : 'Next: message the host to arrange move-in. You can leave a review now.';
  if (booking.status === 'declined') return host
    ? 'You declined this request. No further action is needed.'
    : 'The host declined this request. Browse other verified stays.';
  if (booking.status === 'cancelled') return 'This booking was cancelled. No further action is needed.';
  if (booking.status === 'completed') return host
    ? 'This stay is completed. Reviews from the guest appear on your listing.'
    : 'This stay is completed. Thanks for staying with StayInKo.';
  return '';
}

export function helpNextStep(row, userId) {
  if (!row || !userId) return '';
  const helper = row.helper_id === userId && row.helper_id !== row.requester_id;
  if (row.status === 'requested') return helper
    ? 'Next: accept this request if you can help, or cancel it so they can ask someone else.'
    : 'Next: a verified helper reviews your request. No payment is taken yet.';
  if (row.status === 'matched' || row.status === 'in_progress') return helper
    ? 'Next: help as agreed, then mark it completed.'
    : 'Next: your helper accepted. Agree the details and payment before you meet — never pay in advance.';
  if (row.status === 'completed') return 'This help request is completed.';
  if (row.status === 'cancelled') return 'This help request was cancelled.';
  return '';
}

const statusLabels = {requested:'Requested',matched:'Matched',in_progress:'In progress',accepted:'Accepted',
  declined:'Declined',completed:'Completed',cancelled:'Cancelled'};
export const statusLabel = status => statusLabels[status] || status;

export const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export function helperAvailability(helper) {
  const days = (helper?.available_weekdays || []).map(Number)
    .filter(day => day >= 0 && day <= 6);
  return [...new Set(days)].sort((a,b) => a - b);
}
export function helperDateError(preferredAt, availableWeekdays, now = new Date()) {
  if (!preferredAt) return '';
  const when = new Date(preferredAt);
  if (Number.isNaN(when.getTime())) return 'Choose a valid date and time.';
  if (when < now) return 'Preferred date and time cannot be in the past.';
  const days = (availableWeekdays || []).map(Number).filter(day => day >= 0 && day <= 6);
  if (days.length && !days.includes(when.getDay()))
    return 'This helper is not available on that weekday.';
  return '';
}
export function helperReviewSummary(reviews, helperId) {
  const mine = (reviews || []).filter(r => r.helper_id === helperId && Number(r.rating) >= 1);
  const average = mine.length ? mine.reduce((sum,r) => sum + Number(r.rating),0) / mine.length : null;
  return {count: mine.length, average,
    latest: mine.slice().sort((a,b) => String(b.created_at||'').localeCompare(String(a.created_at||''))).slice(0,3)};
}

export function canReviewBooking(booking, userId) {
  return Boolean(booking && booking.guest_id === userId
    && ['accepted','completed'].includes(booking.status));
}

async function clientAndUser() {
  const client = await createDataClient().catch(() => null);
  if (!client) return {client:null,user:null};
  const {data:{session}} = await client.auth.getSession();
  return {client,user:session?.user || null};
}

function messageForm(booking, userId) {
  const recipient = booking.guest_id === userId ? booking.host_id : booking.guest_id;
  return `<form class="form" data-booking-message data-booking="${esc(booking.id)}"
      data-recipient="${esc(recipient)}">
    <label>${t('Message')}<textarea name="body" maxlength="2000" required></textarea></label>
    <button class="button outline">${t('Send message')}</button>
    <output aria-live="polite"></output></form>`;
}

function bookingCard(booking, userId, {review = null, bundled = []} = {}) {
  const actions = bookingActions(booking, userId);
  const actionLabels = {accepted:'Approve booking',declined:'Decline booking',
    completed:'Mark completed',cancelled:'Cancel booking'};
  return `<article class="card booking-card">
    <h3>${esc(t(booking.listings?.title || '') || t('Stay'))}</h3>
    <p>${esc(t(booking.listings?.city || ''))} · ${t('Status')}: ${esc(t(statusLabel(booking.status)))}`
    + `${booking.move_in ? ` · ${t('Move-in date')}: ${esc(booking.move_in)}` : ''}`
    + `${booking.months ? ` · ${esc(booking.months)} ${t('month(s)')}` : ''}</p>
    ${booking.listings?.monthly_rent ? `<p>${t('Monthly rent')} ₩${Number(booking.listings.monthly_rent).toLocaleString()}`
      + `${booking.months ? ` × ${esc(booking.months)} ${t('month(s)')} = ₩${(Number(booking.listings.monthly_rent) * Number(booking.months)).toLocaleString()}` : ''}`
      + `${booking.listings.deposit ? ` · ${t('Deposit')} ₩${Number(booking.listings.deposit).toLocaleString()}` : ` · ${t('No deposit')}`}</p>
      <p class="post-meta">${t('Estimate only. StayInKo does not take payment — agree payment and cancellation terms in messages before you pay anything.')}</p>` : ''}
    <p class="booking-next-step">${esc(t(bookingNextStep(booking,userId)))}</p>
    ${booking.guest_id === userId && ['declined','cancelled'].includes(booking.status)
      ? `<p><a class="button outline" href="/">${t('Browse stays')}</a></p>` : ''}
    ${bundled.length ? `<p>${t('Settlement help')}: ${bundled.map(h =>
      `${esc(t(categoryLabels[h.category] || h.category))} (${esc(t(statusLabel(h.status)))})`).join(', ')}`
      + ` — ${t('manage it under My help requests below.')}</p>` : ''}
    ${actions.length ? `<div class="buttons">${actions.map(status =>
      `<button class="button${status === 'accepted' ? '' : ' outline'}" type="button"
        data-booking-status="${status}" data-booking="${esc(booking.id)}">${t(actionLabels[status])}</button>`).join('')}
      </div><output aria-live="polite" data-booking-output></output>` : ''}
    ${review ? `<p>★ ${esc(review.rating)} — ${esc(review.body)}</p>` : ''}
    ${!review && canReviewBooking(booking,userId) ? `<form class="form" data-booking-review
        data-booking="${esc(booking.id)}" data-listing="${esc(booking.listing_id)}">
      <label>${t('Rating')}<select name="rating" required>
        ${[5,4,3,2,1].map(n => `<option value="${n}">${n}</option>`).join('')}
      </select></label>
      <label>${t('Your review')}<textarea name="body" maxlength="2000"></textarea></label>
      <button class="button">${t('Write a review')}</button>
      <output aria-live="polite"></output></form>` : ''}
    <details><summary>${t('Messages')}</summary>
      <div data-booking-thread="${esc(booking.id)}"><output aria-live="polite">${t('Loading…')}</output></div>
      ${messageForm(booking,userId)}
    </details>
  </article>`;
}

async function loadThreads(box, client, userId) {
  for (const thread of box.querySelectorAll('[data-booking-thread]')) {
    const {data} = await client.from('messages')
      .select('id,sender_id,body,created_at')
      .eq('booking_id', thread.dataset.bookingThread)
      .order('created_at',{ascending:true}).limit(100);
    thread.innerHTML = data?.length
      ? data.map(m => `<p><strong>${m.sender_id === userId ? t('You') : t('Other party')}</strong>: ${esc(m.body)}</p>`).join('')
      : `<p>${t('No messages yet. Start the conversation here.')}</p>`;
    // Opening the thread reads it: clear the badge count for these
    // booking messages, otherwise the My badge never goes down.
    if (data?.some(m => m.sender_id !== userId)) {
      await client.from('messages').update({read_at:new Date().toISOString()})
        .eq('booking_id', thread.dataset.bookingThread)
        .eq('recipient_id', userId).is('read_at',null)
        .then(() => refreshUnreadBadges(client), () => {});
    }
  }
}

function bindBookingControls(box, client, user, rerender) {
  box.querySelectorAll('[data-booking-status]').forEach(button => {
    button.addEventListener('click', async () => {
      const card = button.closest('.booking-card');
      card?.querySelectorAll('[data-booking-status]').forEach(b => { b.disabled = true; });
      const {error} = await client.from('bookings')
        .update({status:button.dataset.bookingStatus})
        .eq('id',button.dataset.booking).select('id,status').single();
      if (error) {
        const output = button.closest('.booking-card')?.querySelector('[data-booking-output]');
        if (output) output.textContent = t('Could not update the booking. Please try again.');
        card?.querySelectorAll('[data-booking-status]').forEach(b => { b.disabled = false; });
        return;
      }
      await rerender();
    });
  });
  box.querySelectorAll('[data-booking-message]').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const output = form.querySelector('output');
      const body = form.elements.body.value.trim();
      if (!body) { output.textContent = t('Write a message first.'); return; }
      const sendButton = form.querySelector('button');
      if (sendButton?.disabled) return;
      if (sendButton) sendButton.disabled = true;
      const {error} = await client.from('messages').insert({
        recipient_id:form.dataset.recipient, booking_id:form.dataset.booking, body,
      });
      if (sendButton) sendButton.disabled = false;
      if (error) { output.textContent = t('Could not send the message. Please try again.'); return; }
      form.reset();
      output.textContent = t('Message sent.');
      await loadThreads(box, client, user.id);
    });
  });
  box.querySelectorAll('[data-booking-review]').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const output = form.querySelector('output');
      const reviewButton = form.querySelector('button');
      if (reviewButton?.disabled) return;
      if (reviewButton) reviewButton.disabled = true;
      await client.from('users').upsert({id:user.id},{onConflict:'id',ignoreDuplicates:true});
      const {error} = await client.from('reviews').insert({
        listing_id:form.dataset.listing, booking_id:form.dataset.booking,
        rating:Number(form.elements.rating.value),
        body:form.elements.body.value.trim(),
      });
      if (error) { if (reviewButton) reviewButton.disabled = false;
        output.textContent = t('Could not save your review. Please try again.'); return; }
      output.textContent = t('Review saved.');
      await rerender();
    });
  });
}

// My: guest bookings + host bookings + help requests (both sides).
export async function mountTradeCenter(box, {sections = ['guest','host','help']} = {}) {
  const {client,user} = await clientAndUser();
  if (!client) { box.innerHTML = `<p>${t('Booking requests are temporarily unavailable.')}</p>`; return; }
  if (!user) {
    box.innerHTML = `<h2>${t('Booking requests')}</h2><p>${t('Log in to see your booking requests.')}</p>`
      + `<p><a class="button" href="/login/">${t('Log in')}</a> `
      + `<a class="button outline" href="/signup/">${t('Create account')}</a></p>`;
    return;
  }
  const rerender = () => mountTradeCenter(box,{sections});
  const [guestRes,hostRes,helpRes,reviewRes] = await Promise.all([
    client.from('bookings').select('id,listing_id,guest_id,host_id,move_in,months,status,created_at,listings(title,city,monthly_rent,deposit)')
      .eq('guest_id',user.id).order('created_at',{ascending:false}).limit(50),
    client.from('bookings').select('id,listing_id,guest_id,host_id,move_in,months,status,created_at,listings(title,city,monthly_rent,deposit)')
      .eq('host_id',user.id).order('created_at',{ascending:false}).limit(50),
    client.from('help_requests').select('id,requester_id,helper_id,booking_id,category,region,preferred_at,hours,details,status,created_at')
      .or(`requester_id.eq.${user.id},helper_id.eq.${user.id}`)
      .order('created_at',{ascending:false}).limit(50),
    client.from('reviews').select('id,booking_id,rating,body').eq('author_id',user.id),
  ]);
  if (guestRes.error && hostRes.error) {
    box.innerHTML = `<p>${t('Could not load booking requests.')}</p>`; return;
  }
  // Verified helpers also see open bundle requests they can claim.
  // The RPC returns nothing for anyone else, and errors (migration not
  // applied yet) just hide the section.
  let openBundle = [];
  if (sections.includes('help')) {
    const {data:openRows} = await client.rpc('list_open_bundle_help');
    openBundle = openRows || [];
  }
  const guestBookings = guestRes.data || [];
  const hostBookings = hostRes.data || [];
  const help = helpRes.data || [];
  const reviewByBooking = new Map((reviewRes.data || []).map(r => [r.booking_id,r]));
  const helpByBooking = new Map();
  for (const row of help) {
    if (!row.booking_id) continue;
    if (!helpByBooking.has(row.booking_id)) helpByBooking.set(row.booking_id,[]);
    helpByBooking.get(row.booking_id).push(row);
  }
  // Bundled settlement help is managed here too: excluding booking-linked
  // rows left helpers with no way to accept them.
  const standaloneHelp = help;
  const helpCard = row => {
    const actions = helpActions(row, user.id);
    const labels = {matched:'Accept help request',completed:'Mark completed',
      cancelled: row.helper_id === user.id && row.status === 'requested'
        ? 'Decline help request' : 'Cancel help request'};
    return `<article class="card">
      <h3>${esc(t(categoryLabels[row.category] || row.category))}</h3>
      <p>${t('Status')}: ${esc(t(statusLabel(row.status)))}`
      + `${row.region ? ` · ${esc(row.region)}` : ''}`
      + `${row.preferred_at ? ` · ${esc(new Date(row.preferred_at).toLocaleString())}` : ''}`
      + `${row.hours ? ` · ${esc(row.hours)} ${t('hour(s)')}` : ''}</p>
      ${row.booking_id ? `<p class="post-meta">${t('Linked to a booking request.')}</p>` : ''}
      ${row.details ? `<p>${esc(row.details)}</p>` : ''}
      <p class="booking-next-step">${esc(t(helpNextStep(row,user.id)))}</p>
      ${actions.length ? `<div class="buttons">${actions.map(status =>
        `<button class="button${status === 'matched' || status === 'completed' ? '' : ' outline'}" type="button"
          data-help-status="${status}" data-help="${esc(row.id)}">${t(labels[status])}</button>`).join('')}
        </div><output aria-live="polite" data-help-output></output>` : ''}
    </article>`;
  };
  box.innerHTML =
    (sections.includes('guest')
      ? `<h2>${t('My booking requests')}</h2>`
        + (guestBookings.length
          ? guestBookings.map(b => bookingCard(b,user.id,
              {review:reviewByBooking.get(b.id),bundled:helpByBooking.get(b.id) || []})).join('')
          : `<p>${t('No booking requests yet.')}</p>`
            + `<p><a class="button outline" href="/">${t('Browse stays')}</a></p>`)
      : '')
    + (sections.includes('host')
      ? `<h2>${t('Booking requests for my stays')}</h2>`
        + (hostBookings.length
          ? hostBookings.map(b => bookingCard(b,user.id,{bundled:helpByBooking.get(b.id) || []})).join('')
          : `<p>${t('No booking requests for your stays yet.')}</p>`)
      : '')
    + (sections.includes('help') && openBundle.length
      ? `<h2>${t('Open settlement help')}</h2>`
        + `<p class="post-meta">${t('Guests booked a stay and asked for settlement help. Take one to become their helper.')}</p>`
        + openBundle.map(row => `<article class="card">
            <h3>${esc(t(categoryLabels[row.category] || row.category))}</h3>
            <p>${t('Status')}: ${esc(t(statusLabel(row.status)))}`
            + `${row.city ? ` · ${esc(row.city)}` : ''}`
            + `${row.region ? ` · ${esc(row.region)}` : ''}`
            + `${row.move_in ? ` · ${t('Move-in date')}: ${esc(row.move_in)}` : ''}`
            + `${row.preferred_at ? ` · ${esc(new Date(row.preferred_at).toLocaleString())}` : ''}`
            + `${row.hours ? ` · ${esc(row.hours)} ${t('hour(s)')}` : ''}</p>
            ${row.details ? `<p>${esc(row.details)}</p>` : ''}
            <div class="buttons"><button class="button" type="button"
              data-claim-bundle="${esc(row.id)}">${t('Take this help request')}</button></div>
            <output aria-live="polite" data-claim-output></output>
          </article>`).join('')
      : '')
    + (sections.includes('help')
      ? `<h2>${t('My help requests')}</h2>`
        + (standaloneHelp.length ? standaloneHelp.map(helpCard).join('')
          : `<p>${t('No help requests yet.')}</p>`
            + `<p><a class="button outline" href="/help/">${t('Request help')}</a></p>`)
      : '');
  bindBookingControls(box, client, user, rerender);
  box.querySelectorAll('[data-claim-bundle]').forEach(button => {
    button.addEventListener('click', async () => {
      if (button.disabled) return;
      button.disabled = true;
      const {error} = await client.rpc('claim_bundle_help',
        {p_id:button.dataset.claimBundle});
      if (error) {
        button.disabled = false;
        const output = button.closest('article')?.querySelector('[data-claim-output]');
        if (output) output.textContent =
          t('This help request was already taken or is no longer open.');
        return;
      }
      await rerender();
    });
  });
  box.querySelectorAll('[data-help-status]').forEach(button => {
    button.addEventListener('click', async () => {
      const card = button.closest('article');
      card?.querySelectorAll('[data-help-status]').forEach(b => { b.disabled = true; });
      const {error} = await client.from('help_requests')
        .update({status:button.dataset.helpStatus})
        .eq('id',button.dataset.help).select('id,status').single();
      if (error) {
        card?.querySelectorAll('[data-help-status]').forEach(b => { b.disabled = false; });
        const output = card?.querySelector('[data-help-output]');
        if (output) output.textContent = t('Could not update the help request. Please try again.');
        return;
      }
      await rerender();
    });
  });
  await loadThreads(box, client, user.id);
}

// Help tab: verified helper directory + direct request form.
export async function mountHelperDirectory(box, region = '', catId = '') {
  const {client,user} = await clientAndUser();
  if (!client) { box.innerHTML = `<p>${t('Helpers are temporarily unavailable.')}</p>`; return; }
  let {data:helpers,error} = await client.from('helper_profiles')
    .select('user_id,display_name,bio,regions,categories,help_items,languages,hourly_rate_krw,verified,available_weekdays')
    .eq('active',true).eq('verified',true).limit(24);
  if (error) { // help_items column not migrated yet: fall back gracefully
    ({data:helpers,error} = await client.from('helper_profiles')
      .select('user_id,display_name,bio,regions,categories,languages,hourly_rate_krw,verified,available_weekdays')
      .eq('active',true).eq('verified',true).limit(24));
  }
  if (error) { box.innerHTML = `<p>${t('Helpers are temporarily unavailable.')}</p>`; return; }
  const visible = (helpers || []).filter(h => helperMatchesHelpCategory(h, catId))
    .filter(h => !region
    || (h.regions || []).some(r => r.toLowerCase().includes(region.toLowerCase())))
    .sort((a,b) => helperTopicChips(b, catId).length - helperTopicChips(a, catId).length);
  let reviews = [];
  if (visible.length) {
    const {data} = await client.from('reviews')
      .select('helper_id,rating,body,created_at')
      .in('helper_id', visible.map(h => h.user_id)).limit(200);
    reviews = data || [];
  }
  if (!visible.length) {
    box.innerHTML = `<p>${region ? t('No verified helpers in this region yet.')
      : catId && HELP_CATEGORY_ITEMS[catId]
        ? t('No verified helpers for this category yet. You can still send a request below.')
        : t('No verified helpers listed yet.')}</p>` + helpRequestFormHtml([], catId, region, user);
    wireHelpRequestForm(box, client, user, catId);
    return;
  }
  box.innerHTML = `<div class="grid">${visible.map(h => { const summary = helperReviewSummary(reviews, h.user_id); const topics = helperTopicChips(h, catId); return `<article class="card helper-card">
      ${topics.length ? `<p class="helper-topic-chips" aria-label="${t('Topics this helper covers')}">${topics.map(item => `<span class="chip helper-topic-chip">${esc(t(item))}</span>`).join('')}</p>` : ''}
      <button type="button" class="helper-card-open" data-helper-detail="${esc(h.user_id)}" aria-expanded="false">
        <h3>${esc(t(h.display_name || '') || t('Helper'))}</h3>
        <span class="helper-rating">${summary.count
          ? `★ ${summary.average.toFixed(1)} · ${summary.count} ${t('review(s)')}`
          : t('No reviews yet')}</span>
        <span class="chip">${t('View helper profile')}</span>
      </button>
      <div class="helper-detail" data-helper-detail-panel="${esc(h.user_id)}" hidden>
        <p><strong>${t('Languages')}</strong> ${esc((h.languages || []).map(langName).join(', ') || '—')}</p>
        <p><strong>${t('Help categories')}</strong> ${esc((h.categories || []).map(c => t(categoryLabels[c] || c)).join(' · ') || '—')}</p>
        <p><strong>${t('Hourly rate')}</strong> ${h.hourly_rate_krw ? `₩${Number(h.hourly_rate_krw).toLocaleString()}${perHour()}` : '—'}</p>
        <p><strong>${t('Available weekdays')}</strong> ${helperAvailability(h).length
          ? helperAvailability(h).map(day => `<span class="chip weekday-chip">${t(WEEKDAYS[day])}</span>`).join(' ')
          : t('Ask for availability')}</p>
        ${h.bio ? `<p>${esc(t(h.bio))}</p>` : ''}
        <p><strong>${t('Reviews')}</strong> ${summary.count
          ? `★ ${summary.average.toFixed(1)} (${summary.count})` : t('No reviews yet')}</p>
        ${summary.latest.map(r => `<blockquote class="helper-review">★ ${Number(r.rating)} ${esc(r.body || '')}</blockquote>`).join('')}
      </div>
      ${h.bio ? `<p>${esc(t(h.bio))}</p>` : ''}
      <p>${esc((h.regions || []).map(r=>t(r)).join(', '))}`
      + `${h.languages?.length ? ` · ${esc(h.languages.map(langName).join(', '))}` : ''}`
      + `${h.hourly_rate_krw ? ` · ₩${Number(h.hourly_rate_krw).toLocaleString()}${perHour()}` : ''}</p>
      <p>${(h.categories || []).map(c => esc(t(categoryLabels[c] || c))).join(' · ')}</p>
      <p>${helperAvailability(h).length
        ? helperAvailability(h).map(day => `<span class="chip weekday-chip">${t(WEEKDAYS[day])}</span>`).join(' ')
        : t('Ask for availability')}</p>
      ${user && h.user_id === user.id
        ? `<p class="post-meta">${t('This is your helper profile.')}</p>`
        : `<button class="button" type="button" data-request-helper="${esc(h.user_id)}"
        data-helper-name="${esc(h.display_name || '')}" data-hourly-rate="${Number(h.hourly_rate_krw) || 0}"
        data-helper-category="${esc((h.categories || [])[0] || '')}"
        data-available-weekdays="${helperAvailability(h).join(',')}">${t('Request this helper')}</button>`}
    </article>`; }).join('')}</div>
${helpRequestFormHtml(visible, catId, region, user)}`;
  box.querySelectorAll('[data-helper-detail]').forEach(button => {
    button.addEventListener('click', () => {
      const panel = box.querySelector(`[data-helper-detail-panel="${CSS.escape(button.dataset.helperDetail)}"]`);
      if (!panel) return;
      panel.hidden = !panel.hidden;
      button.setAttribute('aria-expanded', String(!panel.hidden));
    });
  });
  wireHelpRequestForm(box, client, user, catId);
}

function helpRequestFormHtml(helpers, catId, region, user) {
  const items = HELP_CATEGORY_ITEMS[catId] || ALL_HELP_ITEMS;
  const preset = helpPresetFromSearch(window.location.search);
  return `<form class="form card help-request-form" data-direct-help>
      <h3>${t('Request help')}</h3>
      <label>${t('Topic')}<select name="topic" required>
        ${items.map(item => `<option value="${esc(item)}"${item === preset.item ? ' selected' : ''}>${esc(t(item))}</option>`).join('')}
      </select></label>
      <label>${t('Helper')}<select name="helperId">
        <option value="">${t('Any verified helper')}</option>
        ${helpers.filter(h => !user || h.user_id !== user.id).map(h =>
          `<option value="${esc(h.user_id)}" data-rate="${Number(h.hourly_rate_krw) || 0}" data-weekdays="${helperAvailability(h).join(',')}">${esc(t(h.display_name || '') || t('Helper'))}</option>`).join('')}
      </select></label>
      <label>${t('Preferred date and time')}<input name="preferredAt" type="datetime-local"></label>
      <label>${t('Hours')}<input name="hours" type="number" min="0.5" max="40" step="0.5" value="2" required inputmode="decimal"></label>
      <label>${t('Region')}<select name="region">
        <option value="">${t('Select a city')}</option>
        ${HELP_CITIES.map(city => `<option value="${city}"${city.toLowerCase() === String(region || '').trim().toLowerCase() ? ' selected' : ''}>${esc(t(city))}</option>`).join('')}
        ${region && !HELP_CITIES.some(city => city.toLowerCase() === String(region).trim().toLowerCase())
          ? `<option value="${esc(region)}" selected>${esc(region)}</option>` : ''}
      </select></label>
      <label>${t('Message')}<textarea name="details" maxlength="1900" required placeholder="${t('Write what you need help with.')}"></textarea></label>
      <output class="booking-quote" data-help-quote aria-live="polite"></output>
      <p class="post-meta" data-help-login-notice ${user ? 'hidden' : ''}>${t('Log in to request help.')} <a href="/login/">${t('Log in')}</a></p>
      <button class="button">${t('Send help request')}</button>
      <output aria-live="polite" data-help-status-output></output>
    </form>`;
}

function wireHelpRequestForm(box, client, user, catId) {
  const form = box.querySelector('[data-direct-help]');
  if (!form) return;
  const selectedOption = () => form.elements.helperId.selectedOptions[0];
  const updateHelpQuote = () => {
    const quote = helpQuote(selectedOption()?.dataset.rate || 0, form.elements.hours.value || 2);
    const out = form.querySelector('[data-help-quote]');
    if (!out) return;
    out.innerHTML = quote.rate
      ? `<strong>${t('Estimated total')} ₩${quote.total.toLocaleString()}</strong>`
        + `<span>₩${quote.rate.toLocaleString()} × ${quote.hours} ${t('hour(s)')}</span>`
        + `<small>${t('Estimate only. Payment is arranged after your request is confirmed — never pay in advance.')}</small>`
      : `<small>${t('Estimate only. Payment is arranged after your request is confirmed — never pay in advance.')}</small>`;
  };
  const now = new Date();
  form.elements.preferredAt.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 16);
  form.addEventListener('input', updateHelpQuote);
  form.elements.helperId.addEventListener('change', updateHelpQuote);
  updateHelpQuote();
  box.querySelectorAll('[data-request-helper]').forEach(button => {
    button.addEventListener('click', () => {
      form.elements.helperId.value = button.dataset.requestHelper;
      updateHelpQuote();
      form.scrollIntoView({behavior:'smooth',block:'start'});
      form.elements.topic.focus({preventScroll:true});
    });
  });
  let sendingHelp = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sendingHelp) return;
    const output = form.querySelector('[data-help-status-output]');
    if (!user) {
      output.innerHTML = `${t('Log in to request help.')} <a href="/login/">${t('Log in')}</a>`;
      return;
    }
    const weekdays = (selectedOption()?.dataset.weekdays || '').split(',').filter(Boolean);
    const dateError = helperDateError(form.elements.preferredAt.value, weekdays);
    if (dateError) { output.textContent = t(dateError); return; }
    if (form.elements.helperId.value && form.elements.helperId.value === user.id) {
      output.textContent = t('You cannot request help from yourself.');
      return;
    }
    sendingHelp = true;
    const submitButton = form.querySelector('button.button');
    submitButton.disabled = true;
    await client.from('users').upsert({id:user.id},{onConflict:'id',ignoreDuplicates:true});
    const preset = helpPresetFromSearch(window.location.search);
    const payload = helpRequestPayload({
      category: preset.category || 'other',
      preferredAt: form.elements.preferredAt.value,
      hours: form.elements.hours.value,
      region: form.elements.region.value,
      details: `[${form.elements.topic.value}] ${form.elements.details.value}`,
    }, form.elements.helperId.value || null);
    const {error:insertError} = await client.from('help_requests')
      .insert(payload).select('id,status').single();
    sendingHelp = false;
    submitButton.disabled = false;
    if (insertError) {
      output.textContent = t('Could not send the help request. Please try again.');
      return;
    }
    trackEvent('help_submit');
    form.elements.details.value = '';
    output.textContent = t('Help request sent. Check its status in My.');
  });
}

export function helperApplicationPayload(form, existing = null) {
  const split = value => String(value || '').split(',')
    .map(v => v.trim()).filter(Boolean).slice(0, 8);
  const categories = (form.categories || []).filter(c => HELP_CATEGORIES.includes(c));
  const rate = Number(form.hourlyRate);
  return {
    display_name: String(form.displayName || '').trim().slice(0, 60),
    bio: String(form.bio || '').trim().slice(0, 1000),
    regions: split(form.regions),
    languages: split(form.languages),
    categories: categories.length ? categories : ['other'],
    help_items: (form.helpItems || []).filter(item => ALL_HELP_ITEMS.includes(item)).slice(0, 24),
    hourly_rate_krw: Number.isFinite(rate) && rate > 0 ? Math.min(Math.round(rate), 1000000) : null,
    available_weekdays: [...new Set((form.availableWeekdays || []).map(Number)
      .filter(day => day >= 0 && day <= 6))].sort((a,b) => a - b),
    // Pending until an operator verifies; DB trigger also enforces this.
    verified: Boolean(existing?.verified),
    active: Boolean(existing?.verified && existing?.active),
  };
}

export function helperApplicationStatus(profile) {
  if (!profile) return 'none';
  if (profile.verified && profile.active) return 'listed';
  if (profile.verified) return 'verified-inactive';
  if (profile.review_status === 'rejected' || profile.rejection_reason)
    return 'rejected';
  return 'pending';
}

// Help + My: apply to become a helper, see application status.
export async function mountHelperApply(box) {
  const {client,user} = await clientAndUser();
  if (!client) { box.innerHTML = `<p>${t('Helpers are temporarily unavailable.')}</p>`; return; }
  if (!user) {
    box.innerHTML = `<h2>${t('Become a helper')}</h2>
      <p>${t('Log in to apply as a helper.')}</p>
      <a class="button outline" href="/login/">${t('Log in')}</a>`;
    return;
  }
  const columns = 'user_id,display_name,bio,regions,categories,help_items,languages,hourly_rate_krw,verified,active,available_weekdays';
  let {data:existing, error:existingError} = await client.from('helper_profiles')
    .select(`${columns},review_status,rejection_reason`)
    .eq('user_id',user.id).maybeSingle();
  if (existingError) {
    // DB without the rejection columns yet: keep the form usable.
    ({data:existing} = await client.from('helper_profiles')
      .select(columns).eq('user_id',user.id).maybeSingle());
  }
  const status = helperApplicationStatus(existing);
  const statusText = {
    none: t('Share your region, languages and hourly rate. You appear in the directory only after verification.'),
    pending: t('Application received — pending verification. You are not shown in the directory yet.'),
    listed: t('You are verified and listed in the helper directory.'),
    'verified-inactive': t('You are verified but not currently listed.'),
    rejected: t('Your helper application was not approved.') +
      (existing?.rejection_reason
        ? ` ${t('Reason given')}: ${esc(existing.rejection_reason)}` : '') +
      ` ${t('Fix the point above, then submit the form again to reapply.')}`,
  }[status];
  box.innerHTML = `<h2>${t('Become a helper')}</h2><p>${statusText}</p>
    <form class="form card" data-helper-apply>
      <label>${t('Display name')}<input name="displayName" maxlength="60" required
        value="${esc(existing?.display_name || '')}"></label>
      <label>${t('Region')}<input name="regions" maxlength="200" required
        placeholder="Seoul, Sinchon" value="${esc((existing?.regions || []).join(', '))}"></label>
      <label>${t('Languages')}<input name="languages" maxlength="200" required
        placeholder="English, Korean" value="${esc((existing?.languages || []).join(', '))}"></label>
      <fieldset><legend>${t('Categories')}</legend>
        ${HELP_CATEGORIES.map(c => `<label class="room-filter-check"><span>
          <input type="checkbox" name="categories" value="${c}"
            ${(existing?.categories || []).includes(c) ? 'checked' : ''}>
          ${t(categoryLabels[c])}</span></label>`).join('')}
      </fieldset>
      <fieldset><legend>${t('Topics you can help with')}</legend>
        ${Object.entries(HELP_CATEGORY_ITEMS).map(([catId, items]) => `<details class="helper-topic-group">
          <summary>${t(HELP_CATEGORY_TITLES[catId])}</summary>
          ${items.map(item => `<label class="room-filter-check"><span>
            <input type="checkbox" name="helpItems" value="${esc(item)}"
              ${(existing?.help_items || []).includes(item) ? 'checked' : ''}>
            ${t(item)}</span></label>`).join('')}
        </details>`).join('')}
      </fieldset>
      <fieldset><legend>${t('Available weekdays')}</legend>
        ${WEEKDAYS.map((day,index) => `<label class="room-filter-check"><span>
          <input type="checkbox" name="availableWeekdays" value="${index}"
            ${(existing?.available_weekdays || []).includes(index) ? 'checked' : ''}>
          ${t(day)}</span></label>`).join('')}
      </fieldset>
      <label>${t('Hourly rate (KRW)')}<input name="hourlyRate" type="number" min="1000"
        max="1000000" step="1000" inputmode="numeric" required
        value="${esc(existing?.hourly_rate_krw || '')}"></label>
      <label>${t('Introduction')}<textarea name="bio" maxlength="1000" required>${esc(existing?.bio || '')}</textarea></label>
      <button class="button">${status === 'rejected' ? t('Reapply as a helper')
        : existing ? t('Update application') : t('Apply as a helper')}</button>
      <output aria-live="polite"></output>
    </form>`;
  const form = box.querySelector('[data-helper-apply]');
  let savingApplication = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (savingApplication) return;
    const output = form.querySelector('output');
    if (!form.querySelector('input[name="categories"]:checked')) {
      output.textContent = t('Choose at least one category.');
      return;
    }
    savingApplication = true;
    const submitButton = form.querySelector('button.button');
    submitButton.disabled = true;
    await client.from('users').upsert({id:user.id},{onConflict:'id',ignoreDuplicates:true});
    const payload = helperApplicationPayload({
      displayName:form.elements.displayName.value,
      regions:form.elements.regions.value,
      languages:form.elements.languages.value,
      categories:[...form.querySelectorAll('input[name="categories"]:checked')].map(i => i.value),
      helpItems:[...form.querySelectorAll('input[name="helpItems"]:checked')].map(i => i.value),
      availableWeekdays:[...form.querySelectorAll('input[name="availableWeekdays"]:checked')].map(i => i.value),
      hourlyRate:form.elements.hourlyRate.value,
      bio:form.elements.bio.value,
    }, existing);
    const {error} = await client.from('helper_profiles')
      .upsert({user_id:user.id, ...payload},{onConflict:'user_id'})
      .select('user_id,verified,active').single();
    if (error) {
      savingApplication = false;
      submitButton.disabled = false;
      output.textContent = t('Could not save your application. Please try again.');
      return;
    }
    await mountHelperApply(box);
    // Remounting replaced the form, so write the result into the new output.
    const nextOutput = box.querySelector('[data-helper-apply] output');
    if (nextOutput) nextOutput.textContent =
      t('Application saved. We will verify your identity before listing you.');
  });
}
