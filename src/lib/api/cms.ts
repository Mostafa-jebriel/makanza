/* Public CMS (roadmap 8.1, D84). Server components call these with `lang`; responses are cached 60 s (client default).
   - GET /cms/pages/{key}: published only. 404 → `null` (the page is not published yet, so the website keeps its
     design placeholder); any other failure is thrown to the route error boundary.
   - GET /faqs, GET /settings/public; POST /contact-messages (throttled, honeypot `website`). */
import { ApiError, api, apiData } from './client';

export type CmsPage = { key: string; slug: string; title: string; body: string | null; body_html: string; locale: string; seo_title: string | null; seo_description: string | null; published_at: string | null; updated_at: string | null };
export type PublicFaq = { id: number; category: string | null; question: string; answer: string };
export type PublicSettings = { platform_name: string | null; support_email: string | null; support_phone: string | null; default_currency: string | null; locales: string[] };

export async function fetchCmsPage(key: string, lang: 'en' | 'ar'): Promise<CmsPage | null> {
  try { return await apiData<CmsPage>(`/cms/pages/${encodeURIComponent(key)}`, { lang }); }
  catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
}
export const fetchFaqs = (lang: 'en' | 'ar') => apiData<PublicFaq[]>('/faqs', { lang });
export const fetchPublicSettings = (lang: 'en' | 'ar') => apiData<PublicSettings>('/settings/public', { lang });
export const sendContactMessage = (body: { name: string; email: string; phone?: string; subject?: string; message: string; website?: string }) =>
  api('/contact-messages', { method: 'POST', body });
