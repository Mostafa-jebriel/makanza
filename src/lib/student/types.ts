/* Student portal data model (mirrors the design's src/data.js; future Firestore/REST shapes). */
import type { LText } from '@/lib/i18n';
import type { ImgName } from '@/lib/data';

export type DemoState = 'active' | 'previous' | 'none';

export interface Student {
  id: string; name: LText; initials: string; photo: string | null;
  email: string; phone: string; phoneVerified: boolean;
  university: string; faculty: LText; year: number; studentId: string; address: LText;
  emergency: { name: string; relation: string; phone: string }; memberSince: string;
  /**
   * Academic profile as stored by the API (`/tenant/student-profile`). `undefined` = not loaded (seed data or the
   * load failed); `null` = the student has no profile yet.
   */
  profile?: StudentProfileInfo | null;
}
export interface StudentProfileInfo {
  universityId: number | null; universityName: string; facultyId: number | null; facultyName: string;
  studentNumber: string; year: number | null; verification: string;
  /** API `is_complete` (required fields from the `student_profile.required_fields` setting). */
  complete: boolean;
}
export interface Landlord { id: string; name: LText; initials: string; phone: string | null; email: string | null; whatsapp: boolean; verified: boolean; reply: LText }
export interface Property {
  id: string; ownerId: string; type: string; area: string; university: string; name: LText; address: LText; description: LText;
  facilities: string[]; photos: string[]; rules: LText[]; sharedSpaces: LText[];
  /** set when the property comes from a public MAKANZA listing (link to /property/<listingId>) */
  listingId?: string;
}
export interface Rental {
  id: string; studentId: string; propertyId: string; ownerId: string;
  room: { name: LText; type: 'private' | 'shared'; bathroom: 'private' | 'shared'; note: LText };
  bed: string | null; start: string; end: string; rent: number; deposit: number;
  status: 'upcoming' | 'active' | 'completed' | 'cancelled'; agreementSigned: boolean; sourceRequestId?: string; cancelNote?: LText;
  /** API ids of the rental's property and owner — review subjects (`POST /reviews`) */
  propertyApiId?: number; ownerApiId?: number;
  /** API listing id of the rental — conversations are per (listing, student) */
  listingId?: number;
  /** backend `cancellation_reason_code` (D63 list) */
  cancelReason?: string;
  /** what is rented on the API (unit, room or bed) — maintenance requests are linked to the room/bed */
  rentable?: { type: string; id: number };
}
/** Identification only — the roommate model has NO financial or contract fields by design. */
export interface Roommate { id: string; propertyId: string; name: LText; initials: string; university: string; faculty: LText; room: LText; bed: string; sharesContact: boolean; contact: string | null; movingIn?: string }
export type RoommateView = Omit<Roommate, 'propertyId' | 'sharesContact'>;
export type PaymentStatus = 'paid' | 'pending' | 'overdue' | 'partially_paid';
export interface Payment {
  id: string; ref: string; rentalId: string; kind: 'rent' | 'deposit'; period: string | null;
  amountDue: number; amountPaid: number; dueDate: string; paidDate: string | null; method: string | null;
  status: PaymentStatus; notes: LText; receipt: boolean;
  /** backend rent-payment status (due, overdue, pending_confirmation, paid) — `report-paid` is allowed only while due/overdue */
  apiStatus?: string;
  /** D34: refunds are allowed only for payments collected through the platform */
  collectedViaPlatform?: boolean;
}
export type RequestStatus = 'new' | 'under_review' | 'accepted' | 'rejected' | 'cancelled' | 'expired' | 'completed' | 'no_show';
export interface PortalRequest {
  id: string; kind: 'viewing' | 'booking'; propertyId: string; submittedAt: string; preferredDate: string; preferredTime?: string;
  durationMonths?: number; occupants: number; message: LText; status: RequestStatus; rentalLink?: string;
  ownerResponse: { text: LText; at: string } | null; history: [RequestStatus, string][];
  /** room/bed chosen on the public listing (booking flow) */
  unit?: string;
  /** raw API status (booking: pending/accepted/…; viewing: proposed/confirmed/…), used for the allowed actions */
  apiStatus?: string;
  /** viewing proposed by the student (only the other party may confirm it) */
  proposedByMe?: boolean;
  /** why it was cancelled (cancel note / reason), when known */
  cancelNote?: LText;
}
export type MaintCategory = 'electricity' | 'plumbing' | 'furniture' | 'ac' | 'internet' | 'cleaning' | 'other';
export type MaintStatus = 'new' | 'in_progress' | 'resolved' | 'rejected';
export interface Maintenance {
  id: string; rentalId: string; space: LText; category: MaintCategory; title: LText; description: LText;
  priority: 'low' | 'medium' | 'high' | 'urgent'; status: MaintStatus; submittedAt: string; images: string[]; notes: LText;
  ownerResponse: { text: LText; at: string } | null; history: { s: MaintStatus | 'follow'; at: string; note?: LText }[];
  /** private files on the API (download through `/tenant/maintenance-attachments/{id}/download`) */
  attachments?: MaintAttachment[];
}
export interface MaintAttachment { id: number; name: string; mime: string; size: number }
export type NotifCat = 'rent_reminder' | 'payment_confirmation' | 'payment_update' | 'maintenance' | 'rental' | 'owner_message' | 'system';
export interface PortalNotif { id: string; cat: NotifCat; read: boolean; at: string; link: string | null; title: LText; body: LText }

export interface PortalDB {
  student: Student;
  landlords: Record<string, Landlord>;
  properties: Record<string, Property>;
  rentals: Rental[];
  roommates: Roommate[];
  payments: Payment[];
  requests: PortalRequest[];
  maintenance: Maintenance[];
  notifications: PortalNotif[];
  /** server paging and unread count of `notifications` (absent in seed data or when the load failed) */
  notifMeta?: import('@/lib/api/portal').NotifMeta;
  /** `GET /tenant/dashboard` (null when it failed to load) */
  dashboard?: import('@/lib/api/portal').TenantDashboard | null;
}

export interface Prefs { [key: string]: boolean }
