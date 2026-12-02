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
