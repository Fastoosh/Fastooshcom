// The call-to-action buttons of the tool page: one look and one animation per
// kind, so "Buy" is always the same button wherever it appears.
//   buy  : violet, the one to click. Shines when it comes into view.
//   free : green outline that fills up; its icon drops like a download.
//   go   : solid green, the last steps of a free download.
//   plain: everything else (guide, compare, support).
// Everything moves in cta.css; with reduced motion only colours change.
import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import './cta.css';

export interface CtaProps {
  tone?: 'buy' | 'free' | 'go' | 'plain';
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  children: ReactNode;
  /** An arrow after the text. Always there on `buy`, unless false. */
  arrow?: boolean;
  /** Shines when it comes into view. Always on `buy`; for a `go` that ends a page. */
  shine?: boolean;
  /** Fills the width it is given. */
  full?: boolean;
  /** Route of the site. Makes it a link. */
  to?: string;
  /** Address of a file to download. Makes it a link. */
  download?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
}

export function Cta({ tone = 'plain', size = 'md', icon, children, arrow = tone === 'buy', shine = tone === 'buy', full, to, download, type = 'button', disabled, onClick, className = '' }: CtaProps) {
  const ref = useRef<HTMLElement | null>(null);
  const set = (el: HTMLElement | null) => { ref.current = el; };

  // A short call for attention each time the button comes into view, then it rests.
  useEffect(() => {
    const el = ref.current;
    if (!el || !shine || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-seen', e.isIntersecting), { threshold: 0.9 });
    io.observe(el);
    return () => io.disconnect();
  }, [shine]);

  const cls = `cta cta-${tone} cta-${size} ${full ? 'is-full' : ''} ${className}`;
  const inside = (
    <>
      <span className="cta-bg" aria-hidden="true" />
      {icon && <span className="cta-icon" aria-hidden="true"><span>{icon}</span></span>}
      <span className="cta-text">{children}</span>
      {arrow && <span className="cta-arrow" aria-hidden="true"><ArrowRight /></span>}
    </>
  );
  if (to) return <Link ref={set} to={to} onClick={onClick} className={cls}>{inside}</Link>;
  if (download) return <a ref={set} href={download} download onClick={onClick} className={cls}>{inside}</a>;
  return <button ref={set} type={type} disabled={disabled} onClick={onClick} className={cls}>{inside}</button>;
}
