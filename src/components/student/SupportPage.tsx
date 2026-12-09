'use client';

/* Student "Help & support" (2.3 / D70): the shared Support screen with the student's rentals for disputes. */
import { useI18n } from '@/components/providers/AppProvider';
import { usePortal } from '@/components/portal/StudentPortal';
import { Support } from '@/components/portal/Support';

export function StudentSupport() {
  const { lt } = useI18n();
  const { api, fmt } = usePortal();
  const rentals = api.rentals().filter((r) => /^\d+$/.test(r.id)).map((r) => ({ id: Number(r.id), label: `${lt(api.property(r.propertyId)?.name) || r.room.name.en} · ${fmt.fdate(r.start)} → ${fmt.fdate(r.end)}` }));
  return <Support rentals={rentals} />;
}
