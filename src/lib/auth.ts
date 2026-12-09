/**
 * Roles and the signed-in user as the website sees them. Authentication is done by the Laravel API
 * (Sanctum cookie session, see `lib/api/auth.ts`); nothing here checks passwords.
 * Backend role keys stay `tenant` / `landlord`; staff are any user with a staff role or permissions.
 */

export type Role = 'student' | 'owner' | 'admin';

/** What the app keeps for the signed-in person (from `GET /me`). */
export interface SessionUser {
  /** String form of the backend user id (used as a per-user cache key). */
  id: string;
  apiId: number;
  role: Role;
  first: string;
  last: string;
  email: string;
  /** Phone as stored by the backend (may be empty). */
  phone: string;
  /** Backend permission names (staff screens use them; never trusted for security). */
  permissions: string[];
  roles: string[];
  status: string;
  emailVerified: boolean;
  locale: 'en' | 'ar';
}

/** Home of each role after sign-in. */
export const DASHBOARD_PATH: Record<Role, string> = { student: '/dashboard', owner: '/owner', admin: '/admin' };

export const normalizePhone = (v: string) => v.replace(/\D/g, '').replace(/^20/, '').replace(/^0/, '');
export const normalizeEmail = (v: string) => v.trim().toLowerCase();

/** Website role for backend role keys. */
export function roleFromApi(roles: string[]): Role {
  if (roles.includes('tenant')) return 'student';
  if (roles.includes('landlord')) return 'owner';
  return 'admin';
}
