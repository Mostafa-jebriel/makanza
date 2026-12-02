/* Student portal data model (mirrors the design's src/data.js; future Firestore/REST shapes). */
import type { LText } from '@/lib/i18n';
import type { ImgName } from '@/lib/data';

export type DemoState = 'active' | 'previous' | 'none';

export interface Student {
  id: string; name: LText; initials: string; photo: string | null;
  email: string; phone: string; phoneVerified: boolean;
  university: string; faculty: LText; year: number; studentId: string; address: LText;
  emergency: { name: string; relation: string; phone: string }; memberSince: string;
}
export interface Landlord { id: string; name: LText; initials: string; phone: string | null; email: string | null; whatsapp: boolean; verified: boolean; reply: LText }
export interface Property {
  id: string; ownerId: string; type: string; area: string; university: string; name: LText; address: LText; description: LText;
  facilities: string[]; photos: ImgName[]; rules: LText[]; sharedSpaces: LText[];
  /** set when the property comes from a public MAKANZA listing (link to /property/<listingId>) */
  listingId?: string;
}
export interface Rental {
  id: string; studentId: string; propertyId: string; ownerId: string;
  room: { name: LText; type: 'private' | 'shared'; bathroom: 'private' | 'shared'; note: LText };
  bed: string | null; start: string; end: string; rent: number; deposit: number;
  status: 'upcoming' | 'active' | 'completed' | 'cancelled'; agreementSigned: boolean; sourceRequestId?: string; cancelNote?: LText;
}
/** Identification only — the roommate model has NO financial or contract fields by design. */
export interface Roommate { id: string; propertyId: string; name: LText; initials: string; university: string; faculty: LText; room: LText; bed: string; sharesContact: boolean; contact: string | null; movingIn?: string }
export type RoommateView = Omit<Roommate, 'propertyId' | 'sharesContact'>;
export type PaymentStatus = 'paid' | 'pending' | 'overdue' | 'partially_paid';
export interface Payment {
  id: string; ref: string; rentalId: string; kind: 'rent' | 'deposit'; period: string | null;
  amountDue: number; amountPaid: number; dueDate: string; paidDate: string | null; method: string | null;
  status: PaymentStatus; notes: LText; receipt: boolean;
}
export type RequestStatus = 'new' | 'under_review' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
export interface PortalRequest {
  id: string; kind: 'viewing' | 'booking'; propertyId: string; submittedAt: string; preferredDate: string; preferredTime?: string;
  durationMonths?: number; occupants: number; message: LText; status: RequestStatus; rentalLink?: string;
  ownerResponse: { text: LText; at: string } | null; history: [RequestStatus, string][];
  /** room/bed chosen on the public listing (booking flow) */
  unit?: string;
}
export type MaintCategory = 'electricity' | 'plumbing' | 'furniture' | 'ac' | 'internet' | 'cleaning' | 'other';
export type MaintStatus = 'new' | 'in_progress' | 'resolved' | 'rejected';
export interface Maintenance {
  id: string; rentalId: string; space: LText; category: MaintCategory; title: LText; description: LText;
  priority: 'low' | 'medium' | 'high' | 'urgent'; status: MaintStatus; submittedAt: string; images: string[]; notes: LText;
  ownerResponse: { text: LText; at: string } | null; history: { s: MaintStatus | 'follow'; at: string; note?: LText }[];
}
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
}

export interface Prefs { [key: string]: boolean }
