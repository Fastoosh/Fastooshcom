import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { SeoHead } from '../shared/SeoHead';

/**
 * An interactive guide is a complete little app in one HTML file, marked with
 * <meta name="fastoosh-guide" content="interactive">. Unlike a text guide it is
 * shown untouched, over the whole screen under the site header.
 *
 * This page owns the address bar. The guide says which page it shows
 * (go), asks to leave (open) or to be saved (download); it is told which page
 * to show when the address changes, for example with the Back button (show).
 */
export const isInteractiveGuide = (html: string) =>
  /<meta\s+name="fastoosh-guide"\s+content="interactive"/i.test(html.slice(0, 5000));

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const hashId = (hash: string) => {
  const id = hash.slice(1);
  return /^[\w-]+$/.test(id) ? id : '';
};

export function InteractiveGuide({ html, slug, name }: { html: string; slug: string; name: string }) {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const frame = useRef<HTMLIFrameElement>(null);
  const firstPage = useRef(hashId(hash));
  const [top, setTop] = useState(72);

  // Only the first page goes in the document: later ones are sent as messages,
  // so the guide never reloads.
  const doc = useMemo(() => html.replace(/<html\b/i,
    `<html data-theme="dark" data-site="${attr(`/tools/${slug}`)}" data-tool="${attr(name)}" data-start="${firstPage.current}"`),
  [html, slug, name]);

  // Fill the screen below the site header, whatever its height.
  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>('#fastoosh-site > header');
    if (!header) return;
    const measure = () => setTop(header.getBoundingClientRect().height);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(header);
    return () => ro.disconnect();
  }, []);

  const show = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ fastooshGuide: 'show', id: hashId(hash) }, '*');
  }, [hash]);
  useEffect(show, [show]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const m = e.data;
      if (m?.fastooshGuide === 'go' && /^[\w-]+$/.test(m.id)) {
        navigate({ pathname, search, hash: m.id === 'home' ? '' : `#${m.id}` });
      } else if (m?.fastooshGuide === 'open' && /^\/(?![/\\])/.test(m.path)) {
        navigate(m.path);
      } else if (m?.fastooshGuide === 'download') {
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `${slug}-guide.html`;
        a.click();
        URL.revokeObjectURL(url);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [navigate, pathname, search, html, slug]);

  return (
    <>
      {/* Same words as the guide pages in scripts/prerender.mjs. */}
      <SeoHead pageKey={`tool-guide--${slug}`} fallback={{
        title: `${name} user guide | Fastoosh`,
        description: `Click any button of the panel to see what it does. The interactive guide to ${name} for After Effects, with click-by-click tutorials.`,
        ogImage: `https://www.fastoosh.com/og/guide-${slug}.jpg`,
      }} />
      {/* The guide has its own scrolling; a footer under it would give two scrollbars. */}
      <style>{'#fastoosh-site > footer { display: none }'}</style>
      <iframe
        ref={frame}
        srcDoc={doc}
        title={`${name} – User Guide`}
        sandbox="allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox"
        onLoad={show}
        className="relative z-10 block w-full border-0"
        style={{ height: `calc(100dvh - ${top}px)`, colorScheme: 'dark', backgroundColor: '#19161f' }}
      />
    </>
  );
}
