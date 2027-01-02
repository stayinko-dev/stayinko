import {createDataClient} from './auth.js';
import {withBase} from './base-path.js';
import {interfaceLanguage,phrase} from './language.js';

const language = interfaceLanguage();
const t = english => phrase(english,language);

// 회원 탈퇴 페이지: 이유를 받아 탈퇴 요청을 접수한다. 운영자가 처리한다.
export async function mountAccountDeletion(section) {
  const form = section.querySelector('[data-delete-account-form]');
  const output = section.querySelector('output');
  const submit = form.querySelector('button[type="submit"]');
  const client = await createDataClient();
  if (!client) { output.textContent = t('Account settings could not load.'); return; }
  const {data} = await client.auth.getSession();
  if (!data?.session?.user) {
    location.assign(withBase('/login/?next=/delete-account/'));
    return;
  }
  form.hidden = false;
  let requestedAt = null;
  async function refresh() {
    const {data:current,error} = await client.rpc('account_deletion_request');
    if (error) throw error;
    requestedAt = current;
    if (requestedAt) {
      output.textContent = t('Account deletion requested. An operator will process it.');
      submit.textContent = t('Cancel account deletion request');
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (requestedAt) {
      submit.disabled = true;
      try {
        const {error} = await client.rpc('set_account_deletion_request',{p_requested:false});
        if (error) throw error;
        requestedAt = null;
        submit.textContent = t('Delete my account');
        output.textContent = t('Account deletion request cancelled.');
      } catch {
        output.textContent = t('Could not update your account deletion request. Please try again.');
      } finally { submit.disabled = false; }
      return;
    }
    const reason = form.elements.reason.value;
    const detail = form.elements.detail.value.trim();
    if (!reason) { output.textContent = t('Please choose a reason.'); return; }
    if (!window.confirm(t('Delete your account? An operator will delete your account and your listing evidence documents.'))) return;
    submit.disabled = true;
    try {
      const {error} = await client.rpc('request_account_deletion_with_reason',
        {p_reason: detail ? `${reason} — ${detail}` : reason});
      if (error) throw error;
      await refresh();
    } catch {
      output.textContent = t('Could not update your account deletion request. Please try again.');
    } finally { submit.disabled = false; }
  });
  try { await refresh(); } catch {
    output.textContent = t('Could not update your account deletion request. Please try again.');
  }
}
