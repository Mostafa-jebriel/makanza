'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AREAS, TYPES, UNIS, type TypeId } from '@/lib/data';
import { defaultFilters, filtersToQuery } from '@/lib/filters';
import { DEMO_TODAY } from '@/lib/listing';
import { Icon, type IconName } from '@/components/Icon';
import { useI18n } from '@/components/providers/AppProvider';

const BUDGETS = [0, 2000, 3500, 5000, 8000, 15000];
type Key = 'loc' | 'type' | 'budget' | 'people';

/** Homepage search: location/university, type, budget, move-in date, people → /search?… */
export function SearchWidget() {
  const i = useI18n();
  const { t, lt, money, num, href } = i;
  const router = useRouter();
  const [loc, setLoc] = useState('');
  const [type, setType] = useState<TypeId | ''>('');
  const [budget, setBudget] = useState(0);
  const [date, setDate] = useState('');
  const [people, setPeople] = useState(1);
  const [open, setOpen] = useState<Key | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!formRef.current?.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onDoc); document.removeEventListener('keydown', onKey); };
  }, []);

  const locOpts: { v: string; icon: IconName; t: string; s: string }[] = [
    { v: '', icon: 'compass', t: t('Anywhere in Beni Suef', 'أي مكان في بني سويف'), s: t('Show all areas', 'كل المناطق') },
    { v: 'bsu', icon: 'cap', t: lt(UNIS.bsu), s: t('University', 'جامعة') },
    { v: 'nahda', icon: 'cap', t: lt(UNIS.nahda), s: t('University · New Beni Suef', 'جامعة · بني سويف الجديدة') },
    { v: 'downtown', icon: 'pin', t: lt(AREAS.downtown.name), s: t('Neighbourhood', 'منطقة') },
    { v: 'corniche', icon: 'pin', t: lt(AREAS.corniche.name), s: t('Neighbourhood', 'منطقة') },
  ];
  const budgetLabel = (b: number) => (b ? t(`Up to ${money(b)}`, `لحد ${money(b)}`) : t('Any budget', 'أي ميزانية'));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const f = defaultFilters();
    if (loc === 'bsu' || loc === 'nahda') f.uni = loc;
    else if (loc) f.areas = [loc as 'downtown' | 'corniche'];
    if (type) f.types = [type];
    if (budget) f.max = budget;
    if (date) f.date = date;
    if (people > 1) f.beds = Math.min(people, 4);
    router.push(href('/search' + filtersToQuery(f)));
  };

  const toggle = (k: Key) => setOpen((o) => (o === k ? null : k));
  const field = (k: Key, label: ReactNode, value: ReactNode, placeholder: boolean, pop: ReactNode, popStyle?: React.CSSProperties) => (
    <div
      className={`sf ${open === k ? 'is-open' : ''}`}
      tabIndex={0}
      role="button"
      aria-haspopup="listbox"
      aria-expanded={open === k}
      onClick={(e) => { if (!(e.target as HTMLElement).closest('.pop')) toggle(k); }}
      onKeyDown={(e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); toggle(k); } }}
    >
      <span className="sf-label">{label}</span>
      <span className={`sf-value ${placeholder ? 'ph' : ''}`}>{value}</span>
      <div className="pop" role="listbox" style={popStyle}>{pop}</div>
    </div>
  );
  const opt = (on: boolean, icon: IconName, title: string, sub: string, pick: () => void) => (
    <button type="button" key={title} className={`opt ${on ? 'is-on' : ''}`} role="option" aria-selected={on} onClick={pick}>
      <span className="oi"><Icon name={icon} size="sm" /></span><span><b>{title}</b><small>{sub}</small></span><Icon name="check" size="sm" className="tick" />
    </button>
  );

  return (
    <div className="container search-wrap" id="search-widget">
      <form ref={formRef} className="search reveal" onSubmit={submit} autoComplete="off" role="search" aria-label={t('Search accommodation', 'ابحث عن سكن')}>
        {field('loc', <><Icon name="pin" />{t('Location / University', 'المكان / الجامعة')}</>,
          loc ? locOpts.find((o) => o.v === loc)!.t : t('Where do you study?', 'بتدرس فين؟'), !loc,
          <><div className="pop-title">{t('Universities & areas', 'الجامعات والمناطق')}</div>
            {locOpts.map((o) => opt(loc === o.v, o.icon, o.t, o.s, () => { setLoc(o.v); setOpen(innerWidth > 860 ? 'type' : null); }))}</>)}
        {field('type', <><Icon name="bed" />{t('Accommodation type', 'نوع السكن')}</>,
          type ? lt(TYPES[type].name) : t('Any type', 'أي نوع'), !type,
          <><div className="pop-title">{t('What are you looking for?', 'بتدور على إيه؟')}</div>
            {opt(!type, 'grid', t('Any type', 'أي نوع'), t('Show everything', 'اعرض كله'), () => { setType(''); setOpen(null); })}
            {(Object.keys(TYPES) as TypeId[]).map((k) => opt(type === k, TYPES[k].icon, lt(TYPES[k].name), lt(TYPES[k].desc), () => { setType(k); setOpen(null); }))}</>,
          { minWidth: 330 })}
        {field('budget', <><Icon name="wallet" />{t('Monthly budget', 'الميزانية الشهرية')}</>, budgetLabel(budget), !budget,
          <><div className="pop-title">{t('Maximum per month', 'أقصى مبلغ في الشهر')}</div>
            <div className="budget-pills">{BUDGETS.map((b) => (
              <button type="button" key={b} className={`chip chip-sm ${budget === b ? 'is-on' : ''}`} onClick={() => { setBudget(b); setOpen(null); }}>{b ? money(b) : t('Any', 'أي')}</button>
            ))}</div>
            <p className="hint" style={{ padding: '0 10px 8px' }}>{t('Prices are per month. Shared rooms and beds are priced per person.', 'الأسعار شهرية. الأوض المشتركة والسراير سعرها للفرد.')}</p></>,
          { minWidth: 320 })}
        <label className="sf" data-sf="date">
          <span className="sf-label"><Icon name="calendar" />{t('Move-in date', 'تاريخ السكن')}</span>
          <input type="date" value={date} min={DEMO_TODAY} onChange={(e) => setDate(e.target.value)} aria-label={t('Move-in date', 'تاريخ السكن')} />
        </label>
        {field('people', <><Icon name="users" />{t('People', 'عدد الأفراد')}</>,
          people === 1 ? t('1 person', 'فرد واحد') : t(`${people} people`, `${num(people)} أفراد`), false,
          <div className="row between" style={{ padding: 10 }}>
            <span><b style={{ display: 'block', fontWeight: 600 }}>{t('Number of people', 'عدد الأفراد')}</b><small className="hint">{t('Moving in together', 'هتسكنوا مع بعض')}</small></span>
            <div className="stepper">
              <button type="button" onClick={() => setPeople((n) => Math.max(1, n - 1))} disabled={people <= 1} aria-label={t('Fewer people', 'أقل')}><Icon name="minus" size="sm" /></button>
              <span className="num" aria-live="polite">{num(people)}</span>
              <button type="button" onClick={() => setPeople((n) => Math.min(6, n + 1))} disabled={people >= 6} aria-label={t('More people', 'أكتر')}><Icon name="plus" size="sm" /></button>
            </div>
          </div>,
          { minWidth: 280, insetInlineStart: 'auto', insetInlineEnd: 0 })}
        <button type="submit" className="btn btn-primary search-btn"><Icon name="search" />{t('Search Accommodation', 'ابحث عن سكن')}</button>
      </form>
    </div>
  );
}
