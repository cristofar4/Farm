/* =========================================================
   FIELD — sections
   ========================================================= */
(() => {
  const F = window.FIELD;
  const { $, $$, clamp, lerp, NS, isTouch, reduce } = F;

  /* the farm's day, minute it starts → what's happening, and where */
  const FARM_DAY = [
    [0, 'Fast asleep', 'back out at 05:30'],
    [330, 'Picking for today\'s boxes', 'the top field'],
    [480, 'Packing the morning crates', 'the barn'],
    [630, 'Moving the herd to fresh grass', 'the east paddock'],
    [750, 'Lunch in the shade', 'under the mango tree'],
    [840, 'Weeding the bean rows', 'field three'],
    [1020, 'Watering the seedlings', 'the greenhouse'],
    [1140, 'Shutting in the hens', 'the yard'],
    [1260, 'Fast asleep', 'back out at 05:30'],
  ];
  const dayAt = (m) => { let k = 0; FARM_DAY.forEach((slot, i) => { if (m >= slot[0]) k = i; }); return FARM_DAY[k]; };

  /* =======================================================
     NAV — the Sun Path
     Menu items sit on the sun's arc. The sun travels to the
     section you are reading, dawn at the top of the page,
     moonrise at the footer. The arc relaxes once you scroll.
     ======================================================= */
  F.initNav = () => {
    const nav = $('#nav'), pill = $('.nav__pill'), sky = $('.nav__sky'), fx = $('.nav__fx');
    const arc = $('#arcPath'), line = $('.sunpath__line'), trace = $('.sunpath__trace'), svgEl = $('.sunpath');
    const sun = $('.sunpath__sun'), core = $('.sunpath__core'), raysG = $('.sunpath__rays'), rays = $$('.sunpath__rays path'), bite = $('.sunpath__moonbite');
    const glow = $('.sunpath__glow'), hop = $('.sunpath__hop'), ghost = $('.sunpath__ghost'), ghostIn = $('.sunpath__ghost-in'), leap = $('.sunpath__leap');
    const sealRing = $('.nav__seal-ring');
    const links = $$('.sp-link');
    const offsets = links.map((l) => parseFloat(l.querySelector('textPath').getAttribute('startOffset')) / 100);
    const state = { k: 0, p: 0.025, target: 0.025, gx: 0, gy: 0, go: 0 };
    const shape = (k) => {
      const ey = lerp(80, 58, k), cy = lerp(-18, 26, k);
      return `M20,${ey.toFixed(2)} Q380,${cy.toFixed(2)} 740,${ey.toFixed(2)}`;
    };

    const ticksG = $('.sunpath__ticks');
    const ticks = offsets.map(() => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', 3.2); ticksG.appendChild(c); return c;
    });

    /* letters ride a wave across the arc */
    const waves = links.map((l) => {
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
      l.setAttribute('aria-label', chars.join(''));
      return (delay = 0) => { if (!reduce) gsap.fromTo(o, { t: 0 }, { t: 1, duration: 0.75, ease: 'none', delay, onUpdate: apply, overwrite: true }); };
    });

    /* ---- the sky inside the pill: dawn, noon, golden hour, dusk, night ---- */
    const SKY = [
      [0, '#f9dfca', '#f6ebdc'], [0.22, '#f7ecd9', '#f5efe1'], [0.5, '#f5efe1', '#f9f4e8'],
      [0.76, '#f8e4c2', '#f5ecdb'], [0.9, '#f3d0b6', '#ecd6c8'], [1, '#e9c2ad', '#e2c9bd'],
    ];
    const NIGHT = ['#0e2c24', '#0a231c'];
    const skyAt = (p) => {
      for (let i = 0; i < SKY.length - 1; i++) {
        const a = SKY[i], b = SKY[i + 1];
        if (p <= b[0]) {
          const f = clamp((p - a[0]) / (b[0] - a[0]), 0, 1);
          return [gsap.utils.interpolate(a[1], b[1], f), gsap.utils.interpolate(a[2], b[2], f)];
        }
      }
      return [SKY[SKY.length - 1][1], SKY[SKY.length - 1][2]];
    };

    /* ---- farm time under the wordmark, on rolling digits ---- */
    const clockEl = $('.nav__clock'), phaseEl = $('.nav__phase');
    const strips = [];
    [0, 1, ':', 2, 3].forEach((d) => {
      if (d === ':') { const c = document.createElement('span'); c.className = 'dg-colon'; c.textContent = ':'; clockEl.appendChild(c); return; }
      const dg = document.createElement('span'); dg.className = 'dg';
      const st = document.createElement('span'); st.className = 'dg__strip';
      st.innerHTML = '0123456789'.split('').map((n) => `<span>${n}</span>`).join('');
      dg.appendChild(st); clockEl.appendChild(dg); strips.push({ el: st, v: -1 });
    });
    const PHASES = [[420, 'Sunrise'], [660, 'Morning'], [840, 'Midday'], [1050, 'Afternoon'], [1170, 'Golden hour'], [1230, 'Dusk'], [1e9, 'Moonrise']];
    let lastMin = -1, lastPhase = '';
    const setTime = (p) => {
      const mins = Math.round(lerp(340, 1272, clamp((p - 0.025) / 0.95, 0, 1)));
      if (mins === lastMin) return;
      lastMin = mins;
      const h = Math.floor(mins / 60), m = mins % 60;
      [Math.floor(h / 10), h % 10, Math.floor(m / 10), m % 10].forEach((v, i) => {
        if (strips[i].v !== v) { strips[i].el.style.setProperty('--d', v); strips[i].v = v; }
      });
      const ph = PHASES.find((x) => mins < x[0])[1];
      if (ph !== lastPhase) {
        const first = !lastPhase; lastPhase = ph;
        if (first || reduce) phaseEl.textContent = ph;
        else gsap.timeline()
          .to(phaseEl, { yPercent: -110, opacity: 0, duration: 0.25, ease: 'power2.in' })
          .add(() => { phaseEl.textContent = ph; })
          .fromTo(phaseEl, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
      }
    };

    let lastD = '', L = 1, night = 0;
    const sunColors = ['#f39a4a', '#f6b23c', '#f6c445', '#f6b23c', '#ef7a37', '#e5622a'];
    const ptAt = (f) => arc.getPointAtLength(clamp(f, 0, 1) * L);
    const render = () => {
      const d = shape(state.k);
      if (d !== lastD) {
        arc.setAttribute('d', d); line.setAttribute('d', d); trace.setAttribute('d', d);
        lastD = d; L = arc.getTotalLength();
        ticks.forEach((c, i) => { const pt = ptAt(offsets[i]); c.setAttribute('cx', pt.x.toFixed(2)); c.setAttribute('cy', pt.y.toFixed(2)); });
      }
      const p = clamp(state.p, 0, 1), pt = ptAt(p);
      sun.setAttribute('transform', `translate(${pt.x.toFixed(2)},${pt.y.toFixed(2)})`);
      trace.style.strokeDasharray = `${(p * L).toFixed(1)} 3000`;
      ticks.forEach((c, i) => c.classList.toggle('is-on', p >= offsets[i] - 0.004));
      const moon = clamp((p - 0.925) / 0.045, 0, 1);
      const col = gsap.utils.interpolate(gsap.utils.interpolate(sunColors, p), '#e9e4cf', moon);
      core.style.fill = col;
      rays.forEach((r) => { r.style.stroke = col; r.style.opacity = 1 - moon; });
      bite.setAttribute('cx', lerp(40, 6.5, moon).toFixed(2));

      night = clamp((p - 0.915) / 0.035, 0, 1);
      const nk = night * night * (3 - 2 * night);
      const day = skyAt(p);
      const a = gsap.utils.interpolate(day[0], NIGHT[0], nk), b = gsap.utils.interpolate(day[1], NIGHT[1], nk);
      const ink = clamp((nk - 0.4) / 0.1, 0, 1);
      const sr = svgEl.getBoundingClientRect(), pr = pill.getBoundingClientRect();
      const sx = sr.width ? sr.left + (pt.x / 760) * sr.width - pr.left : pr.width / 2;
      const warm = (1 - night) * 0.6;
      sky.style.background =
        `radial-gradient(220px 120px at ${sx.toFixed(0)}px 30%, rgba(255,206,120,${warm.toFixed(3)}), rgba(255,206,120,0) 70%),` +
        `linear-gradient(90deg, ${a}, ${b})`;
      nav.style.setProperty('--ink', gsap.utils.interpolate('#0f3b2a', '#f5efe1', ink));
      nav.style.setProperty('--halo', gsap.utils.interpolate('rgba(245,239,225,0.82)', 'rgba(12,40,32,0.9)', ink));
      nav.style.setProperty('--line', gsap.utils.interpolate('rgba(15,59,42,0.4)', 'rgba(245,239,225,0.35)', ink));
      nav.style.setProperty('--tick', gsap.utils.interpolate('#f5efe1', '#0c2820', ink));
      nav.classList.toggle('is-night', night > 0.5);
      setTime(p);
    };

    /* map scroll position onto the arc, section by section */
    const anchors = links.map((l, i) => ({ el: document.getElementById(l.dataset.target), off: offsets[i], link: l, i, top: 0 }));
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

    let active = null, activeI = -1;
    const update = () => {
      const y = scrollY;
      let p = pts[pts.length - 1].p;
      for (let i = 0; i < pts.length - 1; i++) {
        if (y <= pts[i + 1].y) { p = lerp(pts[i].p, pts[i + 1].p, clamp((y - pts[i].y) / (pts[i + 1].y - pts[i].y), 0, 1)); break; }
      }
      state.target = p;
      let cur = null, ci = -1;
      anchors.forEach((a) => { if (y >= a.top - innerHeight * 0.45) { cur = a.link; ci = a.i; } });
      if (cur !== active) {
        links.forEach((l) => l.classList.toggle('is-active', l === cur));
        active = cur; activeI = ci;
        if (cur) waves[ci](0.1);
      }
    };

    /* ---- hover: a ghost sun waits at the link, the path it would take is drawn ---- */
    gsap.set(ghostIn, { scale: 0, svgOrigin: '0 0' });
    gsap.set(leap, { opacity: 0 });
    let hopLen = 0, hovered = -1;
    const showHop = (i) => {
      hovered = i;
      const T = ptAt(offsets[i]), S = ptAt(state.p);
      ghost.setAttribute('transform', `translate(${T.x.toFixed(1)},${T.y.toFixed(1)})`);
      gsap.to(ghostIn, { scale: 1, duration: 0.55, ease: 'back.out(2.6)', overwrite: true });
      if (Math.abs(T.x - S.x) < 24) { gsap.set(hop, { opacity: 0 }); return; }
      const mx = (S.x + T.x) / 2, my = Math.min(S.y, T.y) - 26 - Math.abs(T.x - S.x) * 0.07;
      hop.setAttribute('d', `M${S.x.toFixed(1)},${S.y.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${T.x.toFixed(1)},${T.y.toFixed(1)}`);
      hopLen = hop.getTotalLength();
      gsap.fromTo(hop, { strokeDasharray: `${hopLen} ${hopLen + 20}`, strokeDashoffset: hopLen + 10, opacity: 1 },
        { strokeDashoffset: 0, duration: 0.6, ease: 'power3.out', overwrite: true });
    };
    const hideHop = () => {
      hovered = -1;
      gsap.to(ghostIn, { scale: 0, duration: 0.35, ease: 'power2.in', overwrite: true });
      gsap.to(hop, { strokeDashoffset: -hopLen, opacity: 0, duration: 0.45, ease: 'power2.in', overwrite: true });
    };
    links.forEach((l, i) => {
      l.addEventListener('mouseenter', () => { waves[i](); if (!reduce) showHop(i); });
      l.addEventListener('mouseleave', () => { if (!reduce) hideHop(); });
      l.addEventListener('focus', () => { if (!reduce) showHop(i); });
      l.addEventListener('blur', () => { if (!reduce) hideHop(); });
      /* click: a spark of the sun leaps along that path ahead of the real one */
      l.addEventListener('click', () => {
        if (reduce || hovered !== i || !hopLen || +hop.style.opacity === 0) return;
        const o = { t: 0 }, len = hopLen;
        gsap.timeline()
          .set(leap, { opacity: 1 })
          .to(o, {
            t: 1, duration: 0.7, ease: 'power2.inOut',
            onUpdate: () => { const q = hop.getPointAtLength(o.t * len); leap.setAttribute('transform', `translate(${q.x.toFixed(1)},${q.y.toFixed(1)})`); },
          })
          .to(ghostIn, { scale: 2.4, opacity: 0, duration: 0.6, ease: 'power2.out' })
          .to(leap, { opacity: 0, duration: 0.3 }, '<')
          .set(ghostIn, { scale: 0, opacity: 1 });
      });
    });

    /* ---- birds cross the sky by day, shooting stars by night ---- */
    const starsG = $('.nav__stars'), birdsG = $('.nav__birds'), comet = $('.nav__comet');
    const rnd = F.rng(31);
    let FW = 0, FH = 0, stars = [];
    const sizeFx = () => {
      FW = pill.offsetWidth; FH = pill.offsetHeight;
      fx.setAttribute('viewBox', `0 0 ${FW} ${FH}`);
      starsG.innerHTML = '';
      stars = Array.from({ length: Math.round(FW / 46) }, () => {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', (rnd() * FW).toFixed(1)); c.setAttribute('cy', (6 + rnd() * (FH - 12)).toFixed(1));
        c.setAttribute('r', (0.6 + rnd() * 0.9).toFixed(2)); c.style.opacity = 0;
        starsG.appendChild(c);
        return { el: c, ph: rnd() * 6.28, sp: 1 + rnd() * 2.2 };
      });
    };
    sizeFx();
    addEventListener('resize', sizeFx);
    let condensed = false;
    const UP = 'M-5.5,0 Q-2.6,-3.6 0,0 Q2.6,-3.6 5.5,0', DOWN = 'M-5.5,-1.4 Q-2.6,1.8 0,0 Q2.6,1.8 5.5,-1.4';
    const flock = () => {
      if (condensed && night < 0.2 && !document.hidden) {
        const g = document.createElementNS(NS, 'g');
        const ltr = Math.random() > 0.5, n = 3 + Math.floor(Math.random() * 2);
        const birds = Array.from({ length: n }, (_, i) => {
          const b = document.createElementNS(NS, 'path');
          b.setAttribute('d', UP);
          b.setAttribute('transform', `translate(${(i * 11 * (ltr ? -1 : 1)).toFixed(1)},${((i % 2 ? 5 : 0) + i * 1.5).toFixed(1)}) scale(${(1 - i * 0.08).toFixed(2)})`);
          g.appendChild(b);
          gsap.to(b, { attr: { d: DOWN }, duration: 0.16 + i * 0.02, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: i * 0.06 });
          return b;
        });
        birdsG.appendChild(g);
        const y0 = 8 + Math.random() * 10, o = { x: ltr ? -50 : FW + 50 };
        gsap.to(o, {
          x: ltr ? FW + 50 : -50, duration: 6 + Math.random() * 2.5, ease: 'none',
          onUpdate: () => g.setAttribute('transform', `translate(${o.x.toFixed(1)},${(y0 + Math.sin(o.x / 60) * 3).toFixed(1)})`),
          onComplete: () => { birds.forEach((b) => gsap.killTweensOf(b)); g.remove(); },
        });
      }
      gsap.delayedCall(8 + Math.random() * 7, flock);
    };
    const shoot = () => {
      if (condensed && night > 0.7 && !document.hidden) {
        const x0 = FW * (0.3 + Math.random() * 0.6), y0 = 4 + Math.random() * 10, dx = -(90 + Math.random() * 60), dy = 26 + Math.random() * 14;
        const o = { t: 0 };
        gsap.to(o, {
          t: 1, duration: 0.85, ease: 'power1.in',
          onUpdate: () => {
            const h = o.t, tl = Math.max(0, o.t - 0.35);
            comet.setAttribute('x1', (x0 + dx * h).toFixed(1)); comet.setAttribute('y1', (y0 + dy * h).toFixed(1));
            comet.setAttribute('x2', (x0 + dx * tl).toFixed(1)); comet.setAttribute('y2', (y0 + dy * tl).toFixed(1));
            comet.style.opacity = Math.sin(Math.PI * o.t).toFixed(3);
          },
        });
      }
      gsap.delayedCall(4 + Math.random() * 5, shoot);
    };
    if (!reduce) { gsap.delayedCall(3, flock); gsap.delayedCall(2, shoot); }

    let lastP = -1, lastK = -1, rayA = 0, sealA = 0, rayS = 1;
    gsap.ticker.add(() => {
      const c = scrollY > 140;
      if (c !== condensed) {
        condensed = c;
        nav.classList.toggle('is-condensed', c);
        gsap.to(state, { k: c ? 1 : 0, duration: reduce ? 0 : 1, ease: 'power3.inOut', overwrite: true });
        if (c) waves.forEach((w, i) => w(0.25 + i * 0.07));
        lastP = -1;
      }
      update();
      state.p = reduce ? state.target : lerp(state.p, state.target, 0.075);
      if (Math.abs(state.p - lastP) > 0.0002 || state.k !== lastK) { render(); lastP = state.p; lastK = state.k; }

      /* the light under the section you are in */
      const tgt = activeI >= 0 ? ptAt(offsets[activeI]) : ptAt(0.025);
      state.gx = lerp(state.gx, tgt.x, 0.12); state.gy = lerp(state.gy, tgt.y + 16, 0.12);
      state.go = lerp(state.go, activeI >= 0 ? 1 - night * 0.55 : 0, 0.08);
      glow.setAttribute('cx', state.gx.toFixed(1)); glow.setAttribute('cy', state.gy.toFixed(1));
      glow.style.opacity = state.go.toFixed(3);

      if (reduce) return;
      /* scroll faster and the sun burns brighter, the seal spins */
      const v = Math.min(Math.abs(F.velocity || 0), 60);
      rayA = (rayA + 0.45 + v * 0.16) % 360;
      rayS = lerp(rayS, 1 + v / 70, 0.15);
      raysG.setAttribute('transform', `rotate(${rayA.toFixed(1)}) scale(${rayS.toFixed(3)})`);
      sealA = (sealA + 0.33 + v * 0.09) % 360;
      sealRing.style.transform = `rotate(${sealA.toFixed(1)}deg)`;
      if (night > 0 && condensed) {
        const t = gsap.ticker.time;
        stars.forEach((s) => { s.el.style.opacity = (night * (0.35 + 0.65 * Math.abs(Math.sin(t * s.sp + s.ph)))).toFixed(3); });
      } else if (stars.length && stars[0].el.style.opacity !== '0') stars.forEach((s) => { s.el.style.opacity = 0; });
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
    /* ---- the sky: the sun runs a real arc from sunrise behind the barn to
       sunset over the far hills. Grab it and drag it, and the photo relights:
       clear midday, golden hour, a rose dusk, then night ---- */
    const heroField = $('.hero__field');
    const sunEl = $('.hsun', field), beams = $('.hsun__beams', field);
    const flares = $$('.hsun__flares i', field);
    const ctl = $('.sunctl'), chip = $('.sunctl__chip', ctl);
    const ctlTime = $('.sunctl__time', ctl), ctlPhase = $('.sunctl__phase', ctl), ctlTask = $('.sunctl__task', ctl);
    const starsEl = $('.sky__stars', field), fliesEl = $('.sky__flies', field), shoot = $('.sky__shoot', field);
    const lamps = $$('.sky__lamps i', field);
    const IMG = { w: 1800, h: 1200 }, BARN_AT = { x: 0.74, y: 0.64 }, HILLS = 0.5;
    /* barn door, the light it spills on the yard, the loft window, two side windows: x, y, w, h, strength */
    const LAMPS = [[0.628, 0.697, 0.077, 0.156, 0.95], [0.628, 0.808, 0.19, 0.075, 0.55], [0.611, 0.542, 0.016, 0.072, 0.9], [0.765, 0.667, 0.024, 0.08, 0.85], [0.847, 0.675, 0.021, 0.064, 0.75]];
    const lampX = [];
    const navEl = $('#nav');
    let heroP = 0;
    const navDark = () => { if (navEl) navEl.classList.toggle('over-night', sky.night > 0.4 && heroP < 0.2); };
    const T_MIN = -0.15, T_MAX = 1.15, T_DAY = 0.3; /* t: 0 sunrise, 0.5 noon, 1 sunset */
    const sky = { t: reduce ? T_DAY : -0.05, target: T_DAY, night: 0 };
    const sun = { x: 0, y: 0, bx: 0, by: 0, vis: 1, drop: 0 };
    const arc = { cx: 0, a: 1, hz: 0, b: 1, W: 0, H: 0 };
    const ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const px = (v) => v.toFixed(1) + 'px';
    const setV = (k, v) => heroField.style.setProperty(k, v);
    const pad2 = (n) => String(n).padStart(2, '0');

    let scattered = '';
    const scatter = (W, Hf, at) => {
      const key = `${Math.round(W / 30)}x${Math.round(Hf / 30)}`;
      if (key === scattered) return;
      scattered = key;
      const rnd = F.rng(7);
      const [siloL] = at(0.4, 0), [siloR, siloT] = at(0.545, 0.33), [barnL, barnT] = at(0.52, 0.42), [barnR] = at(0.98, 0);
      const NSTAR = W < 700 ? 46 : 90;
      let html = '';
      for (let i = 0, n = 0; n < NSTAR && i < NSTAR * 8; i++) {
        const x = rnd() * W, y = rnd() * arc.hz * 0.96;
        if ((x > siloL && x < siloR && y > siloT) || (x > barnL && x < barnR && y > barnT)) continue;
        n++;
        const sz = rnd() < 0.1 ? 2.6 : rnd() < 0.45 ? 1.8 : 1.2;
        html += `<i${rnd() < 0.55 ? ' class="tw"' : ''} style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--s:${sz}px;--o:${(0.45 + rnd() * 0.5).toFixed(2)};--tw:${(1.6 + rnd() * 3).toFixed(1)}s;--td:${(-rnd() * 4).toFixed(1)}s"></i>`;
      }
      starsEl.innerHTML = html;
      const gy = Math.min(at(0, 0.74)[1], Hf * 0.8), gh = Math.max(40, Hf * 0.95 - gy);
      const d = () => ((rnd() * 2 - 1) * 28).toFixed(0) + 'px';
      html = '';
      for (let i = 0, nf = W < 700 ? 9 : 16; i < nf; i++) {
        html += `<i style="--x:${(W * (0.22 + rnd() * 0.76)).toFixed(0)}px;--y:${(gy + rnd() * gh).toFixed(0)}px;--dx1:${d()};--dy1:${d()};--dx2:${d()};--dy2:${d()};--fd:${(6 + rnd() * 6).toFixed(1)}s;--fdl:-${(rnd() * 8).toFixed(1)}s;--fb:${(1.6 + rnd() * 2.4).toFixed(1)}s;--fbl:-${(rnd() * 3).toFixed(1)}s"></i>`;
      }
      fliesEl.innerHTML = html;
    };

    /* where things are, for this crop of the photo */
    const layout = () => {
      const W = field.offsetWidth, Hf = field.offsetHeight, H = Hf * 1.14;
      if (!W || !Hf) return;
      const sc = Math.max(W / IMG.w, H / IMG.h), dw = IMG.w * sc, dh = IMG.h * sc;
      const ox = (W - dw) * 0.5, oy = (H - dh) * 0.6 - Hf * 0.07;
      const at = (x, y) => [ox + x * dw, oy + y * dh];
      /* sunset stays clear of the harvest tag, so the sun can always be grabbed back */
      const core = $('.hsun__core', field).offsetWidth || 80;
      let L = W * 0.28;
      const R = W * 0.92;
      const tg = $('.htag');
      if (tg) {
        const tr = tg.getBoundingClientRect(), fr = field.getBoundingClientRect();
        if (tr.top - fr.top < oy + HILLS * dh + core) L = clamp(tr.right - fr.left + core * 0.75, L, W * 0.72);
      }
      arc.W = W; arc.H = Hf;
      arc.cx = (L + R) / 2; arc.a = (R - L) / 2;
      arc.hz = clamp(oy + HILLS * dh, Hf * 0.3, Hf * 0.62);
      arc.b = Math.max(60, arc.hz - Math.max(Hf * 0.2, Math.min(200, Hf * 0.26)));
      [sun.bx, sun.by] = at(BARN_AT.x, BARN_AT.y);
      setV('--sk-hz', px(arc.hz));
      setV('--wash-x', px(clamp(sun.bx, W * 0.3, W * 0.85)));
      setV('--wash-y', px(sun.by));
      setV('--wash-w', px(Math.min(W, Hf) * 0.85));
      setV('--moon-x', px(arc.cx - arc.a * 0.5));
      setV('--moon-y', px(arc.hz - arc.b * 0.84));
      lamps.forEach((l, i) => {
        const [x, y, w, h, o] = LAMPS[i], [lx, ly] = at(x, y);
        lampX[i] = lx;
        l.style.cssText = `--x:${px(lx)};--y:${px(ly)};--w:${px(w * dw)};--h:${px(h * dh)};--lo:${o}`;
      });
      scatter(W, Hf, at);
    };

    let lastMin = null, chipW = 0;
    const phaseOf = (e, t) => {
      if (sky.night > 0.5) return 'Night';
      if (e < 0.26) return t < 0.5 ? 'Sunrise' : 'Sunset';
      if (t > 0.5 && e < 0.56) return 'Golden hour';
      if (e > 0.93) return 'Midday';
      return t < 0.5 ? 'Morning' : 'Afternoon';
    };
    const render = () => {
      const t = sky.t, th = Math.PI * t, e = Math.sin(th);
      const x = arc.cx + arc.a * Math.cos(th), y = arc.hz - arc.b * e;
      const night = ss(0.05, -0.22, e);
      const vis = 1 - ss(0.01, -0.16, e);
      const gold = ss(0.78, 0.06, e) * (1 - ss(0.02, -0.16, e));
      const dusk = ss(0.36, 0, e) * (1 - ss(-0.06, -0.24, e));
      const noon = ss(0.74, 1, e);
      sun.x = x; sun.y = y; sun.vis = vis; sky.night = night;
      setV('--sun-x', px(x)); setV('--sun-y', px(y));
      setV('--sk-cut', px(arc.hz - y));
      setV('--sk-night', night.toFixed(3)); setV('--sk-gold', gold.toFixed(3));
      setV('--sk-dusk', dusk.toFixed(3)); setV('--sk-noon', noon.toFixed(3));
      setV('--sk-vis', vis.toFixed(3)); setV('--sk-glow', (1 - ss(-0.02, -0.24, e)).toFixed(3));
      /* the beams always fall on the barn */
      const dx = sun.bx - x, dy = sun.by - y;
      beams.style.setProperty('--bl', px(Math.hypot(dx, dy) * 1.55));
      beams.style.setProperty('--ba', ((-Math.atan2(dx, dy) * 180) / Math.PI).toFixed(2) + 'deg');
      /* the handle follows the sun, and waits on the hills once it has set */
      setV('--ctl-x', px(x)); setV('--ctl-y', px(Math.min(y, arc.hz + 24)));
      heroField.classList.toggle('is-night', night > 0.02);
      navDark();
      heroField.classList.toggle('is-down', vis < 0.5);
      const mins = Math.round(360 + t * 720);
      if (mins !== lastMin) {
        lastMin = mins;
        const m = ((mins % 1440) + 1440) % 1440, hhmm = `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
        const ph = phaseOf(e, t), task = dayAt(m)[1];
        ctlTime.textContent = hhmm; ctlPhase.textContent = ph; ctlTask.textContent = task;
        ctl.setAttribute('aria-valuenow', mins);
        ctl.setAttribute('aria-valuetext', `${hhmm}, ${ph.toLowerCase()}: ${task.toLowerCase()}`);
        chipW = chip.offsetWidth;
      }
      ctl.style.setProperty('--chip-dx', px(clamp(x, chipW / 2 + 10, arc.W - chipW / 2 - 10) - x));
    };
    const relayout = () => { field.style.setProperty('--fw', field.offsetWidth + 'px'); layout(); render(); };
    relayout();
    addEventListener('resize', relayout);

    /* drag it round the arc: the pointer's angle about the arc's centre is the time */
    const setT = reduce ? (v) => { sky.target = v; sky.t = v; render(); }
      : (() => { const to = gsap.quickTo(sky, 't', { duration: 0.5, ease: 'power3.out', onUpdate: render }); return (v) => { sky.target = v; to(v); }; })();
    let rise = null, dragging = false, chipTimer = null;
    const grab = { dx: 0, dy: 0 };
    const tAt = (cx, cy) => {
      const r = field.getBoundingClientRect();
      let v = Math.atan2((arc.hz + sun.drop - (cy - r.top)) / arc.b, (cx - r.left - arc.cx) / arc.a) / Math.PI;
      if (Math.abs(v + 2 - sky.target) < Math.abs(v - sky.target)) v += 2;
      return clamp(v, T_MIN, T_MAX);
    };
    const touched = () => {
      heroField.classList.remove('is-hint');
      if (rise) { rise.kill(); rise = null; sky.target = sky.t; }
    };
    ctl.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      touched();
      const r = field.getBoundingClientRect();
      grab.dx = e.clientX - r.left - sun.x; grab.dy = e.clientY - r.top - (sun.y + sun.drop);
      dragging = true; heroField.classList.add('is-drag');
      try { ctl.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
      e.preventDefault();
    });
    ctl.addEventListener('pointermove', (e) => { if (dragging) setT(tAt(e.clientX - grab.dx, e.clientY - grab.dy)); });
    const release = () => {
      if (!dragging) return;
      dragging = false; heroField.classList.remove('is-drag');
      /* let the time linger a moment after a touch drag */
      heroField.classList.add('is-chip'); clearTimeout(chipTimer);
      chipTimer = setTimeout(() => heroField.classList.remove('is-chip'), 1600);
    };
    ctl.addEventListener('pointerup', release);
    ctl.addEventListener('pointercancel', release);
    ctl.addEventListener('lostpointercapture', release);
    /* keys: the sun moves the way the arrow points; up and down are later and earlier */
    ctl.addEventListener('keydown', (e) => {
      const step = 1 / 48;
      const k = { ArrowLeft: step, ArrowUp: step, PageUp: step * 4, ArrowRight: -step, ArrowDown: -step, PageDown: -step * 4 }[e.key];
      let v = null;
      if (k) v = sky.target + k;
      else if (e.key === 'Home') v = T_MIN;
      else if (e.key === 'End') v = T_MAX;
      if (v === null) return;
      e.preventDefault(); touched(); setT(clamp(v, T_MIN, T_MAX));
    });

    /* now and then at night, a shooting star */
    if (!reduce) {
      const shootLater = () => gsap.delayedCall(3 + Math.random() * 5, () => {
        if (sky.night > 0.6 && wind.scroll < 0.9) {
          const x0 = arc.W * (0.4 + Math.random() * 0.55), y0 = arc.hz * (0.08 + Math.random() * 0.3);
          const ang = 148 + Math.random() * 22, len = 180 + Math.random() * 120, rad = (ang * Math.PI) / 180;
          gsap.timeline()
            .set(shoot, { x: x0, y: y0, rotation: ang, scaleX: 0.2, opacity: 0 })
            .to(shoot, { scaleX: 1, opacity: 1, duration: 0.3, ease: 'power1.out' })
            .to(shoot, { x: x0 + Math.cos(rad) * len, y: y0 + Math.sin(rad) * len, duration: 0.95, ease: 'power1.in' }, 0)
            .to(shoot, { opacity: 0, duration: 0.35 }, 0.62);
        }
        shootLater();
      });
      shootLater();
    }

    /* breathing organic edge */
    if (!reduce) {
      gsap.to('#heroClipPath', {
        attr: { d: 'M0.15,0 C0.05,0.2 0.21,0.37 0.1,0.56 C0.02,0.74 0.11,0.9 0.03,1 L1,1 L1,0 Z' },
        duration: 6, ease: 'sine.inOut', yoyo: true, repeat: -1,
      });
    }

    const wind = { mx: 0.5, inf: 0, scroll: 0, px: 0, py: 0 };
    hero.addEventListener('pointermove', (e) => {
      const r = field.getBoundingClientRect();
      wind.mx = (e.clientX - r.left) / r.width;
      wind.px = e.clientX - r.left; wind.py = e.clientY - r.top;
      gsap.to(wind, { inf: 1, duration: 0.6, overwrite: 'auto' });
    });
    hero.addEventListener('pointerleave', () => gsap.to(wind, { inf: 0, duration: 1.4, overwrite: 'auto' }));
    /* furrows sink as the field leaves; when the hero is stacked (tablet/phone) wait
       until the photo itself starts to leave, so it reads whole while you look at it */
    const fieldTop = () => (innerWidth <= 960 ? Math.max(0, field.getBoundingClientRect().top - hero.getBoundingClientRect().top) : 0);
    ScrollTrigger.create({
      trigger: hero, start: () => `top+=${fieldTop()} top`, end: 'bottom top', invalidateOnRefresh: true,
      onUpdate: (s) => { wind.scroll = heroP = s.progress; navDark(); },
    });

    if (!reduce) {
      const off = new Array(n).fill(0);
      F.whileVisible(hero, () => {
        const t = gsap.ticker.time;
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n;
          const idle = Math.sin(t * 1.1 + i * 0.55) * 7;
          const bump = wind.inf * -40 * Math.exp(-Math.pow((u - wind.mx) / 0.13, 2));
          const sink = wind.scroll * (50 + ((i * 5) % 7) * 26);
          off[i] = idle + bump + sink;
          imgs[i].style.transform = `translate3d(0,${off[i].toFixed(2)}px,0)`;
        }
        if (sky.night > 0.02) {
          const sw = arc.W / n;
          lamps.forEach((l, k) => { l.style.translate = `0 ${off[clamp(Math.floor(lampX[k] / sw), 0, n - 1)].toFixed(1)}px`; });
        }
        /* the sun slips down toward the roof as you scroll away; flares trail your hand */
        const drop = wind.scroll * 170;
        sun.drop = drop;
        sunEl.style.translate = ctl.style.translate = `0 ${drop.toFixed(1)}px`;
        const fx = wind.px - sun.x, fy = wind.py - (sun.y + drop);
        const near = Math.exp(-Math.pow(Math.hypot(fx, fy) / 200, 2));
        sunEl.style.setProperty('--boost', (near * wind.inf * sun.vis).toFixed(3));
        const fo = (wind.inf * 0.9 * sun.vis).toFixed(3);
        [0.45, 0.85, 1.3].forEach((k, i) => {
          flares[i].style.transform = `translate3d(${(fx * k).toFixed(1)}px,${(fy * k).toFixed(1)}px,0)`;
          flares[i].style.opacity = fo;
        });
      });
      gsap.to('.hero__copy', { y: -80, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }

    /* ---- the harvest tag: twirls on its string to show each crop ---- */
    const HARVEST = [
      { name: 'Vine tomatoes', img: 'harvest-tomato', price: '$4', unit: 'punnet', picked: [6, 10] },
      { name: 'Farm carrots', img: 'carrots', price: '$3', unit: 'bunch', picked: [5, 40] },
      { name: 'Strawberries', img: 'strawberries', price: '$5', unit: 'punnet', picked: [6, 25] },
      { name: 'Leafy greens', img: 'greens', price: '$3', unit: 'bag', picked: [5, 55] },
    ];
    const DWELL = 5;
    const tag = $('.htag'), swingEl = $('.htag__swing'), spin = $('.htag__spin');
    const faces = $$('.htag__face'), bars = $$('.htag__timer i');
    const swing = { a: 0, v: 0, target: 0, on: false, drag: false };
    let cur = 0, side = 0, rotY = 0, busy = false, hovering = false, visible = true;

    const two = (n) => String(n).padStart(2, '0');
    const agoText = (h) => {
      const now = new Date(), t = new Date(now);
      t.setHours(h.picked[0], h.picked[1], 0, 0);
      const at = `${two(h.picked[0])}:${two(h.picked[1])}`;
      const mins = Math.round((now - t) / 60000);
      const span = (m) => `${m >= 60 ? Math.floor(m / 60) + 'h ' : ''}${m % 60}m`;
      if (mins < 0) return `picking at ${at} · in ${span(-mins)}`;
      if (mins < 600) return `picked ${at} · ${span(mins)} ago`;
      return `picked at ${at} today`;
    };
    const fill = (f, i) => {
      const h = HARVEST[i];
      f._i = i;
      const img = $('.htag__photo img', f);
      img.src = `assets/img/${h.img}.webp`; img.alt = h.name;
      $('.htag__name', f).textContent = h.name;
      $('.htag__price', f).innerHTML = `${h.price}<small>${h.unit}</small>`;
      $('.htag__ago', f).textContent = agoText(h);
      $('.htag__add', f).setAttribute('aria-label', `Add ${h.name} to basket`);
      $$('.htag__dot', f).forEach((d, j) => { d.classList.toggle('is-on', j === i); d.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
    };
    const setFaceHidden = (f, hidden) => {
      f.inert = hidden;
      if (hidden) f.setAttribute('aria-hidden', 'true'); else f.removeAttribute('aria-hidden');
    };

    const prog = { t: 0 };
    const timer = gsap.to(prog, {
      t: 1, duration: DWELL, ease: 'none', paused: true,
      onUpdate: () => bars.forEach((b) => { b.style.transform = `scaleX(${prog.t.toFixed(4)})`; }),
      onComplete: () => goTo((cur + 1) % HARVEST.length, 1),
    });
    const runTimer = () => { timer.restart(); if (hovering || !visible || !swing.on || reduce) timer.pause(); };

    function goTo(i, dir) {
      if (i === cur || busy) return;
      dir = dir || (i > cur ? 1 : -1);
      const next = faces[1 - side];
      fill(next, i);
      cur = i; side = 1 - side; rotY += 180 * dir;
      setFaceHidden(faces[side], false); setFaceHidden(faces[1 - side], true);
      busy = true;
      gsap.delayedCall(reduce ? 0 : 0.6, () => { busy = false; });
      swing.v += dir * (reduce ? 0 : 1.1);
      gsap.to(spin, { rotationY: rotY, duration: reduce ? 0 : 1.7, ease: 'elastic.out(1, 0.45)', overwrite: true });
      runTimer();
    }

    faces.forEach((f) => {
      const dots = $('.htag__dots', f);
      HARVEST.forEach((h, i) => {
        const d = document.createElement('button');
        d.type = 'button'; d.className = 'htag__dot'; d.setAttribute('role', 'tab'); d.setAttribute('aria-label', h.name);
        d.addEventListener('click', () => goTo(i));
        dots.appendChild(d);
      });
      $('.htag__add', f).addEventListener('click', (e) => {
        const h = HARVEST[f._i];
        F.addToBasket(1, $('.htag__photo', f), `assets/img/${h.img}.webp`);
        F.leafBurst(e.clientX || 0, e.clientY || 0, 7);
        swing.v -= 1.4;
      });
    });
    fill(faces[0], 0); fill(faces[1], 1);
    setFaceHidden(faces[1], true);
    setInterval(() => faces.forEach((f) => { $('.htag__ago', f).textContent = agoText(HARVEST[f._i]); }), 30000);

    tag.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { hovering = true; timer.pause(); } });
    tag.addEventListener('pointerleave', () => { hovering = false; if (swing.on && visible && !swing.drag) timer.play(); });
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (!visible) timer.pause(); else if (swing.on && !hovering) timer.play();
    }).observe(tag);

    /* the cursor's wind */
    let lastPX = null;
    hero.addEventListener('pointermove', (e) => {
      if (swing.drag || e.pointerType === 'touch') return;
      const r = tag.getBoundingClientRect();
      const near = e.clientX > r.left - 90 && e.clientX < r.right + 90 && e.clientY > r.top - 40 && e.clientY < r.bottom + 60;
      if (lastPX !== null && near) swing.v += clamp(e.clientX - lastPX, -30, 30) * 0.03;
      lastPX = e.clientX;
    });
    hero.addEventListener('pointerleave', () => { lastPX = null; });

    /* pull it: drag to swing, flick to send it twirling */
    let flick = [];
    const pivot = () => { const r = tag.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top }; };
    swingEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button') || !swing.on) return;
      swing.drag = true; tag.classList.add('is-grabbing'); timer.pause();
      swingEl.setPointerCapture(e.pointerId);
      flick = [{ x: e.clientX, t: performance.now() }];
      e.preventDefault();
    });
    swingEl.addEventListener('pointermove', (e) => {
      if (!swing.drag) return;
      const pv = pivot();
      const ang = (Math.atan2(e.clientX - pv.x, Math.max(40, e.clientY - pv.y)) * 180) / Math.PI;
      swing.target = clamp(-ang, -38, 38);
      flick.push({ x: e.clientX, t: performance.now() });
      if (flick.length > 6) flick.shift();
    });
    const drop = () => {
      if (!swing.drag) return;
      swing.drag = false; tag.classList.remove('is-grabbing');
      const a = flick[0], b = flick[flick.length - 1];
      const vx = b && a && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
      if (Math.abs(vx) > 0.9) goTo((cur + (vx > 0 ? 1 : HARVEST.length - 1)) % HARVEST.length, vx > 0 ? 1 : -1);
      else if (!hovering && visible) timer.play();
    };
    swingEl.addEventListener('pointerup', drop);
    swingEl.addEventListener('pointercancel', drop);

    F.whileVisible(hero, () => {
      if (!swing.on) return;
      if (swing.drag) { const na = lerp(swing.a, swing.target, 0.3); swing.v = na - swing.a; swing.a = na; }
      else { swing.v += -swing.a * 0.009; swing.v *= 0.972; swing.a += swing.v; }
      const idle = reduce ? 0 : Math.sin(gsap.ticker.time * 1.15) * 1.4;
      swingEl.style.transform = `rotate(${(idle + swing.a).toFixed(2)}deg)`;
      const ry = gsap.getProperty(spin, 'rotationY') || 0;
      const sh = clamp(50 + Math.sin((ry * Math.PI) / 180) * 40 + (idle + swing.a) * 2.2, 0, 100);
      faces.forEach((f) => f.style.setProperty('--sheen', sh.toFixed(1) + '%'));
    });
    const tagReady = () => { swing.on = true; runTimer(); };

    const swash = $('.hero__swash path');
    F.prepDraw(swash);

    F.heroIntro = () => {
      if (reduce) {
        gsap.set(swash, { strokeDashoffset: 0 });
        $$('.hl').forEach((h) => h.classList.add('is-open'));
        tagReady();
        return;
      }
      rise = gsap.fromTo(sky, { t: -0.05 }, {
        t: T_DAY, duration: 3.6, ease: 'power2.inOut', onUpdate: render,
        onComplete: () => { sky.target = sky.t; rise = null; },
      });
      gsap.timeline()
        .from(strips, { yPercent: 104, duration: 1.6, ease: 'expo.out', stagger: 0.055 }, 0)
        .from('.hw', { yPercent: 118, rotate: 6, duration: 1.3, ease: 'expo.out', stagger: 0.08 }, 0.12)
        .add(() => $$('.hl').forEach((h) => h.classList.add('is-open')), 1.7)
        .to(swash, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' }, 1.05)
        .from(['.hero__eyebrow', '.hero__lede', '.hero__ctas', '.hero__sign'], { y: 26, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1 }, 0.5)
        .from(['.nav__logo', '.nav__path', '.nav__actions'], { y: -30, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1 }, 0.4)
        /* dawn breaks: the sun climbs out from behind the barn */
        .add(rise, 0.35)
        .add(() => { if (rise) heroField.classList.add('is-hint'); }, 3.7)
        .add(() => heroField.classList.remove('is-hint'), 12)
        .from(tag, { y: -560, duration: 1.6, ease: 'elastic.out(1, 0.55)', onComplete: () => { gsap.set(tag, { clearProps: 'transform' }); tagReady(); } }, 0.85)
        .from(spin, { rotationY: -540, duration: 2.4, ease: 'expo.out' }, 0.85)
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
     HARVEST CLOCK — an almanac dial you turn by hand. Grab
     it, throw it, tap a crop or use the arrows; each crop
     comes round to "now" at its peak month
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
    gsap.registerPlugin(Draggable, InertiaPlugin);
    const sec = $('.clock'), dial = $('.clock__dial'), itemsWrap = $('.clock__items'), monthsG = $('.clock__months');
    const info = $('.clock__info'), seasonArc = $('.clock__ring-season'), photos = $('.clock__photos'), monthEl = $('.clock__month');
    const curEl = $('.clock__cur'), timerC = $('.clock__ring-timer circle');
    const M = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const n = PRODUCE.length, two = (v) => String(v).padStart(2, '0');
    $('.clock__total').textContent = two(n);

    M.forEach((m, i) => {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', 500); t.setAttribute('y', 45); t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'central');
      t.setAttribute('transform', `rotate(${i * 30} 500 500)`); t.textContent = m;
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', 500); l.setAttribute('x2', 500); l.setAttribute('y1', 22); l.setAttribute('y2', 34);
      l.setAttribute('transform', `rotate(${i * 30 + 15} 500 500)`);
      monthsG.append(t, l);
    });

    const angles = PRODUCE.map((p) => p.month * 30);
    const items = PRODUCE.map((p, i) => {
      const d = document.createElement('div');
      d.className = 'clock__item'; d.dataset.i = i;
      d.setAttribute('role', 'button'); d.setAttribute('tabindex', '0'); d.setAttribute('aria-label', `Turn to ${p.name}`);
      d.innerHTML = `<img src="assets/img/${p.img}.webp" alt="" draggable="false"><span>${p.short}</span>`;
      const a = (angles[i] * Math.PI) / 180;
      d.style.left = `${50 + 32.5 * Math.sin(a)}%`;
      d.style.top = `${50 - 32.5 * Math.cos(a)}%`;
      d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rest(); goTo(i); } });
      itemsWrap.appendChild(d);
      return d;
    });

    const blocks = PRODUCE.map((p, i) => {
      const b = document.createElement('div');
      b.className = 'ci';
      b.innerHTML =
        `<p class="ci__meta"><span>No. ${two(i + 1)}</span><i></i><span>In season ${p.season}</span></p>` +
        `<h3 class="ci__name">${F.splitChars(p.name)}</h3>` +
        `<p class="ci__note">${p.note}</p>` +
        `<button class="btn btn--forest btn--sm ci__add" type="button"><span class="btn__fill"></span><span class="btn__text">Add to basket <svg aria-hidden="true"><use href="#i-plus"/></svg></span></button>`;
      const add = b.querySelector('.ci__add');
      add.addEventListener('click', () => F.addToBasket(1, add, `assets/img/${p.img}.webp`));
      info.appendChild(b);
      F.wireButton(add);
      add.setAttribute('aria-label', `Add ${p.name} to basket`);
      return b;
    });

    const C = 2 * Math.PI * 455;
    const setSeason = (p, instant) => {
      const len = (p.span / 12) * C;
      const rot = -90 + p.start * 30 - 15;
      gsap.to(seasonArc, { attr: { 'stroke-dasharray': `${len.toFixed(1)} ${C.toFixed(1)}` }, rotation: rot, svgOrigin: '500 500', duration: instant ? 0 : 0.9, ease: 'power3.inOut', overwrite: true });
    };
    const showPhoto = (p, instant) => {
      const img = document.createElement('img');
      img.src = `assets/img/${p.img}.webp`; img.alt = '';
      photos.appendChild(img);
      const old = Array.from(photos.children).slice(0, -1);
      if (instant || reduce) { old.forEach((o) => o.remove()); return; }
      gsap.fromTo(img, { clipPath: 'circle(0% at 50% 100%)', scale: 1.25 }, {
        clipPath: 'circle(142% at 50% 100%)', scale: 1, duration: 1.1, ease: 'power3.inOut',
        onComplete: () => old.forEach((o) => o.remove()),
      });
    };

    let active = -1;
    const setActive = (i, instant) => {
      if (i === active) return;
      const prev = active; active = i;
      const sub = (b) => b.querySelectorAll('.ci__meta, .ci__note, .ci__add');
      if (prev >= 0) {
        const pb = blocks[prev];
        gsap.to(pb.querySelectorAll('.c'), { yPercent: -115, duration: 0.4, ease: 'power3.in', stagger: 0.01, overwrite: true });
        gsap.to(sub(pb), { opacity: 0, y: -12, duration: 0.3, overwrite: true });
        gsap.delayedCall(0.55, () => { if (active !== prev) pb.classList.remove('is-active'); });
        items[prev].classList.remove('is-active');
      }
      const b = blocks[i];
      b.classList.add('is-active');
      items[i].classList.add('is-active');
      const d = prev >= 0 && !instant ? 0.25 : 0;
      gsap.fromTo(b.querySelectorAll('.c'), { yPercent: 115 }, { yPercent: 0, duration: instant ? 0 : 0.95, ease: 'expo.out', stagger: 0.02, delay: d, overwrite: true });
      gsap.fromTo(sub(b), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: instant ? 0 : 0.8, ease: 'power3.out', stagger: 0.08, delay: d + 0.1, overwrite: true });
      setSeason(PRODUCE[i], instant);
      showPhoto(PRODUCE[i], instant);
      monthEl.textContent = FULL[PRODUCE[i].month];
      curEl.textContent = two(i + 1);
      if (!instant && !reduce) {
        gsap.fromTo(monthEl, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'back.out(2.4)', delay: 0.2, overwrite: true });
        gsap.fromTo(curEl, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out', overwrite: true });
      }
    };

    /* where each crop sits relative to the pointer at the top */
    const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
    const nearest = (rot) => {
      let best = 0, bd = 1e9;
      angles.forEach((a, i) => { const d = Math.abs(wrap(a + rot)); if (d < bd) { bd = d; best = i; } });
      return best;
    };
    const closest = (target, from) => target + 360 * Math.round((from - target) / 360);
    const rotation = () => gsap.getProperty(dial, 'rotation') || 0;

    let lastRot = null, entering = false;
    const applyRot = (rot) => {
      items.forEach((el, i) => {
        const dist = Math.abs(wrap(angles[i] + rot));
        const k = 1 + 0.22 * Math.max(0, 1 - dist / 30);
        el.style.transform = `rotate(${(-rot).toFixed(2)}deg) scale(${k.toFixed(3)})`;
        el.style.zIndex = dist < 15 ? 3 : 1;
      });
      if (!entering) setActive(nearest(rot));
    };

    const goTo = (i) => {
      const target = closest(-angles[i], rotation());
      gsap.to(dial, { rotation: target, duration: reduce ? 0 : 1.25, ease: 'power3.inOut', overwrite: true, onComplete: () => drag && drag.update() });
    };
    const step = (dir) => goTo((nearest(rotation()) + dir + n) % n);

    /* a gentle autoplay, which steps aside the moment you touch the wheel */
    const DWELL = 5.5, prog = { t: 0 };
    let inView = false, resting = false, hovering = false, restCall = null;
    const auto = gsap.to(prog, {
      t: 1, duration: DWELL, ease: 'none', paused: true,
      onUpdate: () => { timerC.style.strokeDashoffset = (151 * (1 - prog.t)).toFixed(1); },
      onComplete: () => { step(1); kick(); },
    });
    function kick() { auto.restart(); if (!inView || resting || hovering || reduce) auto.pause(); }
    function rest() {
      resting = true; auto.pause();
      prog.t = 0; timerC.style.strokeDashoffset = 151;
      if (restCall) restCall.kill();
      restCall = gsap.delayedCall(9, () => { resting = false; kick(); });
    }
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 45%',
      onToggle: (s) => { inView = s.isActive; if (inView && !resting && !hovering) auto.play(); else auto.pause(); },
    });
    const wrapEl = $('.clock__dial-wrap');
    wrapEl.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { hovering = true; auto.pause(); } });
    wrapEl.addEventListener('pointerleave', () => { hovering = false; if (inView && !resting) auto.play(); });

    $('.clock__prev').addEventListener('click', () => { rest(); step(-1); });
    $('.clock__next').addEventListener('click', () => { rest(); step(1); });
    dial.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); rest(); step(1); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); rest(); step(-1); }
    });

    /* grab it and spin: it carries on with your throw, then settles on a crop */
    const drag = Draggable.create(dial, {
      type: 'rotation',
      trigger: isTouch ? $('.clock__ring-base') : dial,
      inertia: !reduce,
      snap: (v) => closest(-angles[nearest(v)], v),
      dragClickables: true,
      onPressInit() { gsap.killTweensOf(dial); },
      onPress() { rest(); },
      onDragStart() { dial.classList.add('is-grabbing'); },
      onRelease() { dial.classList.remove('is-grabbing'); },
      onClick(e) {
        const it = e.target.closest && e.target.closest('.clock__item');
        if (it) { rest(); goTo(+it.dataset.i); }
      },
    })[0];
    if (isTouch) {
      items.forEach((it, i) => it.addEventListener('click', () => { rest(); goTo(i); }));
    }

    gsap.set(dial, { rotation: -angles[0] });
    applyRot(-angles[0]);
    setActive(0, true);
    F.whileVisible(sec, () => {
      const r = rotation();
      if (lastRot === null || Math.abs(r - lastRot) > 0.01) { applyRot(r); lastRot = r; }
    });

    if (!reduce) {
      /* on arrival the wheel spins round once and the crops pop onto it */
      ScrollTrigger.create({
        trigger: sec, start: 'top 70%', once: true,
        onEnter: () => {
          entering = true;
          gsap.fromTo(dial, { rotation: -angles[0] + 160 }, {
            rotation: -angles[0], duration: 2.2, ease: 'expo.out',
            onComplete: () => { entering = false; drag.update(); setActive(nearest(rotation())); },
            onInterrupt: () => { entering = false; },
          });
          gsap.fromTo(items.map((it) => it.querySelector('img')), { scale: 0 }, { scale: 1, duration: 0.9, ease: 'back.out(2)', stagger: 0.08, clearProps: 'scale' });
        },
      });
    }
  };

  /* =======================================================
     FARM — the round pen. A ring of round-topped pickets
     stands in 3D; each picket carries a slice of a farm
     photo, so the photos wrap round the pen. Grab it and
     spin it, throw it, use the arrows, or let it turn by
     itself. The name sign in front follows along.
     ======================================================= */
  F.initFarm = () => {
    const pen = $('.pen');
    if (pen) initPen(pen);
    initFarmNote();

    /* meet the farmer */
    if (!reduce) {
      const st = { trigger: '.farmer', start: 'top 78%', once: true };
      gsap.fromTo('.farmer__photo', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut', scrollTrigger: st });
      gsap.fromTo('.farmer__photo img', { scale: 1.45 }, { scale: 1.12, duration: 2, ease: 'expo.out', scrollTrigger: st, onComplete: () => gsap.set('.farmer__photo img', { clearProps: 'scale,transform' }) });
      gsap.from('.fnote', { y: -60, rotate: -14, opacity: 0, duration: 1.2, ease: 'back.out(1.5)', delay: 0.7, scrollTrigger: st, clearProps: 'transform,opacity' });
      gsap.from('.fnote__tape', { scaleX: 0, duration: 0.5, ease: 'power3.out', delay: 1.3, scrollTrigger: st });
      gsap.from('.farmer__copy > *', { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: 0.1, delay: 0.3, scrollTrigger: st });
    }
  };

  /* the note on the farmer's photo follows the visitor's own clock */
  function initFarmNote() {
    const note = $('.fnote');
    if (!note) return;
    const DAY = FARM_DAY;
    const task = $('.fnote__task', note), since = $('.fnote__since', note), where = $('.fnote__where', note);
    const line = $('.fnote__scribble path', note);
    F.prepDraw([line]);
    if (!reduce) gsap.set(task, { clipPath: 'inset(-20% 100% -20% 0%)' });
    const two = (n) => String(n).padStart(2, '0');
    let shown = -1;
    const write = () => {
      if (reduce) { gsap.set(line, { strokeDashoffset: 0 }); return; }
      gsap.fromTo(task, { clipPath: 'inset(-20% 100% -20% 0%)' }, { clipPath: 'inset(-20% 0% -20% 0%)', duration: 1.1, ease: 'power2.inOut' });
      gsap.fromTo(line, { strokeDashoffset: line.getTotalLength() }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.out', delay: 0.9 });
    };
    const update = (animate) => {
      const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
      let i = 0;
      DAY.forEach((slot, k) => { if (m >= slot[0]) i = k; });
      if (i === shown) return;
      shown = i;
      const start = i === 0 ? DAY[DAY.length - 1][0] : DAY[i][0];
      task.textContent = DAY[i][1];
      since.textContent = `${two(Math.floor(start / 60))}:${two(start % 60)}`;
      where.textContent = DAY[i][2];
      if (animate) write();
    };
    update(false);
    ScrollTrigger.create({ trigger: note, start: 'top 85%', once: true, onEnter: () => gsap.delayedCall(reduce ? 0 : 1.2, write) });
    setInterval(() => update(true), 60000);
  }

  function initPen(pen) {
    gsap.registerPlugin(Draggable, InertiaPlugin);
    const stage = $('.pen__stage', pen), ring = $('.pen__ring', pen), probe = $('.pen__probe', pen);
    const data = $$('.pen__bay', pen).map((li) => ({ img: li.dataset.img, ar: +li.dataset.ar || 1, name: li.dataset.name, note: li.dataset.note }));
    const NB = data.length, SEG = 360 / NB;
    const nameEl = $('.pen__name', pen), noteEl = $('.pen__note', pen), curEl = $('.pen__cur', pen);
    const words = $('.pen__words', pen), timer = $('.pen__timer circle', pen), sign = $('.pen__sign', pen);
    $('.pen__total', pen).textContent = String(NB).padStart(2, '0');

    const proxy = document.createElement('div');
    proxy.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none';
    stage.appendChild(proxy);
    let slats = [], PER = 8, R = 400, k = 1, rot = 0, lastRot = null, active = -1;
    const two = (n) => String(n + 1).padStart(2, '0');
    const wrap = (a) => ((a % 360) + 540) % 360 - 180;

    /* ---- build the ring ---- */
    const build = () => {
      PER = innerWidth < 640 ? 6 : 8;
      pen.style.setProperty('--per', PER);
      pen.style.setProperty('--n', NB * PER);
      const STEP = SEG / PER;
      ring.textContent = '';
      const floor = document.createElement('div');
      floor.className = 'pen__floor';
      ring.appendChild(floor);
      slats = [];
      data.forEach((d, b) => {
        for (let j = 0; j < PER; j++) {
          const theta = b * SEG + (j - (PER - 1) / 2) * STEP;
          const pk = document.createElement('div');
          pk.className = 'pk';
          pk.dataset.b = b;
          pk.style.setProperty('--j', j);
          pk.style.setProperty('--ar', d.ar);
          pk.style.transform = `rotateY(${theta.toFixed(3)}deg) translateZ(var(--R))`;
          const inner = document.createElement('div');
          inner.className = 'pk__in';
          const f = document.createElement('div');
          f.className = 'pk__f';
          f.style.backgroundImage = `url("${d.img}")`;
          const bk = document.createElement('div');
          bk.className = 'pk__b';
          inner.append(f, bk);
          pk.appendChild(inner);
          ring.appendChild(pk);
          slats.push({ inner, f, theta: (theta * Math.PI) / 180, d: -1 });
        }
      });
    };

    const measure = () => {
      R = Math.max(100, probe.offsetWidth);
      k = 180 / (Math.PI * R); /* degrees per pixel of drag, so the front tracks your hand */
      gsap.set(proxy, { x: rot / k });
      if (drag) drag.update();
      lastRot = null;
    };

    /* ---- draw ---- */
    const render = () => {
      ring.style.transform = `translateZ(calc(var(--R) * -1)) rotateX(var(--tilt)) rotateY(${rot.toFixed(3)}deg)`;
      const r = (rot * Math.PI) / 180;
      for (let i = 0; i < slats.length; i++) {
        const s = slats[i];
        const c = Math.cos(s.theta + r);
        const d = c > -0.2 ? Math.min(0.78, (1 - c) * 0.62) : 0.78;
        if (Math.abs(d - s.d) > 0.012) { s.f.style.setProperty('--d', d.toFixed(3)); s.d = d; }
      }
      words.style.transform = `rotate(${(rot * 0.5).toFixed(2)}deg)`;
      const idx = ((Math.round(-rot / SEG) % NB) + NB) % NB;
      if (idx !== active) setActive(idx);
    };

    const setActive = (i, instant) => {
      const first = active === -1;
      active = i;
      curEl.textContent = two(i);
      if (first || instant || reduce) {
        nameEl.textContent = data[i].name; noteEl.textContent = data[i].note;
        return;
      }
      gsap.killTweensOf([nameEl, noteEl]);
      gsap.to([nameEl, noteEl], {
        y: -14, opacity: 0, duration: 0.16, ease: 'power2.in', stagger: 0.03,
        onComplete: () => {
          nameEl.textContent = data[active].name; noteEl.textContent = data[active].note;
          gsap.fromTo([nameEl, noteEl], { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'back.out(2)', stagger: 0.05 });
        },
      });
      gsap.fromTo(curEl, { scale: 1.6 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
    };

    /* ---- turning ---- */
    const DWELL = 4.6;
    let auto = null, resting = false, restT = null, inView = false, hovering = false, dragging = false, entered = reduce;
    const turnTo = (targetRot, dur = 1.25) => {
      gsap.killTweensOf(proxy);
      if (reduce) { gsap.set(proxy, { x: targetRot / k }); return; }
      gsap.to(proxy, { x: targetRot / k, duration: dur, ease: 'power3.inOut', onComplete: () => drag && drag.update() });
    };
    const goTo = (i) => turnTo(rot + wrap(-i * SEG - rot));
    const step = (dir) => {
      const base = Math.round(-rot / SEG);
      turnTo(-(base + dir) * SEG);
    };
    const restart = () => {
      if (reduce) return;
      if (auto) auto.kill();
      gsap.set(timer, { strokeDashoffset: 609.5 });
      auto = gsap.to(timer, {
        strokeDashoffset: 0, duration: DWELL, ease: 'none',
        onComplete: () => { step(1); restart(); },
      });
      if (!(inView && entered) || hovering || resting || dragging) auto.pause();
    };
    const sync = () => {
      if (!auto) return;
      if (inView && entered && !hovering && !resting && !dragging) auto.resume(); else auto.pause();
    };
    const rest = () => {
      resting = true; sync();
      clearTimeout(restT);
      restT = setTimeout(() => { resting = false; restart(); }, 8000);
    };

    $('.pen__prev', pen).addEventListener('click', () => { rest(); step(-1); });
    $('.pen__next', pen).addEventListener('click', () => { rest(); step(1); });
    pen.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); rest(); step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); rest(); step(-1); }
    });
    [stage, $('.pen__ui', pen)].forEach((el) => {
      el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { hovering = true; sync(); } });
      el.addEventListener('pointerleave', () => { hovering = false; sync(); });
    });

    build();
    let drag = null;
    measure();

    /* grab the pen and spin it: it carries on with your throw, then settles facing a bay */
    drag = Draggable.create(proxy, {
      type: 'x',
      trigger: stage,
      inertia: !reduce,
      allowNativeTouchScrolling: true,
      dragClickables: true,
      snap: (v) => (Math.round((v * k) / SEG) * SEG) / k,
      onPressInit() { gsap.killTweensOf(proxy); this.update(); },
      onPress() { rest(); },
      onDragStart() { dragging = true; stage.classList.add('is-grabbing'); sync(); },
      onRelease() {
        dragging = false; stage.classList.remove('is-grabbing'); sync();
        /* without the throw, still settle facing the nearest bay */
        if (reduce) turnTo(Math.round((gsap.getProperty(proxy, 'x') * k) / SEG) * SEG);
      },
      onClick(e) {
        const pk = e.target.closest && e.target.closest('.pk');
        if (pk) { rest(); goTo(+pk.dataset.b); }
      },
    })[0];

    setActive(0, true);
    render();
    F.whileVisible(stage, () => {
      rot = gsap.getProperty(proxy, 'x') * k;
      if (lastRot === null || Math.abs(rot - lastRot) > 0.005) { render(); lastRot = rot; }
    }, '200px');

    ScrollTrigger.create({
      trigger: pen, start: 'top 85%', end: 'bottom 15%',
      onToggle: (s) => { inView = s.isActive; sync(); },
    });
    restart();

    if (!reduce) {
      /* arrival: the pickets grow out of the ground all the way round, and the pen swings into place */
      gsap.set(slats.map((s) => s.inner), { scaleY: 0 });
      gsap.set(sign, { scale: 0, rotate: -120 });
      ScrollTrigger.create({
        trigger: pen, start: 'top 72%', once: true,
        onEnter: () => {
          gsap.fromTo(proxy, { x: 150 / k }, { x: 0, duration: 2.6, ease: 'expo.out', onComplete: () => drag.update() });
          gsap.to(slats.map((s) => s.inner), {
            scaleY: 1, duration: 1.2, ease: 'elastic.out(1, 0.75)',
            stagger: (i) => 0.05 + (Math.abs(wrap((slats[i].theta * 180) / Math.PI + 150)) / 180) * 0.9,
          });
          gsap.to(sign, { scale: 1, rotate: 0, duration: 1.3, ease: 'back.out(1.7)', delay: 0.8 });
          gsap.delayedCall(1.6, () => { entered = true; restart(); });
        },
      });
    }

    let rT, lastW = innerWidth;
    addEventListener('resize', () => {
      clearTimeout(rT);
      rT = setTimeout(() => {
        if ((innerWidth < 640) !== (lastW < 640)) {
          build();
          gsap.set(slats.map((s) => s.inner), { scaleY: 1 });
        }
        lastW = innerWidth;
        measure();
        render();
      }, 150);
    });
  }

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
    const st = ScrollTrigger.create({
      trigger: '.grow', pin: '.grow__pin', start: 'top top', end: '+=170%',
      scrub: 0.8, animation: tl,
      onUpdate: (self) => {
        const i = Math.min(2, Math.floor(self.progress * 3));
        if (i !== last) { steps.forEach((el, j) => el.classList.toggle('is-active', j === i)); last = i; }
        meter.style.transform = `scaleX(${self.progress.toFixed(4)})`;
      },
    });

    /* jump straight to a stage */
    const stops = [0.12, 0.5, 0.92];
    steps.forEach((li, i) => {
      li.setAttribute('role', 'button');
      li.tabIndex = 0;
      const go = () => F.scrollTo(st.start + (st.end - st.start) * stops[i], 1.3);
      li.addEventListener('click', go);
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    F.addSkip(st);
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
     PACKETS — each seed packet keeps a photo postcard. Hover
     (or tap, or focus) and the card is pulled up out of the
     packet, then laid in front of it, tilting toward your
     hand. The cow says hello.
     ======================================================= */
  F.initPackets = () => {
    const packets = $$('.packet');
    const ctl = packets.map((p) => {
      const card = $('.packet__photo', p), say = $('.packet__say', p);
      const cap = $$('.packet__cap > *', p), stamp = $('.packet__stamp', p);
      gsap.set(card, { yPercent: 42, rotation: 0, zIndex: 1 });
      const tl = gsap.timeline({ paused: true })
        .to(card, { yPercent: -66, rotation: 3, duration: 0.42, ease: 'power3.out' })
        .set(card, { zIndex: 5 })
        .to(card, { yPercent: 0, rotation: -4, scale: 1.05, duration: 0.75, ease: 'back.out(1.6)' })
        .fromTo(cap, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', stagger: 0.07 }, '-=0.5')
        .fromTo(stamp, { scale: 1.8, rotation: -30, opacity: 0 }, { scale: 1, rotation: 7, opacity: 1, duration: 0.45, ease: 'back.out(2.4)' }, '-=0.45');
      /* the photo settles as the card lands; the greenhouse glass clears */
      tl.fromTo($('.packet__pic img', p), { scale: 1.16 }, { scale: 1, duration: 1.5, ease: 'power2.out' }, 0.3);
      const fog = $('.packet__fog', p);
      if (fog) {
        tl.fromTo(fog, { '--fr': '0%' }, { '--fr': '130%', duration: 1.3, ease: 'power2.inOut' }, 0.55)
          .fromTo($('.packet__pic img', p), { filter: 'blur(7px)' }, { filter: 'blur(0px)', duration: 1.2, ease: 'power2.inOut' }, 0.6);
      }
      if (say) tl.fromTo(say, { scale: 0, rotation: -24 }, { scale: 1, rotation: -6, duration: 0.55, ease: 'back.out(3.2)' }, fog ? 1.25 : 0.95);

      /* tilt toward the pointer once the card is out */
      const rx = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' });
      const ry = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' });
      let open = false;
      const show = () => {
        if (open) return;
        open = true;
        p.classList.add('is-open');
        if (reduce) tl.progress(1); else tl.timeScale(1).play();
      };
      const hide = () => {
        if (!open) return;
        open = false;
        p.classList.remove('is-open');
        rx(0); ry(0);
        card.style.setProperty('--shine', 0);
        if (reduce) tl.progress(0); else tl.timeScale(1.5).reverse();
      };
      if (!isTouch) {
        p.addEventListener('pointerenter', show);
        p.addEventListener('pointerleave', hide);
        p.addEventListener('pointermove', (e) => {
          if (reduce || tl.progress() < 0.55) return;
          const r = card.getBoundingClientRect();
          const x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1);
          rx((0.5 - y) * 16); ry((x - 0.5) * 20);
          card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
          card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
          card.style.setProperty('--shine', 1);
        });
      }
      /* keyboard focus opens it too (a tap's focus is left to the tap handler) */
      p.addEventListener('focus', () => { if (p.matches(':focus-visible')) show(); });
      p.addEventListener('blur', () => { if (!isTouch) hide(); });
      return { p, show, hide, isOpen: () => open };
    });

    /* on touch, the first tap opens the packet and the second follows the link */
    if (isTouch) {
      ctl.forEach((c) => c.p.addEventListener('click', (e) => {
        if (c.isOpen()) return;
        e.preventDefault(); e.stopPropagation();
        ctl.forEach((o) => (o === c ? o.show() : o.hide()));
      }, true));
      document.addEventListener('click', (e) => { if (!e.target.closest('.packet')) ctl.forEach((o) => o.hide()); });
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
      F.setBtnLabel(btn, 'Planted ✓');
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
