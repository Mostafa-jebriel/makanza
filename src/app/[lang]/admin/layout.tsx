import type { ReactNode } from 'react';
import { AdminPortalShell } from '@/components/admin/AdminPortal';

/** Founder / Super Admin console: own sidebar + header; the website header/footer are hidden for admins. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminPortalShell>{children}</AdminPortalShell>;
}
