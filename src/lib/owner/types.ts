/* Owner dashboard data model (design B2 owner3/src/seed.js — mirrors the future backend types). */
import type { LText } from '@/lib/i18n';

export interface Owner {
  id: string; name: LText; email: string; phone: string; address: LText; ownerType: string;
  verified: boolean; memberSince: string; avatarInitials: string;
}
export interface OwnerStudent { id: string; name: LText; initials: string; phone: string; university: string; faculty: LText }
export interface Photo { id: string; src: string; progress?: number; alt?: string | null }
export interface Pricing {
  mode: 'per_property' | 'per_room' | 'per_bed'; monthlyPrice?: number; deposit: number; includedUtilities: string[];
  additionalUtilityCosts: LText; minRentalMonths: number; availableFrom: string; conditions: LText;
}
export type PropertyStatus = 'draft' | 'pending_approval' | 'published' | 'rejected' | 'unpublished' | 'archived';
export interface OwnerProperty {
  id: string; ownerId: string; type: string; university: string; area: string; name: LText; description: LText; address: LText;
  contactPhone: string; totalAreaM2: number; floors: number; bedrooms: number; bathrooms: number; furnishing: string;
  facilities: string[]; rules: LText[]; pricing: Pricing; photos: Photo[]; coverPhotoId?: string; status: PropertyStatus;
  submittedAt?: string; reviewedAt?: string; publishedAt?: string; createdAt: string; updatedAt: string;
  rejectionReason?: LText; deletionRequested?: boolean;
  /** D66: names of the property's other (non-archived) units — the portal shows one unit per property */
  otherUnits?: string[];
  [extra: string]: unknown;
}
export interface Room {
  id: string; propertyId: string; name: LText; type: 'private' | 'shared'; capacity: number; monthlyPrice: number;
  furnishing: string; bathroom: 'private' | 'shared'; description: LText; photos: Photo[];
}
export type BedStatus = 'available' | 'occupied' | 'reserved' | 'maintenance';
export interface Bed { id: string; roomId: string; propertyId: string; label: string; monthlyPrice: number; status: BedStatus }
export type OwnerRequestStatus = 'new' | 'under_review' | 'accepted' | 'rejected' | 'cancelled' | 'expired' | 'completed' | 'no_show';
export interface OwnerRequest {
  id: string; kind: 'viewing' | 'booking'; ownerId: string; propertyId: string; roomId?: string; bedId?: string; studentId: string;
  preferredDate: string; preferredTime?: string; occupants: number; durationMonths?: number; message: LText; submittedAt: string;
  status: OwnerRequestStatus; ownerNote?: string; respondedAt?: string;
  [extra: string]: unknown;
}
export interface OwnerRental {
  id: string; ownerId: string; propertyId: string; roomId?: string; bedId?: string; studentId: string; sourceRequestId?: string;
  startDate: string; endDate: string; monthlyRent: number; deposit: number; status: 'upcoming' | 'active' | 'completed' | 'cancelled';
  agreementSigned: boolean; createdAt: string; notes?: string;
}
export interface PaymentRecord {
  id: string; ownerId: string; rentalId: string; studentId: string; propertyId: string; amountDue: number; amountPaid: number;
  dueDate: string; paidDate?: string; period: string; method?: string; status: 'paid' | 'pending' | 'overdue' | 'partially_paid'; isDemo: boolean; notes?: string;
  /** backend rent-payment status (due, pending_confirmation, paid, overdue) */
  apiStatus?: string;
}
export interface MaintNote { id: string; kind: 'internal' | 'resolution' | string; text: string; at: string }
export interface OwnerMaintenance {
  id: string; ownerId: string; propertyId: string; roomId?: string; bedId?: string; studentId?: string; title: LText; description: LText;
  priority: 'low' | 'medium' | 'high' | 'urgent'; status: 'new' | 'in_progress' | 'resolved' | 'rejected'; submittedAt: string; images: string[];
  notes: MaintNote[]; resolvedAt?: string;
  [extra: string]: unknown;
}
export interface Review {
  id: string; ownerId: string; propertyId: string; studentId: string; rating: number; date: string; isDemo: boolean; text: LText;
  response?: { text: string; at: string } | null;
}
export interface OwnerNotif { id: string; ownerId: string; category: string; read: boolean; at: string; href?: string | null; title: LText; body: LText }
export interface Activity { id: string; ownerId: string; kind: string; at: string; text: LText }

export interface OwnerDB {
  owner: Owner;
  students: OwnerStudent[];
  properties: OwnerProperty[];
  rooms: Room[];
  beds: Bed[];
  requests: OwnerRequest[];
  rentals: OwnerRental[];
  payments: PaymentRecord[];
  maintenance: OwnerMaintenance[];
  reviews: Review[];
  notifications: OwnerNotif[];
  activities: Activity[];
  /** server paging and unread count of `notifications` (absent in seed data or when the load failed) */
  notifMeta?: import('@/lib/api/portal').NotifMeta;
  /** `GET /landlord/dashboard` (null when it failed to load) */
  dashboard?: import('@/lib/api/portal').LandlordDashboard | null;
}
