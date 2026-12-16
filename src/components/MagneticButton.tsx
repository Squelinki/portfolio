import { useEffect, useRef, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { gsap } from '../lib/gsap';

type Variant = 'primary' | 'ghost' | 'circle';

interface MagneticButtonProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  variant?: Variant;
  strength?: number;
  icon?: boolean;
  children: ReactNode;
}

export function Arrow({ className = '' }: { className?: string }) {
  return (
    <svg className={`size-4 ${className}`} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * "Magnetic" button: it follows the pointer a little (GSAP quickTo), with a fill and a
 * rolling label on hover (CSS). Disabled on touch screens and with reduced motion.
 */
export function MagneticButton({ href, variant = 'primary', strength = 0.32, icon = true, className = '', children, ...rest }: MagneticButtonProps) {
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const el = ref.current;
    const g = gsap;
    if (!el || !g) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const inner = el.querySelector<HTMLElement>('[data-magnetic-inner]');
    const ease = { duration: 0.9, ease: 'elastic.out(1, 0.35)' };
    const xTo = g.quickTo(el, 'x', ease);
    const yTo = g.quickTo(el, 'y', ease);
    const innerX = inner ? g.quickTo(inner, 'x', ease) : null;
    const innerY = inner ? g.quickTo(inner, 'y', ease) : null;

    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      xTo(dx * strength);
      yTo(dy * strength);
      innerX?.(dx * strength * 0.45);
      innerY?.(dy * strength * 0.45);
    };
    const onLeave = () => {
      xTo(0);
      yTo(0);
      innerX?.(0);
      innerY?.(0);
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      g.killTweensOf(inner ? [el, inner] : el);
      g.set(inner ? [el, inner] : el, { clearProps: 'transform' });
    };
  }, [strength]);

  const label = typeof children === 'string' ? children : undefined;

  return (
    <a ref={ref} href={href} className={`btn btn-${variant} ${className}`} aria-label={label} {...rest}>
      <span data-magnetic-inner className="btn-inner">
        <span className="btn-label" aria-hidden={label ? true : undefined}>
          <span>{children}</span>
          <span aria-hidden="true">{children}</span>
        </span>
        {icon && <Arrow className="btn-icon" />}
      </span>
    </a>
  );
}
