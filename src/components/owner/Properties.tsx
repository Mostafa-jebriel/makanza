'use client';

/* ==========================================================
   My Properties (design B2 p-properties.js ROUTES.properties): grid/table, search, status tabs,
   type filter, sort and the per-property actions menu (status workflow).
   ========================================================== */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { AREA, PROPERTY_STATUS, PROPERTY_TYPE } from '@/lib/portal/labels';
import { priceUnit } from '@/lib/owner/api';
import type { OwnerProperty } from '@/lib/owner/types';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';
import { useOwner } from '@/components/owner/OwnerPortal';
import { EmptyState, Menu, PageHead, Pill, StatusPill } from '@/components/portal/ui';
import { OwnerPropCell, PTYPE_ICON, PropMenuItems, onEnter } from './props/common';
import { usePropActions } from './props/usePropActions';

type Sort = 'updated' | 'name' | 'priceLow' | 'priceHigh' | 'occupancy';
type View = 'grid' | 'table';
/** Filters survive navigation like the design's PF object; the view is remembered per browser. */
const PF = { q: '', status: 'all', type: '', sort: 'updated' as Sort };
const VIEW_KEY = 'mkzo_pview';
const STATUSES = ['all', 'published', 'pending_approval', 'draft', 'rejected', 'unpublished', 'archived'];

export function Properties() {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { db, api, p, fmt } = useOwner();
  const router = useRouter();
  const acts = usePropActions();
  const [f, setFState] = useState({ ...PF });
  const [view, setViewState] = useState<View>(() => { try { return localStorage.getItem(VIEW_KEY) === '"table"' ? 'table' : 'grid'; } catch { return 'grid'; } });
  const setF = (patch: Partial<typeof PF>) => setFState((s) => { const n = { ...s, ...patch }; Object.assign(PF, n); return n; });
  const setView = (v: View) => { setViewState(v); try { localStorage.setItem(VIEW_KEY, JSON.stringify(v)); } catch { /* ignore */ } };
  const go = (id: string) => router.push(p('properties/' + id));

  const addBtn = <Link href={p('properties/new')} className="btn btn-primary"><Icon name="plus" size="sm" />{t('Add New Property', 'إضافة عقار')}</Link>;
  const head = (
    <PageHead
      title={t('My Properties', 'عقاراتي')}
      sub={t('Publish, update and manage every property you own. Submitting a listing sends it to MAKANZA for approval — it’s published only after approval.', 'انشر وحدّث وتابع كل عقار تملكه. لما تبعت الإعلان بيروح لمكانزا للمراجعة — وبيتنشر بس بعد الموافقة.')}
      actions={addBtn}
    />
  );

  // New owner: nothing to filter yet.
  if (!db.properties.length) return (
    <>
      {head}
      <EmptyState
        title={t('No properties yet', 'لسه مفيش عقارات')}
        body={t('Add your first property — it goes to the MAKANZA team for approval before students can see it.', 'ضيف أول عقار ليك — هيروح لفريق مكانزا يراجعه قبل ما يظهر للطلبة.')}
        action={addBtn}
      />
    </>
  );

  const count = (s: string) => (s === 'all' ? db.properties.length : db.properties.filter((x) => x.status === s).length);
  const rb = (x: OwnerProperty) => ({ rooms: api.roomsOf(x.id).length, beds: api.bedsOf(x.id).length });
  const sorters: Record<Sort, (a: OwnerProperty, b: OwnerProperty) => number> = {
    updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
    name: (a, b) => lt(a.name).localeCompare(lt(b.name)),
    priceLow: (a, b) => api.priceFrom(a) - api.priceFrom(b),
    priceHigh: (a, b) => api.priceFrom(b) - api.priceFrom(a),
    occupancy: (a, b) => api.occ(b.id).rate - api.occ(a.id).rate,
  };
  const list = db.properties.filter((x) => {
    if (f.status !== 'all' && x.status !== f.status) return false;
    if (f.type && x.type !== f.type) return false;
    if (f.q) { const q = f.q.toLowerCase(); if (!(x.name.en + x.name.ar + x.address.en + x.address.ar + lt(AREA[x.area])).toLowerCase().includes(q)) return false; }
    return true;
  }).sort(sorters[f.sort]);

  const menu = (x: OwnerProperty) => (
    <Menu label={t('Actions', 'إجراءات')}>{(close) => <PropMenuItems p={x} close={close} acts={acts} />}</Menu>
  );

  const card = (x: OwnerProperty) => {
    const o = api.occ(x.id), c = rb(x), S = PROPERTY_STATUS[x.status];
    return (
      <article key={x.id} className="opc">
        <div className="opc-media" onClick={() => go(x.id)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={api.cover(x)} alt={lt(x.name)} loading="lazy" />
          <span className="opc-st"><Pill tone={S.tone}>{lt(S.label)}</Pill></span>
          <span className="opc-price num">{money(api.priceFrom(x))}<small>{priceUnit(i18n, x)}</small></span>
        </div>
        <div className="opc-menu">{menu(x)}</div>
        <div className="opc-b">
          <h3 role="link" tabIndex={0} onClick={() => go(x.id)} onKeyDown={onEnter(() => go(x.id))}>{lt(x.name)}</h3>
          <div className="opc-meta"><span><Icon name="pin" />{lt(AREA[x.area])}</span><span><Icon name={PTYPE_ICON[x.type] ?? 'home'} />{lt(PROPERTY_TYPE[x.type])}</span></div>
          <div className="opc-meta">
            <span><Icon name="door" />{t(`${c.rooms} rooms`, `${num(c.rooms)} أوض`)}</span>
            <span><Icon name="bed" />{t(`${c.beds} beds`, `${num(c.beds)} سراير`)}</span>
            {x.deletionRequested && <span style={{ color: 'var(--rust)' }}><Icon name="trash" />{t('Deletion requested', 'الحذف مطلوب')}</span>}
          </div>
          <div className="occ"><span className="muted-s">{t('Occupancy', 'الإشغال')}</span><div className="bar"><i style={{ width: `${o.rate * 100}%` }} /></div><b className="num" style={{ color: 'var(--cedar)' }}>{fmt.pct(o.rate)}</b></div>
          {['draft', 'pending_approval', 'rejected', 'unpublished'].includes(x.status) && (
            <p className="st-help"><Icon name="info" />{x.status === 'rejected' && x.rejectionReason ? lt(x.rejectionReason) : lt(S.help)}</p>
          )}
          <div className="opc-foot">
            <span>{t('Updated', 'آخر تحديث')} {fmt.fdate(x.updatedAt)}</span>
            <Link href={p('properties/' + x.id)} className="link" style={{ fontSize: 13.5 }}>{t('Manage', 'إدارة')}<Icon name="arrowR" size="xs" /></Link>
          </div>
        </div>
      </article>
    );
  };

  return (
    <>
      {head}
      <div className="status-tabs" role="tablist">
        {STATUSES.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={f.status === s} className={f.status === s ? 'is-on' : ''} onClick={() => setF({ status: s })}>
            {s === 'all' ? t('All', 'الكل') : lt(PROPERTY_STATUS[s].label)}<span className="n num">{num(count(s))}</span>
          </button>
        ))}
      </div>
      <div className="fbar">
        <div className="search-in">
          <Icon name="search" />
          <input type="search" value={f.q} onChange={(e) => setF({ q: e.target.value })} placeholder={t('Search by name, address or area', 'ابحث بالاسم أو العنوان أو المنطقة')} aria-label={t('Search properties', 'ابحث في العقارات')} />
        </div>
        <select className="select" value={f.type} onChange={(e) => setF({ type: e.target.value })} aria-label={t('Property type', 'نوع العقار')}>
          <option value="">{t('All types', 'كل الأنواع')}</option>
          {Object.entries(PROPERTY_TYPE).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
        </select>
        <select className="select" value={f.sort} onChange={(e) => setF({ sort: e.target.value as Sort })} aria-label={t('Sort', 'ترتيب')}>
          {([['updated', t('Recently updated', 'آخر تحديث')], ['name', t('Name', 'الاسم')], ['priceLow', t('Lowest price', 'الأقل سعراً')], ['priceHigh', t('Highest price', 'الأعلى سعراً')], ['occupancy', t('Highest occupancy', 'الأعلى إشغالاً')]] as const)
            .map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <div className="seg">
          <button type="button" className={view === 'grid' ? 'is-on' : ''} aria-pressed={view === 'grid'} onClick={() => setView('grid')} aria-label={t('Grid view', 'شبكة')}><Icon name="grid" size="sm" /></button>
          <button type="button" className={view === 'table' ? 'is-on' : ''} aria-pressed={view === 'table'} onClick={() => setView('table')} aria-label={t('Table view', 'جدول')}><Icon name="list" size="sm" /></button>
        </div>
      </div>
      <div id="propsResults">
        {!list.length ? (
          <EmptyState
            title={t('No properties match', 'مفيش عقارات مطابقة')}
            body={t('Try another status, type or search term.', 'جرب حالة أو نوع أو كلمة تانية.')}
            action={<button type="button" className="btn btn-outline" onClick={() => setF({ q: '', status: 'all', type: '', sort: 'updated' })}><Icon name="refresh" size="sm" />{t('Clear filters', 'امسح الفلاتر')}</button>}
          />
        ) : view === 'grid' ? (
          <div className="pgrid-o">{list.map(card)}</div>
        ) : (
          <PropsTable list={list} go={go} menu={menu} />
        )}
      </div>
      {acts.modal}
    </>
  );
}

function PropsTable({ list, go, menu }: { list: OwnerProperty[]; go: (id: string) => void; menu: (x: OwnerProperty) => ReactNode }) {
  const i18n = useI18n();
  const { t, lt, num, money } = i18n;
  const { api, fmt } = useOwner();
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead><tr>
          <th>{t('Property', 'العقار')}</th><th>{t('Type', 'النوع')}</th><th>{t('Price', 'السعر')}</th><th>{t('Rooms', 'أوض')}</th><th>{t('Beds', 'سراير')}</th>
          <th>{t('Occupancy', 'الإشغال')}</th><th>{t('Status', 'الحالة')}</th><th>{t('Updated', 'آخر تحديث')}</th><th />
        </tr></thead>
        <tbody>
          {list.map((x) => {
            const o = api.occ(x.id);
            return (
              <tr key={x.id}>
                <td className="clickable" tabIndex={0} role="link" onClick={() => go(x.id)} onKeyDown={onEnter(() => go(x.id))}><OwnerPropCell p={x} /></td>
                <td className="nowrap">{lt(PROPERTY_TYPE[x.type])}</td>
                <td className="num nowrap" style={{ fontWeight: 600, color: 'var(--cedar)' }}>{money(api.priceFrom(x))}<br /><small className="muted-s">{priceUnit(i18n, x)}</small></td>
                <td className="num">{num(api.roomsOf(x.id).length)}</td>
                <td className="num">{num(api.bedsOf(x.id).length)}</td>
                <td style={{ minWidth: 130 }}><div className="occ"><div className="bar"><i style={{ width: `${o.rate * 100}%` }} /></div><b className="num">{fmt.pct(o.rate)}</b></div></td>
                <td><StatusPill map={PROPERTY_STATUS} k={x.status} /></td>
                <td className="nowrap muted-s">{fmt.fdate(x.updatedAt)}</td>
                <td>{menu(x)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
