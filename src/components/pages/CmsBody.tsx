import '@/styles/pages.css';

/* CMS page body. `html` comes from Laravel's CommonMark renderer with raw HTML escaped and unsafe links removed
   (D84), so it is safe to inject; never pass any other HTML here. */
export function CmsBody({ html }: { html: string }) {
  return <div className="cms-body" dangerouslySetInnerHTML={{ __html: html }} />;
}
