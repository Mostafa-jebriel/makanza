/* Founder console — admin-side status vocabularies (port of the design's a-labels.js).
   Shared portal labels (FACILITY, UNIVERSITY, AREA, REQUEST_STATUS, …) live in '@/lib/portal/labels'. */
import { L, type LText } from '@/lib/i18n';
import type { StatusDef } from '@/lib/portal/labels';
import type {
  Audience, BroadcastStatus, CampaignStatus, Channel, CommissionStatus, ContentStatus, OwnerStatus, PropGender,
  PropStatus, ReviewStatus, Severity, TicketStatus,
} from './types';

const S = (en: string, ar: string, tone: string): StatusDef => ({ label: L(en, ar), tone });

export const PROP_ST: Record<PropStatus, StatusDef> = { published:S('Approved · live','موافق عليه · منشور','success'), pending:S('Pending approval','مستني موافقة','warning'), rejected:S('Rejected','مرفوض','danger'), suspended:S('Suspended','موقوف','muted') };
export const OWNER_ST: Record<OwnerStatus, StatusDef> = { verified:S('Verified','موثّق','success'), pending:S('Awaiting verification','مستني توثيق','warning'), rejected:S('Rejected','مرفوض','danger'), suspended:S('Suspended','موقوف','muted') };
export const ACC_ST: Record<'active' | 'inactive' | 'suspended' | 'verified' | 'pending' | 'rejected', StatusDef> = { active:S('Active','نشط','success'), inactive:S('Inactive','غير نشط','muted'), suspended:S('Suspended','موقوف','danger'), verified:S('Active · verified','نشط · موثّق','success'), pending:S('Pending','مستني','warning'), rejected:S('Rejected','مرفوض','danger') };
export const COM_ST: Record<CommissionStatus, StatusDef> = { collected:S('Collected','اتحصّلت','success'), pending:S('Pending','مستحقة','warning'), overdue:S('Overdue','متأخرة','danger'), void:S('Void (cancelled)','ملغية','muted'), waived:S('Waived','متنازل عنها','muted') };
export const TKT_ST: Record<TicketStatus, StatusDef> = { open:S('Open','مفتوحة','accent'), in_progress:S('In progress','جاري','info'), escalated:S('Escalated','مصعّدة','danger'), resolved:S('Resolved','اتحلّت','success') };
export const REV_ST: Record<ReviewStatus, StatusDef> = { published:S('Published','منشور','success'), pending:S('Awaiting moderation','مستني مراجعة','warning'), reported:S('Reported','متبلّغ عنه','danger'), hidden:S('Hidden','مخفي','muted') };
export const BC_ST: Record<BroadcastStatus, StatusDef> = { sent:S('Sent (demo)','اتبعت (تجريبي)','success'), scheduled:S('Scheduled','مجدول','info'), draft:S('Draft','مسودة','muted') };
export const CNT_ST: Record<ContentStatus, StatusDef> = { published:S('Published','منشور','success'), draft:S('Draft','مسودة','muted') };
export const CMP_ST: Record<CampaignStatus, StatusDef> = { running:S('Running','شغالة','success'), ended:S('Ended','خلصت','muted'), draft:S('Draft','مسودة','neutral') };
export const SEV: Record<Severity, StatusDef> = { high:S('High','عالية','danger'), medium:S('Medium','متوسطة','warning'), low:S('Low','منخفضة','muted') };
export const AUD: Record<Audience, LText> = { all:L('All users','كل المستخدمين'), students:L('Students','الطلاب'), owners:L('Owners','الملاك'), selected:L('Selected users','مستخدمين محددين') };
export const CHANNEL: Record<Channel, LText> = { in_app:L('In-app','جوه التطبيق'), sms:L('SMS','رسالة SMS'), email:L('Email','إيميل') };
export const USER_TYPE: Record<'student' | 'owner' | 'admin', LText> = { student:L('Student','طالب'), owner:L('Owner','مالك'), admin:L('Admin','أدمن') };
export const GENDER: Record<PropGender, LText> = { female:L('Girls only','بنات بس'), male:L('Boys only','ولاد بس'), any:L('Any','أي حد') };

/* ---- Live (API) vocabularies — task 3.1 / D71. Keys are the backend enum values. ---- */
/** Admin reviews: backend `published | hidden` (no pending/reported status; "reported" = has abuse reports). */
export const REV_API_ST: Record<string, StatusDef> = { published:S('Published','منشور','success'), hidden:S('Hidden','مخفي','muted') };
/** Support cases: backend `open | in_progress | resolved | closed`. */
export const SUP_ST: Record<string, StatusDef> = { open:S('Open','مفتوحة','accent'), in_progress:S('In progress','جاري','info'), resolved:S('Resolved','اتحلّت','success'), closed:S('Closed','مقفولة','muted') };
export const SUP_TYPE: Record<string, LText> = { ticket:L('Ticket','تذكرة'), complaint:L('Complaint','شكوى'), dispute:L('Dispute','نزاع') };
/** Abuse reports: backend `open | reviewing | resolved | dismissed`. */
export const ABUSE_ST: Record<string, StatusDef> = { open:S('Open','جديد','warning'), reviewing:S('Reviewing','قيد المراجعة','info'), resolved:S('Resolved','اتحلّ','success'), dismissed:S('Dismissed','مرفوض','muted') };
export const ABUSE_TARGET: Record<string, LText> = { listing:L('Listing','إعلان'), property:L('Property','عقار'), review:L('Review','تقييم'), user:L('User','مستخدم') };
export const ABUSE_REASON: Record<string, LText> = { spam:L('Spam','سبام'), fraud:L('Fraud','نصب'), inaccurate:L('Inaccurate information','معلومات غلط'), inappropriate:L('Inappropriate content','محتوى غير لائق'), other:L('Other','أخرى') };

/* 7.2-A live user management (API values). */
export const USER_API_ST: Record<string, StatusDef> = { active:S('Active','نشط','success'), pending:S('Pending','مستني','warning'), suspended:S('Suspended','موقوف','danger'), deactivated:S('Deactivated','متعطّل','muted'), blocked:S('Blocked','محظور','danger') };
export const VERIFY_API_ST: Record<string, StatusDef> = { unverified:S('Not verified','مش موثّق','muted'), pending:S('Awaiting verification','مستني توثيق','warning'), verified:S('Verified','موثّق','success'), rejected:S('Rejected','مرفوض','danger') };
export const LOGIN_EVENT: Record<string, StatusDef> = { login:S('Signed in','دخل','success'), logout:S('Signed out','خرج','muted'), failed:S('Failed sign-in','دخول فشل','danger'), token_issued:S('App token issued','توكن تطبيق اتعمل','info'), token_revoked:S('Tokens revoked','التوكنات اتلغت','warning'), password_reset:S('Password reset','كلمة السر اتغيّرت','info'), locked_out:S('Locked out (too many tries)','اتقفل (محاولات كتير)','danger') };
export const ACTIVITY_ACTION: Record<string, LText> = { 'booking.created':L('Sent a booking request','بعت طلب حجز'), 'review.created':L('Wrote a review','كتب تقييم'), 'maintenance_request.created':L('Opened a maintenance request','فتح طلب صيانة'), 'support_case.opened':L('Opened a support case','فتح تذكرة دعم') };
export const VREQ_ST: Record<string, StatusDef> = { pending:S('Waiting for review','مستني مراجعة','warning'), approved:S('Approved','اتقبل','success'), rejected:S('Rejected','اترفض','danger'), needs_info:S('More info requested','مطلوب معلومات زيادة','info') };
export const VREQ_TYPE: Record<string, LText> = { student:L('Student verification','توثيق طالب'), owner_identity:L('Owner identity','هوية المالك'), property_ownership:L('Property ownership','ملكية عقار') };
export const PROP_API_ST: Record<string, StatusDef> = { pending:S('Pending approval','مستني موافقة','warning'), available:S('Approved · available','موافق عليه · متاح','success'), rented:S('Approved · fully rented','موافق عليه · مأجّر بالكامل','info'), rejected:S('Rejected','مرفوض','danger'), inactive:S('Archived','متأرشف','muted') };
export const BOOKING_API_ST: Record<string, StatusDef> = { pending:S('Waiting for owner','مستني المالك','warning'), accepted:S('Accepted','اتقبل','success'), rejected:S('Rejected','اترفض','danger'), cancelled:S('Cancelled','اتلغى','muted'), completed:S('Became a rental','بقى إيجار','info') };
export const RENTAL_API_ST: Record<string, StatusDef> = { upcoming:S('Upcoming','قادم','info'), active:S('Active','نشط','success'), ended:S('Ended','انتهى','muted'), cancelled:S('Cancelled','اتلغى','danger') };
export const CONTRACT_API_ST: Record<string, StatusDef> = { uploaded:S('Waiting for review','مستني مراجعة','warning'), approved:S('Approved','اتقبل','success'), rejected:S('Rejected','اترفض','danger'), superseded:S('Replaced','اتبدّل','muted') };
export const RENT_API_ST: Record<string, StatusDef> = { due:S('Due','مستحق','warning'), pending_confirmation:S('Waiting for owner','مستني تأكيد المالك','info'), paid:S('Paid','مدفوع','success'), overdue:S('Overdue','متأخر','danger'), cancelled:S('Cancelled','اتلغى','muted') };
export const COM_API_ST: Record<string, StatusDef> = { due:S('Due','مستحقة','warning'), collected:S('Collected','اتحصّلت','success'), waived:S('Waived','اتسامح فيها','muted') };
export const REFUND_API_ST: Record<string, StatusDef> = { requested:S('Requested','متطلب','warning'), approved:S('Approved','اتوافق','info'), rejected:S('Rejected','اترفض','danger'), processed:S('Refunded','اترد','success') };
export const APPT_API_ST: Record<string, StatusDef> = { proposed:S('Proposed','مقترحة','warning'), confirmed:S('Confirmed','متأكدة','info'), completed:S('Done','اتعملت','success'), cancelled:S('Cancelled','اتلغت','muted'), no_show:S('No-show','محدش حضر','danger') };
export const BCAST_API_ST: Record<string, StatusDef> = { draft:S('Draft','مسودة','muted'), scheduled:S('Scheduled','متجدول','info'), queued:S('Queued','في الطابور','warning'), sending:S('Sending','بيتبعت','warning'), sent:S('Sent','اتبعت','success'), failed:S('Failed','فشل','danger'), cancelled:S('Cancelled','اتلغى','muted') };
export const DELIVERY_API_ST: Record<string, StatusDef> = { sent:S('Sent','اتبعت','success'), queued:S('Queued','في الطابور','warning'), failed:S('Failed','فشل','danger'), skipped:S('Skipped','اتخطّى','muted') };
export const EXPORT_API_ST: Record<string, StatusDef> = { queued:S('Queued','في الطابور','warning'), processing:S('Preparing','بيتجهّز','info'), ready:S('Ready','جاهز','success'), failed:S('Failed','فشل','danger'), expired:S('Expired','انتهى','muted') };
export const CONTACT_API_ST: Record<string, StatusDef> = { new:S('New','جديدة','warning'), read:S('Read','اتقرت','muted'), replied:S('Replied','اترد عليها','success'), spam:S('Spam','سبام','danger') };
export const CMP_API_ST: Record<string, StatusDef> = { draft:S('Draft','مسودة','neutral'), scheduled:S('Scheduled','متجدولة','warning'), active:S('Running','شغالة','success'), ended:S('Ended','خلصت','muted'), cancelled:S('Cancelled','اتلغت','muted') };
