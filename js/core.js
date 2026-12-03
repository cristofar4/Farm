/* =========================================================
   FIELD — core: helpers, smooth scroll, cursor, reveals,
   basket and the germination preloader
   ========================================================= */
(() => {
  const F = (window.FIELD = {});
  gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const NS = 'http://www.w3.org/2000/svg';
  const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  Object.assign(F, { $, $$, clamp, lerp, NS, isTouch, reduce, velocity: 0 });
  if (isTouch) document.documentElement.classList.add('is-touch');

  /* deterministic random, so generated art looks the same every visit */
  F.rng = (seed = 1) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* hide a stroke so it can be drawn on; the extra gap keeps round caps from showing as dots */
  F.prepDraw = (els) => {
    (Array.isArray(els) ? els : [els]).forEach((p) => {
      const L = p.getTotalLength();
      gsap.set(p, { strokeDasharray: `${L} ${L + 12}`, strokeDashoffset: L + 6 });
    });
  };

  /* run a callback every frame only while an element is on screen */
  F.whileVisible = (el, fn, margin = '10%') => {
    let on = false;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { on = e.isIntersecting; });
    }, { rootMargin: margin });
    io.observe(el);
    gsap.ticker.add((time, delta) => { if (on) fn(time, delta); });
  };

  /* pointer position, shared */
  F.mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  addEventListener('pointermove', (e) => { F.mouse.x = e.clientX; F.mouse.y = e.clientY; }, { passive: true });

  /* ---------- Smooth scroll ---------- */
  F.initScroll = () => {
    if (!reduce && window.Lenis) {
      const lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 1 });
      F.lenis = lenis;
      lenis.on('scroll', (e) => { ScrollTrigger.update(); F.velocity = e.velocity || 0; });
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      let last = scrollY;
      gsap.ticker.add(() => { F.velocity = lerp(F.velocity, scrollY - last, 0.3); last = scrollY; });
    }

    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href');
      if (id === '#') { e.preventDefault(); return; }
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (F.closeMenu) F.closeMenu();
      F.scrollTo(target);
    });
  };

  F.scrollTo = (target) => {
    if (F.lenis) F.lenis.scrollTo(target, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  /* ---------- Cursor ---------- */
  F.initCursor = () => {
    if (isTouch) return;
    const c = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power2' });
    const dy = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power2' });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.5, ease: 'power3' });
    const ry = gsap.quickTo(ring, 'y', { duration: 0.5, ease: 'power3' });
    gsap.set([dot, ring], { x: F.mouse.x, y: F.mouse.y });

    addEventListener('pointermove', (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
    document.addEventListener('pointerleave', () => c.classList.add('is-hidden'));
    document.addEventListener('pointerenter', () => c.classList.remove('is-hidden'));

    const dark = '.walk, .box, .visits, .faq, .meadow, .sunrise';
    document.addEventListener('pointerover', (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const inSoil = t.closest('.soil__panel');
      const lab = inSoil ? null : t.closest('[data-cursor]');
      const link = t.closest('a, button, input, label, [role="radio"]');
      c.classList.toggle('is-hidden', !!inSoil && !link);
      c.classList.toggle('has-label', !!lab);
      c.classList.toggle('is-link', !!link && !lab);
      c.classList.toggle('is-dark', !!t.closest(dark));
      if (lab) label.textContent = lab.dataset.cursor;
    });
    addEventListener('pointerdown', () => gsap.to(ring, { scale: 0.8, duration: 0.2 }));
    addEventListener('pointerup', () => gsap.to(ring, { scale: 1, duration: 0.5, ease: 'elastic.out(1, .4)' }));
  };

  /* ---------- Magnetic buttons ---------- */
  F.initMagnetic = () => {
    if (isTouch || reduce) return;
    $$('.magnetic').forEach((el) => {
      const inner = el.querySelector('.btn__text') || el;
      const opts = { duration: 0.7, ease: 'elastic.out(1, 0.45)' };
      const xTo = gsap.quickTo(el, 'x', opts), yTo = gsap.quickTo(el, 'y', opts);
      const ixTo = gsap.quickTo(inner, 'x', opts), iyTo = gsap.quickTo(inner, 'y', opts);
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const mx = e.clientX - (r.left + r.width / 2), my = e.clientY - (r.top + r.height / 2);
        xTo(mx * 0.28); yTo(my * 0.38); ixTo(mx * 0.12); iyTo(my * 0.14);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); ixTo(0); iyTo(0); });
    });
  };

  /* ---------- Text splitting ---------- */
  F.splitWords = (el) => {
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const o = document.createElement('span'); o.className = 'w';
            const i = document.createElement('span'); i.className = 'wi'; i.textContent = part;
            o.appendChild(i); frag.appendChild(o);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.matches('svg, br, .w')) walk(n);
      });
    };
    walk(el);
    return $$('.wi', el);
  };

  F.splitChars = (text) =>
    text.split(' ').map((word) =>
      `<span class="ci__mask">${Array.from(word).map((ch) => `<span class="c">${ch}</span>`).join('')}</span>`
    ).join(' ');

  /* ---------- Scroll reveals ---------- */
  F.initReveals = () => {
    $$('[data-split]').forEach((el) => {
      const words = F.splitWords(el);
      if (reduce) return;
      gsap.from(words, {
        yPercent: 118, rotate: 7, transformOrigin: '0% 100%',
        duration: 1.2, ease: 'expo.out', stagger: 0.07,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      });
    });
  };

  F.initCounters = () => {
    $$('[data-count]').forEach((el) => {
      const end = +el.dataset.count, suffix = el.dataset.suffix || '';
      const o = { v: 0 };
      el.textContent = (reduce ? end : 0) + suffix;
      if (reduce) return;
      ScrollTrigger.create({
        trigger: el, start: 'top 92%', once: true,
        onEnter: () => gsap.to(o, { v: end, duration: 2.2, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(o.v) + suffix; } }),
      });
    });
  };

  /* ---------- Basket ---------- */
  F.basket = { count: 0 };
  F.addToBasket = (n = 1, fromEl, imgSrc) => {
    const b = $('.basket'), countEl = $('.basket__count');
    const done = () => {
      F.basket.count += n;
      countEl.textContent = F.basket.count;
      b.setAttribute('aria-label', `Basket, ${F.basket.count} item${F.basket.count === 1 ? '' : 's'}`);
      gsap.fromTo(b, { rotate: -22, scale: 1.18 }, { rotate: 0, scale: 1, duration: 1, ease: 'elastic.out(1, 0.3)' });
      gsap.fromTo(countEl, { scale: 1.9 }, { scale: 1, duration: 0.6, ease: 'back.out(3)' });
    };
    if (!fromEl || reduce) return done();
    const fr = fromEl.getBoundingClientRect(), br = b.getBoundingClientRect();
    const size = 56;
    const fly = document.createElement('div');
    fly.className = 'token is-flying';
    fly.style.cssText = `--t:${size}px;width:${size}px;height:${size}px;left:${fr.left + fr.width / 2 - size / 2}px;top:${fr.top + fr.height / 2 - size / 2}px;background:var(--lime)`;
    if (imgSrc) fly.innerHTML = `<img src="${imgSrc}" alt="">`;
    document.body.appendChild(fly);
    const dx = br.left + br.width / 2 - (fr.left + fr.width / 2);
    const dy = br.top + br.height / 2 - (fr.top + fr.height / 2);
    const peak = Math.min(dy, 0) - 160;
    gsap.timeline({ onComplete: () => { fly.remove(); done(); } })
      .to(fly, { x: dx, duration: 0.95, ease: 'power1.inOut' }, 0)
      .to(fly, { keyframes: [{ y: peak, duration: 0.45, ease: 'power2.out' }, { y: dy, duration: 0.5, ease: 'power2.in' }] }, 0)
      .to(fly, { scale: 0.35, rotate: 200, duration: 0.95, ease: 'power2.in' }, 0);
  };

  /* ---------- Preloader: germination ---------- */
  F.preloader = (onDone) => {
    const pl = $('.preloader');
    if (!pl) { onDone(); return; }
    if (reduce) { pl.remove(); onDone(); return; }

    const html = document.documentElement;
    html.classList.add('is-loading');
    if (F.lenis) F.lenis.stop();

    const num = $('.pl__num'), o = { v: 0 };
    F.prepDraw(['.pl__stem', '.pl__root', '.pl__soil'].map((s) => $(s)));
    gsap.set('.pl__leaf--l', { scale: 0, svgOrigin: '80 66' });
    gsap.set('.pl__leaf--r', { scale: 0, svgOrigin: '80 58' });
    gsap.set('.pl__seed', { y: -170, opacity: 0 });

    gsap.timeline()
      .to('.pl__soil', { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' }, 0)
      .to('.pl__seed', { y: 0, opacity: 1, duration: 0.75, ease: 'bounce.out' }, 0.1)
      .to('.pl__seed', { scaleX: 1.25, scaleY: 0.75, svgOrigin: '80 112', duration: 0.14, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 0.85)
      .to('.pl__root', { strokeDashoffset: 0, duration: 0.6, ease: 'power2.out' }, 0.9)
      .to('.pl__stem', { strokeDashoffset: 0, duration: 0.7, ease: 'power2.out' }, 1.1)
      .to('.pl__leaf--l', { scale: 1, duration: 0.7, ease: 'back.out(2.2)' }, 1.5)
      .to('.pl__leaf--r', { scale: 1, duration: 0.7, ease: 'back.out(2.2)' }, 1.62)
      .to(o, { v: 100, duration: 2.15, ease: 'power2.inOut', onUpdate: () => { num.textContent = String(Math.round(o.v)).padStart(2, '0'); } }, 0)
      .to('.pl__center', { y: -46, opacity: 0, duration: 0.55, ease: 'power3.in' }, 2.3)
      .to('.pl__half--top', { yPercent: -101, duration: 1.15, ease: 'expo.inOut' }, 2.6)
      .to('.pl__half--bottom', { yPercent: 101, duration: 1.15, ease: 'expo.inOut' }, 2.6)
      .add(onDone, 2.9)
      .add(() => {
        pl.remove();
        html.classList.remove('is-loading');
        if (F.lenis) F.lenis.start();
        ScrollTrigger.refresh();
      }, 3.75);
  };
})();
