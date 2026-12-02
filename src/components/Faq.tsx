'use client';

import { useId, useState } from 'react';
import { Icon } from './Icon';

/** Single-open accordion (`.faq` design-system markup). */
export function Faq({ items, defaultOpen = 0, className = 'faq' }: { items: [q: string, a: string][]; defaultOpen?: number; className?: string }) {
  const [open, setOpen] = useState<number>(defaultOpen);
  const base = useId();
  return (
    <div className={className}>
      {items.map(([q, a], i) => {
        const on = open === i;
        return (
          <div key={q} className={`faq-item ${on ? 'is-open' : ''}`}>
            <button type="button" className="faq-q" aria-expanded={on} aria-controls={`${base}-${i}`} onClick={() => setOpen(on ? -1 : i)}>
              {q}<span className="pm"><Icon name="plus" size="sm" /></span>
            </button>
            <div className="faq-a" id={`${base}-${i}`} role="region"><div><p>{a}</p></div></div>
          </div>
        );
      })}
    </div>
  );
}
