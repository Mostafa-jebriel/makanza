/* Founder / Super Admin console — entity types for the mock DB (ported from the design's a-data.js). */
import type { LText } from '@/lib/i18n';
import type { ImgName } from '@/lib/data';

/** ISO date `YYYY-MM-DD`. */
export type IsoDate = string;
/** Local timestamp `YYYY-MM-DDTHH:MM:SS`. */
export type Stamp = string;

export type Gender = 'f' | 'm';
export type PropGender = 'female' | 'male' | 'any';
export type AdminRole = 'founder' | 'ops' | 'review' | 'support' | 'finance';
export type AdminSection =
  | 'overview' | 'analytics' | 'users' | 'owners' | 'students' | 'properties' | 'requests' | 'rentals'
  | 'maintenance' | 'reviews' | 'reports' | 'complaints' | 'payments' | 'revenue' | 'notifications' | 'content'
  | 'marketing' | 'locations' | 'admins' | 'logs' | 'files' | 'settings';

export type UniId = 'bsu' | 'nahda' | 'bstu' | 'bsnu';
export type AreaId = 'bsu' | 'downtown' | 'corniche' | 'east-nile' | 'new-beni-suef';
export type CityId = 'bns' | 'nbs';
export type PropType = 'full_apartment' | 'private_rooms' | 'shared_rooms' | 'shared_beds';
export type PricingMode = 'per_property' | 'per_room' | 'per_bed';
export type FacultyId = 'med' | 'pharm' | 'eng' | 'dent' | 'com' | 'law' | 'edu' | 'cs' | 'nurs' | 'vet' | 'arts' | 'tech';
export type HometownId = 'fayoum' | 'minya' | 'giza' | 'cairo' | 'assiut' | 'bns' | 'sohag';
export type FacilityId = 'wifi' | 'ac' | 'heating' | 'kitchen' | 'washer' | 'fridge' | 'private_bathroom' | 'elevator' | 'security' | 'furniture';

export type OwnerType = 'individual' | 'company' | 'agent';
export type OwnerStatus = 'verified' | 'pending' | 'rejected' | 'suspended';
export type StudentStatus = 'active' | 'inactive' | 'suspended';
export type AdminStatus = 'active' | 'suspended';
export type PropStatus = 'published' | 'pending' | 'rejected' | 'suspended';
export type RequestKind = 'viewing' | 'booking';
export type RequestStatus = 'new' | 'under_review' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
export type RentalStatus = 'upcoming' | 'active' | 'completed' | 'cancelled';
export type RentPaymentStatus = 'paid' | 'partially_paid' | 'pending' | 'overdue';
export type PayMethod = 'instapay' | 'cash' | 'vodafone_cash' | 'bank_transfer';
export type CommissionStatus = 'collected' | 'pending' | 'overdue' | 'void' | 'waived';
export type MaintCategory = 'plumbing' | 'electrical' | 'internet' | 'appliance' | 'furniture' | 'cleaning' | 'other';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type MaintStatus = 'new' | 'in_progress' | 'resolved' | 'rejected';
export type ReviewStatus = 'published' | 'pending' | 'reported' | 'hidden';
export type TicketCategory = 'payment' | 'listing' | 'behaviour' | 'account' | 'bug' | 'safety';
export type TicketStatus = 'open' | 'in_progress' | 'escalated' | 'resolved';
export type Audience = 'all' | 'students' | 'owners' | 'selected';
export type Channel = 'in_app' | 'sms' | 'email';
export type BroadcastStatus = 'sent' | 'scheduled' | 'draft';
export type Severity = 'high' | 'medium' | 'low';
export type FlagKind = 'dup_phone' | 'dup_photos' | 'price' | 'cancel';
export type OpenReviewed = 'open' | 'reviewed';
export type ContentKind = 'section' | 'banner' | 'page';
export type ContentStatus = 'published' | 'draft';
export type CampaignStatus = 'running' | 'ended' | 'draft';
export type LogResult = 'success' | 'failed';

/* ---------- reference data ---------- */
export interface Uni { id: UniId; name: LText; short: string; campus: LText; status: 'active' | 'planned'; area: AreaId }
export interface City { id: CityId; name: LText; status: 'active' | 'paused' }
export interface AreaRef { id: AreaId; city: CityId; name: LText; hoods: LText[]; x: number; y: number }
export interface RoleDef { label: LText; tone: string }

export interface PersonName { name: LText; initials: string }

/* ---------- people ---------- */
export interface Admin extends PersonName {
  id: string; role: AdminRole; status: AdminStatus; last: Stamp; since: IsoDate; twofa: boolean;
}
export interface Owner extends PersonName {
  id: string; type: OwnerType; phone: string; registeredAt: IsoDate; status: OwnerStatus;
  verifiedAt: IsoDate | null; docs: 'complete' | 'missing_id'; reported: boolean;
  /** Set right after the student generation loop (always present once createAdminDB returns). */
  lastActive: Stamp;
}
export interface Student extends PersonName {
  id: string; gender: Gender; university: UniId; faculty: FacultyId; year: number; hometown: HometownId;
  phone: string; registeredAt: IsoDate; status: StudentStatus; lastActive: Stamp;
}
export type AnyUser = Student | Owner | Admin;

/* ---------- inventory ---------- */
export interface PropChecklist { photos: boolean; docs: boolean; location: boolean; pricing: boolean }
export interface Property {
  id: string; ownerId: string; name: LText; type: PropType; area: AreaId; university: UniId; gender: PropGender;
  status: PropStatus; createdAt: IsoDate; photos: ImgName[]; amenities: FacilityId[]; price: number; pricing: PricingMode;
  reviewNote: LText | null; checklist: PropChecklist | null;
  /** Set by approve / reject actions in the console. */
  reviewedAt?: IsoDate;
}
export interface Room { id: string; propertyId: string; name: LText; kind: 'private' | 'shared'; beds: number }
export type BedStatus = 'available' | 'occupied' | 'reserved' | 'maintenance';
export interface Bed { id: string; roomId: string; propertyId: string; label: string; status: BedStatus }

/* ---------- flows ---------- */
export interface AdminNote { by: string; at: Stamp; text: string }
export interface Request {
  id: string; kind: RequestKind; studentId: string; propertyId: string; ownerId: string; at: Stamp;
  status: RequestStatus; viewingDate: IsoDate | null; note: LText; adminNotes: AdminNote[];
}
export interface Rental {
  id: string; ref: string; studentId: string; ownerId: string; propertyId: string; roomId: string | null; bedId: string | null;
  start: IsoDate; end: IsoDate; rent: number; deposit: number; status: RentalStatus; recordedAt: IsoDate; requestId: string;
  cancelReason: LText | null;
}
export interface RentPayment {
  id: string; ref: string; rentalId: string; studentId: string; ownerId: string; propertyId: string;
  /** `YYYY-MM` */
  period: string; due: IsoDate; amountDue: number; amountPaid: number; paidAt: IsoDate | null;
  method: PayMethod | null; status: RentPaymentStatus;
}
export interface Commission {
  id: string; ref: string; rentalId: string; ownerId: string; propertyId: string; base: number; rate: number; amount: number;
  accruedAt: IsoDate; due: IsoDate; status: CommissionStatus; collectedAt: IsoDate | null;
  method: 'instapay' | 'bank_transfer' | 'cash' | 'vodafone_cash' | null;
}
export interface Maintenance {
  id: string; rentalId: string; studentId: string; ownerId: string; propertyId: string; category: MaintCategory; title: LText;
  at: Stamp; priority: Priority; status: MaintStatus; escalated: boolean; resolvedAt: IsoDate | null;
}
export interface Review {
  id: string; rentalId: string; studentId: string; ownerId: string; propertyId: string; rating: number; text: LText; at: Stamp;
  status: ReviewStatus; reportReason: LText | null;
}
export interface TicketNote { by: string; at: Stamp; text: LText }
export interface Ticket {
  id: string; ref: string; category: TicketCategory; subject: LText; byType: 'student' | 'owner'; userId: string;
  propertyId: string | null; priority: Priority; status: TicketStatus; at: Stamp; assignee: string; notes: TicketNote[];
}
export interface Broadcast {
  id: string; title: LText; body: LText; audience: Audience; channel: Channel; at: Stamp; by: string;
  status: BroadcastStatus; recipients: number; readRate: number | null;
}
export interface LogEntry {
  id: string; adminId: string; action: string; label: LText; target: string; at: Stamp; result: LogResult; ip: string;
}
export interface Flag { id: string; kind: FlagKind; title: LText; ref: string; severity: Severity; at: Stamp; status: OpenReviewed }
export interface UserReport { id: string; target: string; by: string; reason: LText; at: Stamp; status: OpenReviewed }
export interface ContentItem { id: string; title: LText; kind: ContentKind; status: ContentStatus; updated: IsoDate; by: string; body: LText }
export interface Faq { id: string; q: LText; aud: Audience; status: ContentStatus; order: number }
export interface Campaign {
  id: string; name: LText; channel: LText; start: IsoDate; end: IsoDate; status: CampaignStatus; audience: Audience; tracked: boolean;
  /** Only on tracked campaigns; `null` when tracked but not measurable. */
  reach?: number | null; clicks?: number | null; signups?: number | null;
}
/** Declared by the design's DB but never filled by the generator. */
export interface ActivityItem { id: string; at: Stamp; text: LText; icon?: string; link?: string }
export interface InboxItem { id: string; icon: string; text: LText; at: Stamp; link: AdminSection; read: boolean }

export interface Settings {
  commission: { model: 'first_month_pct'; rate: number; dueDays: number };
  currency: 'EGP';
  languages: { en: boolean; ar: boolean };
  defaultLang: 'en' | 'ar';
  platformName: string;
  supportHours: LText;
  notif: { newProperty: boolean; ownerVerification: boolean; complaintEscalated: boolean; commissionOverdue: boolean; dailyDigest: boolean };
  security: { admin2fa: boolean; sessionHours: number; ipAllow: boolean };
}

/** role → sections it may open (Founder always has everything). */
export type Perms = Partial<Record<AdminRole, AdminSection[]>>;

export interface AdminDB {
  students: Student[];
  owners: Owner[];
  admins: Admin[];
  properties: Property[];
  rooms: Room[];
  beds: Bed[];
  requests: Request[];
  rentals: Rental[];
  rentPayments: RentPayment[];
  commissions: Commission[];
  maintenance: Maintenance[];
  reviews: Review[];
  tickets: Ticket[];
  broadcasts: Broadcast[];
  logs: LogEntry[];
  flags: Flag[];
  reports: UserReport[];
  content: ContentItem[];
  faqs: Faq[];
  campaigns: Campaign[];
  activity: ActivityItem[];
  inbox: InboxItem[];
  /** DB.perms (defined in the design's a-shell.js). */
  perms: Perms;
  /** The design's global SETTINGS object. */
  settings: Settings;
  /** Mutable per-DB copies of UNIS / CITIES / AREAS (the design mutated the globals from the Locations page). */
  unis: Uni[];
  cities: City[];
  areas: AreaRef[];
}

export interface DateRange { from: IsoDate; to: IsoDate }
export type Period = 'today' | '7d' | '30d' | 'month' | 'lastmonth' | 'year' | 'all' | 'custom';
export type Gran = 'day' | 'week' | 'month' | 'quarter' | 'year';
export interface Bucket extends DateRange { label: string }
