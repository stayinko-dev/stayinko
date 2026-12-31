import {createDataClient} from './auth.js';
import {interfaceLanguage, phrase} from './language.js';

const t = english => phrase(english, interfaceLanguage());
const esc = value => String(value ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const won = value => `₩${Math.round(Number(value) || 0).toLocaleString()}`;

// --- Settlement checklist -------------------------------------------------
export const CHECKLIST_STAGES = [
  {id:'before', title:'Before you arrive', items:[
    ['visa-documents','Check visa and entry documents','Keep your passport, visa approval and school admission letter together.','paperwork'],
    ['housing-contract','Confirm your housing','Save the address in Korean and the move-in instructions offline.','paperwork'],
    ['money-plan','Plan your first money','Bring a card that works in Korea and some cash for the first days.','paperwork'],
  ]},
  {id:'day-one', title:'Arrival day', items:[
    ['airport-route','Get from the airport to your stay','Compare train, airport bus and taxi for your terminal and arrival time.','airport'],
    ['sim-card','Get a SIM or eSIM','You need a Korean number for banking, delivery and school apps.','settlement'],
    ['first-night','First-night basics','Water, bedding, a transit card and the nearest convenience store.','settlement'],
  ]},
  {id:'first-week', title:'First week', items:[
    ['arc','Apply for your ARC','Book the immigration office visit early; slots fill fast at semester start.','paperwork'],
    ['bank-account','Open a bank account','Bring your passport, ARC (or application receipt) and school documents.','paperwork'],
    ['school-paperwork','Finish school paperwork','Tuition receipt, insurance proof and course registration deadlines.','paperwork'],
    ['transit-card','Set up transit and maps','Register your transit card and save home and school in your map app.','settlement'],
  ]},
  {id:'first-month', title:'First month', items:[
    ['health-insurance','Check health insurance','Confirm national health insurance enrollment and how to use it.','hospital'],
    ['clinic','Find a clinic near you','Save one clinic with language support before you actually need it.','hospital'],
    ['address-registration','Register your address','Report address changes so official mail reaches you.','paperwork'],
    ['community','Meet people','Join a language exchange or student group near your university.','translation'],
  ]},
];
export const CHECKLIST_KEYS = CHECKLIST_STAGES.flatMap(stage => stage.items.map(item => item[0]));
const CHECKLIST_STORAGE_KEY = 'stayinko-settlement-checklist-v1';

function readLocalChecklist() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}
function saveLocalChecklist(state) {
  try { localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(state)); } catch {}
}

// Account rows win over this device (an uncheck on another device must not
// resurrect here); keys with no account row keep the device value and are
// uploaded, so progress checked while logged out reaches the account.
export function mergeChecklistProgress(local = {}, rows = []) {
  const state = {...local};
  const known = new Set();
  for (const row of rows || []) {
    if (!CHECKLIST_KEYS.includes(row.item_key)) continue;
    known.add(row.item_key);
    state[row.item_key] = Boolean(row.done);
  }
  const upload = CHECKLIST_KEYS.filter(key => state[key] && !known.has(key));
  return {state, upload};
}

export function checklistProgress(state = {}) {
  const done = CHECKLIST_KEYS.filter(key => state[key]).length;
  return {done, total: CHECKLIST_KEYS.length,
    percent: CHECKLIST_KEYS.length ? Math.round(done / CHECKLIST_KEYS.length * 100) : 0};
}

export async function mountSettlementChecklist(box) {
  let state = readLocalChecklist();
  const render = () => {
    const progress = checklistProgress(state);
    box.innerHTML = `<h2>${t('Settlement checklist')}</h2>
      <p>${t('From visa documents to your first clinic — one step at a time.')}</p>
      <p class="checklist-progress"><strong>${progress.done}/${progress.total}</strong>
        <span class="checklist-bar" role="progressbar" aria-valuenow="${progress.percent}"
          aria-valuemin="0" aria-valuemax="100"><span style="width:${progress.percent}%"></span></span>
        <span class="checklist-percent">${progress.percent}%</span></p>
      <ol class="checklist-steps">${CHECKLIST_STAGES.map((stage,index) => {
        const stageDone = stage.items.every(([key]) => state[key]);
        const isCurrent = !stageDone && CHECKLIST_STAGES.slice(0,index)
          .every(prev => prev.items.every(([key]) => state[key]));
        return `<li class="${stageDone ? 'is-done' : isCurrent ? 'is-current' : ''}"${isCurrent ? ' aria-current="step"' : ''}>
          <span class="checklist-step-dot" aria-hidden="true">${stageDone ? '✓' : index + 1}</span>
          <span>${t(stage.title)}</span></li>`;}).join('')}</ol>
      ${CHECKLIST_STAGES.map(stage => {
        const stageDoneCount = stage.items.filter(([key]) => state[key]).length;
        return `<section class="checklist-stage${stageDoneCount === stage.items.length ? ' is-done' : ''}">
        <div class="checklist-stage-head"><h3>${t(stage.title)}</h3>
          <span class="checklist-stage-count">${stageDoneCount}/${stage.items.length}</span></div>
        ${stage.items.map(([key,title,detail,category]) => `<article class="checklist-item${state[key] ? ' is-done' : ''}">
          <label><input type="checkbox" data-checklist-item="${key}" ${state[key] ? 'checked' : ''}>
            <span><strong>${t(title)}</strong><small>${t(detail)}</small></span></label>
          <nav aria-label="${esc(t(title))}">
            <a href="/community/?cat=help_request&compose=request&service=${category}">${t('Request help')} ›</a>
            <a href="/community/?cat=question">${t('Ask the community')} ›</a>
            <a href="/community/?cat=question">${t('Ask AI')} ›</a>
          </nav>
        </article>`).join('')}
      </section>`;}).join('')}
      <output aria-live="polite" data-checklist-output></output>`;
    box.querySelectorAll('[data-checklist-item]').forEach(input => {
      input.addEventListener('change', async () => {
        state = {...state, [input.dataset.checklistItem]: input.checked};
        saveLocalChecklist(state);
        trackEvent(input.checked ? 'checklist_done' : 'checklist_undone');
        render();
        await persist(input.dataset.checklistItem, input.checked);
      });
    });
  };
  let client = null, user = null;
  const persist = async (key, done) => {
    if (!client || !user) return;
    await client.from('users').upsert({id:user.id},{onConflict:'id',ignoreDuplicates:true});
    const {error} = await client.from('settlement_checklist_progress')
      .upsert({user_id:user.id, item_key:key, done},{onConflict:'user_id,item_key'});
    const output = box.querySelector('[data-checklist-output]');
    if (output) output.textContent = error
      ? t('Saved on this device. Log in sync will retry later.')
      : t('Progress saved to your account.');
  };
  render();
  try {
    client = await createDataClient().catch(() => null);
    if (!client) return;
    const {data:{session}} = await client.auth.getSession();
    user = session?.user || null;
    if (!user) return;
    const {data,error} = await client.from('settlement_checklist_progress')
      .select('item_key,done').eq('user_id', user.id);
    if (error) return;
    const merged = mergeChecklistProgress(state, data || []);
    state = merged.state;
    saveLocalChecklist(state);
    render();
    if (merged.upload.length) {
      await client.from('users').upsert({id:user.id},{onConflict:'id',ignoreDuplicates:true});
      await client.from('settlement_checklist_progress').upsert(
        merged.upload.map(key => ({user_id:user.id, item_key:key, done:true})),
        {onConflict:'user_id,item_key'});
    }
  } catch {}
}

// --- Quotes ---------------------------------------------------------------
export const BUNDLE_HELP_RATES = {airport:25000, paperwork:25000, hospital:30000, translation:20000};

export function bookingQuote({rent = 0, deposit = 0, months = 1, bundleCategories = [], bundleHours = 2} = {}) {
  const safeMonths = Math.min(36, Math.max(1, Math.round(Number(months) || 1)));
  const safeHours = Math.min(40, Math.max(0, Number(bundleHours) || 0));
  const rentTotal = (Number(rent) || 0) * safeMonths;
  const depositTotal = Number(deposit) || 0;
  const helpTotal = [...new Set(bundleCategories)]
    .reduce((sum, category) => sum + (BUNDLE_HELP_RATES[category] || 0) * safeHours, 0);
  return {months:safeMonths, hours:safeHours, rentTotal, depositTotal, helpTotal,
    total: rentTotal + depositTotal + helpTotal};
}

export function helpQuote(hourlyRate, hours) {
  const rate = Math.max(0, Number(hourlyRate) || 0);
  const safeHours = Math.min(40, Math.max(0, Number(hours) || 0));
  return {rate, hours:safeHours, total: rate * safeHours};
}

export function mountBookingQuote(form) {
  const output = form.querySelector('[data-booking-quote]');
  if (!output) return;
  const update = () => {
    const quote = bookingQuote({
      rent: form.dataset.rent, deposit: form.dataset.deposit,
      months: form.elements.months?.value,
      bundleCategories: [...form.querySelectorAll('input[name="bundleHelp"]:checked')].map(i => i.value),
      bundleHours: form.elements.bundleHelpHours?.value,
    });
    output.innerHTML = `<strong>${t('Estimated total')} ${won(quote.total)}</strong>
      <span>${t('Rent')} ${won(quote.rentTotal)} (${quote.months} ${t('month(s)')})`
      + ` · ${t('Deposit')} ${won(quote.depositTotal)}`
      + (quote.helpTotal ? ` · ${t('Settlement help')} ${won(quote.helpTotal)} (${quote.hours} ${t('hour(s)')})` : '')
      + `</span><small>${t('Estimate only. Payment is arranged after your request is confirmed — never pay in advance.')}</small>`;
  };
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
}

// --- Onboarding -----------------------------------------------------------
const ONBOARDING_KEY = 'stayinko-onboarding-dismissed-v1';
export function mountOnboarding(box) {
  let dismissed = false;
  try { dismissed = localStorage.getItem(ONBOARDING_KEY) === '1'; } catch {}
  if (dismissed) { box.remove(); return; }
  const steps = [
    ['1. Find a stay','Verified rooms near your university, no-deposit options first.','./?noDeposit=1','Search stays'],
    ['2. Get settled','Airport, paperwork, hospital and translation help by the hour.','/help/','Settlement help'],
    ['3. Ask the community','Questions, reviews and help from people who arrived before you.','/community/?cat=question','Community'],
  ];
  box.innerHTML = `<section class="onboarding card" aria-label="${t('Getting started')}">
    <h2>${t('New here? Start in three steps')}</h2>
    <div class="onboarding-steps">${steps.map(([title,detail,href,label]) =>
      `<article><h3>${t(title)}</h3><p>${t(detail)}</p>
       <a class="button outline" href="${href}" data-track="onboarding_step">${t(label)}</a></article>`).join('')}
    </div>
    <button class="button outline" type="button" data-onboarding-dismiss>${t("Don't show again")}</button>
  </section>`;
  box.querySelector('[data-onboarding-dismiss]').addEventListener('click', () => {
    try { localStorage.setItem(ONBOARDING_KEY, '1'); } catch {}
    trackEvent('onboarding_dismissed');
    box.remove();
  });
}

// --- Anonymous analytics --------------------------------------------------
export const ANALYTICS_EVENTS = ['page_view','stay_click','help_request_click',
  'community_click','booking_submit','help_submit','checklist_done',
  'checklist_undone','onboarding_step','onboarding_dismissed','ai_ask_submit'];

let analyticsClientPromise = null;
export function trackEvent(name) {
  if (!ANALYTICS_EVENTS.includes(name)) return;
  // Fire and forget: anonymous event name + path only, no user or query data.
  analyticsClientPromise ||= createDataClient().catch(() => null);
  analyticsClientPromise.then(client => {
    if (!client) return;
    return client.rpc('track_analytics_event',
      {p_event:name, p_page:location.pathname.slice(0,120)});
  }).catch(() => {});
}

export function installAnalytics() {
  if (window.__stayinkoAnalytics) return;
  window.__stayinkoAnalytics = true;
  trackEvent('page_view');
  document.addEventListener('click', event => {
    const tracked = event.target.closest('[data-track]');
    if (tracked) { trackEvent(tracked.dataset.track); return; }
    const linkEl = event.target.closest('a[href]');
    if (!linkEl) return;
    const href = linkEl.getAttribute('href') || '';
    if (href.includes('/property')) trackEvent('stay_click');
    else if (href.includes('cat=help_request') || href.includes('/help')) trackEvent('help_request_click');
    else if (href.includes('/community')) trackEvent('community_click');
  }, {passive:true});
}
