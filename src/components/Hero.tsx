import { useEffect, useRef, useState } from 'react';
import { hero, site } from '../content';
import { MOTION_OK } from '../lib/gsap';
import { useGsap } from '../lib/useGsap';
import { useReducedMotion } from '../lib/media';
import { withAccent } from '../lib/text';
import { BadgeStage } from './BadgeStage';
import { HeroWaves } from './HeroWaves';
import { MagneticButton } from './MagneticButton';
import { SlotChip } from './SlotChip';

/** "Hello, I'm" in the four languages I speak, one after the other (the track moves one line at a time). */
function Greeting() {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % hero.greetings.length), 2400);
    return () => window.clearInterval(id);
  }, [reduced]);

  return (
    <span className="greeting">
      <span className="sr-only">{hero.greetings[0].text}</span>
      <span className="greeting-track" aria-hidden="true" style={{ transform: `translateY(${(-index * 100) / hero.greetings.length}%)` }}>
        {hero.greetings.map((g) => (
          <span key={g.lang} lang={g.lang} className="greeting-item">
            {g.text}
          </span>
        ))}
      </span>
    </span>
  );
}

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGsap((gsap) => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.15 });
      tl.from('[data-hero-line] > span', { yPercent: 115, duration: 1.4, stagger: 0.09 })
        .from('[data-hero-fade]', { y: 26, autoAlpha: 0, duration: 1.1, stagger: 0.08 }, '-=1.0');
      // Leaving the hero: the title drifts up a little slower than the page.
      gsap.to('[data-hero-content]', {
        yPercent: -10,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
      });
    });
    return () => mm.revert();
  }, root);

  return (
    <section ref={root} id="top" className="hero" aria-labelledby="hero-title">
      <div className="hero-grid" aria-hidden="true" />
      <HeroWaves />
      <BadgeStage />

      <div className="shell hero-layout">
        <div data-hero-content className="hero-content">
          <div data-hero-fade>
            <SlotChip slot={hero.slot} extra={site.city} />
          </div>
          <p data-hero-fade className="hero-greeting">
            <Greeting />
          </p>
          <h1 id="hero-title" className="hero-title">
            <span data-hero-line className="line-mask">
              <span>{site.firstName}</span>
            </span>{' '}
            <span data-hero-line className="line-mask">
              <span className="hero-title-accent">{site.lastName}</span>
            </span>
          </h1>
          <p data-hero-fade className="hero-intro">
            {withAccent(hero.intro, 'mark')}
          </p>
          <div data-hero-fade className="hero-ctas">
            <MagneticButton href={hero.primaryCta.href}>{hero.primaryCta.label}</MagneticButton>
            <MagneticButton href={hero.secondaryCta.href} variant="ghost" icon={false}>
              {hero.secondaryCta.label}
            </MagneticButton>
          </div>
        </div>
      </div>
    </section>
  );
}
