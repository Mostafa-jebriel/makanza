/* ==========================================================
   MAKANZA Owner Dashboard — demo seed data (design B2, owner3/src/seed.js).
   ALL records are fictional DEMO data. own-1 is the owner test account.
   ========================================================== */
/* eslint-disable */
import { L } from '@/lib/i18n';
import type { ImgName } from '@/lib/data';
import { imgSrc } from '@/lib/listing';
import type { Activity, Bed, BedStatus, Owner, OwnerMaintenance, OwnerNotif, OwnerProperty, OwnerRental, OwnerRequest, OwnerStudent, PaymentRecord, Photo, Pricing, Review, Room } from './types';

const phS = (id: string, src: ImgName): Photo => ({ id, src: imgSrc(src) });
export const OWNER_TODAY = new Date().toISOString().slice(0, 10);
export const owners: Owner[] = [
  {
    id: "own-1",
    name: L("Hany Soliman", "هاني سليمان"),
    email: "hany.owner@example.com",
    phone: "+20 100 555 0142",
    address: L("12 El-Nahda St., Beni Suef", "١٢ شارع النهضة، بني سويف"),
    ownerType: "individual",
    verified: true,
    memberSince: "2025-08-14",
    avatarInitials: "HS"
  },
  // A second owner exists only to demonstrate ownership filtering in the service layer.
  {
    id: "own-2",
    name: L("Nadia Fathy", "نادية فتحي"),
    email: "nadia.owner@example.com",
    phone: "+20 101 555 0199",
    address: L("Downtown, Beni Suef", "وسط البلد، بني سويف"),
    ownerType: "individual",
    verified: true,
    memberSince: "2026-01-02",
    avatarInitials: "NF"
  }
];
export const students: OwnerStudent[] = [
  { id: "stu-1", name: L("Salma Ahmed", "سلمى أحمد"), initials: "SA", phone: "+20 106 555 4821", university: "bsu", faculty: L("Pharmacy", "صيدلة") },
  { id: "stu-2", name: L("Youssef Mahmoud", "يوسف محمود"), initials: "YM", phone: "+20 111 555 3307", university: "nahda", faculty: L("Engineering", "هندسة") },
  { id: "stu-3", name: L("Mariam Khaled", "مريم خالد"), initials: "MK", phone: "+20 122 555 7190", university: "bsu", faculty: L("Commerce", "تجارة") },
  { id: "stu-4", name: L("Omar Tarek", "عمر طارق"), initials: "OT", phone: "+20 109 555 2264", university: "bsu", faculty: L("Medicine", "طب") },
  { id: "stu-5", name: L("Nour Hassan", "نور حسن"), initials: "NH", phone: "+20 115 555 8812", university: "nahda", faculty: L("Dentistry", "طب أسنان") },
  { id: "stu-6", name: L("Ahmed Samir", "أحمد سمير"), initials: "AS", phone: "+20 128 555 6045", university: "bsu", faculty: L("Law", "حقوق") },
  { id: "stu-7", name: L("Habiba Adel", "حبيبة عادل"), initials: "HA", phone: "+20 100 555 9173", university: "bsu", faculty: L("Science", "علوم") },
  { id: "stu-8", name: L("Karim Ashraf", "كريم أشرف"), initials: "KA", phone: "+20 112 555 4430", university: "nahda", faculty: L("Computer Science", "حاسبات") },
  { id: "stu-9", name: L("Rana Mostafa", "رنا مصطفى"), initials: "RM", phone: "+20 106 555 1186", university: "bsu", faculty: L("Arts", "آداب") },
  { id: "stu-10", name: L("Mohamed Fawzy", "محمد فوزي"), initials: "MF", phone: "+20 127 555 5509", university: "nahda", faculty: L("Pharmacy", "صيدلة") },
  { id: "stu-11", name: L("Laila Ibrahim", "ليلى إبراهيم"), initials: "LI", phone: "+20 101 555 7724", university: "bsu", faculty: L("Nursing", "تمريض") },
  { id: "stu-12", name: L("Ziad Hamdy", "زياد حمدي"), initials: "ZH", phone: "+20 114 555 3390", university: "nahda", faculty: L("Engineering", "هندسة") }
];
const basePricing: Omit<Pricing, "mode"> = {
  deposit: 0,
  includedUtilities: [],
  additionalUtilityCosts: L("", ""),
  minRentalMonths: 5,
  availableFrom: "2026-09-01",
  conditions: L("", "")
};
export const properties: OwnerProperty[] = [
  {
    id: "prop-1",
    ownerId: "own-1",
    type: "shared_apartment",
    university: "bsu",
    area: "bsu",
    name: L("Sunlit Student Flat — El-Nahda St.", "شقة الطلبة المنوّرة — شارع النهضة"),
    description: L(
      "Bright 3-bedroom flat on the 4th floor, ten minutes’ walk from Beni Suef University. Each bedroom is let separately; kitchen, bathroom and living room are shared.",
      "شقة ٣ أوض منوّرة في الدور الرابع، على بعد ١٠ دقايق مشي من جامعة بني سويف. كل أوضة بتتأجر لوحدها، والمطبخ والحمام والريسبشن مشتركين."
    ),
    address: L("12 El-Nahda St., near the university gate", "١٢ شارع النهضة، قرب بوابة الجامعة"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 140,
    floors: 1,
    bedrooms: 3,
    bathrooms: 2,
    furnishing: "furnished",
    facilities: ["wifi", "ac", "kitchen", "washer", "fridge", "security", "furniture"],
    rules: [L("Female students only", "للطالبات فقط"), L("No smoking indoors", "ممنوع التدخين جوه الشقة"), L("Quiet hours after 11 pm", "هدوء بعد ١١ بالليل")],
    pricing: {
      ...basePricing,
      mode: "per_room",
      deposit: 4200,
      includedUtilities: ["electricity", "water", "internet"],
      minRentalMonths: 5,
      availableFrom: "2026-09-01",
      conditions: L("One month deposit, refundable at move-out.", "تأمين شهر، بيرجع عند الخروج.")
    },
    photos: [phS("ph-1a", "hero"), phS("ph-1b", "room-green"), phS("ph-1c", "kitchen"), phS("ph-1d", "bath"), phS("ph-1e", "living")],
    coverPhotoId: "ph-1a",
    status: "published",
    submittedAt: "2025-08-20",
    reviewedAt: "2025-08-22",
    publishedAt: "2025-08-22",
    createdAt: "2025-08-18",
    updatedAt: "2026-11-10"
  },
  {
    id: "prop-2",
    ownerId: "own-1",
    type: "shared_rooms",
    university: "bsu",
    area: "downtown",
    name: L("Downtown Twin Rooms", "أوض مشتركة — وسط البلد"),
    description: L(
      "Renovated flat with two twin rooms close to shops and the microbus line. Priced per bed.",
      "شقة متجددة فيها أوضتين مشتركتين قريبة من المحلات وخط الميكروباص. السعر للسرير."
    ),
    address: L("Saad Zaghloul St., Downtown", "شارع سعد زغلول، وسط البلد"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 110,
    floors: 1,
    bedrooms: 2,
    bathrooms: 1,
    furnishing: "furnished",
    facilities: ["wifi", "ac", "kitchen", "washer", "elevator", "furniture"],
    rules: [L("Male students only", "للطلبة فقط"), L("Guests until 9 pm", "الزوار لحد ٩ بالليل")],
    pricing: {
      ...basePricing,
      mode: "per_bed",
      deposit: 2800,
      includedUtilities: ["water", "internet"],
      additionalUtilityCosts: L("Electricity split between tenants (≈ EGP 150/month).", "الكهربا بتتقسم على السكان (≈ ١٥٠ ج.م شهرياً)."),
      minRentalMonths: 4,
      availableFrom: "2026-10-01",
      conditions: L("", "")
    },
    photos: [phS("ph-2a", "twin"), phS("ph-2b", "kitchen"), phS("ph-2c", "bath"), phS("ph-2d", "downtown")],
    coverPhotoId: "ph-2a",
    status: "published",
    submittedAt: "2026-09-25",
    reviewedAt: "2026-09-27",
    publishedAt: "2026-09-27",
    createdAt: "2026-09-20",
    updatedAt: "2026-11-18"
  },
  {
    id: "prop-3",
    ownerId: "own-1",
    type: "shared_beds",
    university: "nahda",
    area: "new-beni-suef",
    name: L("Nahda Budget Beds", "سراير اقتصادية — جنب النهضة"),
    description: L(
      "A friendly 4-bed room with lockers and reading lamps, eight minutes’ walk from Nahda University. Weekly cleaning included.",
      "أوضة ٤ سراير فيها لوكرز ولمبات قراية، على بعد ٨ دقايق مشي من جامعة النهضة. التنضيف الأسبوعي متضمن."
    ),
    address: L("District 3, New Beni Suef", "الحي الثالث، بني سويف الجديدة"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 95,
    floors: 1,
    bedrooms: 2,
    bathrooms: 1,
    furnishing: "furnished",
    facilities: ["wifi", "kitchen", "washer", "heating", "furniture"],
    rules: [L("Male students only", "للطلبة فقط"), L("Lights out in shared room at midnight", "إطفاء النور في الأوضة المشتركة ١٢ بالليل")],
    pricing: { ...basePricing, mode: "per_bed", deposit: 1700, includedUtilities: ["electricity", "water", "internet", "cleaning"], minRentalMonths: 3, availableFrom: "2026-09-15", conditions: L("", "") },
    photos: [phS("ph-3a", "bunk"), phS("ph-3b", "kitchen"), phS("ph-3c", "cooking"), phS("ph-3d", "bath")],
    coverPhotoId: "ph-3a",
    status: "published",
    submittedAt: "2025-10-01",
    reviewedAt: "2025-10-03",
    publishedAt: "2025-10-03",
    createdAt: "2025-09-28",
    updatedAt: "2026-11-05"
  },
  {
    id: "prop-4",
    ownerId: "own-1",
    type: "full_apartment",
    university: "bsu",
    area: "corniche",
    name: L("Corniche Family-Style Apartment", "شقة الكورنيش الواسعة"),
    description: L(
      "Spacious furnished 3-bedroom apartment near the Nile — ideal for a group of 3–4 friends renting together.",
      "شقة واسعة مفروشة ٣ أوض قريبة من النيل — مناسبة لمجموعة ٣–٤ صحاب يأجروا مع بعض."
    ),
    address: L("Nile Corniche Rd., building 8", "طريق الكورنيش، عمارة ٨"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 180,
    floors: 1,
    bedrooms: 3,
    bathrooms: 2,
    furnishing: "furnished",
    facilities: ["wifi", "ac", "kitchen", "washer", "fridge", "elevator", "security", "furniture"],
    rules: [L("Whole apartment rented to one group", "الشقة بتتأجر لمجموعة واحدة"), L("No pets", "ممنوع الحيوانات الأليفة")],
    pricing: {
      ...basePricing,
      mode: "per_property",
      monthlyPrice: 12500,
      deposit: 12500,
      includedUtilities: [],
      additionalUtilityCosts: L("All bills paid by tenants based on use.", "كل الفواتير على السكان حسب الاستهلاك."),
      minRentalMonths: 9,
      availableFrom: "2026-12-01",
      conditions: L("Signed agreement with all tenants required.", "لازم عقد ممضي مع كل السكان.")
    },
    photos: [phS("ph-4a", "living"), phS("ph-4b", "kitchen"), phS("ph-4c", "room-green"), phS("ph-4d", "twin"), phS("ph-4e", "nile")],
    coverPhotoId: "ph-4a",
    status: "published",
    submittedAt: "2026-06-10",
    reviewedAt: "2026-06-12",
    publishedAt: "2026-06-12",
    createdAt: "2026-06-05",
    updatedAt: "2026-11-21"
  },
  {
    id: "prop-5",
    ownerId: "own-1",
    type: "private_rooms",
    university: "nahda",
    area: "new-beni-suef",
    name: L("Nahda Private Studios", "استوديوهات خاصة — النهضة"),
    description: L(
      "Two self-contained studios with kitchenette and private bathroom, six minutes from Nahda University.",
      "استوديوهين مستقلين بمطبخ صغير وحمام خاص، على بعد ٦ دقايق من جامعة النهضة."
    ),
    address: L("District 1, New Beni Suef", "الحي الأول، بني سويف الجديدة"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 70,
    floors: 1,
    bedrooms: 2,
    bathrooms: 2,
    furnishing: "furnished",
    facilities: ["wifi", "ac", "fridge", "private_bathroom", "security", "elevator", "furniture"],
    rules: [L("Open to all students", "متاح لكل الطلبة")],
    pricing: { ...basePricing, mode: "per_room", deposit: 6e3, includedUtilities: ["water", "internet"], minRentalMonths: 5, availableFrom: "2026-12-15", conditions: L("", "") },
    photos: [phS("ph-5a", "studio"), phS("ph-5b", "bath"), phS("ph-5c", "newcity")],
    coverPhotoId: "ph-5a",
    status: "pending_approval",
    submittedAt: "2026-11-20",
    createdAt: "2026-11-15",
    updatedAt: "2026-11-20"
  },
  {
    id: "prop-6",
    ownerId: "own-1",
    type: "private_rooms",
    university: "bsu",
    area: "bsu",
    name: L("Quiet Room with Balcony", "أوضة هادية ببلكونة"),
    description: L("A calm private room with built-in wardrobe and a desk by the balcony door.", "أوضة فردي هادية بدولاب حائط ومكتب جنب البلكونة."),
    address: L("Abdel Salam Aref St.", "شارع عبد السلام عارف"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 85,
    floors: 1,
    bedrooms: 1,
    bathrooms: 1,
    furnishing: "furnished",
    facilities: ["wifi", "kitchen", "heating"],
    rules: [],
    pricing: { ...basePricing, mode: "per_room", deposit: 3900, includedUtilities: ["water"], minRentalMonths: 4, availableFrom: "2027-02-01", conditions: L("", "") },
    photos: [phS("ph-6a", "room-green")],
    coverPhotoId: "ph-6a",
    status: "draft",
    createdAt: "2026-11-22",
    updatedAt: "2026-11-23"
  },
  {
    id: "prop-7",
    ownerId: "own-1",
    type: "full_apartment",
    university: "bsu",
    area: "downtown",
    name: L("Unfurnished 2-Bedroom, Downtown", "شقة أوضتين على البلاط — وسط البلد"),
    description: L("Well-kept unfurnished apartment with fitted kitchen.", "شقة متشطبة كويس بمطبخ مركّب ومن غير فرش."),
    address: L("Port Said St., Downtown", "شارع بورسعيد، وسط البلد"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 120,
    floors: 1,
    bedrooms: 2,
    bathrooms: 1,
    furnishing: "unfurnished",
    facilities: ["kitchen", "elevator"],
    rules: [],
    pricing: { ...basePricing, mode: "per_property", monthlyPrice: 8500, deposit: 8500, minRentalMonths: 9, availableFrom: "2027-01-15", conditions: L("", "") },
    photos: [phS("ph-7a", "kitchen"), phS("ph-7b", "living")],
    coverPhotoId: "ph-7a",
    status: "rejected",
    submittedAt: "2026-11-08",
    reviewedAt: "2026-11-11",
    rejectionReason: L("Photos don’t show the bedrooms. Please add at least one photo per room and resubmit.", "الصور مش موضحة الأوض. ضيف صورة لكل أوضة على الأقل وابعت تاني."),
    createdAt: "2026-11-06",
    updatedAt: "2026-11-11"
  },
  {
    id: "prop-8",
    ownerId: "own-1",
    type: "shared_rooms",
    university: "bsu",
    area: "east-nile",
    name: L("East Nile Shared Rooms", "أوض مشتركة — شرق النيل"),
    description: L("Two shared rooms in a quiet building across the Nile. Temporarily unpublished for repainting.", "أوضتين مشتركتين في عمارة هادية شرق النيل. متوقف مؤقتاً للدهان."),
    address: L("East Nile, Beni Suef", "شرق النيل، بني سويف"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 100,
    floors: 1,
    bedrooms: 2,
    bathrooms: 1,
    furnishing: "partly_furnished",
    facilities: ["kitchen", "washer"],
    rules: [],
    pricing: { ...basePricing, mode: "per_bed", deposit: 1600, includedUtilities: ["water"], minRentalMonths: 4, availableFrom: "2027-01-01", conditions: L("", "") },
    photos: [phS("ph-8a", "street"), phS("ph-8b", "twin")],
    coverPhotoId: "ph-8a",
    status: "unpublished",
    submittedAt: "2025-09-01",
    reviewedAt: "2025-09-03",
    publishedAt: "2025-09-03",
    createdAt: "2025-08-30",
    updatedAt: "2026-11-01"
  },
  {
    id: "prop-9",
    ownerId: "own-1",
    type: "private_rooms",
    university: "bsu",
    area: "bsu",
    name: L("Old Campus Room (2024–25)", "أوضة الجامعة القديمة (٢٠٢٤–٢٥)"),
    description: L("Former listing, archived after the building was sold.", "إعلان قديم اتأرشف بعد بيع العمارة."),
    address: L("University St.", "شارع الجامعة"),
    contactPhone: "+20 100 555 0142",
    totalAreaM2: 60,
    floors: 1,
    bedrooms: 1,
    bathrooms: 1,
    furnishing: "furnished",
    facilities: ["kitchen"],
    rules: [],
    pricing: { ...basePricing, mode: "per_room", deposit: 2500, minRentalMonths: 5, availableFrom: "2025-09-01", conditions: L("", "") },
    photos: [phS("ph-9a", "campus")],
    coverPhotoId: "ph-9a",
    status: "archived",
    submittedAt: "2024-08-01",
    reviewedAt: "2024-08-02",
    publishedAt: "2024-08-02",
    createdAt: "2024-07-30",
    updatedAt: "2026-06-30"
  },
  // Belongs to another owner — must never appear in own-1's dashboard.
  {
    id: "prop-x",
    ownerId: "own-2",
    type: "private_rooms",
    university: "nahda",
    area: "new-beni-suef",
    name: L("Another owner’s listing", "إعلان مالك تاني"),
    description: L("", ""),
    address: L("", ""),
    contactPhone: "",
    totalAreaM2: 0,
    floors: 1,
    bedrooms: 1,
    bathrooms: 1,
    furnishing: "furnished",
    facilities: [],
    rules: [],
    pricing: { ...basePricing, mode: "per_room" },
    photos: [],
    status: "published",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01"
  }
];
const R = (id: string, propertyId: string, en: string, ar: string, type: Room["type"], capacity: number, monthlyPrice: number, extra: Partial<Room> = {}): Room => ({
  id,
  propertyId,
  name: L(en, ar),
  type,
  capacity,
  monthlyPrice,
  furnishing: "furnished",
  bathroom: "shared",
  description: L("", ""),
  photos: [],
  ...extra
});
export const rooms: Room[] = [
  R("room-1a", "prop-1", "Room A", "أوضة A", "private", 1, 4200, { description: L("East-facing window, desk", "شباك شرقي، مكتب") }),
  R("room-1b", "prop-1", "Room B", "أوضة B", "private", 1, 4400, { description: L("Larger room with balcony", "أوضة أكبر ببلكونة") }),
  R("room-1c", "prop-1", "Room C", "أوضة C", "private", 1, 4200),
  R("room-2a", "prop-2", "Room 1", "أوضة ١", "shared", 2, 2800),
  R("room-2b", "prop-2", "Room 2", "أوضة ٢", "shared", 2, 2800),
  R("room-3a", "prop-3", "Room 1", "أوضة ١", "shared", 4, 1700),
  R("room-3b", "prop-3", "Room 2", "أوضة ٢", "shared", 2, 1900),
  R("room-4a", "prop-4", "Master bedroom", "الأوضة الرئيسية", "private", 2, 0, { bathroom: "private" }),
  R("room-4b", "prop-4", "Bedroom 2", "أوضة ٢", "private", 1, 0),
  R("room-4c", "prop-4", "Bedroom 3", "أوضة ٣", "private", 1, 0),
  R("room-5a", "prop-5", "Studio 1", "استوديو ١", "private", 1, 6e3, { bathroom: "private" }),
  R("room-5b", "prop-5", "Studio 2", "استوديو ٢", "private", 1, 6200, { bathroom: "private" }),
  R("room-6a", "prop-6", "Room A", "أوضة A", "private", 1, 3900),
  R("room-7a", "prop-7", "Bedroom 1", "أوضة ١", "private", 2, 0),
  R("room-7b", "prop-7", "Bedroom 2", "أوضة ٢", "private", 1, 0),
  R("room-8a", "prop-8", "Room 1", "أوضة ١", "shared", 2, 1600),
  R("room-8b", "prop-8", "Room 2", "أوضة ٢", "shared", 2, 1600),
  R("room-9a", "prop-9", "Room 1", "أوضة ١", "private", 1, 2500)
];
const B = (id: string, roomId: string, propertyId: string, label: string, monthlyPrice: number, status: BedStatus): Bed => ({ id, roomId, propertyId, label, monthlyPrice, status });
export const beds: Bed[] = [
  B("bed-1a1", "room-1a", "prop-1", "A-1", 4200, "occupied"),
  B("bed-1b1", "room-1b", "prop-1", "B-1", 4400, "available"),
  B("bed-1c1", "room-1c", "prop-1", "C-1", 4200, "occupied"),
  B("bed-2a1", "room-2a", "prop-2", "1-A", 2800, "occupied"),
  B("bed-2a2", "room-2a", "prop-2", "1-B", 2800, "reserved"),
  B("bed-2b1", "room-2b", "prop-2", "2-A", 2800, "available"),
  B("bed-2b2", "room-2b", "prop-2", "2-B", 2800, "available"),
  B("bed-3a1", "room-3a", "prop-3", "1-A", 1700, "occupied"),
  B("bed-3a2", "room-3a", "prop-3", "1-B", 1700, "occupied"),
  B("bed-3a3", "room-3a", "prop-3", "1-C", 1700, "available"),
  B("bed-3a4", "room-3a", "prop-3", "1-D", 1700, "occupied"),
  B("bed-3b1", "room-3b", "prop-3", "2-A", 1900, "occupied"),
  B("bed-3b2", "room-3b", "prop-3", "2-B", 1900, "maintenance"),
  B("bed-4a1", "room-4a", "prop-4", "M-1", 0, "available"),
  B("bed-4a2", "room-4a", "prop-4", "M-2", 0, "available"),
  B("bed-4b1", "room-4b", "prop-4", "2-1", 0, "available"),
  B("bed-4c1", "room-4c", "prop-4", "3-1", 0, "available"),
  B("bed-5a1", "room-5a", "prop-5", "S1", 6e3, "available"),
  B("bed-5b1", "room-5b", "prop-5", "S2", 6200, "available"),
  B("bed-6a1", "room-6a", "prop-6", "A-1", 3900, "available"),
  B("bed-7a1", "room-7a", "prop-7", "1-1", 0, "available"),
  B("bed-7a2", "room-7a", "prop-7", "1-2", 0, "available"),
  B("bed-7b1", "room-7b", "prop-7", "2-1", 0, "available"),
  B("bed-8a1", "room-8a", "prop-8", "1-A", 1600, "available"),
  B("bed-8a2", "room-8a", "prop-8", "1-B", 1600, "available"),
  B("bed-8b1", "room-8b", "prop-8", "2-A", 1600, "available"),
  B("bed-8b2", "room-8b", "prop-8", "2-B", 1600, "available"),
  B("bed-9a1", "room-9a", "prop-9", "1", 2500, "available")
];
export const requests: OwnerRequest[] = [
  {
    id: "req-2041",
    kind: "booking",
    ownerId: "own-1",
    propertyId: "prop-1",
    roomId: "room-1b",
    bedId: "bed-1b1",
    studentId: "stu-7",
    preferredDate: "2026-12-01",
    occupants: 1,
    durationMonths: 7,
    message: L("Hi, I’m a 2nd-year Science student. Is Room B still available from December?", "أهلاً، أنا في تانية علوم. أوضة B لسه متاحة من ديسمبر؟"),
    submittedAt: "2026-11-24",
    status: "new"
  },
  {
    id: "req-2040",
    kind: "viewing",
    ownerId: "own-1",
    propertyId: "prop-2",
    roomId: "room-2b",
    studentId: "stu-2",
    preferredDate: "2026-11-27",
    preferredTime: "16:00",
    occupants: 2,
    message: L("Viewing for me and a friend, after 4 pm if possible.", "معاينة ليا ولصاحبي، بعد ٤ العصر لو ينفع."),
    submittedAt: "2026-11-24",
    status: "new"
  },
  {
    id: "req-2039",
    kind: "viewing",
    ownerId: "own-1",
    propertyId: "prop-4",
    studentId: "stu-8",
    preferredDate: "2026-11-28",
    preferredTime: "12:00",
    occupants: 3,
    message: L("We are three engineering students looking for the whole apartment.", "إحنا ٣ طلبة هندسة بندور على الشقة كاملة."),
    submittedAt: "2026-11-23",
    status: "under_review"
  },
  {
    id: "req-2038",
    kind: "booking",
    ownerId: "own-1",
    propertyId: "prop-3",
    roomId: "room-3a",
    bedId: "bed-3a3",
    studentId: "stu-12",
    preferredDate: "2026-12-01",
    occupants: 1,
    durationMonths: 6,
    message: L("I’d like bed 1-C from December.", "عايز سرير 1-C من ديسمبر."),
    submittedAt: "2026-11-22",
    status: "new"
  },
  {
    id: "req-2037",
    kind: "booking",
    ownerId: "own-1",
    propertyId: "prop-2",
    roomId: "room-2a",
    bedId: "bed-2a2",
    studentId: "stu-4",
    preferredDate: "2026-12-01",
    occupants: 1,
    durationMonths: 6,
    message: L("Booking bed 1-B. I’ve visited last week.", "حجز سرير 1-B. عاينت الأسبوع اللي فات."),
    submittedAt: "2026-11-18",
    status: "accepted",
    ownerNote: "Agreement meeting on 30 Nov."
  },
  {
    id: "req-2036",
    kind: "viewing",
    ownerId: "own-1",
    propertyId: "prop-1",
    roomId: "room-1b",
    studentId: "stu-11",
    preferredDate: "2026-11-20",
    occupants: 1,
    message: L("Can I see Room B?", "ممكن أشوف أوضة B؟"),
    submittedAt: "2026-11-15",
    status: "accepted"
  },
  {
    id: "req-2035",
    kind: "booking",
    ownerId: "own-1",
    propertyId: "prop-3",
    roomId: "room-3b",
    bedId: "bed-3b2",
    studentId: "stu-5",
    preferredDate: "2026-11-15",
    occupants: 1,
    durationMonths: 5,
    message: L("Booking bed 2-B please.", "عايزة أحجز سرير 2-B."),
    submittedAt: "2026-11-09",
    status: "rejected",
    ownerNote: "Bed under maintenance; suggested 1-C."
  },
  {
    id: "req-2034",
    kind: "viewing",
    ownerId: "own-1",
    propertyId: "prop-2",
    studentId: "stu-6",
    preferredDate: "2026-11-05",
    occupants: 1,
    message: L("", ""),
    submittedAt: "2026-11-01",
    status: "cancelled"
  },
  {
    id: "req-2033",
    kind: "booking",
    ownerId: "own-1",
    propertyId: "prop-1",
    roomId: "room-1c",
    bedId: "bed-1c1",
    studentId: "stu-9",
    preferredDate: "2026-10-15",
    occupants: 1,
    durationMonths: 8,
    message: L("", ""),
    submittedAt: "2026-10-02",
    status: "expired"
  },
  {
    id: "req-2032",
    kind: "viewing",
    ownerId: "own-1",
    propertyId: "prop-3",
    studentId: "stu-4",
    preferredDate: "2026-11-26",
    occupants: 1,
    message: L("Is the room quiet enough for studying?", "الأوضة هادية كفاية للمذاكرة؟"),
    submittedAt: "2026-11-21",
    status: "under_review"
  }
];
export const rentals: OwnerRental[] = [
  { id: "rent-301", ownerId: "own-1", propertyId: "prop-1", roomId: "room-1a", bedId: "bed-1a1", studentId: "stu-1", startDate: "2026-10-01", endDate: "2027-06-30", monthlyRent: 4200, deposit: 4200, status: "active", agreementSigned: true, createdAt: "2026-09-20" },
  { id: "rent-302", ownerId: "own-1", propertyId: "prop-1", roomId: "room-1c", bedId: "bed-1c1", studentId: "stu-3", startDate: "2026-09-15", endDate: "2027-06-15", monthlyRent: 4200, deposit: 4200, status: "active", agreementSigned: true, createdAt: "2026-09-05" },
  { id: "rent-303", ownerId: "own-1", propertyId: "prop-2", roomId: "room-2a", bedId: "bed-2a1", studentId: "stu-6", startDate: "2026-10-01", endDate: "2027-02-28", monthlyRent: 2800, deposit: 2800, status: "active", agreementSigned: true, createdAt: "2026-09-25" },
  { id: "rent-304", ownerId: "own-1", propertyId: "prop-3", roomId: "room-3a", bedId: "bed-3a1", studentId: "stu-2", startDate: "2026-09-15", endDate: "2027-01-31", monthlyRent: 1700, deposit: 1700, status: "active", agreementSigned: true, createdAt: "2026-09-10" },
  { id: "rent-305", ownerId: "own-1", propertyId: "prop-3", roomId: "room-3a", bedId: "bed-3a2", studentId: "stu-8", startDate: "2026-09-15", endDate: "2027-06-30", monthlyRent: 1700, deposit: 1700, status: "active", agreementSigned: true, createdAt: "2026-09-10" },
  { id: "rent-306", ownerId: "own-1", propertyId: "prop-3", roomId: "room-3a", bedId: "bed-3a4", studentId: "stu-10", startDate: "2026-10-01", endDate: "2027-06-30", monthlyRent: 1700, deposit: 1700, status: "active", agreementSigned: true, createdAt: "2026-09-28" },
  { id: "rent-307", ownerId: "own-1", propertyId: "prop-3", roomId: "room-3b", bedId: "bed-3b1", studentId: "stu-5", startDate: "2026-09-15", endDate: "2027-06-30", monthlyRent: 1900, deposit: 1900, status: "active", agreementSigned: true, createdAt: "2026-09-12" },
  { id: "rent-308", ownerId: "own-1", propertyId: "prop-2", roomId: "room-2a", bedId: "bed-2a2", studentId: "stu-4", sourceRequestId: "req-2037", startDate: "2026-12-01", endDate: "2027-06-30", monthlyRent: 2800, deposit: 2800, status: "upcoming", agreementSigned: true, createdAt: "2026-11-19", notes: "Keys handover on 1 Dec." },
  { id: "rent-309", ownerId: "own-1", propertyId: "prop-9", roomId: "room-9a", bedId: "bed-9a1", studentId: "stu-9", startDate: "2024-09-01", endDate: "2025-06-30", monthlyRent: 2500, deposit: 2500, status: "completed", agreementSigned: true, createdAt: "2024-08-20" },
  { id: "rent-310", ownerId: "own-1", propertyId: "prop-1", roomId: "room-1b", bedId: "bed-1b1", studentId: "stu-11", startDate: "2025-09-15", endDate: "2026-06-30", monthlyRent: 4e3, deposit: 4e3, status: "completed", agreementSigned: true, createdAt: "2025-09-01" },
  { id: "rent-311", ownerId: "own-1", propertyId: "prop-8", roomId: "room-8a", bedId: "bed-8a1", studentId: "stu-12", startDate: "2026-09-01", endDate: "2027-01-31", monthlyRent: 1600, deposit: 1600, status: "cancelled", agreementSigned: false, createdAt: "2026-08-25", notes: "Cancelled by student before move-in." }
];
function buildPayments(): PaymentRecord[] {
  const out: PaymentRecord[] = [];
  const methods = ["cash", "instapay", "vodafone_cash", "bank_transfer"];
  let n = 1;
  for (const r of rentals) {
    if (r.status === "cancelled") continue;
    const start = /* @__PURE__ */ new Date(r.startDate + "T12:00:00");
    const end = /* @__PURE__ */ new Date(r.endDate + "T12:00:00");
    for (let d = new Date(start.getFullYear(), start.getMonth(), 1); d <= end; d.setMonth(d.getMonth() + 1)) {
      const period = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (period > "2026-12") break;
      const due = `${period}-01`;
      let status: PaymentRecord["status"] = "paid";
      let amountPaid = r.monthlyRent;
      let paidDate: string | undefined = `${period}-0${n % 5 + 1}`;
      if (period === "2026-11" && r.id === "rent-303") {
        status = "partially_paid";
        amountPaid = 1500;
      }
      if (period === "2026-11" && r.id === "rent-306") {
        status = "overdue";
        amountPaid = 0;
        paidDate = void 0;
      }
      if (period === "2026-12") {
        status = "pending";
        amountPaid = 0;
        paidDate = void 0;
      }
      out.push({
        id: `pay-${String(n).padStart(4, "0")}`,
        ownerId: r.ownerId,
        rentalId: r.id,
        studentId: r.studentId,
        propertyId: r.propertyId,
        amountDue: r.monthlyRent,
        amountPaid,
        dueDate: due,
        paidDate,
        period,
        method: amountPaid ? methods[n % methods.length] : void 0,
        status,
        isDemo: true
      });
      n++;
    }
  }
  return out;
}
export const payments: PaymentRecord[] = buildPayments();
export const maintenance: OwnerMaintenance[] = [
  {
    id: "mnt-51",
    ownerId: "own-1",
    propertyId: "prop-3",
    roomId: "room-3b",
    bedId: "bed-3b2",
    studentId: "stu-5",
    title: L("Broken bed frame", "سرير مكسور"),
    description: L("The slats of bed 2-B snapped. Nobody can use it right now.", "ألواح سرير 2-B اتكسرت. محدش ينفع ينام عليه دلوقتي."),
    priority: "high",
    status: "in_progress",
    submittedAt: "2026-11-08",
    images: [imgSrc("bunk")],
    notes: [{ id: "n1", kind: "internal", text: "Carpenter booked for 26 Nov.", at: "2026-11-20" }]
  },
  {
    id: "mnt-52",
    ownerId: "own-1",
    propertyId: "prop-1",
    roomId: "room-1a",
    studentId: "stu-1",
    title: L("Water heater not working", "السخان مش شغال"),
    description: L("No hot water since this morning.", "مفيش مية سخنة من الصبح."),
    priority: "urgent",
    status: "new",
    submittedAt: "2026-11-25",
    images: [imgSrc("bath")],
    notes: []
  },
  {
    id: "mnt-53",
    ownerId: "own-1",
    propertyId: "prop-2",
    roomId: "room-2a",
    studentId: "stu-6",
    title: L("Wi-Fi keeps disconnecting", "النت بيفصل كتير"),
    description: L("The router restarts several times every evening.", "الراوتر بيعيد تشغيل نفسه كذا مرة كل ليلة."),
    priority: "medium",
    status: "new",
    submittedAt: "2026-11-23",
    images: [],
    notes: []
  },
  {
    id: "mnt-54",
    ownerId: "own-1",
    propertyId: "prop-3",
    roomId: "room-3a",
    studentId: "stu-2",
    title: L("Kitchen tap leaking", "حنفية المطبخ بتنقط"),
    description: L("Small but constant leak under the sink.", "تسريب صغير بس مستمر تحت الحوض."),
    priority: "low",
    status: "resolved",
    submittedAt: "2026-10-30",
    images: [imgSrc("kitchen")],
    notes: [{ id: "n2", kind: "resolution", text: "Washer replaced by plumber on 2 Nov.", at: "2026-11-02" }]
  },
  {
    id: "mnt-55",
    ownerId: "own-1",
    propertyId: "prop-1",
    roomId: "room-1c",
    studentId: "stu-3",
    title: L("Request for a second wardrobe", "طلب دولاب تاني"),
    description: L("Could you add another wardrobe to Room C?", "ممكن تضيفوا دولاب تاني في أوضة C؟"),
    priority: "low",
    status: "rejected",
    submittedAt: "2026-10-12",
    images: [],
    notes: [{ id: "n3", kind: "resolution", text: "Not enough space in the room; offered extra shelves instead.", at: "2026-10-14" }]
  }
];
export const reviews: Review[] = [
  {
    id: "rev-1",
    ownerId: "own-1",
    propertyId: "prop-1",
    studentId: "stu-1",
    rating: 5,
    date: "2026-11-12",
    isDemo: true,
    text: L("Clean, bright and exactly like the photos. The owner fixed things quickly.", "نضيفة ومنوّرة وزي الصور بالظبط. المالك بيصلح أي حاجة بسرعة."),
    response: { text: "Thank you Salma — glad you feel at home!", at: "2026-11-13" }
  },
  {
    id: "rev-2",
    ownerId: "own-1",
    propertyId: "prop-3",
    studentId: "stu-2",
    rating: 4,
    date: "2026-11-02",
    isDemo: true,
    text: L("Great price and close to campus. The shared room can get noisy at night.", "سعر كويس وقريبة من الجامعة. الأوضة المشتركة ساعات بتبقى دوشة بالليل.")
  },
  {
    id: "rev-3",
    ownerId: "own-1",
    propertyId: "prop-2",
    studentId: "stu-6",
    rating: 4,
    date: "2026-10-28",
    isDemo: true,
    text: L("Good location downtown. Wi-Fi could be more stable.", "مكان حلو في وسط البلد. النت محتاج يبقى أثبت.")
  },
  {
    id: "rev-4",
    ownerId: "own-1",
    propertyId: "prop-1",
    studentId: "stu-11",
    rating: 5,
    date: "2026-07-03",
    isDemo: true,
    text: L("Spent a full year here. Felt safe and the neighbours were kind.", "قضيت سنة كاملة هنا. حسيت بأمان والجيران لطاف."),
    response: { text: "Thank you Laila, best of luck next year!", at: "2026-07-04" }
  },
  {
    id: "rev-5",
    ownerId: "own-1",
    propertyId: "prop-3",
    studentId: "stu-8",
    rating: 3,
    date: "2026-10-15",
    isDemo: true,
    text: L("Fine for the price, but the bathroom needs renovating.", "كويسة بالنسبة للسعر، بس الحمام محتاج تجديد.")
  }
];
export const notifications: OwnerNotif[] = [
  {
    id: "ntf-1",
    ownerId: "own-1",
    category: "maintenance",
    read: false,
    at: "2026-11-25T09:12:00",
    href: "/owner/maintenance",
    title: L("Urgent maintenance request", "طلب صيانة عاجل"),
    body: L("Salma Ahmed reported that the water heater is not working (Sunlit Student Flat, Room A).", "سلمى أحمد بلّغت إن السخان مش شغال (شقة الطلبة المنوّرة، أوضة A).")
  },
  {
    id: "ntf-2",
    ownerId: "own-1",
    category: "booking",
    read: false,
    at: "2026-11-24T18:40:00",
    href: "/owner/requests",
    title: L("New booking request", "طلب حجز جديد"),
    body: L("Habiba Adel requested Room B from 1 Dec.", "حبيبة عادل طلبت أوضة B من ١ ديسمبر.")
  },
  {
    id: "ntf-3",
    ownerId: "own-1",
    category: "viewing",
    read: false,
    at: "2026-11-24T15:05:00",
    href: "/owner/requests",
    title: L("New viewing request", "طلب معاينة جديد"),
    body: L("Youssef Mahmoud wants to view Downtown Twin Rooms on 27 Nov.", "يوسف محمود عايز يعاين أوض وسط البلد يوم ٢٧ نوفمبر.")
  },
  {
    id: "ntf-4",
    ownerId: "own-1",
    category: "payment",
    read: false,
    at: "2026-11-23T10:00:00",
    href: "/owner/payments",
    title: L("Rent overdue", "إيجار متأخر"),
    body: L("November rent for Mohamed Fawzy (Nahda Budget Beds, 1-D) is overdue.", "إيجار نوفمبر لمحمد فوزي (سراير النهضة، 1-D) متأخر.")
  },
  {
    id: "ntf-5",
    ownerId: "own-1",
    category: "approval",
    read: true,
    at: "2026-11-20T11:30:00",
    href: "/owner/properties/prop-5",
    title: L("Property submitted for approval", "العقار اتبعت للمراجعة"),
    body: L("“Nahda Private Studios” is now pending review by the MAKANZA team.", "\xABاستوديوهات خاصة — النهضة\xBB مستني مراجعة فريق مكانزا.")
  },
  {
    id: "ntf-6",
    ownerId: "own-1",
    category: "rental",
    read: true,
    at: "2026-11-19T13:00:00",
    href: "/owner/rentals",
    title: L("Upcoming rental recorded", "إيجار قادم اتسجل"),
    body: L("Omar Tarek’s rental for bed 1-B starts on 1 Dec.", "إيجار عمر طارق لسرير 1-B بيبدأ ١ ديسمبر.")
  },
  {
    id: "ntf-7",
    ownerId: "own-1",
    category: "rejection",
    read: true,
    at: "2026-11-11T09:00:00",
    href: "/owner/properties/prop-7",
    title: L("Property needs changes", "العقار محتاج تعديلات"),
    body: L("“Unfurnished 2-Bedroom, Downtown” was not approved. See the reviewer’s note.", "\xABشقة أوضتين على البلاط\xBB ما اتقبلتش. شوف ملاحظة المراجع.")
  },
  {
    id: "ntf-8",
    ownerId: "own-1",
    category: "payment",
    read: true,
    at: "2026-11-05T08:00:00",
    href: "/owner/payments",
    title: L("Rent due in 7 days", "الإيجار مستحق بعد ٧ أيام"),
    body: L("December rent for 7 tenants is due on 1 Dec.", "إيجار ديسمبر لـ ٧ سكان مستحق يوم ١ ديسمبر.")
  },
  {
    id: "ntf-9",
    ownerId: "own-1",
    category: "system",
    read: true,
    at: "2026-11-01T12:00:00",
    title: L("Welcome to the new owner dashboard", "أهلاً بيك في لوحة المالك الجديدة"),
    body: L("Manage properties, rooms, beds, requests and rentals in one place.", "تابع العقارات والأوض والسراير والطلبات والإيجارات من مكان واحد.")
  }
];
export const activities: Activity[] = [
  { id: "act-1", ownerId: "own-1", kind: "maintenance", at: "2026-11-25T09:12:00", text: L("Maintenance request received — water heater, Room A", "طلب صيانة جديد — السخان، أوضة A") },
  { id: "act-2", ownerId: "own-1", kind: "request", at: "2026-11-24T18:40:00", text: L("New booking request from Habiba Adel", "طلب حجز جديد من حبيبة عادل") },
  { id: "act-3", ownerId: "own-1", kind: "request", at: "2026-11-24T15:05:00", text: L("New viewing request from Youssef Mahmoud", "طلب معاينة جديد من يوسف محمود") },
  { id: "act-4", ownerId: "own-1", kind: "payment", at: "2026-11-22T14:20:00", text: L("Payment recorded — EGP 1,500 (partial) from Ahmed Samir", "دفعة اتسجلت — ١٬٥٠٠ ج.م (جزئي) من أحمد سمير") },
  { id: "act-5", ownerId: "own-1", kind: "approval", at: "2026-11-20T11:30:00", text: L("“Nahda Private Studios” submitted for approval", "\xABاستوديوهات النهضة\xBB اتبعت للمراجعة") },
  { id: "act-6", ownerId: "own-1", kind: "rental", at: "2026-11-19T13:00:00", text: L("Rental recorded for Omar Tarek — starts 1 Dec", "إيجار اتسجل لعمر طارق — يبدأ ١ ديسمبر") },
  { id: "act-7", ownerId: "own-1", kind: "review", at: "2026-11-12T19:00:00", text: L("New 5★ review on Sunlit Student Flat", "تقييم ٥★ جديد على شقة الطلبة المنوّرة") }
];
