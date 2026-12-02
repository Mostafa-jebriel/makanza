import type { ReactNode } from 'react';
import { OwnerPortalShell } from '@/components/owner/OwnerPortal';

/** Owner dashboard (design B2): own sidebar + top bar; the website header/footer are hidden for signed-in owners. */
export default function OwnerLayout({ children }: { children: ReactNode }) {
  return <OwnerPortalShell>{children}</OwnerPortalShell>;
}
