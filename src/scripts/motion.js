// One orchestrated motion system. Every element is in its final state in the HTML;
// motion only runs when the reader has not asked for reduced motion.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const masthead = document.querySelector('[data-masthead]');
const onScroll = () => masthead?.classList.toggle('is-scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Automated browsers (crawlers, screenshot tools) get the final state with no motion.
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver;

if (!reduce) {
  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({ lerp: 0.11 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  const ease = 'expo.out';
  const fmt = (v, d) => v.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });

  // Headline: stays visible from the first paint; it only settles upward once on load.
  document.querySelectorAll('[data-split]').forEach((h) => {
    gsap.from(h, { y: 18, duration: 1.4, ease });
  });

  // Hero image: an inset frame that opens to full bleed as the page scrolls.
  document.querySelectorAll('[data-grow]').forEach((el) => {
    const inset = getComputedStyle(el).getPropertyValue('--inset').trim() || '48px';
    gsap.fromTo(el, { clipPath: `inset(0 ${inset} round 6px)` }, {
      clipPath: 'inset(0 0px round 0px)', ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 85%', end: 'top 10%', scrub: true },
    });
    gsap.fromTo(el.querySelector('img'), { scale: 1.12 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });

  // Count-ups: numbers count from zero the first time they enter the screen.
  document.querySelectorAll('[data-count]:not([data-scrub])').forEach((el) => {
    const end = parseFloat(el.dataset.count);
    const d = parseInt(el.dataset.decimals || '0', 10);
    const o = { v: 0 };
    el.textContent = fmt(0, d);
    gsap.to(o, {
      v: end, duration: 1.8, ease,
      onUpdate: () => (el.textContent = fmt(o.v, d)),
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });

  // Signature: the dilution chapter pins while the new-share segment grows into the bar.
  // It pins whenever the chapter's content fits the viewport (phones included);
  // otherwise the bar simply fills as it scrolls past. Re-evaluated when the viewport changes.
  const mm = gsap.matchMedia();
  document.querySelectorAll('[data-dilute]').forEach((sec) => {
    const seg = sec.querySelector('[data-bar-new]');
    const pct = sec.querySelector('[data-scrub]');
    const content = sec.querySelector('.dilute__in');
    const end = parseFloat(pct?.dataset.count || '0');
    const share = getComputedStyle(sec).getPropertyValue('--share').trim();
    const build = (pin) => {
      const o = { v: 0 };
      // Pinned: the bar fills over the first part of the scroll, then holds full while the reader keeps scrolling.
      const tl = gsap.timeline({
        scrollTrigger: pin
          ? { trigger: sec, start: 'top top', end: '+=240%', scrub: 0.8, pin: true, anticipatePin: 1, invalidateOnRefresh: true }
          : { trigger: sec.querySelector('.bar'), start: 'top 85%', end: 'top 35%', scrub: 0.6 },
      });
      tl.fromTo(seg, { width: '0%' }, { width: share, ease: 'power1.inOut', duration: 0.55 }, 0.1)
        .fromTo(o, { v: 0 }, { v: end, ease: 'power1.inOut', duration: 0.55, onUpdate: () => pct && (pct.textContent = fmt(o.v, 2)) }, 0.1);
      if (pin) tl.to({}, { duration: 0.45 });
    };
    // Media queries on the chapter's own height, so a resize across the threshold switches mode.
    const need = content.offsetHeight + 24;
    mm.add(`(min-height: ${need}px)`, () => build(true));
    mm.add(`(max-height: ${need - 0.02}px)`, () => build(false));
  });

  // Timeline: the line draws down as the history scrolls by.
  document.querySelectorAll('[data-timeline]').forEach((list) => {
    const line = list.querySelector('[data-timeline-line]');
    gsap.fromTo(line, { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: list, start: 'top 75%', end: 'bottom 60%', scrub: true },
    });
  });

  // Ratio fills grow to their width; quarterly bars rise from the axis; the price line draws on.
  document.querySelectorAll('[data-fill]').forEach((el) => {
    gsap.from(el, { width: 0, duration: 1.6, ease, scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
  document.querySelectorAll('[data-bars]').forEach((svg) => {
    gsap.from(svg.querySelectorAll('[data-bar]'), {
      scaleY: 0, duration: 1.1, ease, stagger: 0.07, scrollTrigger: { trigger: svg, start: 'top 80%', once: true },
    });
  });
  document.querySelectorAll('[data-draw]').forEach((path) => {
    const len = path.getTotalLength();
    gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, {
      strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut', scrollTrigger: { trigger: path, start: 'top 80%', once: true },
    });
  });

  window.addEventListener('load', () => ScrollTrigger.refresh());
}
