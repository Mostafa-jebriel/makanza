import type { ReactNode } from 'react';
import { StudentPortalShell } from '@/components/portal/StudentPortal';

/** Student portal (design B2): own sidebar + top bar; site header/footer are hidden for signed-in students. */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <StudentPortalShell>{children}</StudentPortalShell>;
}
