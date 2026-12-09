import { L, type LText } from './i18n';
import type { IconName } from '@/components/Icon';

export type AreaId = 'bsu' | 'nahda' | 'downtown' | 'corniche';
export type UniId = 'bsu' | 'nahda';
export type TypeId = 'private' | 'shared' | 'bed' | 'apartment';
export type AmenityId = 'wifi' | 'ac' | 'kitchen' | 'washer' | 'desk' | 'wardrobe' | 'balcony' | 'security' | 'elevator' | 'heater' | 'fridge' | 'cleaning';
export type ImgName = 'hero' | 'room-green' | 'kitchen' | 'bath' | 'living' | 'twin' | 'downtown' | 'bunk' | 'cooking' | 'studio' | 'newcity' | 'campus' | 'nile' | 'keys' | 'street';

export interface Area { name: LText; short: LText; img: ImgName; x: number; y: number }
export interface PropType { icon: IconName; name: LText; plural: LText; desc: LText }
export interface Owner { name: LText; verified: boolean; since: number; reply: LText; listings: number }
export interface Bed { n: number; av: boolean }
export interface Unit { id: string; kind: 'room' | 'apartment'; type: TypeId; price: number; status: 'available' | 'occupied'; name: LText; note: LText; beds?: Bed[] }
export interface Listing {
  /** Public id: the backend listing slug (sample data: p1…p9). */
  id: string; type: TypeId; area: AreaId; uni: UniId; walk: number; mode: 'walk' | 'bus'; price: number;
  furnished: 'full' | 'partial' | 'none'; bills: boolean; verified: boolean; isNew: boolean; gender: 'female' | 'male' | 'any';
  /** Bundled photo names or absolute image URLs from the API. */
  owner: string; added: string; avail: string; imgs: string[]; title: LText; desc: LText; amen: AmenityId[]; units: Unit[];
  /** free rooms/beds, derived */
  spaces: number;
  /** sample "requests this week", derived */
  req: number;
  /* ---- set when the listing comes from the Laravel API ---- */
  /** numeric `rental_listings.id` (favorites, bookings, conversations) */
  apiId?: number;
  /** real location name (replaces the fixed AREAS label) */
  areaLabel?: LText;
  /** Backend location id of the property (API listings). */
  locationId?: number;
  /** owner summary from the API (replaces OWNERS[owner]) */
  ownerData?: Owner;
  /** every amenity from the API, including ones without a local icon */
  amenNames?: LText[];
  rating?: { average: number | null; count: number };
  featured?: boolean;
  currency?: string;
  deposit?: number;
  nearby?: { name: string; category: string; minutes: number | null; meters: number | null }[];
}
export interface Testimonial { name: LText; meta: LText; rating: number; text: LText }
export type RequestStatus = 'pending' | 'review' | 'scheduled' | 'declined' | 'confirmed';
export interface RentalRequest { id: string; pid: string; unit: string; kind: 'viewing' | 'booking'; status: RequestStatus; created: string; date: string; time?: string; people: number; msg: LText }
export interface Notif { id: number; kind: 'scheduled' | 'message' | 'rent' | 'declined' | 'tip'; unread: boolean; when: LText; title: LText; body: LText; pid?: string }

/* ==========================================================
   SAMPLE DATA — every listing, price, owner, review and status
   below is demonstration content for the prototype only.
   ========================================================== */

export const AREAS: Record<AreaId, Area> = {
  bsu:      { name: L('Near Beni Suef University','جنب جامعة بني سويف'), short: L('Near BSU','جنب جامعة بني سويف'), img:'campus', x:30, y:42 },
  nahda:    { name: L('New Beni Suef · near Nahda University','بني سويف الجديدة · جنب جامعة النهضة'), short: L('Near Nahda University','جنب جامعة النهضة'), img:'newcity', x:79, y:58 },
  downtown: { name: L('Downtown Beni Suef','وسط البلد · بني سويف'), short: L('Downtown','وسط البلد'), img:'downtown', x:40, y:66 },
  corniche: { name: L('Nile Corniche','كورنيش النيل'), short: L('Nile Corniche','كورنيش النيل'), img:'nile', x:52, y:30 },
};
export const UNIS: Record<UniId, LText> = {
  bsu:   L('Beni Suef University','جامعة بني سويف'),
  nahda: L('Nahda University','جامعة النهضة'),
};
export const TYPES: Record<TypeId, PropType> = {
  private:   { icon:'bed',    name:L('Private Room','أوضة لوحدك'),      plural:L('Private Rooms','أوض فردي'),        desc:L('Your own room in a shared flat — privacy with company nearby.','أوضة ليك لوحدك في شقة مشتركة — خصوصية ومعاك ناس.') },
  shared:    { icon:'users',  name:L('Shared Room','أوضة مشتركة'),      plural:L('Shared Rooms','أوض مشتركة'),       desc:L('Share a room with one roommate and split the rent.','تشارك الأوضة مع زميل واحد وتقسموا الإيجار.') },
  bed:       { icon:'bunk',   name:L('Shared Bed','سرير في أوضة'),      plural:L('Shared Beds','سراير'),             desc:L('Rent a single bed — the most budget-friendly option.','تأجر سرير واحد — أوفر اختيار.') },
  apartment: { icon:'building',name:L('Entire Apartment','شقة كاملة'),  plural:L('Entire Apartments','شقق كاملة'),   desc:L('A whole flat for you and your friends.','شقة كاملة ليك ولصحابك.') },
};
export const AMENITIES: Record<AmenityId, LText> = {
  wifi:L('Wi-Fi','واي فاي'), ac:L('Air conditioning','تكييف'), kitchen:L('Shared kitchen','مطبخ مشترك'),
  washer:L('Washing machine','غسالة'), desk:L('Study desk','مكتب مذاكرة'), wardrobe:L('Wardrobe','دولاب'),
  balcony:L('Balcony','بلكونة'), security:L('Building security','أمن للعمارة'), elevator:L('Elevator','أسانسير'),
  heater:L('Water heater','سخان'), fridge:L('Fridge','تلاجة'), cleaning:L('Weekly cleaning','تنضيف أسبوعي'),
};
export const AMENITY_ICON: Record<AmenityId, IconName> = { wifi:'wifi', ac:'snow', kitchen:'utensils', washer:'washer', desk:'book', wardrobe:'door', balcony:'sofa', security:'shield', elevator:'layers', heater:'bolt', fridge:'snow', cleaning:'sparkle' };

export const OWNERS: Record<string, Owner> = {
  o1:{ name:L('Hany S.','أ. هاني س.'), verified:true,  since:2025, reply:L('Usually replies within a few hours','بيرد عادةً خلال ساعات'), listings:3 },
  o2:{ name:L('Nadia F.','أ. نادية ف.'), verified:true,  since:2026, reply:L('Usually replies within a day','بترد عادةً خلال يوم'), listings:2 },
  o3:{ name:L('Karim T.','أ. كريم ت.'), verified:false, since:2026, reply:L('Response time not available yet','وقت الرد لسه مش متاح'), listings:1 },
  o4:{ name:L('Omar R.','أ. عمر ر.'),  verified:true,  since:2025, reply:L('Usually replies within a day','بيرد عادةً خلال يوم'), listings:2 },
};

const RAW_LISTINGS: Omit<Listing, 'spaces' | 'req'>[] = [
  { id:'p1', type:'private', area:'bsu', uni:'bsu', walk:10, mode:'walk', price:4200, furnished:'full', bills:true, verified:true, isNew:false, gender:'female', owner:'o1', added:'2026-11-02', avail:'now',
    imgs:['hero','room-green','kitchen','bath','living'],
    title:L('Sunlit private room in a 3-bedroom student flat','أوضة فردي منوّرة في شقة طلبة ٣ أوض'),
    desc:L('A bright, quiet room on the 4th floor with a big window, study desk and plenty of storage. You share the kitchen, bathroom and living room with two other female students. Wi-Fi, electricity and water are included in the rent, so there are no surprise bills at the end of the month.',
           'أوضة منوّرة وهادية في الدور الرابع، فيها شباك كبير ومكتب مذاكرة ودولاب واسع. بتشارك المطبخ والحمام والريسبشن مع طالبتين. الإيجار شامل النت والكهربا والمية، يعني مفيش فواتير مفاجئة آخر الشهر.'),
    amen:['wifi','ac','kitchen','washer','desk','wardrobe','heater','security'],
    units:[ {id:'A',kind:'room',type:'private',price:4200,status:'available',name:L('Room A','أوضة A'),note:L('Window facing east · desk','شباك شرقي · مكتب')},
            {id:'B',kind:'room',type:'private',price:4400,status:'available',name:L('Room B','أوضة B'),note:L('Larger room · balcony','أوضة أكبر · بلكونة')},
            {id:'C',kind:'room',type:'private',price:4200,status:'occupied',name:L('Room C','أوضة C'),note:L('Occupied until June 2027','مشغولة لحد يونيو ٢٠٢٧')} ] },
  { id:'p2', type:'shared', area:'downtown', uni:'bsu', walk:15, mode:'bus', price:2800, furnished:'full', bills:true, verified:true, isNew:true, gender:'male', owner:'o2', added:'2026-11-18', avail:'now',
    imgs:['twin','kitchen','bath','living','downtown'],
    title:L('Twin shared room in a renovated downtown flat','أوضة مشتركة لاتنين في شقة متجددة بوسط البلد'),
    desc:L('A clean twin room with two single beds, two desks and separate wardrobes, in a newly renovated flat close to shops and transport. Price is per person.',
           'أوضة نضيفة فيها سريرين ومكتبين ودولابين منفصلين، في شقة متجددة قريبة من المحلات والمواصلات. السعر للفرد.'),
    amen:['wifi','ac','kitchen','washer','desk','wardrobe','elevator'],
    units:[ {id:'R1',kind:'room',type:'shared',price:2800,status:'available',name:L('Room 1','أوضة ١'),note:L('2 beds · price per bed','سريرين · السعر للسرير'),beds:[{n:1,av:true},{n:2,av:false}]},
            {id:'R2',kind:'room',type:'shared',price:2800,status:'available',name:L('Room 2','أوضة ٢'),note:L('2 beds · price per bed','سريرين · السعر للسرير'),beds:[{n:1,av:true},{n:2,av:true}]} ] },
  { id:'p3', type:'bed', area:'nahda', uni:'nahda', walk:8, mode:'walk', price:1700, furnished:'full', bills:true, verified:true, isNew:false, gender:'male', owner:'o4', added:'2026-10-20', avail:'now',
    imgs:['bunk','kitchen','bath','cooking'],
    title:L('Bed in a friendly student flat near Nahda University','سرير في شقة طلبة لطيفة جنب جامعة النهضة'),
    desc:L('Bunk-bed room for four with personal lockers and reading lamps. A great budget option close to campus, with a shared kitchen and weekly cleaning.',
           'أوضة بسراير دورين لأربعة، لكل واحد لوكر ولمبة قراية. اختيار موفر وقريب من الجامعة، فيه مطبخ مشترك وتنضيف أسبوعي.'),
    amen:['wifi','kitchen','washer','wardrobe','cleaning','heater'],
    units:[ {id:'R1',kind:'room',type:'bed',price:1700,status:'available',name:L('Room 1','أوضة ١'),note:L('4 beds · price per bed','٤ سراير · السعر للسرير'),beds:[{n:1,av:true},{n:2,av:false},{n:3,av:true},{n:4,av:false}]} ] },
  { id:'p4', type:'apartment', area:'corniche', uni:'bsu', walk:12, mode:'bus', price:12500, furnished:'full', bills:false, verified:true, isNew:false, gender:'any', owner:'o1', added:'2026-09-30', avail:'2026-12-01',
    imgs:['living','kitchen','room-green','twin','bath'],
    title:L('Furnished 3-bedroom apartment near the Nile','شقة ٣ أوض مفروشة قريبة من النيل'),
    desc:L('A spacious family-style apartment, ideal for three or four friends: living room with balcony, full kitchen, three bedrooms and two bathrooms. Bills are paid separately based on use.',
           'شقة واسعة مناسبة لـ ٣ أو ٤ صحاب: ريسبشن ببلكونة، مطبخ كامل، ٣ أوض وحمامين. الفواتير بتتدفع لوحدها حسب الاستهلاك.'),
    amen:['wifi','ac','kitchen','washer','desk','wardrobe','balcony','elevator','fridge','heater'],
    units:[ {id:'APT',kind:'apartment',type:'apartment',price:12500,status:'available',name:L('Entire apartment','الشقة كاملة'),note:L('3 bedrooms · up to 4 tenants','٣ أوض · لحد ٤ أفراد')} ] },
  { id:'p5', type:'private', area:'nahda', uni:'nahda', walk:6, mode:'walk', price:6000, furnished:'full', bills:true, verified:true, isNew:true, gender:'any', owner:'o4', added:'2026-11-15', avail:'now',
    imgs:['studio','bath','newcity'],
    title:L('Private studio with kitchenette','استوديو خاص بمطبخ صغير'),
    desc:L('A self-contained studio with a double bed, kitchenette, mini-fridge and private bathroom. Ideal if you want full privacy close to Nahda University.',
           'استوديو مستقل بسرير مزدوج ومطبخ صغير وتلاجة صغيرة وحمام خاص. مناسب لو عايز خصوصية كاملة جنب جامعة النهضة.'),
    amen:['wifi','ac','desk','wardrobe','fridge','heater','security','elevator'],
    units:[ {id:'S',kind:'room',type:'private',price:6000,status:'available',name:L('Studio','استوديو'),note:L('Private bathroom','حمام خاص')} ] },
  { id:'p6', type:'private', area:'bsu', uni:'bsu', walk:14, mode:'walk', price:3900, furnished:'full', bills:false, verified:false, isNew:false, gender:'male', owner:'o3', added:'2026-11-10', avail:'2027-02-01',
    imgs:['room-green','kitchen','bath'],
    title:L('Quiet room with balcony access','أوضة هادية بتطل على بلكونة'),
    desc:L('A calm private room with a single bed, built-in wardrobe and a desk by the balcony door. Available for the second term.',
           'أوضة فردي هادية فيها سرير ودولاب حائط ومكتب جنب البلكونة. متاحة للترم التاني.'),
    amen:['wifi','kitchen','desk','wardrobe','balcony','heater'],
    units:[ {id:'A',kind:'room',type:'private',price:3900,status:'available',name:L('Room A','أوضة A'),note:L('Balcony access','بتطل على بلكونة')} ] },
  { id:'p7', type:'shared', area:'nahda', uni:'nahda', walk:10, mode:'walk', price:2600, furnished:'full', bills:true, verified:true, isNew:false, gender:'female', owner:'o2', added:'2026-10-28', avail:'now',
    imgs:['twin','cooking','kitchen','bath'],
    title:L('Shared room for two near Nahda University','أوضة لاتنين جنب جامعة النهضة'),
    desc:L('A tidy shared room in a flat for female students, with a big kitchen and a friendly atmosphere. Price is per person.',
           'أوضة مشتركة مرتبة في شقة للطالبات، فيها مطبخ واسع وجو لطيف. السعر للفرد.'),
    amen:['wifi','ac','kitchen','washer','desk','wardrobe'],
    units:[ {id:'R1',kind:'room',type:'shared',price:2600,status:'available',name:L('Room 1','أوضة ١'),note:L('2 beds · price per bed','سريرين · السعر للسرير'),beds:[{n:1,av:true},{n:2,av:true}]} ] },
  { id:'p8', type:'bed', area:'downtown', uni:'bsu', walk:18, mode:'bus', price:1500, furnished:'partial', bills:false, verified:false, isNew:false, gender:'male', owner:'o3', added:'2026-10-05', avail:'now',
    imgs:['bunk','kitchen'],
    title:L('Budget bed in a downtown shared flat','سرير اقتصادي في شقة مشتركة بوسط البلد'),
    desc:L('A simple, budget-friendly bed close to downtown transport. Bills are split between tenants.',
           'سرير بسيط وموفر قريب من مواصلات وسط البلد. الفواتير بتتقسم على السكان.'),
    amen:['kitchen','wardrobe','heater'],
    units:[ {id:'R1',kind:'room',type:'bed',price:1500,status:'available',name:L('Room 1','أوضة ١'),note:L('3 beds · price per bed','٣ سراير · السعر للسرير'),beds:[{n:1,av:false},{n:2,av:true},{n:3,av:false}]} ] },
  { id:'p9', type:'apartment', area:'downtown', uni:'bsu', walk:16, mode:'bus', price:8500, furnished:'none', bills:false, verified:true, isNew:false, gender:'any', owner:'o4', added:'2026-08-21', avail:'2027-01-15',
    imgs:['kitchen','living','bath'],
    title:L('Unfurnished 2-bedroom apartment','شقة أوضتين على البلاط'),
    desc:L('A well-kept unfurnished apartment with a fitted kitchen — great if you want to bring your own furniture and share with a friend.',
           'شقة متشطبة كويس بمطبخ مركّب ومن غير فرش — مناسبة لو هتجيب عفشك وتسكن مع صاحبك.'),
    amen:['kitchen','balcony','heater','elevator'],
    units:[ {id:'APT',kind:'apartment',type:'apartment',price:8500,status:'available',name:L('Entire apartment','الشقة كاملة'),note:L('2 bedrooms · up to 3 tenants','أوضتين · لحد ٣ أفراد')} ] },
];
/* sample popularity (requests this week) — demonstration only */
const REQ_WEEK: Record<string, number> = { p1:14, p2:9, p3:18, p4:6, p5:11, p6:3, p7:12, p8:5, p9:2 };

/** Bundled sample listings — used only by the /design-system reference page. */
export const SAMPLE_LISTINGS: Listing[] = RAW_LISTINGS.map(p => ({
  ...p,
  spaces: p.units.reduce((n,u) => n + (u.beds ? u.beds.filter(b=>b.av).length : (u.status==='available'?1:0)), 0),
  req: REQ_WEEK[p.id] || 0,
}));

/**
 * Live listings loaded from the API in this browser session (filled by `lib/api/listings.ts`).
 * Lookups by id (slug) go through `byId`.
 */
export const LISTINGS: Listing[] = [];
export function registerListings(xs: Listing[]) {
  for (const x of xs) {
    const k = LISTINGS.findIndex((p) => p.id === x.id);
    if (k >= 0) LISTINGS[k] = x; else LISTINGS.push(x);
  }
}
export const byId = (id: string): Listing | undefined => LISTINGS.find(p => p.id === id);
export const sampleById = (id: string) => SAMPLE_LISTINGS.find(p => p.id === id);

export const TESTIMONIALS: Testimonial[] = [
  { name:L('Salma A.','سلمى أ.'), meta:L('Pharmacy student · Beni Suef University','طالبة صيدلة · جامعة بني سويف'), rating:5,
    text:L('I found my room in two days without visiting ten flats. The photos matched exactly what I saw on move-in day.','لقيت أوضتي في يومين من غير ما ألف على عشر شقق. الصور كانت زي ما شفتها يوم ما استلمت بالظبط.') },
  { name:L('Youssef M.','يوسف م.'), meta:L('Engineering student · Nahda University','طالب هندسة · جامعة النهضة'), rating:5,
    text:L('Clear prices and no surprise bills. My roommate and I compared three shared rooms and booked a viewing the same evening.','الأسعار واضحة ومفيش فواتير مفاجئة. أنا وزميلي قارنّا ٣ أوض وحجزنا معاينة في نفس اليوم.') },
  { name:L('Mariam K.','مريم ك.'), meta:L('Commerce student · Beni Suef University','طالبة تجارة · جامعة بني سويف'), rating:4,
    text:L('My parents felt reassured because the owner was verified and the support team answered all their questions.','أهلي اطمنوا لأن صاحب الشقة متوثق، وفريق الدعم رد على كل أسئلتهم.') },
];

/* Signed-in demo student */
export const DEMO_USER = { first:L('Salma','سلمى'), last:L('Ahmed','أحمد'), phone:'+20 10 •••• 4821', email:'salma.demo@example.com', uni:'bsu', faculty:L('Faculty of Pharmacy','كلية الصيدلة'), year:2 };
export const RENTAL = { pid:'p1', unit:'A', start:'2026-10-01', end:'2027-06-30', rent:4200 };

export const REQUESTS_SEED: RentalRequest[] = [
  { id:'MKZ-24117', pid:'p5', unit:'S',  kind:'viewing', status:'pending',   created:'2026-11-19', date:'2026-11-26', people:1, msg:L('Can I view it after 3 pm?','ممكن أعاين بعد ٣ العصر؟') },
  { id:'MKZ-24093', pid:'p2', unit:'R2', kind:'booking', status:'review',    created:'2026-11-17', date:'2026-12-01', people:2, msg:L('Booking for me and my sister.','الحجز ليّا ولأختي.') },
  { id:'MKZ-24071', pid:'p4', unit:'APT',kind:'viewing', status:'scheduled', created:'2026-11-14', date:'2026-11-24', time:'16:00', people:3, msg:L('Viewing with two friends.','معاينة مع اتنين صحابي.') },
  { id:'MKZ-23988', pid:'p6', unit:'A',  kind:'booking', status:'declined',  created:'2026-11-03', date:'2027-02-01', people:1, msg:L('','') },
  { id:'MKZ-23511', pid:'p1', unit:'A',  kind:'booking', status:'confirmed', created:'2026-09-12', date:'2026-10-01', people:1, msg:L('','') },
];

export const NOTIFS_SEED: Notif[] = [
  { id:1, kind:'scheduled', unread:true,  when:L('2 hours ago','من ساعتين'), title:L('Viewing scheduled','المعاينة اتحددت'), body:L('Omar R. confirmed your viewing for Tue 24 Nov at 4:00 pm.','عمر ر. أكد معاد المعاينة يوم التلات ٢٤ نوفمبر الساعة ٤ العصر.'), pid:'p4' },
  { id:2, kind:'message',   unread:true,  when:L('Yesterday','امبارح'), title:L('New message from Nadia F.','رسالة جديدة من نادية ف.'), body:L('“Hi Salma, Room 2 is still available. Do you have any questions?”','«أهلاً يا سلمى، أوضة ٢ لسه متاحة. عندك أي أسئلة؟»'), pid:'p2' },
  { id:3, kind:'rent',      unread:true,  when:L('2 days ago','من يومين'), title:L('Rent reminder','تذكير بالإيجار'), body:L('Your December rent of EGP 4,200 is due on 1 Dec.','إيجار ديسمبر ٤٬٢٠٠ ج.م مستحق يوم ١ ديسمبر.'), pid:'p1' },
  { id:4, kind:'declined',  unread:false, when:L('18 Nov','١٨ نوفمبر'), title:L('Booking request declined','طلب الحجز اترفض'), body:L('The owner of “Quiet room with balcony access” couldn’t accept your dates. We found 3 similar rooms for you.','صاحب «أوضة هادية بتطل على بلكونة» مقدرش يقبل المواعيد. لقينالك ٣ أوض شبهها.'), pid:'p6' },
  { id:5, kind:'tip',       unread:false, when:L('12 Nov','١٢ نوفمبر'), title:L('Tip: save searches','نصيحة: احفظ البحث'), body:L('Save a search to get alerts when new rooms near your university are listed.','احفظ البحث عشان يوصلك تنبيه أول ما أوض جديدة تنزل جنب جامعتك.') },
];
