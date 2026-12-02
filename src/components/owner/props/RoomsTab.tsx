'use client';

/* Rooms & beds management (design p-properties.js roomsTab/roomModal/saveRoom + main.js delRoom/addBed/delBed,
   bed status/price changes). Property → Room → Bed. Occupied and reserved beds are controlled by rental
   records, so they can't be edited or deleted here. */
import { useCallback, useState } from 'react';
import { BED_STATUS, FURNISHING, ROOM_TYPE } from '@/lib/portal/labels';
import { OWNER_TODAY } from '@/lib/owner/api';
import type { Bed, BedStatus, OwnerProperty, Room } from '@/lib/owner/types';
import { Icon } from '@/components/Icon';
import { useApp, useI18n } from '@/components/providers/AppProvider';
import { useOwner } from '@/components/owner/OwnerPortal';
import { EmptyState, Field, Overlay, Pill, useFakeLoad } from '@/components/portal/ui';

const isLocked = (b: Bed) => b.status === 'occupied' || b.status === 'reserved';
const stripRoom = (s: string) => s.replace(/^(room|أوضة)\s*/i, '');

export function RoomsTab({ p }: { p: OwnerProperty }) {
  const { t, lt, num, money } = useI18n();
  const { toast } = useApp();
  const { api, db, actions, confirm, fmt } = useOwner();
  const [modal, setModal] = useState<{ rid?: string } | null>(null);
  const closeModal = useCallback(() => setModal(null), []);
  const rooms = api.roomsOf(p.id);
  const touch = (d: { properties: OwnerProperty[] }) => { const x = d.properties.find((q) => q.id === p.id); if (x) x.updatedAt = OWNER_TODAY; };

  const delRoom = (r: Room) => {
    if (api.bedsOfRoom(r.id).some(isLocked)) { toast(t('This room has occupied or reserved beds', 'الأوضة فيها سراير مشغولة أو محجوزة'), 'alert'); return; }
    confirm({
      title: t('Delete this room?', 'تمسح الأوضة؟'), body: t('The room and its beds will be removed.', 'الأوضة وسراريرها هيتشالوا.'), label: t('Delete', 'امسح'), danger: true,
      onOk: () => { actions.mutate((d) => { d.beds = d.beds.filter((x) => x.roomId !== r.id); d.rooms = d.rooms.filter((x) => x.id !== r.id); }); toast(t('Room deleted', 'الأوضة اتمسحت')); },
    });
  };
  const addBed = (r: Room) => {
    actions.mutate((d, { uid }) => {
      const rm = d.rooms.find((x) => x.id === r.id); if (!rm) return;
      const bs = d.beds.filter((x) => x.roomId === r.id);
      d.beds.push({ id: uid('bed'), roomId: r.id, propertyId: r.propertyId, label: `${stripRoom(lt(r.name))}-${bs.length + 1}`,
        monthlyPrice: p.pricing.mode === 'per_property' ? 0 : (bs[0]?.monthlyPrice || r.monthlyPrice || 2000), status: 'available' });
      rm.capacity = Math.max(rm.capacity, bs.length + 1);
    });
    toast(t('Bed added', 'السرير اتضاف'));
  };
  const delBed = (b: Bed) => confirm({
    title: t('Remove this bed?', 'تشيل السرير؟'), body: t('It will no longer be offered to students.', 'مش هيتعرض للطلبة تاني.'), label: t('Remove', 'شيل'), danger: true,
    onOk: () => { actions.mutate((d) => { d.beds = d.beds.filter((x) => x.id !== b.id); }); toast(t('Bed removed', 'السرير اتشال')); },
  });
  const setStatus = (b: Bed, s: BedStatus) => {
    actions.mutate((d) => { const x = d.beds.find((q) => q.id === b.id); if (x) x.status = s; touch(d); });
    toast(t('Bed status updated', 'حالة السرير اتحدثت'));
  };
  const setPrice = (b: Bed, el: HTMLInputElement) => {
    const v = +el.value;
    if (v === b.monthlyPrice) return;
    if (!(v > 0)) { el.value = String(b.monthlyPrice); toast(t('Enter a price above 0', 'اكتب سعر أكبر من صفر'), 'alert'); return; }
    actions.mutate((d) => { const x = d.beds.find((q) => q.id === b.id); if (x) x.monthlyPrice = v; });
    toast(t('Bed price saved', 'سعر السرير اتحفظ'));
  };

  const addRoomBtn = (sm: boolean) => (
    <button type="button" className={`btn btn-primary ${sm ? 'btn-sm' : ''}`} onClick={() => setModal({})}><Icon name="plus" size="sm" />{t('Add room', 'إضافة أوضة')}</button>
  );

  return (
    <>
      <div className="row between wrap" style={{ ['--gap' as string]: '10px', marginBottom: 14 }}>
        <div className="hier">{t('Structure', 'الهيكل')}: <span><Icon name="building" />{t('Property', 'العقار')}</span><Icon name="chevR" /><span><Icon name="door" />{t('Rooms', 'الأوض')}</span><Icon name="chevR" /><span><Icon name="bed" />{t('Beds', 'السراير')}</span></div>
        {addRoomBtn(true)}
      </div>
      {rooms.length ? rooms.map((r) => {
        const bs = api.bedsOfRoom(r.id);
        return (
          <div key={r.id} className="room">
            <div className="room-h">
              <span className="room-ic"><Icon name={r.type === 'private' ? 'bed' : 'bunk'} /></span>
              <div>
                <b>{lt(r.name)}</b>
                <small>
                  {lt(ROOM_TYPE[r.type])} · {t(`capacity ${r.capacity}`, `السعة ${num(r.capacity)}`)} · {r.bathroom === 'private' ? t('private bathroom', 'حمام خاص') : t('shared bathroom', 'حمام مشترك')} · {lt(FURNISHING[r.furnishing])}
                  {r.type === 'private' && r.monthlyPrice ? <> · <b className="num" style={{ display: 'inline', color: 'var(--cedar)' }}>{money(r.monthlyPrice)}</b></> : null}
                </small>
              </div>
              <div className="room-acts">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => addBed(r)}><Icon name="plus" size="sm" />{t('Bed', 'سرير')}</button>
                <button type="button" className="icon-btn" onClick={() => setModal({ rid: r.id })} aria-label={t('Edit room', 'تعديل الأوضة')}><Icon name="edit" size="sm" /></button>
                <button type="button" className="icon-btn" onClick={() => delRoom(r)} aria-label={t('Delete room', 'حذف الأوضة')} style={{ color: 'var(--rust)' }}><Icon name="trash" size="sm" /></button>
              </div>
            </div>
            <div className="beds">
              {bs.length ? bs.map((b) => {
                const rent = db.rentals.find((x) => x.bedId === b.id && ['active', 'upcoming'].includes(x.status));
                const locked = isLocked(b);
                const S = BED_STATUS[b.status];
                return (
                  <div key={b.id} className={`bedc st-${b.status}`}>
                    <div className="row between"><b><Icon name="bed" size="xs" /> {b.label}</b><Pill tone={S.tone} dot={false}>{lt(S.label)}</Pill></div>
                    {rent && <small className="muted-s">{lt(api.stu(rent.studentId)?.name)} · {t('until', 'لحد')} {fmt.fdate(rent.endDate, { month: 'short', year: 'numeric' })}</small>}
                    <div className="row" style={{ ['--gap' as string]: '6px' }}>
                      <input
                        key={`${b.id}:${b.monthlyPrice}`} className="input" type="number" min={0} defaultValue={b.monthlyPrice}
                        aria-label={t('Monthly price', 'السعر الشهري')} style={{ minHeight: 36, padding: '4px 8px', fontSize: 13 }}
                        disabled={p.pricing.mode === 'per_property'} title={p.pricing.mode === 'per_property' ? t('Priced as whole property', 'متسعر كعقار كامل') : undefined}
                        onBlur={(e) => setPrice(b, e.currentTarget)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                      />
                      <span className="muted-s">{t('EGP', 'ج.م')}</span>
                    </div>
                    <div className="row" style={{ ['--gap' as string]: '6px' }}>
                      <select
                        className="select" value={b.status} disabled={locked} aria-label={t('Bed status', 'حالة السرير')}
                        title={locked ? t('Linked to a rental — change it from Rentals', 'مربوط بإيجار — غيّره من الإيجارات') : undefined}
                        onChange={(e) => setStatus(b, e.target.value as BedStatus)}
                      >
                        {Object.keys(BED_STATUS).filter((s) => locked || !['occupied', 'reserved'].includes(s)).map((s) => <option key={s} value={s}>{lt(BED_STATUS[s].label)}</option>)}
                      </select>
                      <button type="button" className="icon-btn" onClick={() => delBed(b)} aria-label={t('Remove bed', 'شيل السرير')} disabled={locked} style={{ color: 'var(--rust)', width: 36, height: 36 }}><Icon name="trash" size="sm" /></button>
                    </div>
                  </div>
                );
              }) : <p className="muted-s">{t('No beds yet — add one.', 'مفيش سراير — ضيف سرير.')}</p>}
            </div>
          </div>
        );
      }) : (
        <EmptyState
          title={t('No rooms yet', 'لسه مفيش أوض')}
          body={t('Add rooms, then beds inside each room. Shared rooms are priced per bed.', 'ضيف الأوض، وبعدين السراير جوه كل أوضة. الأوض المشتركة سعرها بالسرير.')}
          action={addRoomBtn(false)}
        />
      )}
      <p className="muted-s" style={{ marginTop: 6 }}><Icon name="info" size="xs" /> {t('Occupied and reserved beds are controlled by rental records, so they can’t be edited or removed here.', 'السراير المشغولة والمحجوزة مربوطة بسجلات الإيجار، فمش هينفع تتعدل أو تتشال من هنا.')}</p>
      {modal && <RoomModal key={modal.rid ?? 'new'} p={p} rid={modal.rid} onClose={closeModal} />}
    </>
  );
}

function RoomModal({ p, rid, onClose }: { p: OwnerProperty; rid?: string; onClose: () => void }) {
  const { t, lt } = useI18n();
  const { toast } = useApp();
  const { api, actions } = useOwner();
  const [loading, fake] = useFakeLoad();
  const r = rid ? api.room(rid) : undefined;
  const [f, setF] = useState({
    name: r ? lt(r.name) : '', type: (r?.type ?? 'private') as Room['type'], capacity: String(r?.capacity ?? 1), price: String(r?.monthlyPrice ?? 0),
    furnishing: r?.furnishing ?? 'furnished', bathroom: (r?.bathroom ?? 'shared') as Room['bathroom'], desc: r ? lt(r.description) : '',
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setF((s) => ({ ...s, [k]: v }));
    if (err[k]) setErr((s) => { const n = { ...s }; delete n[k]; return n; });
  };

  const save = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = t('Give the room a name or number.', 'اكتب اسم أو رقم للأوضة.');
    const cap = +f.capacity;
    if (!(cap >= 1 && cap <= 8)) e.capacity = t('Capacity must be 1–8.', 'السعة من ١ لـ ٨.');
    if (f.type === 'private' && !(+f.price > 0) && p.pricing.mode !== 'per_property') e.price = t('Enter a monthly price.', 'اكتب السعر الشهري.');
    setErr(e);
    const first = ['name', 'capacity', 'price'].find((k) => e[k]);
    if (first) { setTimeout(() => (document.getElementById('rm-' + first) as HTMLElement | null)?.focus(), 30); return; }
    fake(() => {
      const name = { en: f.name.trim(), ar: f.name.trim() };
      const price = +f.price || 0;
      actions.mutate((d, { uid }) => {
        const base = { name, type: f.type, capacity: cap, monthlyPrice: price, furnishing: f.furnishing, bathroom: f.bathroom, description: { en: f.desc, ar: f.desc } };
        if (rid) { const x = d.rooms.find((q) => q.id === rid); if (x) Object.assign(x, base); }
        else {
          const newId = uid('room');
          d.rooms.push({ id: newId, propertyId: p.id, ...base, photos: [] });
          for (let i = 1; i <= cap; i++) d.beds.push({ id: uid('bed'), roomId: newId, propertyId: p.id, label: `${stripRoom(f.name.trim())}-${i}`, monthlyPrice: f.type === 'private' ? price : 0, status: 'available' });
        }
        const x = d.properties.find((q) => q.id === p.id); if (x) x.updatedAt = OWNER_TODAY;
      });
      onClose();
      toast(rid ? t('Room updated', 'الأوضة اتحدثت') : t('Room added with its beds', 'الأوضة اتضافت بالسراير'));
    });
  };

  return (
    <Overlay
      title={rid ? t('Edit room', 'تعديل الأوضة') : t('Add room', 'إضافة أوضة')} sub={lt(p.name)} onClose={onClose}
      body={
        <form className="fg" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Field label={t('Room name / number', 'اسم / رقم الأوضة')} htmlFor="rm-name" req error={err.name}>
            <input className="input" id="rm-name" value={f.name} onChange={set('name')} placeholder={t('e.g. Room D', 'مثلاً أوضة D')} />
          </Field>
          <Field label={t('Room type', 'نوع الأوضة')} htmlFor="rm-type">
            <select className="select" id="rm-type" value={f.type} onChange={set('type')}>
              {Object.entries(ROOM_TYPE).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
            </select>
          </Field>
          <Field label={t('Capacity', 'السعة')} htmlFor="rm-capacity" error={err.capacity}>
            <input className="input" id="rm-capacity" type="number" min={1} max={8} value={f.capacity} onChange={set('capacity')} />
          </Field>
          <Field label={t('Monthly price (private rooms)', 'السعر الشهري (للأوضة الفردي)')} htmlFor="rm-price" error={err.price} hint={t('Shared rooms are priced per bed.', 'الأوض المشتركة سعرها بالسرير.')}>
            <input className="input" id="rm-price" type="number" min={0} value={f.price} onChange={set('price')} />
          </Field>
          <Field label={t('Furnishing', 'الفرش')} htmlFor="rm-furn">
            <select className="select" id="rm-furn" value={f.furnishing} onChange={set('furnishing')}>
              {Object.entries(FURNISHING).map(([k, v]) => <option key={k} value={k}>{lt(v)}</option>)}
            </select>
          </Field>
          <Field label={t('Bathroom', 'الحمام')} htmlFor="rm-bath">
            <select className="select" id="rm-bath" value={f.bathroom} onChange={set('bathroom')}>
              <option value="shared">{t('Shared', 'مشترك')}</option>
              <option value="private">{t('Private', 'خاص')}</option>
            </select>
          </Field>
          <Field label={t('Description', 'الوصف')} htmlFor="rm-desc" className="full">
            <textarea className="textarea" id="rm-desc" style={{ minHeight: 80 }} value={f.desc} onChange={set('desc')} />
          </Field>
          {!rid && <div className="full notice cedar"><Icon name="info" /><span>{t('Beds are created automatically from the capacity — you can edit each bed after saving.', 'السراير بتتعمل تلقائي حسب السعة — تقدر تعدّل كل سرير بعد الحفظ.')}</span></div>}
          <button type="submit" hidden />
        </form>
      }
      foot={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button>
        <button type="button" className={`btn btn-primary ${loading ? 'is-loading' : ''}`} onClick={save}><Icon name="save" size="sm" />{t('Save room', 'احفظ')}</button>
      </>}
    />
  );
}
