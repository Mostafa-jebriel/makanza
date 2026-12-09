'use client';

/* Owner "Help & support" (2.3 / D70): the shared Support screen with the owner's rentals for disputes. */
import { useI18n } from '@/components/providers/AppProvider';
import { Support } from '@/components/portal/Support';
import { useOwner } from './OwnerPortal';

export function OwnerSupport() {
  const { lt } = useI18n();
  const { db, api, fmt } = useOwner();
  const rentals = db.rentals.filter((r) => /^\d+$/.test(r.id)).map((r) => ({ id: Number(r.id), label: `${lt(api.prop(r.propertyId)?.name)} · ${lt(api.stu(r.studentId)?.name)} · ${fmt.fdate(r.startDate)}` }));
  return <Support rentals={rentals} />;
}
