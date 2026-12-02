/* ==========================================================
   MAKANZA Student Portal — demo seed data (design B2, src/data.js).
   ALL records are fictional DEMO data for the student test account.
   ========================================================== */
import { L, type LText } from '@/lib/i18n';
import type { IconName } from '@/components/Icon';
import type { MaintCategory, NotifCat, PortalDB } from './types';

export const STUDENT_SEED: PortalDB = {
  student: {
    id: 'stu-1', name: L('Salma Ahmed', 'سلمى أحمد'), initials: 'SA', photo: null,
    email: 'salma.demo@example.com', phone: '+20 106 555 4821', phoneVerified: true,
    university: 'bsu', faculty: L('Faculty of Pharmacy', 'كلية الصيدلة'), year: 3,
    studentId: '', address: L('Al-Wasta, Beni Suef Governorate', 'الواسطى، محافظة بني سويف'),
    emergency: { name: '', relation: '', phone: '' }, memberSince: '2025-07-20',
  },
  landlords: {
    'own-1': { id: 'own-1', name: L('Hany Soliman', 'هاني سليمان'), initials: 'HS', phone: '+20 100 555 0142', email: 'hany.owner@example.com', whatsapp: true, verified: true, reply: L('Usually replies within a few hours', 'بيرد عادةً خلال ساعات') },
    'own-3': { id: 'own-3', name: L('Nadia Fathy', 'نادية فتحي'), initials: 'NF', phone: '+20 101 555 0199', email: null, whatsapp: false, verified: true, reply: L('Usually replies within a day', 'بترد عادةً خلال يوم') },
    'own-4': { id: 'own-4', name: L('Omar Rashed', 'عمر راشد'), initials: 'OR', phone: null, email: null, whatsapp: false, verified: false, reply: L('', '') },
  },
  properties: {
    'prop-1': { id: 'prop-1', ownerId: 'own-1', type: 'shared_apartment', area: 'bsu', university: 'bsu',
      name: L('Sunlit Student Flat — El-Nahda St.', 'شقة الطلبة المنوّرة — شارع النهضة'),
      address: L('12 El-Nahda St., 4th floor, near the university gate, Beni Suef', '١٢ شارع النهضة، الدور الرابع، قرب بوابة الجامعة، بني سويف'),
      description: L('Bright 3-bedroom flat for female students, ten minutes’ walk from Beni Suef University. Each bedroom is let separately; kitchen, bathroom and living room are shared. Wi-Fi, electricity and water are included in the rent.',
        'شقة ٣ أوض منوّرة للطالبات، على بعد ١٠ دقايق مشي من جامعة بني سويف. كل أوضة بتتأجر لوحدها، والمطبخ والحمام والريسبشن مشتركين. الإيجار شامل النت والكهربا والمية.'),
      facilities: ['wifi', 'ac', 'kitchen', 'washer', 'fridge', 'security', 'furniture'], photos: ['hero', 'room-green', 'kitchen', 'bath', 'living'],
      rules: [L('Female students only', 'للطالبات فقط'), L('No smoking indoors', 'ممنوع التدخين جوه الشقة'), L('Quiet hours after 11 pm', 'هدوء بعد ١١ بالليل')],
      sharedSpaces: [L('Kitchen', 'المطبخ'), L('Bathroom', 'الحمام'), L('Living room', 'الريسبشن')] },
    'prop-10': { id: 'prop-10', ownerId: 'own-3', type: 'shared_rooms', area: 'downtown', university: 'bsu',
      name: L('Downtown Girls’ Residence', 'سكن طالبات وسط البلد'), address: L('Saad Zaghloul St., Downtown, Beni Suef', 'شارع سعد زغلول، وسط البلد، بني سويف'),
      description: L('Twin rooms in a renovated building close to shops and transport.', 'أوض لاتنين في عمارة متجددة قريبة من المحلات والمواصلات.'),
      facilities: ['wifi', 'kitchen', 'washer', 'elevator', 'furniture'], photos: ['twin', 'kitchen', 'downtown'], rules: [], sharedSpaces: [] },
    'prop-11': { id: 'prop-11', ownerId: 'own-4', type: 'private_rooms', area: 'corniche', university: 'bsu',
      name: L('Corniche Studio', 'استوديو الكورنيش'), address: L('Nile Corniche Rd., Beni Suef', 'طريق الكورنيش، بني سويف'),
      description: L('', ''), facilities: ['wifi', 'ac'], photos: ['studio', 'nile'], rules: [], sharedSpaces: [] },
    'prop-5': { id: 'prop-5', ownerId: 'own-4', type: 'private_rooms', area: 'new-beni-suef', university: 'nahda',
      name: L('Nahda Private Studios', 'استوديوهات خاصة — النهضة'), address: L('District 1, New Beni Suef', 'الحي الأول، بني سويف الجديدة'),
      description: L('', ''), facilities: [], photos: ['studio'], rules: [], sharedSpaces: [] },
    'prop-4': { id: 'prop-4', ownerId: 'own-1', type: 'full_apartment', area: 'corniche', university: 'bsu',
      name: L('Corniche Family-Style Apartment', 'شقة الكورنيش الواسعة'), address: L('Nile Corniche Rd., building 8', 'طريق الكورنيش، عمارة ٨'),
      description: L('', ''), facilities: [], photos: ['living'], rules: [], sharedSpaces: [] },
  },
  rentals: [
    { id: 'rent-301', studentId: 'stu-1', propertyId: 'prop-1', ownerId: 'own-1', room: { name: L('Room A', 'أوضة A'), type: 'private', bathroom: 'shared', note: L('East-facing window, study desk, wardrobe', 'شباك شرقي، مكتب مذاكرة، دولاب') },
      bed: 'A-1', start: '2026-10-01', end: '2027-06-30', rent: 4200, deposit: 4200, status: 'active', agreementSigned: true, sourceRequestId: 'req-1002' },
    { id: 'rent-210', studentId: 'stu-1', propertyId: 'prop-10', ownerId: 'own-3', room: { name: L('Room 2', 'أوضة ٢'), type: 'shared', bathroom: 'shared', note: L('Twin room', 'أوضة لاتنين') },
      bed: '2-A', start: '2025-09-15', end: '2026-06-30', rent: 3600, deposit: 3600, status: 'completed', agreementSigned: true },
    { id: 'rent-150', studentId: 'stu-1', propertyId: 'prop-11', ownerId: 'own-4', room: { name: L('Studio', 'استوديو'), type: 'private', bathroom: 'private', note: L('', '') },
      bed: null, start: '2025-08-01', end: '2026-06-30', rent: 5000, deposit: 5000, status: 'cancelled', agreementSigned: false, cancelNote: L('Cancelled before move-in by mutual agreement.', 'اتلغى قبل السكن باتفاق الطرفين.') },
  ],
  /* Roommates: identification only — the model has NO financial or contract fields by design. */
  roommates: [
    { id: 'rm-3', propertyId: 'prop-1', name: L('Mariam Khaled', 'مريم خالد'), initials: 'MK', university: 'bsu', faculty: L('Faculty of Commerce', 'كلية التجارة'), room: L('Room C', 'أوضة C'), bed: 'C-1', sharesContact: true, contact: 'mariam.demo@example.com' },
    { id: 'rm-7', propertyId: 'prop-1', name: L('Habiba Adel', 'حبيبة عادل'), initials: 'HA', university: 'bsu', faculty: L('Faculty of Science', 'كلية العلوم'), room: L('Room B', 'أوضة B'), bed: 'B-1', sharesContact: false, contact: null, movingIn: '2026-12-01' },
  ],
  payments: [
    { id: 'pay-3001', ref: 'MKZ-P-3001', rentalId: 'rent-301', kind: 'deposit', period: null, amountDue: 4200, amountPaid: 4200, dueDate: '2026-09-25', paidDate: '2026-09-24', method: 'instapay', status: 'paid', notes: L('Refundable deposit, held until move-out.', 'تأمين بيرجع عند الخروج.'), receipt: true },
    { id: 'pay-3002', ref: 'MKZ-P-3002', rentalId: 'rent-301', kind: 'rent', period: '2026-10', amountDue: 4200, amountPaid: 4200, dueDate: '2026-10-01', paidDate: '2026-10-01', method: 'instapay', status: 'paid', notes: L('', ''), receipt: true },
    { id: 'pay-3003', ref: 'MKZ-P-3003', rentalId: 'rent-301', kind: 'rent', period: '2026-11', amountDue: 4200, amountPaid: 3000, dueDate: '2026-11-01', paidDate: '2026-11-03', method: 'cash', status: 'partially_paid', notes: L('Remaining EGP 1,200 agreed to be paid by 30 Nov.', 'الباقي ١٬٢٠٠ ج.م متفق يتدفع قبل ٣٠ نوفمبر.'), receipt: true },
    { id: 'pay-3004', ref: 'MKZ-P-3004', rentalId: 'rent-301', kind: 'rent', period: '2026-12', amountDue: 4200, amountPaid: 0, dueDate: '2026-12-01', paidDate: null, method: null, status: 'pending', notes: L('', ''), receipt: false },
  ],
  requests: [
    { id: 'req-1103', kind: 'viewing', propertyId: 'prop-5', submittedAt: '2026-11-19', preferredDate: '2026-11-29', preferredTime: '15:00', occupants: 1, message: L('Viewing for next term, after 3 pm please.', 'معاينة للترم الجاي، بعد ٣ العصر لو سمحت.'), status: 'new', ownerResponse: null, history: [['new', '2026-11-19']] },
    { id: 'req-1098', kind: 'booking', propertyId: 'prop-4', submittedAt: '2026-11-14', preferredDate: '2027-07-01', durationMonths: 12, occupants: 3, message: L('For me and two friends for the summer and next year.', 'ليا ولاتنين صحابي للصيف والسنة الجاية.'), status: 'under_review', ownerResponse: { text: L('Thanks — I’ll confirm availability for July next week.', 'شكراً — هأكدلك الإتاحة لشهر يوليو الأسبوع الجاي.'), at: '2026-11-16' }, history: [['new', '2026-11-14'], ['under_review', '2026-11-16']] },
    { id: 'req-1002', kind: 'booking', propertyId: 'prop-1', submittedAt: '2026-09-08', preferredDate: '2026-10-01', durationMonths: 9, occupants: 1, message: L('I’d like Room A from October.', 'عايزة أوضة A من أكتوبر.'), status: 'accepted', rentalLink: 'rent-301', ownerResponse: { text: L('Accepted. Let’s meet on 20 Sept to sign the agreement.', 'اتقبل. نتقابل ٢٠ سبتمبر نمضي العقد.'), at: '2026-09-10' }, history: [['new', '2026-09-08'], ['under_review', '2026-09-09'], ['accepted', '2026-09-10']] },
    { id: 'req-1001', kind: 'viewing', propertyId: 'prop-1', submittedAt: '2026-09-01', preferredDate: '2026-09-05', preferredTime: '17:00', occupants: 2, message: L('Viewing with my mother.', 'معاينة مع ماما.'), status: 'accepted', rentalLink: 'rent-301', ownerResponse: { text: L('See you on Friday at 5 pm.', 'نتقابل الجمعة الساعة ٥.'), at: '2026-09-02' }, history: [['new', '2026-09-01'], ['accepted', '2026-09-02']] },
    { id: 'req-0991', kind: 'booking', propertyId: 'prop-5', submittedAt: '2026-08-20', preferredDate: '2026-09-15', durationMonths: 9, occupants: 1, message: L('', ''), status: 'rejected', ownerResponse: { text: L('Sorry, the studio was not ready for September.', 'آسف، الاستوديو مكانش جاهز لسبتمبر.'), at: '2026-08-22' }, history: [['new', '2026-08-20'], ['rejected', '2026-08-22']] },
    { id: 'req-0950', kind: 'viewing', propertyId: 'prop-11', submittedAt: '2025-07-10', preferredDate: '2025-07-15', occupants: 1, message: L('', ''), status: 'expired', ownerResponse: null, history: [['new', '2025-07-10'], ['expired', '2025-07-24']] },
    { id: 'req-0930', kind: 'booking', propertyId: 'prop-11', submittedAt: '2025-07-05', preferredDate: '2025-08-01', durationMonths: 11, occupants: 1, message: L('', ''), status: 'cancelled', ownerResponse: null, history: [['new', '2025-07-05'], ['cancelled', '2025-07-08']] },
  ],
  maintenance: [
    { id: 'mnt-52', rentalId: 'rent-301', space: L('Bathroom', 'الحمام'), category: 'plumbing', title: L('Water heater not working', 'السخان مش شغال'), description: L('No hot water since this morning. The heater light is off.', 'مفيش مية سخنة من الصبح. لمبة السخان مطفية.'),
      priority: 'urgent', status: 'new', submittedAt: '2026-11-25', images: ['bath'], notes: L('', ''), ownerResponse: null, history: [{ s: 'new', at: '2026-11-25 09:12' }] },
    { id: 'mnt-46', rentalId: 'rent-301', space: L('Room A', 'أوضة A'), category: 'internet', title: L('Wi-Fi weak in my room', 'النت ضعيف في أوضتي'), description: L('Signal drops in the evenings; lectures on video keep freezing.', 'الإشارة بتقع بالليل؛ المحاضرات الأونلاين بتقف.'),
      priority: 'medium', status: 'in_progress', submittedAt: '2026-11-12', images: [], notes: L('', ''), ownerResponse: { text: L('A technician will install a range extender this week.', 'فني هيركب مقوي إشارة الأسبوع ده.'), at: '2026-11-14' },
      history: [{ s: 'new', at: '2026-11-12 20:30' }, { s: 'in_progress', at: '2026-11-14 11:00', note: L('Technician booked', 'اتحجز فني') }] },
    { id: 'mnt-40', rentalId: 'rent-301', space: L('Room A', 'أوضة A'), category: 'furniture', title: L('Desk drawer broken', 'درج المكتب مكسور'), description: L('The drawer rail came off.', 'مجرى الدرج طلع.'),
      priority: 'low', status: 'resolved', submittedAt: '2026-10-18', images: ['room-green'], notes: L('', ''), ownerResponse: { text: L('Fixed by the carpenter on 21 Oct.', 'النجار صلّحه يوم ٢١ أكتوبر.'), at: '2026-10-21' },
      history: [{ s: 'new', at: '2026-10-18 10:00' }, { s: 'in_progress', at: '2026-10-19 09:00' }, { s: 'resolved', at: '2026-10-21 16:20' }] },
    { id: 'mnt-21', rentalId: 'rent-210', space: L('Room 2', 'أوضة ٢'), category: 'ac', title: L('AC remote missing', 'ريموت التكييف ضايع'), description: L('', ''),
      priority: 'low', status: 'rejected', submittedAt: '2026-03-02', images: [], notes: L('', ''), ownerResponse: { text: L('The room has no AC unit — fan provided instead.', 'الأوضة مفيهاش تكييف — اتوفرت مروحة بدلها.'), at: '2026-03-03' },
      history: [{ s: 'new', at: '2026-03-02 12:00' }, { s: 'rejected', at: '2026-03-03 10:00' }] },
  ],
  notifications: [
    { id: 'n1', cat: 'maintenance', read: false, at: '2026-11-25T09:15:00', link: 'maintenance/mnt-52', title: L('Maintenance request received', 'طلب الصيانة وصل'), body: L('Your request “Water heater not working” was sent to Hany Soliman.', 'طلبك «السخان مش شغال» اتبعت لهاني سليمان.') },
    { id: 'n2', cat: 'rent_reminder', read: false, at: '2026-11-24T08:00:00', link: 'payments', title: L('Rent due on 1 December', 'الإيجار مستحق يوم ١ ديسمبر'), body: L('December rent of EGP 4,200 is due in 5 days. You also have EGP 1,200 outstanding for November.', 'إيجار ديسمبر ٤٬٢٠٠ ج.م مستحق بعد ٥ أيام. وفاضل عليك ١٬٢٠٠ ج.م من نوفمبر.') },
    { id: 'n3', cat: 'owner_message', read: false, at: '2026-11-20T18:30:00', link: 'accommodation', title: L('Message from Hany Soliman', 'رسالة من هاني سليمان'), body: L('“The building water tank will be cleaned on Saturday morning.”', '«خزان المية هيتنضف السبت الصبح.»') },
    { id: 'n4', cat: 'maintenance', read: true, at: '2026-11-14T11:00:00', link: 'maintenance/mnt-46', title: L('Maintenance in progress', 'الصيانة شغالة'), body: L('“Wi-Fi weak in my room” is now In Progress.', '«النت ضعيف في أوضتي» بقى جاري.') },
    { id: 'n5', cat: 'payment_update', read: true, at: '2026-11-03T14:00:00', link: 'payments/pay-3003', title: L('Partial payment recorded', 'دفعة جزئية اتسجلت'), body: L('Your landlord recorded EGP 3,000 of EGP 4,200 for November.', 'المالك سجّل ٣٬٠٠٠ من ٤٬٢٠٠ ج.م لشهر نوفمبر.') },
    { id: 'n6', cat: 'payment_confirmation', read: true, at: '2026-10-01T12:00:00', link: 'payments/pay-3002', title: L('Payment confirmed', 'الدفعة اتأكدت'), body: L('October rent of EGP 4,200 was marked as paid.', 'إيجار أكتوبر ٤٬٢٠٠ ج.م اتعلم مدفوع.') },
    { id: 'n7', cat: 'rental', read: true, at: '2026-09-20T13:00:00', link: 'rental-history/rent-301', title: L('Rental confirmed', 'الإيجار اتأكد'), body: L('Your rental for Room A starts on 1 October 2026.', 'إيجارك لأوضة A بيبدأ ١ أكتوبر ٢٠٢٦.') },
    { id: 'n8', cat: 'system', read: true, at: '2026-09-01T10:00:00', link: null, title: L('Welcome to your student portal', 'أهلاً بيك في بوابة الطالب'), body: L('Follow your rent, requests and maintenance in one place.', 'تابع إيجارك وطلباتك والصيانة من مكان واحد.') },
  ],
};

/* Derive the 10 monthly payments of the completed rental (demo) */
(() => { let n = 2101; for (let m = 9; m <= 18; m++) { const y = m > 12 ? 2026 : 2025, mm = ((m - 1) % 12) + 1, p = `${y}-${String(mm).padStart(2, '0')}`;
  STUDENT_SEED.payments.push({ id: `pay-${n}`, ref: `MKZ-P-${n}`, rentalId: 'rent-210', kind: 'rent', period: p, amountDue: 3600, amountPaid: 3600, dueDate: `${p}-01`, paidDate: `${p}-0${(n % 4) + 1}`, method: ['cash', 'vodafone_cash'][n % 2], status: 'paid', notes: L('', ''), receipt: true }); n++; } })();

export const MAINT_CAT: Record<MaintCategory, [LText, IconName]> = { electricity: [L('Electricity', 'كهربا'), 'bolt'], plumbing: [L('Plumbing', 'سباكة'), 'bath'], furniture: [L('Furniture', 'عفش'), 'sofa'], ac: [L('Air Conditioning', 'تكييف'), 'snow'], internet: [L('Internet', 'إنترنت'), 'wifi'], cleaning: [L('Cleaning', 'تنضيف'), 'sparkle'], other: [L('Other', 'أخرى'), 'wrench'] };
export const NOTIF_CAT: Record<NotifCat, [LText, IconName, string]> = { rent_reminder: [L('Rent reminders', 'تذكير الإيجار'), 'calendar', 't-saff'], payment_confirmation: [L('Payment confirmations', 'تأكيد الدفع'), 'check', 't-succ'], payment_update: [L('Payment updates', 'تحديثات الدفع'), 'wallet', 't-info'],
  maintenance: [L('Maintenance updates', 'تحديثات الصيانة'), 'wrench', 't-terra'], rental: [L('Rental updates', 'تحديثات الإيجار'), 'doc', 't-cedar'], owner_message: [L('Owner messages', 'رسايل المالك'), 'chat', 't-cedar'], system: [L('System announcements', 'إعلانات النظام'), 'megaphone', 't-saff'] };
export const YEARS: Record<number, LText> = { 1: L('1st year', 'سنة أولى'), 2: L('2nd year', 'سنة تانية'), 3: L('3rd year', 'سنة تالتة'), 4: L('4th year', 'سنة رابعة'), 5: L('5th year', 'سنة خامسة'), 6: L('Postgraduate', 'دراسات عليا') };
