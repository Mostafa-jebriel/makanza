'use client';

import { useState, type ReactNode } from 'react';
import { useApp } from '@/components/providers/AppProvider';

/** Design-system demo: fires a sample toast. */
export function ToastDemoButton({ children }: { children: ReactNode }) {
  const { toast, i18n } = useApp();
  return (
    <button type="button" className="btn btn-outline btn-sm" onClick={() => toast(i18n.t('This is a prototype action', 'ده أكشن تجريبي'), 'sparkle')}>
      {children}
    </button>
  );
}

/** Design-system demo: a selectable filter chip. */
export function ToggleChip({ children, defaultOn = false }: { children: ReactNode; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <button type="button" className={`chip chip-sm ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => setOn((v) => !v)}>
      {children}
    </button>
  );
}

/** Design-system demo: number stepper. */
export function DemoStepper({ minusLabel, plusLabel, minus, plus }: { minusLabel: string; plusLabel: string; minus: ReactNode; plus: ReactNode }) {
  const { i18n } = useApp();
  const [n, setN] = useState(2);
  return (
    <div className="stepper">
      <button type="button" aria-label={minusLabel} onClick={() => setN((v) => Math.max(1, v - 1))}>{minus}</button>
      <span aria-live="polite">{i18n.num(n)}</span>
      <button type="button" aria-label={plusLabel} onClick={() => setN((v) => Math.min(9, v + 1))}>{plus}</button>
    </div>
  );
}
