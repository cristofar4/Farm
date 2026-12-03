/* =========================================================
   FIELD — core: helpers, smooth scroll, buttons, reveals,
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

  F.scrollTo = (target, duration = 1.8) => {
    if (F.lenis) F.lenis.scrollTo(target, { duration, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else if (typeof target === 'number') window.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
    else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  /* a "skip" pill that appears while a pinned scene holds the page */
  F.addSkip = (st) => {
    let el = $('.skip');
    if (!el) {
      el = document.createElement('button');
      el.type = 'button'; el.className = 'skip';
      el.innerHTML = '<span class="skip__icon"><svg class="skip__ring" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15"/></svg><svg aria-hidden="true"><use href="#i-arrow"/></svg></span><span>Skip ahead</span>';
      el.setAttribute('aria-label', 'Skip this animation and go to the next section');
      document.body.appendChild(el);
      el.addEventListener('click', () => { if (el._st) F.scrollTo(el._st.end + 4, 1.1); });
    }
    const ring = el.querySelector('.skip__ring circle');
    ScrollTrigger.create({
      start: () => st.start + 40, end: () => st.end - 20,
      onToggle: (s) => { el.classList.toggle('is-on', s.isActive); if (s.isActive) el._st = st; },
      onUpdate: (s) => { ring.style.strokeDashoffset = (94.3 * (1 - s.progress)).toFixed(1); },
    });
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

  /* ---------- Buttons ----------
     letters roll over, the fill grows from where the pointer came in
     and drains out where it left, a press squashes the button and
     throws a little burst of leaves */
  F.rollText = (host, text) => {
    host.textContent = '';
    const roll = document.createElement('span');
    roll.className = 'btn__roll'; roll.setAttribute('aria-hidden', 'true');
    Array.from(text).forEach((ch, i) => {
      const c = document.createElement('span');
      c.className = 'btn__ch'; c.style.setProperty('--i', i); c.textContent = ch;
      roll.appendChild(c);
    });
    host.appendChild(roll);
    return roll;
  };
  F.setBtnLabel = (btn, text) => {
    const t = btn.querySelector('.btn__text');
    const icon = t.querySelector('svg');
    F.rollText(t, text);
    if (icon) t.appendChild(icon);
    btn.setAttribute('aria-label', text);
  };

  const LEAF_COLORS = ['#d3e86b', '#e5622a', '#f6b23c', '#5aa23e', '#9bbf45'];
  F.leafBurst = (x, y, n = 9) => {
    if (reduce) return;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('span');
      el.className = 'burst-leaf';
      el.style.left = x + 'px'; el.style.top = y + 'px';
      el.style.color = LEAF_COLORS[i % LEAF_COLORS.length];
      el.innerHTML = '<svg viewBox="0 0 60 120"><use href="#i-leaf"/></svg>';
      document.body.appendChild(el);
      const ang = (-90 + (i / (n - 1) - 0.5) * 150 + (Math.random() - 0.5) * 18) * (Math.PI / 180);
      const sp = 70 + Math.random() * 60;
      const dx = Math.cos(ang) * sp, up = Math.sin(ang) * sp;
      gsap.set(el, { scale: 0.4 + Math.random() * 0.5, rotation: Math.random() * 360 });
      gsap.timeline({ onComplete: () => el.remove() })
        .to(el, { x: dx, duration: 1.1, ease: 'power1.out' }, 0)
        .to(el, { y: up, duration: 0.42, ease: 'power2.out' }, 0)
        .to(el, { y: up + 90 + Math.random() * 40, duration: 0.7, ease: 'power1.in' }, 0.42)
        .to(el, { rotation: `+=${(Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 260)}`, duration: 1.12, ease: 'none' }, 0)
        .to(el, { opacity: 0, duration: 0.35 }, 0.78);
    }
  };

  F.wireButton = (btn) => {
    {
      const t = btn.querySelector('.btn__text');
      if (!t || btn.dataset.wired) return;
      btn.dataset.wired = '1';
      const icon = t.querySelector('svg');
      const label = t.textContent.replace(/\s+/g, ' ').trim();
      if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', label);
      F.rollText(t, label);
      if (icon) t.appendChild(icon);

      const fill = btn.querySelector('.btn__fill');
      const at = (e) => { const r = btn.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, r }; };
      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch') return;
        btn.classList.add('is-hover');
        if (!fill) return;
        const { x, y, r } = at(e);
        const d = Math.hypot(r.width, r.height) * 2.1;
        gsap.set(fill, { left: x, top: y, width: d, height: d, xPercent: -50, yPercent: -50 });
        gsap.fromTo(fill, { scale: 0 }, { scale: 1, duration: reduce ? 0 : 0.7, ease: 'power3.out', overwrite: true });
      });
      btn.addEventListener('pointerleave', (e) => {
        btn.classList.remove('is-hover');
        if (!fill || e.pointerType === 'touch') return;
        const { x, y } = at(e);
        gsap.set(fill, { left: x, top: y });
        gsap.to(fill, { scale: 0, duration: reduce ? 0 : 0.6, ease: 'power3.inOut', overwrite: true });
      });
      btn.addEventListener('pointerdown', () => { if (!reduce) gsap.to(btn, { scale: 0.93, duration: 0.18, ease: 'power2.out' }); });
      const release = () => { if (!reduce) gsap.to(btn, { scale: 1, duration: 0.8, ease: 'elastic.out(1.1, 0.35)' }); };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('click', (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
        F.leafBurst(x, y);
      });
    }
  };

  F.initButtons = () => {
    $$('.btn').forEach(F.wireButton);

    /* the small rolling labels outside the main buttons */
    $$('[data-roll]').forEach((el) => {
      const label = el.textContent.trim();
      F.rollText(el, label);
      const host = el.closest('a, button');
      if (host && !host.getAttribute('aria-label')) host.setAttribute('aria-label', label);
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
