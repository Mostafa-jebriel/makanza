/* Small form helpers for the account screens (design helpers.js showErrors focus behaviour). */

export type Errors = Record<string, string>;

/** After errors render: scroll the first invalid field into view and focus its control. */
export function focusFirstError(scope: HTMLElement | null) {
  if (!scope) return;
  requestAnimationFrame(() => {
    const f = scope.querySelector('.field.has-err');
    if (!f) return;
    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const i = f.querySelector('input,select,textarea') as HTMLElement | null;
    if (i) setTimeout(() => i.focus({ preventScroll: true }), 300);
  });
}

export const PHONE_RE = /^\+?[\d\s]{10,16}$/;
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const STUDENT_ID_RE = /^[A-Za-z0-9-]{4,20}$/;

/** Password strength 0–4 (design password meter). */
export function pwScore(v: string) {
  if (!v) return 0;
  let s = 0;
  if (v.length >= 8) s++;
  if (/\d/.test(v)) s++;
  if (/[A-Z]/.test(v) || /[^\w]/.test(v)) s++;
  if (v.length >= 12) s++;
  return Math.max(1, s);
}
