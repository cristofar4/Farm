/* =========================================================
   FIELD — boot
   ========================================================= */
(() => {
  const F = window.FIELD;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) window.scrollTo(0, 0);

  const safe = (name, fn) => {
    try { fn(); } catch (err) { console.error(`[FIELD] ${name} failed:`, err); }
  };

  safe('scroll', F.initScroll);
  safe('buttons', F.initButtons);
  safe('magnetic', F.initMagnetic);
  safe('nav', F.initNav);
  safe('hero', F.initHero);
  safe('ribbons', F.initRibbons);
  // pinned sections, created in page order
  safe('clock', F.initClock);
  safe('farm', F.initFarm);
  safe('grow', F.initGrow);
  safe('box', F.initBox);
  safe('tickets', F.initTickets);
  safe('route', F.initRoute);
  safe('soil', F.initSoil);
  safe('tags', F.initTags);
  safe('packets', F.initPackets);
  safe('faq', F.initFaq);
  safe('join', F.initJoin);
  safe('meadow', F.initMeadow);
  safe('reveals', F.initReveals);
  safe('counters', F.initCounters);

  F.preloader(() => safe('hero intro', () => F.heroIntro && F.heroIntro()));

  addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
