import { useLayoutEffect, useRef } from 'react';
import { reviews } from './content';
import { MOTION_OK } from './lib/gsap';
import { useGsap } from './lib/useGsap';
import { Nav } from './components/Nav';
import { ScrollProgress } from './components/ScrollProgress';
import { Hero } from './components/Hero';
import { Ticker } from './components/Ticker';
import { About } from './components/About';
import { Tracks } from './components/Tracks';
import { Principles } from './components/Principles';
import { Events } from './components/Events';
import { Gallery } from './components/Gallery';
import { Experience } from './components/Experience';
import { Reviews } from './components/Reviews';
import { Education } from './components/Education';
import { Skills } from './components/Skills';
import { OffStage } from './components/OffStage';
import { Contact } from './components/Contact';
import { Footer } from './components/Footer';

export default function App() {
  const main = useRef<HTMLElement>(null);

  // Generic reveal for elements marked data-reveal. Created last (parent effect), after the
  // sections' own ScrollTriggers, so their positions account for the pinned section.
  useGsap((gsap) => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.from(el, {
          y: 30,
          autoAlpha: 0,
          duration: 1.05,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        });
      });
    });
    return () => mm.revert();
  }, main);

  // The hero copy of the pre-rendered page waits hidden (html.js-pending, set in the <head>) until
  // its entrance animation is ready: this runs after every section has set its animations up.
  useLayoutEffect(() => {
    document.documentElement.classList.remove('js-pending');
  }, []);

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <ScrollProgress />
      <Nav />
      <main id="main" ref={main}>
        <Hero />
        <Ticker />
        <About />
        <Tracks />
        <Principles />
        <Events />
        <Gallery />
        <Experience />
        {reviews.show !== false && <Reviews />}
        <Education />
        <Skills />
        <OffStage />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
