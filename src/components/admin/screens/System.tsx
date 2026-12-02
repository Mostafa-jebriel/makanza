'use client';

/* Engagement + System screens of the founder console (design admin/src/a-system.js). Implementations live in ../system/. */
import { AdminsScreen } from '../system/Admins';
import { ContentScreen } from '../system/Content';
import { LocationsScreen } from '../system/Locations';
import { LogsScreen } from '../system/Logs';
import { MarketingScreen } from '../system/Marketing';
import { SettingsScreen } from '../system/Settings';

export function Content() { return <ContentScreen />; }
export function Marketing() { return <MarketingScreen />; }
export function Locations() { return <LocationsScreen />; }
export function Admins({ openId }: { openId?: string }) { return <AdminsScreen openId={openId} />; }
export function Logs() { return <LogsScreen />; }
export function AdminSettings() { return <SettingsScreen />; }
