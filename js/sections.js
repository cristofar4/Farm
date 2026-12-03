/* =========================================================
   FIELD — sections
   ========================================================= */
(() => {
  const F = window.FIELD;
  const { $, $$, clamp, lerp, NS, isTouch, reduce } = F;

  /* =======================================================
     NAV — the Sun Path
     Menu items sit on the sun's arc. The sun travels to the
     section you are reading, dawn at the top of the page,
     moonrise at the footer. The arc relaxes once you scroll.
     ======================================================= */
  F.initNav = () => {
    const nav = $('#nav');
    const arc = $('#arcPath'), line = $('.sunpath__line'), trace = $('.sunpath__trace');
    const sun = $('.sunpath__sun'), core = $('.sunpath__core'), rays = $$('.sunpath__rays path'), bite = $('.sunpath__moonbite');
    const links = $$('.sp-link');
    const offsets = links.map((l) => parseFloat(l.querySelector('textPath').getAttribute('startOffset')) / 100);
    const state = { k: 0, p: 0.025, target: 0.025 };
    const shape = (k) => {
      const ey = lerp(80, 58, k), cy = lerp(-18, 26, k);
      return `M20,${ey.toFixed(2)} Q380,${cy.toFixed(2)} 740,${ey.toFixed(2)}`;
    };

    const ticksG = $('.sunpath__ticks');
    const ticks = offsets.map(() => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', 3.2); ticksG.appendChild(c); return c;
    });

    /* letters ride a wave across the arc on hover */
    links.forEach((l) => {
      const text = l.querySelector('text'), tp = l.querySelector('textPath');
      const base = parseFloat(text.getAttribute('dy')) || 0;
      text.removeAttribute('dy');
      const chars = Array.from(tp.textContent);
      tp.textContent = '';
      const spans = chars.map((ch) => { const t = document.createElementNS(NS, 'tspan'); t.textContent = ch; tp.appendChild(t); return t; });
      const o = { t: 1 }, n = spans.length;
      const apply = () => {
        let prev = 0;
        spans.forEach((s, i) => {
          const local = clamp(o.t * (n + 5) - i, 0, 5) / 5;
          const y = -7 * Math.sin(Math.PI * local);
          s.setAttribute('dy', ((i === 0 ? base : 0) + y - prev).toFixed(2));
          prev = y;
        });
      };
      apply();
      l.addEventListener('mouseenter', () => { if (!reduce) gsap.fromTo(o, { t: 0 }, { t: 1, duration: 0.75, ease: 'none', onUpdate: apply }); });
      l.setAttribute('aria-label', chars.join(''));
    });

    let lastD = '', L = 1;
    const sunColors = ['#f39a4a', '#f6b23c', '#f6c445', '#f6b23c', '#ef7a37', '#e5622a'];
    const render = () => {
      const d = shape(state.k);
      if (d !== lastD) {
        arc.setAttribute('d', d); line.setAttribute('d', d); trace.setAttribute('d', d);
        lastD = d; L = arc.getTotalLength();
        ticks.forEach((c, i) => { const pt = arc.getPointAtLength(offsets[i] * L); c.setAttribute('cx', pt.x.toFixed(2)); c.setAttribute('cy', pt.y.toFixed(2)); });
      }
      const pt = arc.getPointAtLength(clamp(state.p, 0, 1) * L);
      sun.setAttribute('transform', `translate(${pt.x.toFixed(2)},${pt.y.toFixed(2)})`);
      trace.style.strokeDasharray = `${(state.p * L).toFixed(1)} 3000`;
      ticks.forEach((c, i) => c.classList.toggle('is-on', state.p >= offsets[i] - 0.004));
      const moon = clamp((state.p - 0.925) / 0.045, 0, 1);
      const col = gsap.utils.interpolate(gsap.utils.interpolate(sunColors, clamp(state.p, 0, 1)), '#24476b', moon);
      core.style.fill = col;
      rays.forEach((r) => { r.style.stroke = col; r.style.opacity = 1 - moon; });
      bite.setAttribute('cx', lerp(40, 6.5, moon).toFixed(2));
    };

    /* map scroll position onto the arc, section by section */
    const anchors = links.map((l, i) => ({ el: document.getElementById(l.dataset.target), off: offsets[i], link: l, top: 0 }));
    let pts = [];
    const measure = () => {
      const max = ScrollTrigger.maxScroll(window);
      anchors.forEach((a) => { a.top = a.el.getBoundingClientRect().top + scrollY; });
      pts = [{ y: 0, p: 0.025 }];
      anchors.forEach((a) => pts.push({ y: Math.max(pts[pts.length - 1].y + 1, a.top - innerHeight * 0.3), p: a.off }));
      pts.push({ y: Math.max(pts[pts.length - 1].y + 1, max), p: 0.975 });
    };
    ScrollTrigger.addEventListener('refresh', measure);
    measure();

    let active = null;
    const update = () => {
      const y = scrollY;
      let p = pts[pts.length - 1].p;
      for (let i = 0; i < pts.length - 1; i++) {
        if (y <= pts[i + 1].y) { p = lerp(pts[i].p, pts[i + 1].p, clamp((y - pts[i].y) / (pts[i + 1].y - pts[i].y), 0, 1)); break; }
      }
      state.target = p;
      let cur = null;
      anchors.forEach((a) => { if (y >= a.top - innerHeight * 0.45) cur = a.link; });
      if (cur !== active) { links.forEach((l) => l.classList.toggle('is-active', l === cur)); active = cur; }
    };

    let lastP = -1, lastK = -1, condensed = false;
    gsap.ticker.add(() => {
      const c = scrollY > 140;
      if (c !== condensed) {
        condensed = c;
        nav.classList.toggle('is-condensed', c);
        gsap.to(state, { k: c ? 1 : 0, duration: reduce ? 0 : 1, ease: 'power3.inOut', overwrite: true });
      }
      update();
      state.p = reduce ? state.target : lerp(state.p, state.target, 0.075);
      if (Math.abs(state.p - lastP) > 0.0002 || state.k !== lastK) { render(); lastP = state.p; lastK = state.k; }
    });

    /* ---- Mobile: sunrise menu ---- */
    const btn = $('.nav__menu-btn'), menu = $('#sunrise'), close = $('.sunrise__close');
    let open = false, cx = 0, cy = 0, R = 0;
    const openMenu = () => {
      if (open) return;
      open = true;
      const r = btn.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      R = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 20;
      btn.setAttribute('aria-expanded', 'true'); menu.setAttribute('aria-hidden', 'false');
      if (F.lenis) F.lenis.stop();
      gsap.timeline()
        .set(menu, { visibility: 'visible' })
        .fromTo(menu, { clipPath: `circle(0px at ${cx}px ${cy}px)` }, { clipPath: `circle(${R}px at ${cx}px ${cy}px)`, duration: reduce ? 0 : 0.95, ease: 'expo.inOut' })
        .fromTo('.sunrise__sun', { y: 220 }, { y: 0, duration: 1.6, ease: 'expo.out' }, 0.25)
        .fromTo('.sr__label', { yPercent: 115 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07 }, 0.45)
        .fromTo('.sr__stem', { scaleY: 0 }, { scaleY: 1, duration: 0.8, ease: 'power3.out', stagger: 0.07 }, 0.55)
        .fromTo('.sr__num', { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.07 }, 0.7)
        .fromTo(['.sunrise__shop', '.sunrise__close'], { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', stagger: 0.1 }, 0.7);
      setTimeout(() => close.focus(), 400);
    };
    const closeMenu = () => {
      if (!open) return;
      open = false;
      btn.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-hidden', 'true');
      gsap.to(menu, {
        clipPath: `circle(0px at ${cx}px ${cy}px)`, duration: reduce ? 0 : 0.75, ease: 'expo.inOut',
        onComplete: () => gsap.set(menu, { visibility: 'hidden' }),
      });
      if (F.lenis) F.lenis.start();
      btn.focus({ preventScroll: true });
    };
    F.closeMenu = closeMenu;
    btn.addEventListener('click', openMenu);
    close.addEventListener('click', closeMenu);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  };

  /* =======================================================
     HERO — the field is cut into furrows that grow out of
     the ground, sway in an idle breeze and lift where the
     cursor passes, like wind moving across a crop
     ======================================================= */
  F.initHero = () => {
    const hero = $('.hero'), field = $('.field');
    const src = field.dataset.img;
    const n = innerWidth < 700 ? 7 : 12;
    field.style.setProperty('--n', n);
    const strips = [], imgs = [];
    for (let i = 0; i < n; i++) {
      const s = document.createElement('div'); s.className = 'strip'; s.style.setProperty('--i', i);
      const im = document.createElement('div'); im.className = 'strip__img'; im.style.backgroundImage = `url(${src})`;
      s.appendChild(im); field.appendChild(s); strips.push(s); imgs.push(im);
    }
    const setW = () => field.style.setProperty('--fw', field.offsetWidth + 'px');
    setW();
    addEventListener('resize', setW);

    /* breathing organic edge */
    if (!reduce) {
      gsap.to('#heroClipPath', {
        attr: { d: 'M0.15,0 C0.05,0.2 0.21,0.37 0.1,0.56 C0.02,0.74 0.11,0.9 0.03,1 L1,1 L1,0 Z' },
        duration: 6, ease: 'sine.inOut', yoyo: true, repeat: -1,
      });
    }

    const wind = { mx: 0.5, inf: 0, scroll: 0 };
    hero.addEventListener('pointermove', (e) => {
      const r = field.getBoundingClientRect();
      wind.mx = (e.clientX - r.left) / r.width;
      gsap.to(wind, { inf: 1, duration: 0.6, overwrite: 'auto' });
    });
    hero.addEventListener('pointerleave', () => gsap.to(wind, { inf: 0, duration: 1.4, overwrite: 'auto' }));
    ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', onUpdate: (s) => { wind.scroll = s.progress; } });

    if (!reduce) {
      F.whileVisible(hero, () => {
        const t = gsap.ticker.time;
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n;
          const idle = Math.sin(t * 1.1 + i * 0.55) * 7;
          const bump = wind.inf * -40 * Math.exp(-Math.pow((u - wind.mx) / 0.13, 2));
          const sink = wind.scroll * (50 + ((i * 5) % 7) * 26);
          imgs[i].style.transform = `translate3d(0,${(idle + bump + sink).toFixed(2)}px,0)`;
        }
      });
      gsap.to('.hero__copy', { y: -80, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hero__seal', { y: -120, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }

    /* the swinging harvest tag */
    const tag = $('.harvest-tag'), card = $('.harvest-tag__card');
    const swing = { a: 0, v: 0, on: false };
    let lastX = null;
    card.addEventListener('pointermove', (e) => {
      if (lastX !== null) swing.v += clamp(e.clientX - lastX, -30, 30) * 0.05;
      lastX = e.clientX;
    });
    card.addEventListener('pointerleave', () => { lastX = null; });
    F.whileVisible(hero, () => {
      if (!swing.on) return;
      const idle = reduce ? 0 : Math.sin(gsap.ticker.time * 1.3) * 2.2;
      swing.v += -swing.a * 0.025; swing.v *= 0.95; swing.a += swing.v;
      tag.style.transform = `rotate(${(idle + swing.a).toFixed(2)}deg)`;
    });

    const swash = $('.hero__swash path');
    F.prepDraw(swash);

    F.heroIntro = () => {
      if (reduce) {
        gsap.set(swash, { strokeDashoffset: 0 });
        $$('.hl').forEach((h) => h.classList.add('is-open'));
        swing.on = true;
        return;
      }
      gsap.timeline()
        .from(strips, { yPercent: 104, duration: 1.6, ease: 'expo.out', stagger: 0.055 }, 0)
        .from('.hw', { yPercent: 118, rotate: 6, duration: 1.3, ease: 'expo.out', stagger: 0.08 }, 0.12)
        .add(() => $$('.hl').forEach((h) => h.classList.add('is-open')), 1.7)
        .to(swash, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' }, 1.05)
        .from(['.hero__eyebrow', '.hero__lede', '.hero__ctas', '.hero__sign'], { y: 26, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1 }, 0.5)
        .from(['.nav__logo', '.nav__path', '.nav__actions'], { y: -30, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1 }, 0.4)
        .from('.hero__seal', { scale: 0, rotate: -140, duration: 1.5, ease: 'back.out(1.5)' }, 0.75)
        .from(tag, { y: -480, rotate: 14, duration: 1.8, ease: 'elastic.out(1, 0.5)', onComplete: () => { gsap.set(tag, { clearProps: 'transform' }); swing.on = true; } }, 0.85)
        .from('.hero__note', { opacity: 0, y: 14, duration: 0.8 }, 1.7)
        .from('.ribbons', { opacity: 0, y: 60, duration: 1.2, ease: 'power3.out' }, 1.0);
    };
  };

  /* =======================================================
     RIBBONS — two wavy bands of text flowing in opposite
     directions; scroll faster and the wind picks up
     ======================================================= */
  F.initRibbons = () => {
    const sec = $('.ribbons'), svg = $('.ribbons__svg');
    const pA = $('#ribbonA'), pB = $('#ribbonB'), tA = $('#ribbonTextA'), tB = $('#ribbonTextB');
    const S = '  ';
    const phraseA = `Harvested fresh${S}✦${S}Seasonal by nature${S}✦${S}From our farm to you${S}✦${S}`;
    const phraseB = `Grown with care${S}•${S}Picked this morning${S}•${S}Rooted in the land${S}•${S}`;
    let W = 0, H = 0, unitA = 400, unitB = 400, offA = 0, offB = 0, amp = 0, phase = 0;

    const measure = (phrase, cls) => {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('class', cls); t.textContent = phrase;
      svg.appendChild(t);
      const w = t.getComputedTextLength();
      t.remove();
      return w || 400;
    };
    const size = () => {
      W = svg.clientWidth; H = svg.clientHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      unitA = measure(phraseA, 'ribbons__text ribbons__text--a');
      unitB = measure(phraseB, 'ribbons__text ribbons__text--b');
      tA.textContent = phraseA.repeat(Math.ceil((W * 1.5 + unitA) / unitA) + 1);
      tB.textContent = phraseB.repeat(Math.ceil((W * 1.5 + unitB) / unitB) + 1);
      offB = -unitB;
    };
    const wave = (cy, a, freq, ph) => {
      const step = 36, pts = [];
      for (let x = -120; x <= W + 120; x += step) pts.push([x, cy + a * Math.sin((x / W) * Math.PI * 2 * freq + ph)]);
      let d = `M${pts[0][0]},${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
        d += ` Q${pts[i][0]},${pts[i][1].toFixed(1)} ${mx},${my.toFixed(1)}`;
      }
      return d;
    };
    const draw = () => {
      pA.setAttribute('d', wave(H * 0.58, 24 + amp, 1.15, phase));
      pB.setAttribute('d', wave(H * 0.42, 18 + amp * 0.6, 0.9, -phase * 0.8 + 2.2));
      tA.setAttribute('startOffset', offA.toFixed(1));
      tB.setAttribute('startOffset', offB.toFixed(1));
    };
    size(); draw();
    ScrollTrigger.addEventListener('refresh', () => { size(); draw(); });
    if (reduce) return;
    F.whileVisible(sec, () => {
      const v = Math.abs(F.velocity || 0);
      amp = lerp(amp, Math.min(v * 1.1, 34), 0.06);
      phase += 0.01 + Math.min(v, 60) * 0.0009;
      const speed = 0.7 + Math.min(v * 0.22, 9);
      offA -= speed; offB += speed * 0.85;
      if (offA <= -unitA) offA += unitA;
      if (offB >= 0) offB -= unitB;
      draw();
    });
  };

  /* =======================================================
     HARVEST CLOCK — a giant almanac wheel rising like the
     sun. Scroll turns the seasons; each crop comes round to
     "now" at its peak month
     ======================================================= */
  const PRODUCE = [
    { name: 'Leafy greens', img: 'greens', short: 'greens', month: 3, start: 2, span: 4, season: 'Mar – Jun', note: 'Chard, spinach and kale, cut in the cool of the morning and in your kitchen by lunch.' },
    { name: 'Strawberries', img: 'strawberries', short: 'berries', month: 5, start: 4, span: 3, season: 'May – Jul', note: 'Sun-warm, picked ripe and never shipped green. The first real taste of summer.' },
    { name: 'Heirloom tomatoes', img: 'tomatoes', short: 'tomatoes', month: 7, start: 6, span: 3, season: 'Jul – Sep', note: 'Old varieties chosen for flavour, not shelf life. Striped, ribbed and gloriously uneven.' },
    { name: 'Red onions', img: 'onions', short: 'onions', month: 8, start: 7, span: 3, season: 'Aug – Oct', note: 'Cured slowly in the barn so they stay sweet and keep right through the winter.' },
    { name: 'Farm carrots', img: 'carrots', short: 'carrots', month: 9, start: 8, span: 4, season: 'Sep – Dec', note: 'Grown in deep, loose soil and pulled with their tops on. Sweeter after the first frost.' },
    { name: 'Potatoes', img: 'potatoes', short: 'potatoes', month: 10, start: 8, span: 5, season: 'Sep – Jan', note: 'Lifted by hand, dried in the field and stored in the dark. Floury, buttery, honest.' },
  ];
  F.PRODUCE = PRODUCE;

  F.initClock = () => {
    const sec = $('.clock'), wheel = $('.clock__wheel'), itemsWrap = $('.clock__items'), monthsG = $('.clock__months');
    const info = $('.clock__info'), seasonArc = $('.clock__ring-season'), monthBg = $('.clock__month');
    const M = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    M.forEach((m, i) => {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', 500); t.setAttribute('y', 26); t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'middle');
      t.setAttribute('transform', `rotate(${i * 30} 500 500)`); t.textContent = m;
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', 500); l.setAttribute('x2', 500); l.setAttribute('y1', 6); l.setAttribute('y2', 20);
      l.setAttribute('transform', `rotate(${i * 30 + 15} 500 500)`);
      monthsG.append(t, l);
    });

    const angles = PRODUCE.map((p) => p.month * 30);
    const els = PRODUCE.map((p, i) => {
      const d = document.createElement('div');
      d.className = 'clock__item';
      d.innerHTML = `<img src="assets/img/${p.img}.webp" alt=""><span>${p.short}</span>`;
      const a = (angles[i] * Math.PI) / 180;
      d.style.left = `${50 + 37 * Math.sin(a)}%`;
      d.style.top = `${50 - 37 * Math.cos(a)}%`;
      itemsWrap.appendChild(d);
      return d;
    });

    const blocks = PRODUCE.map((p, i) => {
      const b = document.createElement('div');
      b.className = 'ci';
      b.innerHTML =
        `<p class="ci__meta"><span>No. 0${i + 1}</span><i></i><span>In season ${p.season}</span></p>` +
        `<h3 class="ci__name">${F.splitChars(p.name)}</h3>` +
        `<p class="ci__note">${p.note}</p>` +
        `<button class="ci__add" type="button">Add to basket <svg aria-hidden="true"><use href="#i-plus"/></svg></button>`;
      b.querySelector('.ci__add').addEventListener('click', (e) => F.addToBasket(1, e.currentTarget, `assets/img/${p.img}.webp`));
      info.appendChild(b);
      return b;
    });

    const C = 2 * Math.PI * 475;
    const setSeason = (p, instant) => {
      const len = (p.span / 12) * C;
      const rot = -90 + p.start * 30 - 15;
      gsap.to(seasonArc, { attr: { 'stroke-dasharray': `${len.toFixed(1)} ${C.toFixed(1)}` }, rotation: rot, svgOrigin: '500 500', duration: instant ? 0 : 0.9, ease: 'power3.inOut', overwrite: true });
    };

    let active = -1;
    const setActive = (i, instant) => {
      if (i === active) return;
      const prev = active; active = i;
      const sub = (b) => b.querySelectorAll('.ci__meta, .ci__note, .ci__add');
      if (prev >= 0) {
        const pb = blocks[prev];
        gsap.to(pb.querySelectorAll('.c'), { yPercent: -115, duration: 0.45, ease: 'power3.in', stagger: 0.012, overwrite: true });
        gsap.to(sub(pb), { opacity: 0, y: -12, duration: 0.3, overwrite: true });
        gsap.delayedCall(0.6, () => { if (active !== prev) pb.classList.remove('is-active'); });
      }
      const b = blocks[i];
      b.classList.add('is-active');
      const d = prev >= 0 && !instant ? 0.28 : 0;
      gsap.fromTo(b.querySelectorAll('.c'), { yPercent: 115 }, { yPercent: 0, duration: instant ? 0 : 1, ease: 'expo.out', stagger: 0.022, delay: d, overwrite: true });
      gsap.fromTo(sub(b), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: instant ? 0 : 0.8, ease: 'power3.out', stagger: 0.08, delay: d + 0.12, overwrite: true });
      setSeason(PRODUCE[i], instant);
      monthBg.textContent = FULL[PRODUCE[i].month];
      if (!instant && !reduce) gsap.fromTo(monthBg, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', overwrite: true });
    };

    const startRot = -angles[0], endRot = -angles[angles.length - 1];
    let cur = startRot, target = startRot, lastApplied = null;
    const applyRot = (rot) => {
      wheel.style.transform = `rotate(${rot.toFixed(3)}deg)`;
      els.forEach((el, i) => {
        const world = angles[i] + rot;
        const dist = Math.abs((((world % 360) + 540) % 360) - 180);
        const k = 1 + 0.42 * Math.max(0, 1 - dist / 24);
        el.style.transform = `rotate(${(-rot).toFixed(3)}deg) scale(${k.toFixed(3)})`;
        el.style.zIndex = dist < 12 ? 3 : 1;
      });
    };
    applyRot(cur);
    setActive(0, true);

    const n = PRODUCE.length;
    ScrollTrigger.create({
      trigger: sec, pin: '.clock__pin', start: 'top top',
      end: () => '+=' + Math.round((n - 1) * innerHeight * 0.8),
      onUpdate: (s) => {
        const f = s.progress * (n - 1), i0 = Math.min(n - 2, Math.floor(f));
        target = -lerp(angles[i0], angles[i0 + 1], gsap.parseEase('power2.inOut')(f - i0));
        setActive(Math.round(f));
      },
    });
    F.whileVisible(sec, () => {
      cur = reduce ? target : lerp(cur, target, 0.1);
      if (lastApplied === null || Math.abs(cur - lastApplied) > 0.01) { applyRot(cur); lastApplied = cur; }
    });
  };

  /* =======================================================
     WALK — a horizontal stroll past the animals, following
     a hen's footprints as she pecks her way along
     ======================================================= */
  F.initWalk = () => {
    const sec = $('.walk'), pin = $('.walk__pin'), track = $('.walk__track');
    const svg = $('.walk__trail'), path = $('.walk__trail-path'), printsG = $('.walk__prints');
    const chicken = $('.walk__chicken'), bar = $('.walk__progress span');
    const cards = $$('.walk__card'), intro = $('.walk__intro'), farmer = $('.walk__farmer');
    let prints = [], shown = 0;

    const build = () => {
      const W = track.scrollWidth, H = pin.clientHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.style.width = W + 'px';
      svg.setAttribute('height', H);
      const pts = [[intro.offsetLeft + intro.offsetWidth * 0.35, H * 0.9]];
      cards.forEach((c) => {
        const top = c.offsetTop + c.offsetHeight / 2 < H / 2;
        pts.push([c.offsetLeft + c.offsetWidth / 2, top ? H * 0.9 : H * 0.24]);
      });
      pts.push([farmer.offsetLeft - 40, H * 0.5]);
      // Catmull-Rom to Bezier
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
      }
      path.setAttribute('d', d);
      printsG.innerHTML = '';
      prints = [];
      const L = path.getTotalLength(), gap = 36;
      for (let s = 0, i = 0; s < L; s += gap, i++) {
        const p = path.getPointAtLength(s), q = path.getPointAtLength(Math.min(L, s + 1));
        const ang = Math.atan2(q.y - p.y, q.x - p.x);
        const side = i % 2 ? 1 : -1;
        const x = p.x + Math.cos(ang + Math.PI / 2) * 7 * side, y = p.y + Math.sin(ang + Math.PI / 2) * 7 * side;
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${((ang * 180) / Math.PI + 90).toFixed(1)})`);
        const u = document.createElementNS(NS, 'use');
        u.setAttribute('href', '#i-foot'); u.setAttribute('x', -8); u.setAttribute('y', -9); u.setAttribute('width', 16); u.setAttribute('height', 19);
        u.style.opacity = 0;
        g.appendChild(u); printsG.appendChild(g);
        prints.push({ x, y, ang, el: u });
      }
      shown = 0;
    };

    const getDist = () => Math.max(0, track.scrollWidth - innerWidth);
    const tween = gsap.to(track, { x: () => -getDist(), ease: 'none' });
    ScrollTrigger.create({
      trigger: sec, pin, start: 'top top',
      end: () => '+=' + getDist(),
      scrub: 1, animation: tween, invalidateOnRefresh: true,
      onRefresh: build,
    });
    build();

    $$('.walk__media img').forEach((img) => {
      gsap.fromTo(img, { xPercent: -7 }, {
        xPercent: 7, ease: 'none',
        scrollTrigger: { trigger: img.closest('.walk__card'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
      });
    });
    if (!reduce) {
      [...cards, farmer].forEach((c, i) => {
        gsap.from(c, {
          rotate: i % 2 ? 7 : -7, y: i % 2 ? -50 : 50, scale: 0.86, opacity: 0.2, ease: 'power2.out',
          scrollTrigger: { trigger: c, containerAnimation: tween, start: 'left 105%', end: 'left 55%', scrub: true },
        });
      });
    }

    /* the hen leads, leaving prints behind her */
    const hen = { x: 0, y: 0, flip: 1, tilt: 0 };
    let started = false;
    F.whileVisible(sec, () => {
      if (!prints.length) return;
      const x = -gsap.getProperty(track, 'x');
      const head = x + innerWidth * (innerWidth < 700 ? 0.7 : 0.6);
      let count = 0;
      while (count < prints.length && prints[count].x < head) count++;
      if (count > shown) {
        for (let i = shown; i < count; i++) {
          const el = prints[i].el;
          if (reduce) el.style.opacity = 0.85;
          else gsap.fromTo(el, { opacity: 0, scale: 0.2, transformOrigin: '50% 50%' }, { opacity: 0.85, scale: 1, duration: 0.45, ease: 'back.out(3)' });
        }
      } else if (count < shown) {
        for (let i = count; i < shown; i++) { gsap.killTweensOf(prints[i].el); prints[i].el.style.opacity = 0; }
      }
      shown = count;
      const lead = prints[Math.max(0, count - 1)];
      const tx = lead.x + 10, ty = lead.y - 52;
      if (!started) { hen.x = tx; hen.y = ty; started = true; }
      const dx = tx - hen.x;
      hen.x = lerp(hen.x, tx, 0.12); hen.y = lerp(hen.y, ty, 0.12);
      if (Math.abs(dx) > 0.5) hen.flip = dx > 0 ? 1 : -1;
      const moving = Math.abs(dx) > 0.6;
      const bob = moving ? Math.abs(Math.sin(gsap.ticker.time * 14)) * -5 : Math.sin(gsap.ticker.time * 2) * 1.2;
      hen.tilt = lerp(hen.tilt, clamp((lead.ang * 180) / Math.PI, -25, 25) * 0.4, 0.1);
      chicken.style.transform = `translate3d(${hen.x.toFixed(1)}px,${(hen.y + bob).toFixed(1)}px,0) rotate(${hen.tilt.toFixed(1)}deg) scaleX(${hen.flip})`;
      chicken.classList.toggle('is-walking', moving);
      bar.style.transform = `scaleX(${clamp(x / (getDist() || 1), 0, 1).toFixed(4)})`;
    });
  };

  /* =======================================================
     GROW — scroll grows a carrot from seed to table
     ======================================================= */
  F.initGrow = () => {
    const steps = $$('.grow__step'), meter = $('.grow__meter span');
    F.prepDraw($$('.grow__roots path')); F.prepDraw($$('.grow__stem'));
    gsap.set('.grow__leaf', { scale: 0, transformOrigin: '50% 100%' });
    gsap.set('.grow__carrot', { scaleY: 0.02, transformOrigin: '50% 0%' });
    gsap.set('.grow__carrot-lines', { opacity: 0 });
    gsap.set('.grow__crumbs circle', { opacity: 0 });
    gsap.set('.grow__sparkles path', { scale: 0, transformOrigin: '50% 50%' });
    const arc = $('.grow__sunarc');

    const tl = gsap.timeline({ defaults: { ease: 'none' } })
      .to('.grow__sun', { motionPath: { path: arc, align: arc, alignOrigin: [0.5, 0.5], start: 0.04, end: 0.96 }, duration: 3 }, 0)
      .fromTo('.grow__seed', { scale: 0.7, transformOrigin: '50% 50%' }, { scale: 1.15, duration: 0.25, ease: 'power2.out' }, 0)
      .to('.grow__roots path', { strokeDashoffset: 0, stagger: 0.07, duration: 0.6 }, 0.1)
      .to('.grow__stem:not(.grow__stem--2):not(.grow__stem--3)', { strokeDashoffset: 0, duration: 0.5 }, 0.35)
      .to('.grow__leaf--1', { scale: 1, duration: 0.35, ease: 'back.out(2)' }, 0.75)
      .to('.grow__label--1', { opacity: 1, duration: 0.15 }, 0.45)
      .to('.grow__label--1', { opacity: 0, duration: 0.15 }, 0.95)
      .to(['.grow__stem--2', '.grow__stem--3'], { strokeDashoffset: 0, duration: 0.35 }, 1.0)
      .to(['.grow__leaf--2', '.grow__leaf--3'], { scale: 1, duration: 0.35, ease: 'back.out(2)', stagger: 0.08 }, 1.2)
      .to(['.grow__leaf--4', '.grow__leaf--5'], { scale: 1, duration: 0.35, ease: 'back.out(2)', stagger: 0.08 }, 1.45)
      .to('.grow__seed', { opacity: 0, duration: 0.15 }, 1.1)
      .to('.grow__carrot', { scaleY: 1, duration: 0.75, ease: 'power2.out' }, 1.1)
      .to('.grow__carrot-lines', { opacity: 1, duration: 0.25 }, 1.6)
      .to('.grow__label--2', { opacity: 1, duration: 0.15 }, 1.45)
      .to('.grow__label--2', { opacity: 0, duration: 0.15 }, 1.95)
      .to('.grow__roots', { opacity: 0, duration: 0.25 }, 2.02)
      .to('.grow__plant', { y: -150, scale: 0.7, transformOrigin: '50% 45%', duration: 0.7, ease: 'power2.inOut' }, 2.05)
      .fromTo('.grow__crumbs circle', { opacity: 1, x: 0, y: 0 }, { opacity: 0, x: 'random(-40, 40)', y: 'random(40, 110)', stagger: 0.03, duration: 0.6, ease: 'power1.in', immediateRender: false }, 2.12)
      .to('.grow__sparkles path', { scale: 1, rotation: 90, stagger: 0.07, duration: 0.35, ease: 'back.out(3)' }, 2.5)
      .to('.grow__label--3', { opacity: 1, duration: 0.15 }, 2.55);

    let last = -1;
    ScrollTrigger.create({
      trigger: '.grow', pin: '.grow__pin', start: 'top top', end: '+=260%',
      scrub: 0.8, animation: tl,
      onUpdate: (s) => {
        const i = Math.min(2, Math.floor(s.progress * 3));
        if (i !== last) { steps.forEach((st, j) => st.classList.toggle('is-active', j === i)); last = i; }
        meter.style.transform = `scaleX(${s.progress.toFixed(4)})`;
      },
    });
  };

  /* =======================================================
     BOX — pick produce and it is tossed into a wooden crate
     ======================================================= */
  F.initBox = () => {
    const box = $('.box'), crate = $('.crate'), itemsEl = $('.crate__items'), picker = $('.picker');
    const pickedEl = $('.box__picked'), capEl = $('.box__cap'), amountEl = $('.box__amount');
    const sizes = $$('.sizes button'), blob = $('.sizes__blob'), cta = $('.box__cta'), note = $('.box__note');
    const OPTIONS = [
      { id: 'tomatoes', name: 'Tomatoes' }, { id: 'greens', name: 'Greens' }, { id: 'carrots', name: 'Carrots' },
      { id: 'strawberries', name: 'Berries' }, { id: 'potatoes', name: 'Potatoes' }, { id: 'onions', name: 'Onions' },
      { id: 'eggs', name: 'Eggs' }, { id: 'asparagus', name: 'Asparagus' }, { id: 'cabbage', name: 'Cabbage' },
    ];
    const chips = {};
    OPTIONS.forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.id = o.id;
      b.setAttribute('aria-label', `Add ${o.name} to your crate`);
      b.innerHTML = `<span class="chip__img"><img src="assets/img/${o.id}.webp" alt="" loading="lazy"></span><span class="chip__qty">0</span><span>${o.name}</span>`;
      b.addEventListener('click', () => add(o, b));
      picker.appendChild(b);
      chips[o.id] = b;
    });

    let cap = 9, price = 32, picked = [];
    const geo = () => {
      const W = crate.clientWidth, H = crate.clientHeight;
      const cols = cap <= 6 ? 3 : cap <= 9 ? 4 : 5;
      const t = W * (cols === 3 ? 0.25 : cols === 4 ? 0.205 : 0.168);
      return { W, H, cols, t };
    };
    const slot = (i) => {
      const { W, H, cols, t } = geo();
      const row = Math.floor(i / cols), col = i % cols;
      const inRow = Math.min(cols, cap - row * cols);
      const spacing = t * 1.02;
      const x = W / 2 + (col - (inRow - 1) / 2) * spacing + (row % 2 ? t * 0.18 : 0) + (((i * 53) % 9) - 4);
      const y = H * 0.45 - row * t * 0.58 + (((i * 31) % 7) - 3);
      return { x, y, t, rot: ((i * 47) % 30) - 15, z: 40 - row };
    };
    const place = (el, s) => { el.style.left = s.x + 'px'; el.style.top = s.y + 'px'; el.style.setProperty('--t', s.t + 'px'); el.style.zIndex = s.z; };
    const layout = (animate) => {
      picked.forEach((p, i) => {
        const s = slot(i);
        p.el.style.setProperty('--t', s.t + 'px');
        p.el.style.zIndex = s.z;
        if (animate) gsap.to(p.el, { left: s.x, top: s.y, rotation: s.rot, duration: 0.6, ease: 'power3.inOut' });
        else { place(p.el, s); gsap.set(p.el, { rotation: s.rot }); }
      });
    };

    const update = () => {
      pickedEl.textContent = picked.length;
      box.classList.toggle('is-full', picked.length >= cap);
      const counts = {};
      picked.forEach((p) => { counts[p.id] = (counts[p.id] || 0) + 1; });
      Object.entries(chips).forEach(([id, c]) => {
        const q = counts[id] || 0;
        c.classList.toggle('has-qty', q > 0);
        c.querySelector('.chip__qty').textContent = '×' + q;
      });
    };

    const bump = () => gsap.fromTo(crate, { y: 0 }, { y: 6, duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.inOut' });

    function add(opt, chip) {
      if (picked.length >= cap) {
        gsap.fromTo(crate, { x: -10 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, .3)' });
        return;
      }
      const t = document.createElement('button');
      t.type = 'button'; t.className = 'token';
      t.setAttribute('aria-label', `Remove ${opt.name}`);
      t.innerHTML = `<img src="assets/img/${opt.id}.webp" alt="">`;
      itemsEl.appendChild(t);
      const entry = { id: opt.id, el: t, name: opt.name };
      picked.push(entry);
      const s = slot(picked.length - 1);
      place(t, s);
      update();
      if (reduce || !chip) { gsap.set(t, { rotation: s.rot }); return; }
      const cr = chip.querySelector('.chip__img').getBoundingClientRect();
      const kr = itemsEl.getBoundingClientRect();
      const dx = cr.left + cr.width / 2 - (kr.left + s.x);
      const dy = cr.top + cr.height / 2 - (kr.top + s.y);
      gsap.timeline()
        .set(t, { x: dx, y: dy, scale: cr.width / s.t, rotation: 0, zIndex: 60 })
        .to(t, { x: 0, duration: 0.8, ease: 'power1.inOut' }, 0)
        .to(t, { keyframes: [{ y: Math.min(dy, 0) - 170, duration: 0.42, ease: 'power2.out' }, { y: 0, duration: 0.38, ease: 'power2.in' }] }, 0)
        .to(t, { scale: 1, rotation: s.rot, duration: 0.8, ease: 'power1.inOut' }, 0)
        .set(t, { zIndex: s.z }, 0.6)
        .to(t, { scaleX: 1.14, scaleY: 0.82, duration: 0.09, ease: 'power1.out' }, 0.8)
        .to(t, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1, .35)' }, 0.89)
        .add(bump, 0.8);
    }

    itemsEl.addEventListener('click', (e) => {
      const t = e.target.closest('.token');
      if (!t) return;
      const i = picked.findIndex((p) => p.el === t);
      if (i < 0) return;
      picked.splice(i, 1);
      t.style.zIndex = 60;
      gsap.to(t, { y: '-=150', x: '+=40', rotation: '+=60', scale: 0.5, opacity: 0, duration: 0.55, ease: 'power2.in', onComplete: () => t.remove() });
      layout(true); update();
    });

    const moveBlob = (btn, instant) => gsap.to(blob, { x: btn.offsetLeft - 6, width: btn.offsetWidth, duration: instant ? 0 : 0.7, ease: 'elastic.out(1, .7)' });
    const priceObj = { v: price };
    sizes.forEach((b) => b.addEventListener('click', () => {
      sizes.forEach((s) => { s.classList.toggle('is-active', s === b); s.setAttribute('aria-checked', s === b); });
      moveBlob(b);
      cap = +b.dataset.cap; capEl.textContent = cap;
      while (picked.length > cap) {
        const p = picked.pop();
        gsap.to(p.el, { y: '-=120', opacity: 0, scale: 0.5, duration: 0.45, ease: 'power2.in', onComplete: () => p.el.remove() });
      }
      layout(true); update();
      gsap.to(priceObj, { v: +b.dataset.price, duration: 0.9, ease: 'power3.out', onUpdate: () => { amountEl.textContent = Math.round(priceObj.v); } });
    }));
    moveBlob($('.sizes button.is-active'), true);
    ScrollTrigger.addEventListener('refresh', () => moveBlob($('.sizes button.is-active'), true));

    const noteText = note.textContent;
    cta.addEventListener('click', () => {
      if (!picked.length) {
        gsap.fromTo('.chip', { y: 0 }, { y: -10, duration: 0.18, yoyo: true, repeat: 1, stagger: 0.04, ease: 'power1.out' });
        note.textContent = 'pick something first!';
        setTimeout(() => { note.textContent = noteText; }, 2200);
        return;
      }
      const first = picked[0];
      F.addToBasket(1, crate, `assets/img/${first.id}.webp`);
      gsap.to(picked.map((p) => p.el), {
        y: '-=200', opacity: 0, rotation: '+=90', scale: 0.4, duration: 0.6, ease: 'power2.in', stagger: 0.04,
        onComplete: function () { this.targets().forEach((t) => t.remove()); },
      });
      picked = []; update();
      note.textContent = 'box added to your basket ✓';
      setTimeout(() => { note.textContent = noteText; }, 2600);
    });

    addEventListener('resize', () => layout(false));
    update();

    /* the crate fills itself once, to show how it works */
    ScrollTrigger.create({
      trigger: crate, start: 'top 70%', once: true,
      onEnter: () => ['tomatoes', 'carrots', 'greens'].forEach((id, i) => {
        gsap.delayedCall(i * 0.32, () => { const o = OPTIONS.find((x) => x.id === id); if (picked.length < cap) add(o, chips[id]); });
      }),
    });
  };

  /* =======================================================
     TICKETS — tear the stub, get a stamp
     ======================================================= */
  F.initTickets = () => {
    $$('.ticket').forEach((t) => {
      const stub = $('.ticket__stub', t), stamp = $('.ticket__stamp', t), main = $('.ticket__main', t);
      let busy = false;
      stub.addEventListener('click', () => {
        if (busy) return;
        busy = true;
        gsap.timeline({ onComplete: () => { busy = false; } })
          .to(stub, { rotation: 3, duration: 0.07, yoyo: true, repeat: 5, ease: 'power1.inOut' })
          .to(stub, { rotation: 32, x: 40, y: 90, opacity: 0, duration: 0.75, ease: 'power2.in' })
          .fromTo(stamp, { scale: 2.6, rotation: -26, opacity: 0 }, { scale: 1, rotation: -14, opacity: 1, duration: 0.32, ease: 'power4.in' }, '-=0.35')
          .fromTo(main, { x: 0 }, { x: 4, duration: 0.05, yoyo: true, repeat: 3 })
          .to(stamp, { opacity: 0, duration: 0.45 }, '+=1.9')
          .fromTo(stub, { rotation: 0, x: 0, y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: 'back.out(2)' }, '<');
      });
    });
    if (reduce) return;
    gsap.from('.ticket', {
      x: 260, rotation: 22, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: 0.15,
      scrollTrigger: { trigger: '.tickets', start: 'top 78%', once: true },
      onComplete: function () { gsap.set(this.targets(), { clearProps: 'transform,opacity' }); },
    });
    gsap.fromTo('.visits__bg img', { yPercent: -6 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.visits', start: 'top bottom', end: 'bottom top', scrub: true } });
  };

  /* =======================================================
     ROUTE — a delivery truck drives the lanes as you scroll
     ======================================================= */
  F.initRoute = () => {
    const road = $('#road'), truck = $('.route__truck'), wheels = $$('.route__wheel');
    const L = road.getTotalLength();
    F.prepDraw(road);
    const stops = $$('.route__stop').map((s) => {
      const m = s.getAttribute('transform').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/);
      const sx = +m[1], sy = +m[2];
      let best = 0, bd = Infinity;
      for (let i = 0; i <= 300; i++) {
        const p = road.getPointAtLength((i / 300) * L);
        const d = Math.hypot(p.x - sx, p.y - sy);
        if (d < bd) { bd = d; best = i / 300; }
      }
      gsap.set(s, { scale: 0, transformOrigin: '50% 50%' });
      return { el: s, at: best, on: false };
    });
    const setTruck = (p) => {
      const a = road.getPointAtLength(clamp(p, 0, 1) * L);
      const b = road.getPointAtLength(clamp(p + 0.004, 0, 1) * L);
      let ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      let sx = 1;
      if (Math.abs(ang) > 90) { sx = -1; ang = ang > 0 ? ang - 180 : ang + 180; }
      truck.setAttribute('transform', `translate(${a.x.toFixed(1)},${(a.y - 10).toFixed(1)}) rotate(${(ang * 0.6).toFixed(1)}) scale(${sx},1)`);
      wheels.forEach((w, i) => w.setAttribute('transform', `translate(${i ? 18 : -18} 8) rotate(${(p * 2400).toFixed(0)})`));
      stops.forEach((s) => {
        const on = p >= s.at - 0.01;
        if (on !== s.on) {
          s.on = on;
          gsap.to(s.el, on ? { scale: 1, duration: 0.9, ease: 'elastic.out(1, .45)' } : { scale: 0, duration: 0.3, ease: 'power2.in' });
        }
      });
    };
    const prog = { p: 0 };
    setTruck(0);
    const tl = gsap.timeline({ defaults: { ease: 'none' } })
      .to(road, { strokeDashoffset: 0, duration: 1 }, 0)
      .to(prog, { p: 1, duration: 1, onUpdate: () => setTruck(prog.p) }, 0);
    ScrollTrigger.create({ trigger: '.route__map', start: 'top 72%', end: 'bottom 45%', scrub: 1, animation: tl });
  };

  /* =======================================================
     SOIL — an x-ray lens that sees underground
     ======================================================= */
  F.initSoil = () => {
    const panel = $('.soil__panel'), svg = $('.soil__svg'), lens = $('.soil__lens'), hint = $('.soil__hint');
    const W = 1400, H = 820, rnd = F.rng(11);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const r = (a, b) => a + rnd() * (b - a);
    let out = `<defs><linearGradient id="ug" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e3f29"/><stop offset=".45" stop-color="#40291b"/><stop offset="1" stop-color="#21150d"/></linearGradient></defs>`;
    out += `<rect width="${W}" height="${H}" fill="url(#ug)"/>`;
    for (let i = 0; i < 5; i++) {
      const y = 120 + i * 150;
      out += `<path d="M0 ${y} C ${W * 0.25} ${y + r(-30, 30)} ${W * 0.5} ${y + r(-40, 40)} ${W * 0.75} ${y + r(-30, 30)} S ${W} ${y + r(-20, 20)} ${W} ${y} V ${y + 60} H 0 Z" fill="rgba(${i % 2 ? '0,0,0,.09' : '255,230,190,.035'})"/>`;
    }
    for (let i = 0; i < 90; i++) {
      out += `<ellipse cx="${r(0, W).toFixed(0)}" cy="${r(40, H).toFixed(0)}" rx="${r(3, 16).toFixed(1)}" ry="${r(2, 9).toFixed(1)}" fill="rgba(${rnd() > 0.5 ? '190,170,140,.32' : '20,12,8,.45'})" transform="rotate(${r(0, 180).toFixed(0)})"/>`;
    }
    const roots = [], tips = [];
    const grow = (x, y, ang, len, w, depth) => {
      const segs = 7;
      const pts = [[x, y]];
      let cx = x, cy = y, a = ang;
      for (let i = 0; i < segs; i++) {
        a += r(-0.35, 0.35);
        cx += (Math.cos(a) * len) / segs; cy += (Math.sin(a) * len) / segs;
        pts.push([cx, cy]);
        if (depth > 0 && rnd() < 0.34) grow(cx, cy, a + r(-1.1, 1.1), len * r(0.4, 0.6), w * 0.6, depth - 1);
      }
      let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
        d += ` Q${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
      }
      roots.push({ d, w });
      tips.push([cx, cy]);
    };
    for (let x = 60; x < W; x += r(90, 140)) grow(x, -10, Math.PI / 2 + r(-0.2, 0.2), r(260, 560), r(4, 7.5), 3);
    for (let i = 0; i < 46; i++) {
      const a = tips[Math.floor(rnd() * tips.length)], b = tips[Math.floor(rnd() * tips.length)];
      if (!a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 320) continue;
      out += `<path d="M${a[0].toFixed(0)},${a[1].toFixed(0)} C${(a[0] + r(-80, 80)).toFixed(0)},${(a[1] + r(-60, 60)).toFixed(0)} ${(b[0] + r(-80, 80)).toFixed(0)},${(b[1] + r(-60, 60)).toFixed(0)} ${b[0].toFixed(0)},${b[1].toFixed(0)}" fill="none" stroke="rgba(255,255,255,.32)" stroke-width=".9"/>`;
    }
    roots.forEach((rt) => { out += `<path d="${rt.d}" fill="none" stroke="#ead6a8" stroke-opacity=".88" stroke-width="${rt.w.toFixed(1)}" stroke-linecap="round"/>`; });
    const worms = [[260, 520], [820, 380], [1120, 640], [540, 700], [1240, 260]];
    worms.forEach(([wx, wy], i) => {
      const len = r(110, 170), a = r(-0.5, 0.5);
      let d = `M${wx},${wy}`;
      for (let k = 1; k <= 4; k++) {
        const px = wx + Math.cos(a) * (len * k) / 4, py = wy + Math.sin(a) * (len * k) / 4 + (k % 2 ? 14 : -14);
        d += ` L${px.toFixed(1)},${py.toFixed(1)}`;
      }
      out += `<g class="worm" style="--d:${i * 0.7}s"><path d="${d}" fill="none" stroke="#c9806d" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#e4a08e" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,-2.5)"/><path d="${d}" fill="none" stroke="rgba(110,45,35,.35)" stroke-width="12" stroke-dasharray="1.5 7" stroke-linecap="butt"/></g>`;
    });
    const label = (x, y, txt, rot) => { out += `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" font-family="Caveat, cursive" font-size="30" font-weight="700" fill="#d3e86b">${txt}</text>`; };
    label(300, 470, 'earthworms, busy', -6);
    label(880, 330, 'living roots', 4);
    label(640, 610, 'fungal threads', -3);
    label(1060, 590, 'carbon, stored', 5);
    label(120, 300, 'root hairs', -8);
    label(1110, 220, 'a billion microbes', 3);
    label(1150, 252, 'in every handful', 3);
    svg.innerHTML = out;

    const R = 100;
    const st = { x: 0.7, y: 0.55, r: 0, tx: 0.7, ty: 0.55, tr: 0, user: false, seen: false };
    const show = () => gsap.to(lens, { opacity: 1, duration: 0.4 });
    panel.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { st.user = true; st.tr = R; show(); } });
    panel.addEventListener('pointermove', (e) => {
      const b = panel.getBoundingClientRect();
      st.tx = (e.clientX - b.left) / b.width; st.ty = (e.clientY - b.top) / b.height;
      if (e.pointerType === 'mouse') st.user = true;
      st.tr = R;
      if (!st.seen) { st.seen = true; gsap.to(hint, { opacity: 0, duration: 0.6 }); }
    });
    panel.addEventListener('pointerdown', (e) => {
      const b = panel.getBoundingClientRect();
      st.tx = (e.clientX - b.left) / b.width; st.ty = (e.clientY - b.top) / b.height;
      st.user = true; st.tr = R; show();
      clearTimeout(st.timer); st.timer = setTimeout(() => { st.user = false; }, 4000);
    });
    panel.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') st.user = false; });
    ScrollTrigger.create({ trigger: panel, start: 'top 70%', end: 'bottom 30%', onToggle: (s) => { if (s.isActive) { st.tr = st.tr || R * 0.9; show(); } } });

    F.whileVisible(panel, () => {
      const t = gsap.ticker.time;
      if (!st.user) {
        st.tx = 0.66 + 0.2 * Math.sin(t * 0.45);
        st.ty = 0.55 + 0.24 * Math.sin(t * 0.31 + 1.2);
        if (!st.tr) st.tr = R * 0.9;
      }
      const k = reduce ? 1 : 0.12;
      st.x = lerp(st.x, st.tx, k); st.y = lerp(st.y, st.ty, k); st.r = lerp(st.r, st.tr, 0.08);
      const w = panel.clientWidth, h = panel.clientHeight;
      panel.style.setProperty('--x', (st.x * 100).toFixed(2) + '%');
      panel.style.setProperty('--y', (st.y * 100).toFixed(2) + '%');
      panel.style.setProperty('--r', st.r.toFixed(1) + 'px');
      lens.style.transform = `translate3d(${(st.x * w).toFixed(1)}px,${(st.y * h).toFixed(1)}px,0) scale(${(st.r / R).toFixed(3)})`;
    });
  };

  /* =======================================================
     TAGS — testimonials pegged to a line, swaying in the
     breeze and when you brush past them
     ======================================================= */
  F.initTags = () => {
    const line = $('.line'), twine = $('.line__twine'), path = twine.querySelector('path'), tags = $$('.tag');
    const sim = tags.map((el, i) => ({ el, base: parseFloat(el.style.getPropertyValue('--tilt')) || 0, a: 0, v: 0, y: 0, i }));
    const layout = () => {
      const LW = Math.max(line.clientWidth, 1240);
      const y0 = 26, sag = 96;
      twine.style.width = LW + 'px';
      twine.setAttribute('viewBox', `0 0 ${LW} 160`);
      path.setAttribute('d', `M-40 ${y0} Q${LW / 2} ${y0 + sag * 2} ${LW + 40} ${y0}`);
      const n = tags.length;
      tags.forEach((el, i) => {
        const cx = (LW * (i + 0.5)) / n;
        const tt = (cx + 40) / (LW + 80);
        const y = y0 + 4 * sag * tt * (1 - tt);
        el.style.left = cx - el.offsetWidth / 2 + 'px';
        el.style.top = y + 22 + 'px';
      });
    };
    layout();
    ScrollTrigger.addEventListener('refresh', layout);

    let lastX = null;
    line.addEventListener('pointermove', (e) => {
      if (lastX === null) { lastX = e.clientX; return; }
      const vx = clamp(e.clientX - lastX, -40, 40);
      lastX = e.clientX;
      sim.forEach((s) => {
        const r = s.el.getBoundingClientRect();
        if (e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 50 && e.clientY < r.bottom + 10) s.v += vx * 0.07;
      });
    });
    line.addEventListener('pointerleave', () => { lastX = null; });
    line.addEventListener('pointerdown', (e) => {
      const tag = e.target.closest('.tag');
      if (tag) sim[tags.indexOf(tag)].v += (Math.random() > 0.5 ? 1 : -1) * 3;
    });

    if (!reduce) {
      gsap.from(sim, {
        y: -320, duration: 1.4, ease: 'bounce.out', stagger: 0.12,
        scrollTrigger: { trigger: line, start: 'top 80%', once: true },
      });
    }
    F.whileVisible(line, () => {
      const t = gsap.ticker.time, kick = clamp(F.velocity || 0, -50, 50) * 0.003;
      sim.forEach((s) => {
        const target = s.base + (reduce ? 0 : Math.sin(t * 0.9 + s.i * 1.3) * 1.1);
        s.v += (target - s.a) * 0.016 + kick;
        s.v *= 0.955;
        s.a += s.v;
        s.el.style.transform = `translate3d(0,${s.y.toFixed(1)}px,0) rotate(${s.a.toFixed(2)}deg)`;
      });
    });
  };

  /* =======================================================
     PACKETS — on touch, first tap opens the packet
     ======================================================= */
  F.initPackets = () => {
    const packets = $$('.packet');
    if (isTouch) {
      packets.forEach((p) => p.addEventListener('click', (e) => {
        if (!p.classList.contains('is-open')) { e.preventDefault(); e.stopPropagation(); packets.forEach((o) => o.classList.toggle('is-open', o === p)); }
      }, true));
    }
    if (reduce) return;
    gsap.from(packets, {
      y: 140, rotation: (i) => [-8, 4, 9][i % 3], opacity: 0, duration: 1.3, ease: 'expo.out', stagger: 0.14,
      scrollTrigger: { trigger: '.packets', start: 'top 82%', once: true },
      onComplete: function () { gsap.set(this.targets(), { clearProps: 'transform,opacity' }); },
    });
  };

  /* =======================================================
     FAQ — answers open as a root grows down beside them
     ======================================================= */
  F.initFaq = () => {
    const items = $$('.faq__item');
    let refreshT;
    const toggle = (item, open) => {
      const q = $('.faq__q', item), a = $('.faq__a', item);
      item.classList.toggle('is-open', open);
      q.setAttribute('aria-expanded', open);
      gsap.to(a, {
        height: open ? 'auto' : 0, duration: reduce ? 0 : 0.75, ease: 'expo.inOut', overwrite: true,
        onComplete: () => { clearTimeout(refreshT); refreshT = setTimeout(() => ScrollTrigger.refresh(), 120); },
      });
    };
    items.forEach((item) => {
      $('.faq__q', item).addEventListener('click', () => {
        const open = !item.classList.contains('is-open');
        items.forEach((o) => { if (o !== item && o.classList.contains('is-open')) toggle(o, false); });
        toggle(item, open);
      });
    });
    const root = $('.faq__root path');
    root.setAttribute('pathLength', 1);
    gsap.set(root, { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.to(root, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.faq__list', start: 'top 80%', end: 'bottom 55%', scrub: true } });
    if (!reduce) {
      gsap.from(items, { x: 40, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: '.faq__list', start: 'top 82%', once: true } });
    }
  };

  /* =======================================================
     JOIN — sign up and a seed sprouts
     ======================================================= */
  F.initJoin = () => {
    const form = $('.join__form'), input = $('#email'), msg = $('.join__msg'), btn = $('.join__btn');
    const sprout = $('.join__sprout'), parts = $$('.join__sprout path');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        input.classList.add('is-error');
        msg.classList.remove('is-ok');
        msg.textContent = 'Hmm, that email looks a little muddy. Try again?';
        gsap.fromTo(input, { x: -10 }, { x: 0, duration: 0.7, ease: 'elastic.out(1, .3)' });
        input.focus();
        return;
      }
      input.classList.remove('is-error');
      input.value = '';
      msg.classList.add('is-ok');
      msg.textContent = "You're on the list. See you in the fields!";
      btn.disabled = true;
      btn.querySelector('.btn__text').textContent = 'Planted ✓';
      gsap.set(sprout, { opacity: 1 });
      F.prepDraw(parts);
      gsap.timeline()
        .to(parts[0], { strokeDashoffset: 0, duration: 0.6, ease: 'power2.out' })
        .fromTo(parts.slice(1), { scale: 0, transformOrigin: '50% 100%' }, { scale: 1, strokeDashoffset: 0, duration: 0.6, ease: 'back.out(2.5)', stagger: 0.12 }, '-=0.2');
    });
    input.addEventListener('input', () => input.classList.remove('is-error'));
    if (!reduce) {
      gsap.from('.join__card', { y: 80, scale: 0.94, opacity: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: '.join', start: 'top 90%', once: true } });
    }
  };
})();
