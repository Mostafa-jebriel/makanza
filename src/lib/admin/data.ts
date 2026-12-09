/* ==========================================================
   MAKANZA Founder Console — centralized MOCK data (port of the design's a-data.js
   + DB.perms from a-shell.js). Everything is generated deterministically (seeded,
   `_s = 20261128`, reset on every createAdminDB() call) so the numbers are internally
   consistent and identical to the prototype: every KPI and chart is computed from
   these records, never typed in by hand. Replace with real endpoints later.

   Record counts produced (verified under node; the output was JSON-identical to the prototype's DB):
     students 318 · owners 46 · admins 6 · properties 84 · rooms 290 · beds 445 · requests 600
     rentals 117 · rentPayments 232 · commissions 117 · maintenance 38 · reviews 46 · tickets 48
     broadcasts 8 · logs 70 · flags 4 · reports 3 · content 7 · faqs 6 · campaigns 4 · activity 0 · inbox 5
   Totals: commissions total 191,950 (collected 139,800 · pending 47,150 · overdue 5,000 · void 4,200);
     rent due 683,100 · paid 660,400 · outstanding 22,700; pendingConfirmations 35.
   ========================================================== */
import { L, type LText } from '@/lib/i18n';
import { imgSrc } from '@/lib/listing';
import type { ImgName } from '@/lib/data';
import { AREA, FACILITY, UNIVERSITY as BASE_UNIVERSITY } from '@/lib/portal/labels';
import { START, TODAY, addD, addM, diffD, pad } from './dates';
import type {
  AdminDB, AdminRole, AdminSection, AreaRef, Audience, City, FacilityId, FacultyId, HometownId, LogResult,
  MaintCategory, Owner, PropType, Property, Rental, Request, RoleDef, Settings, Student, TicketCategory, Uni, UniId,
} from './types';

/* ---------- reference data ---------- */
// registrations follow the academic calendar (peaks Aug–Oct and Jan–Feb)
export const SEASON: Record<string, number> = { '07': 1.2, '08': 2.4, '09': 3.2, '10': 2.2, '11': 1.1, '12': .8, '01': 1.5, '02': 1.4, '03': .7, '04': .6, '05': .5, '06': .8 };

type Pair = readonly [string, string];
const FN_F: readonly Pair[] = [['Salma','سلمى'],['Mariam','مريم'],['Habiba','حبيبة'],['Nour','نور'],['Yasmin','ياسمين'],['Farida','فريدة'],['Malak','ملك'],['Jana','جنى'],['Rana','رنا'],['Aya','آية'],['Hana','هنا'],['Rawan','روان'],['Shahd','شهد'],['Menna','منة'],['Dina','دينا'],['Reem','ريم'],['Laila','ليلى'],['Nada','ندى']];
const FN_M: readonly Pair[] = [['Ahmed','أحمد'],['Omar','عمر'],['Youssef','يوسف'],['Mohamed','محمد'],['Karim','كريم'],['Ali','علي'],['Hassan','حسن'],['Ziad','زياد'],['Mahmoud','محمود'],['Khaled','خالد'],['Tarek','طارق'],['Amr','عمرو'],['Hamza','حمزة'],['Seif','سيف'],['Adham','أدهم'],['Marwan','مروان'],['Belal','بلال'],['Yassin','ياسين']];
const LN: readonly Pair[] = [['Hassan','حسن'],['Ibrahim','إبراهيم'],['Mahmoud','محمود'],['Abdelrahman','عبد الرحمن'],['Fathy','فتحي'],['Saeed','سعيد'],['Mansour','منصور'],['Gamal','جمال'],['Adel','عادل'],['Samir','سمير'],['Nabil','نبيل'],['Fawzy','فوزي'],['Ragab','رجب'],['Shaker','شاكر'],['Helmy','حلمي'],['Kamel','كامل'],['Zaki','زكي'],['Lotfy','لطفي'],['Osman','عثمان'],['Badawy','بدوي']];

export const FACULTY: Record<FacultyId, LText> = { med:L('Medicine','الطب'), pharm:L('Pharmacy','الصيدلة'), eng:L('Engineering','الهندسة'), dent:L('Dentistry','طب الأسنان'), com:L('Commerce','التجارة'), law:L('Law','الحقوق'), edu:L('Education','التربية'), cs:L('Computers & AI','الحاسبات والذكاء الاصطناعي'), nurs:L('Nursing','التمريض'), vet:L('Veterinary Medicine','الطب البيطري'), arts:L('Arts','الآداب'), tech:L('Industrial Technology','التكنولوجيا الصناعية') };
export const HOMETOWN: Record<HometownId, LText> = { fayoum:L('Fayoum','الفيوم'), minya:L('Minya','المنيا'), giza:L('Giza','الجيزة'), cairo:L('Cairo','القاهرة'), assiut:L('Assiut','أسيوط'), bns:L('Beni Suef (other towns)','بني سويف (مراكز تانية)'), sohag:L('Sohag','سوهاج') };

// Supported institutions (from the platform's existing data) + one marked as planned
export const UNIS: Uni[] = [
  { id:'bsu', name:BASE_UNIVERSITY.bsu, short:'BSU', campus:L('Main campus · Salah Salem St.','الحرم الرئيسي · شارع صلاح سالم'), status:'active', area:'bsu' },
  { id:'nahda', name:BASE_UNIVERSITY.nahda, short:'NUB', campus:L('New Beni Suef campus','حرم بني سويف الجديدة'), status:'active', area:'new-beni-suef' },
  { id:'bstu', name:L('Beni Suef Technological University','جامعة بني سويف التكنولوجية'), short:'BSTU', campus:L('East Nile campus','حرم شرق النيل'), status:'active', area:'east-nile' },
  { id:'bsnu', name:L('Beni Suef National University','جامعة بني سويف الأهلية'), short:'BSNU', campus:L('New Beni Suef','بني سويف الجديدة'), status:'planned', area:'new-beni-suef' },
];
/** The design extended the shared UNIVERSITY map in place; here it is a separate, extended copy. */
export const UNIVERSITY: Record<UniId, LText> & Record<string, LText> = { ...BASE_UNIVERSITY, bsu: BASE_UNIVERSITY.bsu, nahda: BASE_UNIVERSITY.nahda, bstu: UNIS[2].name, bsnu: UNIS[3].name };
export const CITIES: City[] = [ { id:'bns', name:L('Beni Suef City','مدينة بني سويف'), status:'active' }, { id:'nbs', name:L('New Beni Suef','بني سويف الجديدة'), status:'active' } ];
export const AREAS: AreaRef[] = [
  { id:'bsu', city:'bns', name:AREA.bsu, hoods:[L('Salah Salem','صلاح سالم'),L('El-Hamd','الحمد'),L('Campus Gate','بوابة الجامعة')], x:36, y:30 },
  { id:'downtown', city:'bns', name:AREA.downtown, hoods:[L('Saad Zaghloul','سعد زغلول'),L('El-Gomhoreya','الجمهورية'),L('Mokbel','مقبل')], x:22, y:54 },
  { id:'corniche', city:'bns', name:AREA.corniche, hoods:[L('Corniche North','الكورنيش البحري'),L('Corniche South','الكورنيش القبلي')], x:48, y:58 },
  { id:'east-nile', city:'bns', name:AREA['east-nile'], hoods:[L('East Nile district','حي شرق النيل'),L('Industrial zone','المنطقة الصناعية')], x:80, y:46 },
  { id:'new-beni-suef', city:'nbs', name:AREA['new-beni-suef'], hoods:[L('District 1','الحي الأول'),L('District 3','الحي الثالث'),L('Al-Rawda','الروضة')], x:84, y:16 },
];
export const PTYPE: Record<PropType, LText> = { full_apartment:L('Full apartment','شقة كاملة'), private_rooms:L('Private rooms','أوض فردي'), shared_rooms:L('Shared rooms','أوض مشتركة'), shared_beds:L('Shared beds','سراير مشتركة') };
export const PT_TONE: Record<PropType, string> = { full_apartment:'#183A37', private_rooms:'#C4532D', shared_rooms:'#E8A33D', shared_beds:'#B8A48C' };
const DESC: readonly Pair[] = [['Nile View','إطلالة النيل'],['Campus Gate','بوابة الجامعة'],['Al-Nahda','النهضة'],['Corniche','الكورنيش'],['Salah Salem','صلاح سالم'],['Palm Court','النخيل'],['Al-Safa','الصفا'],['Al-Rawda','الروضة'],['Saad Zaghloul','سعد زغلول'],['Garden','الجنينة'],['El-Hamd','الحمد'],['Al-Shohadaa','الشهداء'],['El-Gomhoreya','الجمهورية'],['Sunrise','الشروق'],['Olive','الزيتون'],['Al-Amal','الأمل']];
const TWORD: Record<PropType, readonly Pair[]> = { full_apartment:[['Flat','شقة'],['Apartment','شقة']], private_rooms:[['Studios','استوديوهات'],['Private Rooms','أوض']], shared_rooms:[['Residence','سكن'],['House','بيت']], shared_beds:[['Hostel','سكن'],['Beds','سراير']] };
export const PHOTOS: readonly ImgName[] = ['hero','twin','bunk','living','cooking','studio','keys','street','bath','room-green','kitchen','newcity','downtown','nile','campus'];
export const AMEN = Object.keys(FACILITY) as FacilityId[];

// admins (the founder is the signed-in user)
export const ROLES: Record<AdminRole, RoleDef> = {
  founder:{ label:L('Founder / Super Admin','المؤسس / سوبر أدمن'), tone:'accent' },
  ops:{ label:L('Operations Admin','أدمن العمليات'), tone:'info' },
  review:{ label:L('Property Review Admin','أدمن مراجعة العقارات'), tone:'success' },
  support:{ label:L('Customer Support Admin','أدمن خدمة العملاء'), tone:'warning' },
  finance:{ label:L('Finance Admin','أدمن الماليات'), tone:'neutral' },
};
export const SECTIONS: AdminSection[] = ['overview','analytics','users','owners','students','properties','requests','rentals','maintenance','reviews','complaints','payments','revenue','notifications','content','marketing','locations','admins','logs','files','settings'];

const TERMS: readonly (readonly [string, string])[] = [ ['2025-09-01','2026-06-30'], ['2025-10-01','2026-06-30'], ['2026-02-01','2026-06-30'], ['2026-07-01','2026-08-31'], ['2026-09-01','2027-06-30'], ['2026-10-01','2027-06-30'], ['2026-09-15','2027-01-31'], ['2026-12-01','2027-06-30'], ['2027-02-01','2027-06-30'] ];

export const MCAT: Record<MaintCategory, LText> = { plumbing:L('Plumbing','سباكة'), electrical:L('Electrical','كهربا'), internet:L('Internet','إنترنت'), appliance:L('Appliances','أجهزة'), furniture:L('Furniture','عفش'), cleaning:L('Cleaning','نضافة'), other:L('Other','أخرى') };
export const MTITLES: Record<MaintCategory, LText[]> = { plumbing:[L('Water heater not working','السخان مش شغال'),L('Kitchen tap leaking','حنفية المطبخ بتنقط'),L('Low water pressure','ضغط المية ضعيف')], electrical:[L('Socket sparks in bedroom','فيشة بتطلع شرار في الأوضة'),L('Corridor lights out','نور الطرقة مطفي')], internet:[L('Wi-Fi drops every evening','الواي فاي بيقطع كل ليلة'),L('Router not reaching Room 3','الراوتر مش واصل أوضة ٣')], appliance:[L('Fridge not cooling','التلاجة مش بتبرّد'),L('Washing machine leaking','الغسالة بتسرّب')], furniture:[L('Broken wardrobe door','باب الدولاب مكسور'),L('Desk chair broken','كرسي المكتب مكسور')], cleaning:[L('Stairs not cleaned for 2 weeks','السلم ما اتنضفش من أسبوعين')], other:[L('Front door lock stiff','كالون الباب الرئيسي ناشف')] };
const RTXT: readonly (readonly [number, LText])[] = [ [5,L('Clean, quiet and very close to campus. The owner answers fast.','نضيفة وهادية وقريبة جداً من الجامعة. المالك بيرد بسرعة.')], [4,L('Good value. Wi-Fi could be better in the evenings.','سعرها كويس. الواي فاي محتاج يتحسن بالليل.')], [5,L('Felt safe from day one — great for first-year students.','حسيت بأمان من أول يوم — ممتازة لطلاب سنة أولى.')], [3,L('Room is fine but the kitchen is small for four people.','الأوضة كويسة بس المطبخ صغير على ٤.')], [2,L('Hot water problems took weeks to fix.','مشكلة المية السخنة أخدت أسابيع عشان تتصلح.')], [4,L('Nice roommates and a helpful owner.','زمايل لطاف ومالك متعاون.')], [1,L('Photos were older than the real state of the flat.','الصور كانت أقدم من حالة الشقة الحقيقية.')], [5,L('Exactly as listed. Would rent again next year.','زي الإعلان بالظبط. هأجّر تاني السنة الجاية.')] ];
export const TCAT: Record<TicketCategory, LText> = { payment:L('Payment dispute','خلاف على دفع'), listing:L('Listing accuracy','دقة الإعلان'), behaviour:L('Owner / student conduct','سلوك مالك / طالب'), account:L('Account & login','الحساب والدخول'), bug:L('App problem','مشكلة في التطبيق'), safety:L('Safety concern','مشكلة أمان') };
const TSUBJ: Record<TicketCategory, LText[]> = { payment:[L('Owner didn’t record my November payment','المالك ما سجّلش دفعة نوفمبر'),L('Deposit not returned after move-out','التأمين ما رجعش بعد الخروج')], listing:[L('Room smaller than in the photos','الأوضة أصغر من الصور'),L('Listing says Wi-Fi included — it isn’t','الإعلان بيقول واي فاي ببلاش — مش صح')], behaviour:[L('Student repeatedly late with noise complaints','طالب عليه شكاوى دوشة متكررة'),L('Owner entering room without notice','المالك بيدخل الأوضة من غير ما يقول')], account:[L('Can’t verify my phone number','مش قادر أأكد رقم تليفوني'),L('Need to change my registered university','محتاج أغيّر الجامعة المسجلة')], bug:[L('Photos fail to upload on Android','الصور مش بترفع على أندرويد'),L('Arabic text cut off in requests','الكلام العربي مقطوع في الطلبات')], safety:[L('Broken main-door lock for a week','كالون الباب الرئيسي بايظ من أسبوع'),L('Gas smell in the kitchen','ريحة غاز في المطبخ')] };
// broadcast notifications (demo — no delivery service connected)
export const BC: readonly (readonly [LText, Exclude<Audience, 'selected'>, string])[] = [ [L('Welcome week: find a room near campus','أسبوع الترحيب: لاقي أوضة جنب الجامعة'),'students','2026-09-02'], [L('New owner guide: get approved faster','دليل الملاك الجديد: اتقبل أسرع'),'owners','2026-09-10'], [L('Second-term rooms are now listed','أوض الترم التاني نزلت'),'students','2026-11-20'], [L('Record November rent before Dec 5','سجّل إيجار نوفمبر قبل ٥ ديسمبر'),'owners','2026-11-25'], [L('Scheduled maintenance tonight 02:00–03:00','صيانة مجدولة الليلة ٢–٣ الفجر'),'all','2026-10-14'], [L('Rate your accommodation','قيّم سكنك'),'students','2026-06-20'], [L('Exam season quiet hours reminder','تذكير بمواعيد الهدوء في الامتحانات'),'students','2026-12-20'], [L('Updated terms of use','تحديث شروط الاستخدام'),'all','2026-08-01'] ];
// admin activity log actions: [key, label, result]
export const LOGA: readonly (readonly [string, LText, LogResult])[] = [ ['approve_property',L('Approved property','وافق على عقار'),'success'], ['reject_property',L('Rejected property','رفض عقار'),'success'], ['verify_owner',L('Verified owner','وثّق مالك'),'success'], ['update_ticket',L('Updated ticket','حدّث تذكرة'),'success'], ['send_broadcast',L('Sent notification','بعت إشعار'),'success'], ['export_report',L('Exported report','صدّر تقرير'),'success'], ['login',L('Signed in','سجّل دخول'),'success'], ['login_failed',L('Failed sign-in attempt','محاولة دخول فاشلة'),'failed'], ['mark_collected',L('Marked commission collected','سجّل تحصيل عمولة'),'success'], ['hide_review',L('Hid review','خبّى تقييم'),'success'], ['update_content',L('Updated content','عدّل محتوى'),'success'] ];

/** Default platform settings (the design's global SETTINGS); each DB gets its own copy as `db.settings`. */
export const makeSettings = (): Settings => ({ commission:{ model:'first_month_pct', rate:0.5, dueDays:14 }, currency:'EGP', languages:{ en:true, ar:true }, defaultLang:'ar', platformName:'MAKANZA', supportHours:L('Sat–Thu · 9:00–21:00','السبت–الخميس · ٩ص–٩م'),
  notif:{ newProperty:true, ownerVerification:true, complaintEscalated:true, commissionOverdue:true, dailyDigest:false }, security:{ admin2fa:true, sessionHours:12, ipAllow:false } });

/** Photo of a property: the design's `IMG[p.photos[0]] || IMG.hero`. */
export const pimg = (p?: Pick<Property, 'photos'> | null) => imgSrc(p?.photos?.[0] ?? 'hero');

/* ---------- generation ---------- */
export function createAdminDB(): AdminDB {
  // seeded RNG (mulberry32) — reset on every call so the data is identical to the prototype's
  let _s = 20261128;
  const rnd = () => { _s |= 0; _s = _s + 0x6D2B79F5 | 0; let t = Math.imul(_s ^ _s >>> 15, 1 | _s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = <const T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  const wpick = <const T>(pairs: readonly (readonly [T, number])[]): T => { const t = pairs.reduce((s, p) => s + p[1], 0); let r = rnd() * t; for (const [v, w] of pairs){ if ((r -= w) < 0) return v; } return pairs[0][0]; };
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const between = (a: string, b: string) => addD(a, Math.floor(rnd() * Math.max(1, diffD(a, b))));
  const stamp = (d: string) => `${d}T${pad(ri(8, 22))}:${pad(ri(0, 59))}:00`;
  const seasonalDate = (from: string, to: string) => { for (let i = 0; i < 40; i++){ const d = between(from, to); const growth = 0.55 + 0.9 * diffD(from, d) / Math.max(1, diffD(from, to)); if (rnd() * 3.4 < SEASON[d.slice(5,7)] * growth) return d; } return between(from, to); };
  const mask = () => `+20 1${pick(['0','1','2','5'])}• ••• ${ri(1000,9999)}`;
  const mkName = (g: 'f' | 'm') => { const f = pick(g === 'f' ? FN_F : FN_M), l = pick(LN); return { name: L(`${f[0]} ${l[0]}`, `${f[1]} ${l[1]}`), initials: f[0][0] + l[0][0] }; };

  const SETTINGS = makeSettings();
  const DB: AdminDB = { students:[], owners:[], admins:[], properties:[], rooms:[], beds:[], requests:[], rentals:[], rentPayments:[], commissions:[], maintenance:[], reviews:[], tickets:[], broadcasts:[], logs:[], flags:[], reports:[], content:[], faqs:[], campaigns:[], activity:[], inbox:[],
    perms:{}, settings:SETTINGS,
    unis: UNIS.map(u => ({ ...u })), cities: CITIES.map(c => ({ ...c })), areas: AREAS.map(a => ({ ...a, hoods:[...a.hoods] })) };

  DB.admins = [
    { id:'adm-1', name:L('Mostafa J.','مصطفى ج.'), initials:'MJ', role:'founder', status:'active', last:'2026-11-28T11:24:00', since:'2025-06-01', twofa:true },
    { id:'adm-2', name:L('Nadine Fawzy','نادين فوزي'), initials:'NF', role:'ops', status:'active', last:'2026-11-28T10:02:00', since:'2025-08-10', twofa:true },
    { id:'adm-3', name:L('Karim Adel','كريم عادل'), initials:'KA', role:'review', status:'active', last:'2026-11-28T09:41:00', since:'2025-09-01', twofa:true },
    { id:'adm-4', name:L('Rana Samir','رنا سمير'), initials:'RS', role:'support', status:'active', last:'2026-11-27T21:15:00', since:'2025-10-15', twofa:false },
    { id:'adm-5', name:L('Omar Lotfy','عمر لطفي'), initials:'OL', role:'support', status:'active', last:'2026-11-26T16:30:00', since:'2026-02-01', twofa:true },
    { id:'adm-6', name:L('Heba Kamel','هبة كامل'), initials:'HK', role:'finance', status:'suspended', last:'2026-10-02T12:00:00', since:'2026-01-12', twofa:true },
  ];

  for (let i = 1; i <= 46; i++){
    const g = rnd() < .8 ? 'm' : 'f', n = mkName(g), reg = seasonalDate(START, addD(TODAY, -2));
    const status: Owner['status'] = i > 40 ? (i % 3 === 0 ? 'rejected' : 'pending') : (i === 17 || i === 33 ? 'suspended' : 'verified');
    const verifiedAt = status === 'verified' || status === 'suspended' ? addD(reg, ri(1, 6)) : null;
    DB.owners.push({ id:`own-${pad(i,3)}`, ...n, type: wpick([['individual',7],['company',2],['agent',1]]), phone:mask(), registeredAt:reg, status, verifiedAt,
      docs: status === 'pending' ? wpick([['complete',2],['missing_id',1]]) : 'complete', reported: i === 33, lastActive:'' });
  }
  DB.owners.filter(o=>o.status==='pending').forEach(o => o.registeredAt = between('2026-11-12', '2026-11-27'));

  let propN = 0;
  DB.owners.forEach(o => {
    const count = o.status === 'pending' ? (rnd() < .5 ? 1 : 0) : o.status === 'rejected' ? 0 : wpick([[1,4],[2,3],[3,2],[4,1]]);
    for (let k = 0; k < count; k++){
      propN++;
      const type = wpick([['full_apartment',3],['private_rooms',3],['shared_rooms',3],['shared_beds',2]]);
      const area = wpick([['bsu',5],['downtown',3],['corniche',2],['east-nile',2],['new-beni-suef',3]]);
      const uni: UniId = area === 'new-beni-suef' ? (rnd() < .7 ? 'nahda' : 'bsu') : area === 'east-nile' ? (rnd() < .6 ? 'bstu' : 'bsu') : 'bsu';
      const d = pick(DESC), tw = pick(TWORD[type]), gender = type === 'full_apartment' ? 'any' : rnd() < .55 ? 'female' : 'male';
      const created = o.status === 'pending' ? addD(o.registeredAt, 1) : addD(o.verifiedAt || o.registeredAt, ri(1, 40));
      let status: Property['status'] = o.status === 'pending' ? 'pending' : wpick([['published',16],['pending',2],['rejected',1],['suspended',1]]);
      if (o.status === 'suspended') status = 'suspended';
      const createdAt = status === 'pending' ? between('2026-11-14', '2026-11-27') : created > TODAY ? addD(TODAY, -ri(5, 30)) : created;
      const id = `prop-${pad(propN,3)}`;
      const nRooms = type === 'full_apartment' ? ri(2, 3) : type === 'private_rooms' ? ri(3, 6) : ri(2, 4);
      // all four prices are drawn (object literal in the design), then one is used
      const bases: Record<PropType, number> = { full_apartment: ri(55, 90) * 100, private_rooms: ri(28, 45) * 100, shared_rooms: ri(17, 26) * 100, shared_beds: ri(11, 17) * 100 };
      const base = bases[type];
      const p: Property = { id, ownerId:o.id, name:L(`${d[0]} ${tw[0]}`, `${tw[1]} ${d[1]}`), type, area, university:uni, gender, status, createdAt,
        photos:[pick(PHOTOS), pick(PHOTOS), pick(PHOTOS)], amenities: AMEN.filter(() => rnd() < .55), price: base,
        pricing: type === 'full_apartment' ? 'per_property' : type === 'private_rooms' ? 'per_room' : 'per_bed',
        reviewNote: status === 'rejected' ? pick([L('Photos don’t match the address on the map.','الصور مش مطابقة للعنوان على الخريطة.'),L('Missing ownership / authorization document.','ناقص مستند الملكية أو التفويض.')]) : status === 'suspended' ? L('Suspended after repeated complaints — under investigation.','موقوف بعد شكاوى متكررة — تحت التحقيق.') : null,
        checklist: status === 'pending' ? { photos: rnd() < .8, docs: rnd() < .6, location: rnd() < .9, pricing: true } : null };
      DB.properties.push(p);
      for (let r = 1; r <= nRooms; r++){
        const rid = `${id}-r${r}`, nb = type === 'full_apartment' || type === 'private_rooms' ? 1 : type === 'shared_rooms' ? 2 : ri(2, 4);
        DB.rooms.push({ id:rid, propertyId:id, name:L(`Room ${r}`, `أوضة ${r}`), kind: type === 'private_rooms' || type === 'full_apartment' ? 'private' : 'shared', beds:nb });
        for (let b = 1; b <= nb; b++) DB.beds.push({ id:`${rid}-b${b}`, roomId:rid, propertyId:id, label:`${r}-${String.fromCharCode(64 + b)}`, status:'available' });
      }
    }
  });

  const FAC_KEYS = (Object.keys(FACULTY) as FacultyId[]).filter(k => k !== 'tech');
  for (let i = 1; i <= 318; i++){
    const g = rnd() < .58 ? 'f' : 'm', n = mkName(g), reg = seasonalDate(START, TODAY);
    const uni = wpick([['bsu',7],['nahda',2],['bstu',1.2]]);
    const s: Student = { id:`stu-${pad(i,3)}`, ...n, gender:g, university:uni, faculty: pick<FacultyId>(uni === 'bstu' ? ['tech','eng','cs'] : uni === 'nahda' ? ['med','pharm','dent','eng','cs'] : FAC_KEYS),
      year: ri(1, 5), hometown: wpick([['fayoum',3],['minya',3],['giza',1],['cairo',1],['assiut',1],['bns',2],['sohag',1]]), phone:mask(), registeredAt:reg,
      status: wpick([['active',30],['inactive',2],['suspended',.6]]), lastActive: stamp(between(reg > '2026-10-01' ? reg : '2026-10-01', TODAY)) };
    DB.students.push(s);
  }
  DB.students.sort((a, b) => a.registeredAt.localeCompare(b.registeredAt)).forEach((s, i) => s.id = `stu-${pad(i+1,3)}`);
  DB.owners.forEach(o => o.lastActive = stamp(between('2026-10-15', TODAY)));

  // requests → (some) rental records → rent payments + commission records
  const pubProps = DB.properties.filter(p => p.status === 'published' || p.status === 'suspended');
  const p_ = (id: string) => DB.properties.find(p => p.id === id) as Property;
  type UnitRef = { roomId: string | null; bedId: string | null };
  const propUnits = (pid: string): UnitRef[] => p_(pid).type === 'full_apartment' ? [{ roomId:null, bedId:null }] : DB.beds.filter(b => b.propertyId === pid).map(b => ({ roomId:b.roomId, bedId: p_(pid).type === 'private_rooms' ? null : b.id }));
  const unitFree = (pid: string, u: UnitRef, s: string, e: string) => !DB.rentals.some(r => r.propertyId === pid && r.status !== 'cancelled' && (r.bedId || r.roomId || 'whole') === (u.bedId || u.roomId || 'whole') && !(r.end < s || r.start > e));
  const NOTES = [L('I’d like to see the room this week.','عايز أشوف الأوضة الأسبوع ده.'),L('Is the price negotiable for the full year?','السعر قابل للتفاوض لو سنة كاملة؟'),L('I’m a first-year student, moving in October.','أنا سنة أولى، هنقل في أكتوبر.'),L('Can my sister and I share a room?','ينفع أنا وأختي نبقى في أوضة واحدة؟'),L('Is Wi-Fi included in the rent?','الواي فاي داخل في الإيجار؟')];
  let reqN = 0, rentN = 0;
  DB.students.forEach(s => {
    const n = s.registeredAt > '2026-11-20' ? ri(0, 1) : wpick([[0,2],[1,4],[2,4],[3,2],[4,1]]);
    for (let k = 0; k < n; k++){
      const p = pick(pubProps.filter(pp => pp.createdAt <= TODAY)), kind = rnd() < .52 ? 'viewing' : 'booking';
      const from = s.registeredAt > p.createdAt ? s.registeredAt : p.createdAt, at = stamp(diffD(from, TODAY) > 20 ? seasonalDate(from, addD(from, Math.min(diffD(from, TODAY), 120))) : between(from, TODAY));
      const age = diffD(at.slice(0,10), TODAY);
      const status: Request['status'] = age < 4 ? wpick([['new',3],['under_review',1]]) : age < 12 ? wpick([['new',1],['under_review',2],['accepted',3],['rejected',1],['cancelled',1]]) : wpick([['accepted',5],['rejected',2],['cancelled',2],['expired',1]]);
      reqN++;
      const r: Request = { id:`req-${pad(reqN,4)}`, kind, studentId:s.id, propertyId:p.id, ownerId:p.ownerId, at, status, viewingDate: kind === 'viewing' ? addD(at.slice(0,10), ri(1, 5)) : null,
        note: pick(NOTES), adminNotes:[] };
      DB.requests.push(r);
      // only some accepted booking requests became an actual rental record
      let next: Request | undefined;
      if (kind === 'viewing' && status === 'accepted' && rnd() < .55){ const b: Request = { ...r, id:`req-${pad(++reqN,4)}`, kind:'booking', viewingDate:null, at: stamp(addD(at.slice(0,10), ri(1, 3)) > TODAY ? at.slice(0,10) : addD(at.slice(0,10), ri(1, 3))), status: diffD(at.slice(0,10), TODAY) < 6 ? 'under_review' : 'accepted', adminNotes:[] }; DB.requests.push(b); next = b; }
      const bk = kind === 'booking' ? r : next;
      if (bk && bk.status === 'accepted' && rnd() < .85){
        const ad = bk.at.slice(0,10), term = TERMS.filter(t => t[1] > ad && diffD(ad, t[0]) < 100 && diffD(ad, t[0]) > -35).sort((a,b)=>a[0].localeCompare(b[0]));
        let ts: string, te: string; if (term.length) [ts, te] = rnd() < .75 ? term[0] : pick(term); else { ts = addM(ad.slice(0,8) + '01', 1); te = addD(addM(ts, ri(3, 6)), -1); }
        if (DB.rentals.some(x => x.studentId === s.id && x.status !== 'cancelled' && !(x.end < ts || x.start > te))) continue;
        const units = propUnits(p.id).filter(u => unitFree(p.id, u, ts, te));
        if (!units.length) continue;
        const u = pick(units), recorded = ad < ts ? between(ad, ts > TODAY ? TODAY : ts) : addD(ad, ri(1, 4));
        if (recorded > TODAY) continue;
        const rent = p.type === 'full_apartment' ? p.price : p.price + ri(-2, 3) * 100;
        let rs: Rental['status'] = te < TODAY ? 'completed' : ts > TODAY ? 'upcoming' : 'active';
        if (rnd() < .06) rs = 'cancelled';
        rentN++;
        DB.rentals.push({ id:`rent-${pad(rentN,4)}`, ref:`MKZ-R-${1000+rentN}`, studentId:s.id, ownerId:p.ownerId, propertyId:p.id, roomId:u.roomId, bedId:u.bedId, start:ts, end:te, rent, deposit:rent, status:rs, recordedAt:recorded, requestId:bk.id,
          cancelReason: rs === 'cancelled' ? pick([L('Student withdrew before move-in.','الطالب انسحب قبل الاستلام.'),L('Owner and student agreed to end early.','المالك والطالب اتفقوا ينهوا بدري.')]) : null });
      }
    }
  });
  // a pending confirmation = accepted booking with no rental record yet
  DB.requests.filter(r => r.kind === 'booking' && r.status === 'accepted' && !DB.rentals.some(x => x.requestId === r.id) && diffD(r.at.slice(0,10), TODAY) > 30).forEach(r => { if (rnd() < .7) r.status = 'expired'; });

  // bed occupancy reflects active rentals
  DB.rentals.filter(r => r.status === 'active').forEach(r => { DB.beds.filter(b => r.bedId ? b.id === r.bedId : r.roomId ? b.roomId === r.roomId : b.propertyId === r.propertyId).forEach(b => b.status = 'occupied'); });
  DB.rentals.filter(r => r.status === 'upcoming').forEach(r => { DB.beds.filter(b => r.bedId ? b.id === r.bedId : r.roomId ? b.roomId === r.roomId : b.propertyId === r.propertyId).forEach(b => { if (b.status === 'available') b.status = 'reserved'; }); });

  // Student → owner rent records (recorded by owners; NOT MAKANZA money)
  let payN = 0;
  DB.rentals.filter(r => r.status !== 'cancelled' || r.start < TODAY).forEach(r => {
    const last = r.status === 'cancelled' ? addM(r.start, 1) : r.end < TODAY ? r.end : TODAY;
    for (let m = r.start; m <= last; m = addM(m.slice(0,8) + '01', 1)){
      const due = m.slice(0,8) + '01' < r.start ? r.start : m.slice(0,8) + '01', age = diffD(due, TODAY);
      const status = age > 20 ? wpick([['paid',30],['partially_paid',.6],['overdue',.5]]) : age >= 0 ? wpick([['paid',6],['partially_paid',1.2],['pending',1.4],['overdue',.6]]) : 'pending';
      if (age < 0) continue;
      const paid = status === 'paid' ? r.rent : status === 'partially_paid' ? Math.round(r.rent * pick([.5,.6,.7]) / 100) * 100 : 0;
      payN++;
      DB.rentPayments.push({ id:`pay-${pad(payN,5)}`, ref:`MKZ-P-${10000+payN}`, rentalId:r.id, studentId:r.studentId, ownerId:r.ownerId, propertyId:r.propertyId, period:due.slice(0,7), due, amountDue:r.rent, amountPaid:paid,
        paidAt: paid ? addD(due, ri(0, 6)) : null, method: paid ? wpick([['instapay',4],['cash',3],['vodafone_cash',2],['bank_transfer',1]]) : null, status });
    }
  });
  DB.rentPayments.forEach(p => { if (p.paidAt && p.paidAt > TODAY) p.paidAt = TODAY; });

  // MAKANZA commission records — one per qualifying rental record (demo model, see settings.commission)
  let comN = 0;
  DB.rentals.forEach(r => {
    comN++;
    const amount = Math.round(r.rent * SETTINGS.commission.rate), due = addD(r.recordedAt, SETTINGS.commission.dueDays);
    let status: 'collected' | 'pending' | 'overdue' | 'void', collectedAt: string | null = null;
    if (r.status === 'cancelled' && r.start > r.recordedAt && rnd() < .7) status = 'void';
    else if (diffD(due, TODAY) > 25) { status = rnd() < .93 ? 'collected' : 'overdue'; }
    else if (diffD(due, TODAY) > 0) { status = wpick([['collected',3],['overdue',1.4]]); }
    else status = rnd() < .35 ? 'collected' : 'pending';
    if (status === 'collected') { collectedAt = addD(r.recordedAt, ri(2, SETTINGS.commission.dueDays + 6)); if (collectedAt > TODAY) collectedAt = TODAY; }
    DB.commissions.push({ id:`com-${pad(comN,4)}`, ref:`MKZ-C-${5000+comN}`, rentalId:r.id, ownerId:r.ownerId, propertyId:r.propertyId, base:r.rent, rate:SETTINGS.commission.rate, amount, accruedAt:r.recordedAt, due, status, collectedAt,
      method: status === 'collected' ? wpick([['instapay',3],['bank_transfer',2],['cash',1]]) : null });
  });

  // maintenance
  DB.rentals.filter(r => r.status === 'active' || r.status === 'completed').forEach(r => {
    const n = r.status === 'active' ? wpick([[0,3],[1,3],[2,1]]) : wpick([[0,5],[1,2]]);
    for (let k = 0; k < n; k++){
      const cat = wpick([['plumbing',3],['electrical',2],['internet',3],['appliance',2],['furniture',1],['cleaning',1],['other',1]]);
      const at = stamp(between(r.start, r.end < TODAY ? r.end : TODAY)), age = diffD(at.slice(0,10), TODAY);
      const status = r.status === 'completed' ? 'resolved' : age < 3 ? 'new' : age < 14 ? wpick([['new',1],['in_progress',3],['resolved',2]]) : wpick([['resolved',6],['in_progress',1],['rejected',.4]]);
      const priority = cat === 'electrical' ? wpick([['urgent',2],['high',2]]) : wpick([['low',2],['medium',4],['high',2],['urgent',.5]]);
      DB.maintenance.push({ id:`mnt-${pad(DB.maintenance.length+1,4)}`, rentalId:r.id, studentId:r.studentId, ownerId:r.ownerId, propertyId:r.propertyId, category:cat, title:pick(MTITLES[cat]), at, priority, status,
        escalated: status !== 'resolved' && status !== 'rejected' && (priority === 'urgent' || age > 10) && rnd() < .7, resolvedAt: status === 'resolved' ? addD(at.slice(0,10), ri(1, 9)) : null });
    }
  });
  DB.maintenance.forEach(m => { if (m.resolvedAt && m.resolvedAt > TODAY) m.resolvedAt = TODAY; });

  // reviews (only students with a rental record can review)
  DB.rentals.filter(r => r.status === 'completed' || (r.status === 'active' && diffD(r.start, TODAY) > 30)).forEach(r => {
    if (rnd() > .62) return;
    const [rating, text] = wpick(RTXT.map(t => [t, t[0] >= 4 ? 3 : t[0] === 3 ? 1.4 : .7] as const));
    const at = stamp(between(addD(r.start, 25), r.end < TODAY ? r.end : TODAY));
    DB.reviews.push({ id:`rev-${pad(DB.reviews.length+1,4)}`, rentalId:r.id, studentId:r.studentId, ownerId:r.ownerId, propertyId:r.propertyId, rating, text, at,
      status: diffD(at.slice(0,10), TODAY) < 4 ? 'pending' : rating <= 1 && rnd() < .7 ? 'reported' : wpick([['published',12],['hidden',.5]]), reportReason: null });
  });
  DB.reviews.filter(r => r.status === 'reported').forEach(r => r.reportReason = pick([L('Owner says the review contains false claims.','المالك بيقول إن التقييم فيه كلام مش حقيقي.'),L('Contains a phone number.','فيه رقم تليفون.')]));

  // support tickets
  for (let i = 1; i <= 48; i++){
    const cat = wpick([['payment',3],['listing',2],['behaviour',1.5],['account',2],['bug',1.5],['safety',.8]]), byStudent = cat === 'behaviour' ? rnd() < .5 : rnd() < .75;
    const at = stamp(between('2026-06-01', TODAY)), age = diffD(at.slice(0,10), TODAY), rental = pick(DB.rentals);
    const status = age < 3 ? 'open' : age < 15 ? wpick([['open',1],['in_progress',3],['escalated',1],['resolved',2]]) : wpick([['resolved',8],['escalated',.6],['in_progress',.6]]);
    DB.tickets.push({ id:`tkt-${pad(i,4)}`, ref:`MKZ-T-${700+i}`, category:cat, subject:pick(TSUBJ[cat]), byType: byStudent ? 'student' : 'owner', userId: byStudent ? rental.studentId : rental.ownerId, propertyId: cat === 'account' || cat === 'bug' ? null : rental.propertyId,
      priority: cat === 'safety' ? 'urgent' : wpick([['low',2],['medium',4],['high',2]]), status, at, assignee: pick(['adm-4','adm-5','adm-2']),
      notes: status !== 'open' ? [{ by:'adm-4', at: stamp(addD(at.slice(0,10), 1) > TODAY ? TODAY : addD(at.slice(0,10), 1)), text:L('Contacted both sides; waiting for documents.','اتواصلنا مع الطرفين ومستنيين المستندات.') }] : [] });
  }

  // broadcast notifications (demo — no delivery service connected)
  DB.broadcasts = BC.map(([t, aud, d], i) => ({ id:`bc-${pad(i+1,3)}`, title:t, body:L('Demo message body.','نص رسالة تجريبي.'), audience:aud, channel: pick(['in_app','in_app','sms']), at: stamp(d), by: pick(['adm-1','adm-2']),
    status: d > TODAY ? 'scheduled' as const : 'sent' as const, recipients: aud === 'students' ? 180 + i * 7 : aud === 'owners' ? 34 + i : 220 + i * 9, readRate: d > TODAY ? null : .42 + rnd() * .4 })).sort((a,b)=>b.at.localeCompare(a.at));

  // trust & safety
  DB.flags = [
    { id:'flg-1', kind:'dup_phone', title:L('Two student accounts share one phone number','حسابين طلاب على نفس رقم التليفون'), ref:'stu-041', severity:'high', at:'2026-11-27T19:10:00', status:'open' },
    { id:'flg-2', kind:'dup_photos', title:L('Listing photos reused from another property','صور إعلان متكررة من عقار تاني'), ref:'prop-'+pad(Math.min(propN,12),3), severity:'medium', at:'2026-11-26T13:00:00', status:'open' },
    { id:'flg-3', kind:'price', title:L('Price 3× above area average','السعر ٣ أضعاف متوسط المنطقة'), ref:'prop-'+pad(Math.min(propN,27),3), severity:'low', at:'2026-11-24T10:20:00', status:'open' },
    { id:'flg-4', kind:'cancel', title:L('Owner cancelled 5 accepted requests in 7 days','مالك لغى ٥ طلبات مقبولة في ٧ أيام'), ref:'own-033', severity:'high', at:'2026-11-22T17:45:00', status:'open' },
  ];
  DB.reports = [
    { id:'rpt-1', target:'stu-077', by:'own-008', reason:L('Damaged furniture and refused to pay','كسّر عفش ورفض يدفع'), at:'2026-11-25T15:00:00', status:'open' },
    { id:'rpt-2', target:'stu-150', by:'own-021', reason:L('Hosting non-residents overnight','بيبيّت ناس من بره السكن'), at:'2026-11-21T09:30:00', status:'open' },
    { id:'rpt-3', target:'own-033', by:'stu-112', reason:L('Asked for payment outside the agreed amount','طلب فلوس زيادة عن المتفق عليه'), at:'2026-11-18T12:10:00', status:'open' },
  ];

  // content & marketing
  DB.content = [
    { id:'home', title:L('Homepage hero','واجهة الصفحة الرئيسية'), kind:'section', status:'published', updated:'2026-11-02', by:'adm-1', body:L('Find your student home in Beni Suef.','لاقي سكنك الجامعي في بني سويف.') },
    { id:'banner-1', title:L('Banner · Second-term rooms','بانر · أوض الترم التاني'), kind:'banner', status:'published', updated:'2026-11-19', by:'adm-2', body:L('Rooms for February are now open.','أوض فبراير متاحة دلوقتي.') },
    { id:'banner-2', title:L('Banner · Owner sign-up','بانر · تسجيل الملاك'), kind:'banner', status:'draft', updated:'2026-11-24', by:'adm-2', body:L('List your property for free.','اعرض عقارك ببلاش.') },
    { id:'about', title:L('About MAKANZA','عن مكانزا'), kind:'page', status:'published', updated:'2026-08-01', by:'adm-1', body:L('MAKANZA connects students with verified accommodation.','مكانزا بتوصّل الطلاب بسكن موثّق.') },
    { id:'terms', title:L('Terms & conditions','الشروط والأحكام'), kind:'page', status:'published', updated:'2026-08-01', by:'adm-1', body:L('Legal text (to be reviewed by counsel).','نص قانوني (محتاج مراجعة محامي).') },
    { id:'privacy', title:L('Privacy policy','سياسة الخصوصية'), kind:'page', status:'published', updated:'2026-08-01', by:'adm-1', body:L('Privacy text (to be reviewed by counsel).','نص الخصوصية (محتاج مراجعة محامي).') },
    { id:'safety', title:L('Safety tips for students','نصايح أمان للطلاب'), kind:'page', status:'draft', updated:'2026-11-10', by:'adm-4', body:L('Never pay before viewing.','متدفعش قبل ما تعاين.') },
  ];
  const FAQ_SRC: readonly (readonly [LText, Audience])[] = [ [L('Is MAKANZA free for students?','مكانزا ببلاش للطلاب؟'),'students'], [L('How are properties verified?','العقارات بتتوثق إزاي؟'),'all'], [L('Does a booking request mean I have the room?','طلب الحجز معناه إن الأوضة بقت ليا؟'),'students'], [L('How do I list my property?','أعرض عقاري إزاي؟'),'owners'], [L('Who records rent payments?','مين بيسجّل الإيجار؟'),'all'], [L('Can I cancel a request?','أقدر ألغي طلب؟'),'students'] ];
  DB.faqs = FAQ_SRC.map(([q, aud], i) => ({ id:`faq-${i+1}`, q, aud, status: i === 5 ? 'draft' : 'published', order:i+1 }));
  DB.campaigns = [
    { id:'cmp-1', name:L('Back to campus 2026','رجوع الجامعة ٢٠٢٦'), channel:L('Facebook + campus flyers','فيسبوك + فلايرز في الجامعة'), start:'2026-08-15', end:'2026-10-15', status:'ended', audience:'students', tracked:true, reach:41200, clicks:3880, signups:96 },
    { id:'cmp-2', name:L('Owner onboarding drive','حملة ضم الملاك'), channel:L('Field visits','زيارات ميدانية'), start:'2026-07-01', end:'2026-09-30', status:'ended', audience:'owners', tracked:true, reach:null, clicks:null, signups:21 },
    { id:'cmp-3', name:L('Second term — rooms for February','الترم التاني — أوض فبراير'), channel:L('Instagram + TikTok','إنستجرام + تيك توك'), start:'2026-11-18', end:'2027-01-31', status:'running', audience:'students', tracked:true, reach:12650, clicks:910, signups:18 },
    { id:'cmp-4', name:L('Refer a roommate','رشّح زميل سكن'), channel:L('In-app banner','بانر جوه التطبيق'), start:'2027-01-05', end:'2027-02-28', status:'draft', audience:'students', tracked:false },
  ];

  // admin activity log (sample history; new actions are prepended live via logAdmin)
  const activeAdmins = () => DB.admins.filter(a => a.status === 'active');
  for (let i = 0; i < 70; i++){
    const [k, label, res] = wpick(LOGA.map(a => [a, a[0] === 'login_failed' ? .3 : 1] as const)), adm = pick(activeAdmins());
    const target = k.includes('property') ? pick(DB.properties).id : k === 'verify_owner' ? pick(DB.owners).id : k === 'update_ticket' ? pick(DB.tickets).ref : k === 'mark_collected' ? pick(DB.commissions).ref : k === 'hide_review' ? pick(DB.reviews).id : k === 'send_broadcast' ? pick(DB.broadcasts).id : k === 'update_content' ? pick(DB.content).id : '—';
    DB.logs.push({ id:`log-${pad(i+1,4)}`, adminId:adm.id, action:k, label, target, at: stamp(between('2026-10-20', TODAY)), result:res, ip:`41.${ri(32,46)}.${ri(1,254)}.${ri(1,254)}` });
  }
  DB.logs.sort((a, b) => b.at.localeCompare(a.at)).filter(l => l.at > `${TODAY}T11:30:00`).forEach(l => l.at = `${TODAY}T0${ri(7,9)}:${pad(ri(0,59))}:00`);
  DB.logs.sort((a, b) => b.at.localeCompare(a.at));

  // notifications for the founder (header bell)
  DB.inbox = [
    { id:'in-1', icon:'building', text:L('3 properties waiting for approval more than 48h','٣ عقارات مستنية موافقة أكتر من ٤٨ ساعة'), at:'2026-11-28T09:00:00', link:'properties', read:false },
    { id:'in-2', icon:'alertOct', text:L('Safety ticket escalated: gas smell reported','تذكرة أمان اتصعّدت: ريحة غاز'), at:'2026-11-28T08:12:00', link:'complaints', read:false },
    { id:'in-3', icon:'coins', text:L('Commissions overdue need follow-up','عمولات متأخرة محتاجة متابعة'), at:'2026-11-27T18:00:00', link:'revenue', read:false },
    { id:'in-4', icon:'userCheck', text:L('New owner applications to verify','طلبات ملاك جديدة محتاجة توثيق'), at:'2026-11-27T12:30:00', link:'owners', read:true },
    { id:'in-5', icon:'shield', text:L('Suspicious activity: shared phone number','نشاط مشبوه: رقم تليفون مشترك'), at:'2026-11-27T19:10:00', link:'overview', read:false },
  ];

  // role → sections it may open (Founder always has everything; editable in Admins & Permissions) — from a-shell.js
  DB.perms = {
    ops:['overview','analytics','users','owners','students','properties','requests','rentals','maintenance','complaints','notifications','locations'],
    review:['overview','properties','owners','reviews','reports','locations','content'],
    support:['overview','users','students','owners','requests','maintenance','reviews','complaints','notifications'],
    finance:['overview','analytics','rentals','payments','revenue','owners','logs'],
  };

  return DB;
}
