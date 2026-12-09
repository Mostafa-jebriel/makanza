'use client';

/* Ops screens: Maintenance · Reviews · Complaints & support · Notifications center (design a-ops.js).
   Each page reads ?tab= / ?open= / ?compose=1, so it renders inside <Suspense> (useSearchParams). */
import { Suspense } from 'react';
import { MaintenanceScreen } from '../ops/Maintenance';
import { ReviewsScreen } from '../ops/Reviews';
import { ComplaintsScreen } from '../ops/Complaints';
import { ReportsScreen } from '../ops/Reports';
import { NotificationsScreen } from '../ops/Notifications';

export function AdminMaintenance() { return <Suspense fallback={null}><MaintenanceScreen /></Suspense>; }
export function AdminReviews() { return <Suspense fallback={null}><ReviewsScreen /></Suspense>; }
export function AdminReports() { return <Suspense fallback={null}><ReportsScreen /></Suspense>; }
export function Complaints() { return <Suspense fallback={null}><ComplaintsScreen /></Suspense>; }
export function NotificationsCenter() { return <Suspense fallback={null}><NotificationsScreen /></Suspense>; }
