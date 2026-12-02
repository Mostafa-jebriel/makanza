'use client';

/* Shared pieces for the Properties · Requests · Rentals screens (design a-props.js top + a-main.js helpers). */
import { useCallback, useState, type ReactNode } from 'react';
import { L } from '@/lib/i18n';
import { PTYPE, pimg } from '@/lib/admin/data';
import type { AreaRef, Property } from '@/lib/admin/types';
import { AREA } from '@/lib/portal/labels';
import { Field, Overlay } from '@/components/portal/ui';
import { useI18n } from '@/components/providers/AppProvider';
import type { DataTableFilter } from '../DataTable';
import { useAdmin } from '../AdminPortal';

type I = ReturnType<typeof useI18n>;

/** `propCell()` — admin properties use `pimg()`. */
export function APropCell({ p, sub }: { p?: Property | null; sub?: ReactNode }) {
  const { lt } = useI18n();
  if (!p) return <>—</>;
  return (
    <div className="cell-prop">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pimg(p)} alt="" />
      <div><b>{lt(p.name)}</b><small>{sub ?? lt(AREA[p.area])}</small></div>
    </div>
  );
}

/** `priceText()` */
export function PriceText({ p }: { p: Property }) {
  const { t, money } = useI18n();
  return <>{money(p.price)} <small className="muted-s">{p.pricing === 'per_property' ? t('/ month', '/ شهر') : p.pricing === 'per_room' ? t('/ room / month', '/ أوضة / شهر') : t('/ bed / month', '/ سرير / شهر')}</small></>;
}

/** `areaFilter()` */
export const areaFilter = <T,>(i: I, areas: AreaRef[], get: (r: T) => string | undefined): DataTableFilter<T> =>
  ({ key: 'area', label: i.t('Any area', 'أي منطقة'), options: areas.map((a) => [a.id, i.lt(a.name)]), test: (r, v) => get(r) === v });
/** `typeFilter()` */
export const typeFilter = <T,>(i: I, get: (r: T) => string | undefined): DataTableFilter<T> =>
  ({ key: 'type', label: i.t('Any type', 'أي نوع'), options: Object.entries(PTYPE).map(([k, v]) => [k, i.lt(v)]), test: (r, v) => get(r) === v });

/** DataTable `onExport` (design dtExport: log + toast). */
export function useExportLog() {
  const { t, num } = useI18n();
  const { actions, toastMsg } = useAdmin();
  return useCallback((count: number, name: string) => {
    actions.mutate((_db, { log }) => log('export_report', L('Exported report', 'صدّر تقرير'), name));
    toastMsg(t(`Exported ${num(count)} rows (mock data)`, `اتصدّر ${num(count)} صف (بيانات تجريبية)`), 'download');
  }, [actions, toastMsg, t, num]);
}

/** `reasonBox()` + `needReason()` — controlled textarea with the 5+ characters rule. */
export function ReasonBox({ id, label, placeholder, value, onChange, error }: { id: string; label: ReactNode; placeholder?: string; value: string; onChange: (v: string) => void; error?: string | null }) {
  return (
    <Field label={label} htmlFor={id} req error={error}>
      <textarea className="textarea" id={id} placeholder={placeholder ?? ''} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} />
    </Field>
  );
}
export const reasonError = (i: I) => i.t('Write a short reason (5+ characters).', 'اكتب سبب قصير (٥ حروف أو أكتر).');

/** Modal with an optional intro, a required reason and Cancel / confirm (design reasonBox + foot + needReason). */
export function ReasonModal({ title, intro, label, placeholder, okLabel, danger = true, onOk, onClose }: {
  title: ReactNode; intro?: ReactNode; label: ReactNode; placeholder?: string; okLabel: ReactNode; danger?: boolean;
  /** receives the trimmed reason (5+ characters) */
  onOk: (reason: string) => void; onClose: () => void;
}) {
  const i = useI18n();
  const [v, setV] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const ok = () => { const s = v.trim(); if (s.length < 5) { setErr(reasonError(i)); return; } onOk(s); };
  return (
    <Overlay title={title} size="sm" onClose={onClose}
      body={<>{intro}<ReasonBox id="rsn" label={label} placeholder={placeholder} value={v} onChange={(x) => { setV(x); if (err) setErr(null); }} error={err} /></>}
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{i.t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={ok}>{okLabel}</button>
      </>} />
  );
}
