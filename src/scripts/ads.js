// AdSense loads last: after the page has drawn and the browser is idle, and only if a page has an ad unit.
// Nothing here runs until SITE.adsense is filled in (no unit is rendered before that).
const units = document.querySelectorAll('ins.adsbygoogle');
if (units.length) {
  const client = units[0].dataset.adClient;
  const start = () => {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
    s.crossOrigin = 'anonymous';
    s.onload = () => units.forEach(() => (window.adsbygoogle = window.adsbygoogle || []).push({}));
    document.head.appendChild(s);
  };
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
  if (document.readyState === 'complete') idle(start);
  else window.addEventListener('load', () => idle(start), { once: true });
}
