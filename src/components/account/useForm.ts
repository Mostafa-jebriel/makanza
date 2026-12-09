'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { EMAIL_RE, PHONE_RE } from '@/lib/listing';

/**
 * Small form helpers mirroring the prototype's validateField / validateForm / fakeSubmit (main.js),
 * but with React state instead of DOM classes.
 *  - a field is checked on blur once it has a value, and live while it shows an error
 *  - submit checks every field and focuses the first invalid one
 *  - `.field.has-error` / `.field.is-valid` drive the existing design-system styles
 */
export type FieldKind = 'text' | 'phone' | 'email' | 'password';
export interface FieldSpec { required?: boolean; minLength?: number; kind?: FieldKind }
type FieldEl = HTMLInputElement | HTMLTextAreaElement;

export function checkValue(spec: FieldSpec, raw: string): boolean {
  const v = raw;
  if (spec.required && !v.trim()) return false;
  if (v && spec.minLength && v.length < spec.minLength) return false;
  if (spec.kind === 'phone' && (spec.required || v)) return PHONE_RE.test(v.replace(/\s|-/g, ''));
  if (spec.kind === 'email' && v) return EMAIL_RE.test(v);
  return true;
}

export function useForm<K extends string>(specs: Record<K, FieldSpec>, initial?: Partial<Record<K, string>>) {
  const [values, setValues] = useState<Record<string, string>>(() => ({ ...(initial ?? {}) }));
  const [status, setStatus] = useState<Record<string, 'error' | 'valid' | undefined>>({});
  const refs = useRef<Record<string, FieldEl | null>>({});

  const check = useCallback(
    (k: K, v: string) => {
      const spec = specs[k] ?? {};
      const ok = checkValue(spec, v);
      setStatus((s) => ({ ...s, [k]: !ok ? 'error' : v && spec.kind !== 'password' ? 'valid' : undefined }));
      return ok;
    },
    [specs],
  );

  const bind = (k: K) => ({
    name: k,
    value: values[k] ?? '',
    ref: (el: FieldEl | null) => { refs.current[k] = el; },
    'aria-invalid': status[k] === 'error' || undefined,
    onChange: (e: ChangeEvent<FieldEl>) => {
      const v = e.target.value;
      setValues((s) => ({ ...s, [k]: v }));
      if (status[k] === 'error') check(k, v);
    },
    onBlur: (e: { target: { value: string } }) => { if (e.target.value) check(k, e.target.value); },
  });

  /** Class list for the wrapping `.field`. */
  const fieldClass = (k: K, extra = '') =>
    ['field', status[k] === 'error' ? 'has-error' : '', status[k] === 'valid' ? 'is-valid' : '', extra].filter(Boolean).join(' ');

  /** Validate the given fields (default: all); focuses the first invalid one. */
  const validate = (keys: K[] = Object.keys(specs) as K[]) => {
    const bad = keys.filter((k) => !check(k, values[k] ?? ''));
    if (bad.length) refs.current[bad[0]]?.focus();
    return bad.length === 0;
  };

  const set = (k: K, v: string) => setValues((s) => ({ ...s, [k]: v }));
  const reset = () => { setValues({ ...(initial ?? {}) }); setStatus({}); };

  const focus = (k: K) => refs.current[k]?.focus();

  return { values, bind, fieldClass, validate, set, reset, focus };
}

/** The prototype's fakeSubmit: `.is-loading` on the button for a short delay, then run the callback. */
export function useFakeSubmit() {
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const run = useCallback((cb: () => void, ms = 900) => {
    setLoading(true);
    timer.current = setTimeout(() => { timer.current = null; setLoading(false); cb(); }, ms);
  }, []);
  return [loading, run] as const;
}

/** Little horizontal shake for an unchecked required checkbox (as in the prototype). */
export const shake = (el: HTMLElement | null) =>
  el?.animate?.([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 250 });

/** Real submit: `.is-loading` while the async call runs. */
export function useSubmit() {
  const [loading, setLoading] = useState(false);
  const run = useCallback(async (cb: () => Promise<void>) => {
    setLoading(true);
    try { await cb(); } finally { setLoading(false); }
  }, []);
  return [loading, run] as const;
}
