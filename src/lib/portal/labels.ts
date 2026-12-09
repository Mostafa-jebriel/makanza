/* Shared portal labels (student · owner · admin), ported from the design's labels.js. */
import { L, type LText } from '@/lib/i18n';

export type Tone = 'accent' | 'info' | 'success' | 'danger' | 'muted' | 'warning' | 'neutral';
export interface StatusDef { label: LText; tone: Tone | string; help?: LText }

export const PROPERTY_TYPE: Record<string, LText> = {
  full_apartment: L("Full Apartment", "شقة كاملة"),
  shared_apartment: L("Shared Apartment", "شقة مشتركة"),
  private_rooms: L("Private Rooms", "أوض فردي"),
  shared_rooms: L("Shared Rooms", "أوض مشتركة"),
  shared_beds: L("Shared Beds", "سراير مشتركة")
};
export const PROPERTY_STATUS: Record<string, StatusDef> = {
  draft: { label: L("Draft", "مسودة"), tone: "neutral", help: L("Only you can see it. Finish and submit it for approval.", "إنت بس اللي شايفه. كمّله وابعته للمراجعة.") },
  pending_approval: { label: L("Pending Approval", "مستني الموافقة"), tone: "warning", help: L("Submitted. The MAKANZA team is reviewing it — not visible to students yet.", "اتبعت. فريق مكانزا بيراجعه — لسه مش ظاهر للطلبة.") },
  published: { label: L("Published", "منشور"), tone: "success", help: L("Approved and visible to students on MAKANZA.", "اتقبل وظاهر للطلبة على مكانزا.") },
  rejected: { label: L("Rejected", "مرفوض"), tone: "danger", help: L("Not approved. Fix the reviewer’s notes and resubmit.", "ما اتقبلش. عدّل حسب ملاحظات المراجع وابعته تاني.") },
  unpublished: { label: L("Unpublished", "متوقف"), tone: "info", help: L("Approved but hidden by you. Publish again anytime.", "متقبل بس إنت مخبيه. تقدر تنشره تاني في أي وقت.") },
  archived: { label: L("Archived", "مؤرشف"), tone: "muted", help: L("No longer active. Kept for your records.", "مش نشط. محفوظ للسجلات.") }
};
export const REQUEST_STATUS: Record<string, StatusDef> = {
  new: { label: L("New", "جديد"), tone: "accent" },
  under_review: { label: L("Under Review", "قيد المراجعة"), tone: "info" },
  accepted: { label: L("Accepted", "مقبول"), tone: "success" },
  rejected: { label: L("Rejected", "مرفوض"), tone: "danger" },
  cancelled: { label: L("Cancelled", "ملغي"), tone: "muted" },
  expired: { label: L("Expired", "منتهي"), tone: "muted" },
  completed: { label: L("Completed", "اكتمل"), tone: "success" },
  no_show: { label: L("No-show", "محضرش"), tone: "muted" }
};
export const REQUEST_KIND: Record<string, LText> = { viewing: L("Viewing Request", "طلب معاينة"), booking: L("Booking Request", "طلب حجز") };
export const RENTAL_STATUS: Record<string, StatusDef> = {
  upcoming: { label: L("Upcoming", "قادم"), tone: "info" },
  active: { label: L("Active", "نشط"), tone: "success" },
  /** API status `ended` (mapped to this key by the portal sync). */
  completed: { label: L("Ended", "منتهي"), tone: "muted" },
  cancelled: { label: L("Cancelled", "ملغي"), tone: "danger" }
};
/** Rental cancel `reason_code` values (owner decision D63). Students do not get `owner_cancelled`. */
export const RENTAL_CANCEL_REASON: Record<string, LText> = {
  changed_plans: L("My plans changed", "خططي اتغيرت"),
  found_other_place: L("Found another place", "لقيت مكان تاني"),
  financial: L("Financial reasons", "أسباب مادية"),
  property_issue: L("Problem with the property", "مشكلة في العقار"),
  owner_cancelled: L("Cancelled by the owner", "المالك ألغاه"),
  other: L("Other", "سبب تاني")
};
export const PAYMENT_STATUS: Record<string, StatusDef> = {
  paid: { label: L("Paid", "مدفوع"), tone: "success" },
  pending: { label: L("Pending", "مستحق"), tone: "warning" },
  overdue: { label: L("Overdue", "متأخر"), tone: "danger" },
  partially_paid: { label: L("Partially Paid", "مدفوع جزئياً"), tone: "info" }
};
export const PAYMENT_METHOD: Record<string, LText> = {
  cash: L("Cash", "كاش"),
  bank_transfer: L("Bank transfer", "تحويل بنكي"),
  instapay: L("InstaPay", "إنستاباي"),
  vodafone_cash: L("Vodafone Cash", "فودافون كاش"),
  other: L("Other", "أخرى")
};
export const MAINT_PRIORITY: Record<string, StatusDef> = {
  low: { label: L("Low", "منخفضة"), tone: "muted" },
  medium: { label: L("Medium", "متوسطة"), tone: "info" },
  high: { label: L("High", "عالية"), tone: "warning" },
  urgent: { label: L("Urgent", "عاجلة"), tone: "danger" }
};
export const MAINT_STATUS: Record<string, StatusDef> = {
  new: { label: L("New", "جديد"), tone: "accent" },
  in_progress: { label: L("In Progress", "جاري"), tone: "info" },
  resolved: { label: L("Resolved", "اتحل"), tone: "success" },
  rejected: { label: L("Rejected", "مرفوض"), tone: "muted" }
};
export const BED_STATUS: Record<string, StatusDef> = {
  available: { label: L("Available", "متاح"), tone: "success" },
  occupied: { label: L("Occupied", "مشغول"), tone: "neutral" },
  reserved: { label: L("Reserved", "محجوز"), tone: "warning" },
  maintenance: { label: L("Maintenance", "صيانة"), tone: "danger" }
};
export const ROOM_TYPE: Record<string, LText> = { private: L("Private Room", "أوضة فردي"), shared: L("Shared Room", "أوضة مشتركة") };
export const FURNISHING: Record<string, LText> = { furnished: L("Furnished", "مفروش"), partly_furnished: L("Partly furnished", "مفروش جزئياً"), unfurnished: L("Unfurnished", "على البلاط") };
export const FACILITY: Record<string, LText> = {
  wifi: L("Wi-Fi", "واي فاي"),
  ac: L("Air Conditioning", "تكييف"),
  heating: L("Heating", "تدفئة"),
  kitchen: L("Kitchen", "مطبخ"),
  washer: L("Washing Machine", "غسالة"),
  fridge: L("Refrigerator", "تلاجة"),
  private_bathroom: L("Private Bathroom", "حمام خاص"),
  elevator: L("Elevator", "أسانسير"),
  security: L("Security", "أمن"),
  furniture: L("Furniture", "عفش")
};
export const UTILITY: Record<string, LText> = { electricity: L("Electricity", "كهربا"), water: L("Water", "مية"), gas: L("Gas", "غاز"), internet: L("Internet", "إنترنت"), cleaning: L("Cleaning", "تنضيف") };
export const PRICING_MODE: Record<string, LText> = { per_property: L("Whole property", "العقار كله"), per_room: L("Per room", "بالأوضة"), per_bed: L("Per bed", "بالسرير") };
export const UNIVERSITY: Record<string, LText> = { bsu: L("Beni Suef University", "جامعة بني سويف"), nahda: L("Nahda University", "جامعة النهضة") };
export const AREA: Record<string, LText> = {
  bsu: L("Near Beni Suef University", "جنب جامعة بني سويف"),
  "new-beni-suef": L("New Beni Suef", "بني سويف الجديدة"),
  downtown: L("Downtown", "وسط البلد"),
  corniche: L("Nile Corniche", "كورنيش النيل"),
  "east-nile": L("East Nile", "شرق النيل")
};
export const OWNER_TYPE: Record<string, LText> = { individual: L("Individual owner", "مالك فرد"), company: L("Company", "شركة"), agent: L("Agent / broker", "وكيل / سمسار") };
export const NOTIF_CATEGORY: Record<string, LText> = {
  booking: L("Booking", "حجز"),
  viewing: L("Viewing", "معاينة"),
  approval: L("Approval", "موافقة"),
  rejection: L("Rejection", "رفض"),
  rental: L("Rental", "إيجار"),
  payment: L("Payments", "مدفوعات"),
  maintenance: L("Maintenance", "صيانة"),
  system: L("System", "النظام")
};

/** Refund statuses (`RefundStatus` enum, D34: "processed" = MAKANZA staff recorded the refund). */
export const REFUND_STATUS: Record<string, StatusDef> = {
  requested: { label: L("Requested", "مطلوب"), tone: "warning" },
  approved: { label: L("Approved", "اتوافق عليه"), tone: "info" },
  rejected: { label: L("Rejected", "مرفوض"), tone: "danger" },
  processed: { label: L("Refunded", "اترجّع"), tone: "success" }
};
