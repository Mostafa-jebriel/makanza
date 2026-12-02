/**
 * Demo accounts & roles. THERE IS NO BACKEND YET: accounts live in the browser (localStorage) and
 * passwords are compared in plain text on the client. This exists only so each dashboard can be
 * tested; replace it with a real auth API (hashed passwords, server sessions) before launch.
 */

export type Role = 'student' | 'owner' | 'admin';

export interface Account {
  id: string;
  role: Role;
  first: string;
  last: string;
  email: string;
  /** Egyptian mobile without the +20 prefix, digits only, e.g. "1012344821". */
  phone: string;
  password: string;
}

/** What the app keeps for the signed-in person (never the password). */
export type SessionUser = Omit<Account, 'password'>;

/**
 * Test accounts — one per dashboard. Credentials are for local testing only.
 * (Also listed in README.md → "Test accounts".)
 */
export const DEMO_ACCOUNTS: Account[] = [
  { id: 'u-student', role: 'student', first: 'Salma', last: 'Ahmed', email: 'student@makanza.test', phone: '1012344821', password: 'Student@123' },
  { id: 'u-owner', role: 'owner', first: 'Hany', last: 'Soliman', email: 'owner@makanza.test', phone: '1112345678', password: 'Owner@123' },
  { id: 'u-admin', role: 'admin', first: 'Mostafa', last: 'J.', email: 'admin@makanza.test', phone: '1212345678', password: 'Admin@123' },
];

/** Home of each role after sign-in. */
export const DASHBOARD_PATH: Record<Role, string> = { student: '/dashboard', owner: '/owner', admin: '/admin' };

export const normalizePhone = (v: string) => v.replace(/\D/g, '').replace(/^20/, '').replace(/^0/, '');
export const normalizeEmail = (v: string) => v.trim().toLowerCase();

export const toSession = ({ password: _pw, ...u }: Account): SessionUser => u;

/** Find the account matching an email or mobile number and password. */
export function authenticate(by: 'email' | 'phone', id: string, password: string, registered: Account[]): Account | null {
  const all = [...DEMO_ACCOUNTS, ...registered];
  const match = by === 'email'
    ? all.find((a) => a.email === normalizeEmail(id))
    : all.find((a) => a.phone === normalizePhone(id));
  return match && match.password === password ? match : null;
}

/** Email / phone already taken? */
export function accountExists(email: string, phone: string, registered: Account[]) {
  const all = [...DEMO_ACCOUNTS, ...registered];
  if (all.some((a) => a.email === normalizeEmail(email))) return 'email' as const;
  if (all.some((a) => a.phone === normalizePhone(phone))) return 'phone' as const;
  return null;
}

/** The pre-filled demo student used by "Continue as demo student". */
export const DEMO_STUDENT = toSession(DEMO_ACCOUNTS[0]);
