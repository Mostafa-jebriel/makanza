'use client';

import { useCallback, useState, type FocusEvent, type FormEvent } from 'react';
import { EMAIL_RE, PHONE_RE } from '@/lib/listing';

type Ctl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type FieldState = 'err' | 'ok';

/** Port of the prototype's validateField: native constraints + Egyptian mobile + email format. */
export function checkControl(el: Ctl): boolean {
  let ok = el.checkValidity();
  if (ok && el.name === 'phone') ok = PHONE_RE.test(el.value.replace(/\s|-/g, ''));
  if (ok && el.type === 'email' && el.value) ok = EMAIL_RE.test(el.value);
  return ok;
}

/**
 * Client-side validation for the static demo forms (contact, list-property).
 * Same rules and timing as the prototype: validate on blur when filled, re-validate while typing
 * once a field is in error, validate everything on submit and focus the first invalid field.
 */
export function useFormValidation() {
  const [state, setState] = useState<Record<string, FieldState | undefined>>({});

  const validate = useCallback((el: Ctl) => {
    const ok = checkControl(el);
    const next: FieldState | undefined = !ok ? 'err' : el.value && el.type !== 'password' ? 'ok' : undefined;
    setState((s) => (s[el.id] === next ? s : { ...s, [el.id]: next }));
    return ok;
  }, []);

  const validateForm = useCallback(
    (form: HTMLFormElement) => {
      let ok = true;
      let first: Ctl | undefined;
      form.querySelectorAll<Ctl>('input[required],textarea[required],select[required]').forEach((el) => {
        if (el instanceof HTMLInputElement && el.type === 'checkbox') {
          if (!el.checked) ok = false;
          return;
        }
        if (!validate(el)) {
          ok = false;
          first = first || el;
        }
      });
      first?.focus();
      return ok;
    },
    [validate],
  );

  /** Class for a `.field` wrapper. */
  const fieldCls = (id: string, extra = '') =>
    ['field', extra, state[id] === 'err' ? 'has-error' : state[id] === 'ok' ? 'is-valid' : ''].filter(Boolean).join(' ');

  /** Spread onto inputs/textareas: re-validate while in error, validate on blur when filled. */
  const bind = {
    onChange: (e: FormEvent<Ctl>) => {
      const el = e.currentTarget;
      if (state[el.id] === 'err') validate(el);
    },
    onBlur: (e: FocusEvent<Ctl>) => {
      const el = e.currentTarget;
      if (el.value) validate(el);
    },
  };

  const reset = (form: HTMLFormElement) => {
    form.reset();
    setState({});
  };

  return { fieldCls, bind, validateForm, reset };
}
