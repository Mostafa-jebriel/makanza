import type { ReactNode } from 'react';
import { RoofFrame } from '@/components/ui';

/** Title band used by the static content pages (prototype `pageHero`). */
export function PageHero({ eyebrow, title, sub, children }: { eyebrow: ReactNode; title: ReactNode; sub: ReactNode; children?: ReactNode }) {
  return (
    <section className="page-hero">
      <div className="container">
        <RoofFrame />
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="display">{title}</h1>
        <p className="lead" style={{ maxWidth: 640 }}>{sub}</p>
        {children}
      </div>
    </section>
  );
}
