import { notFound } from 'next/navigation';

/** Any unknown URL under /[lang] renders the branded 404 (src/app/[lang]/not-found.tsx) inside the site layout. */
export const dynamicParams = true;

export default function CatchAll() {
  notFound();
}
