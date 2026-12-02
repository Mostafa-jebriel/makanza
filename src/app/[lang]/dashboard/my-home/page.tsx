import { redirect } from 'next/navigation';

/** Old URL from the first dashboard — the design B2 page is "My Accommodation". */
export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  redirect(`/${lang}/dashboard/accommodation`);
}
