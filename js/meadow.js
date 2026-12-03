/* =========================================================
   FIELD — footer: a night meadow. Grass parts around the
   cursor, fireflies drift and scatter from it.
   ========================================================= */
(() => {
  const F = window.FIELD;

  F.initMeadow = () => {
    const footer = document.querySelector('.meadow');
    const canvas = footer.querySelector('.meadow__canvas');
    const ctx = canvas.getContext('2d');
    const rnd = F.rng(5);
    let W = 0, H = 0, dpr = 1, layers = [], flies = [];
    const mouse = { x: -9999, y: -9999, on: false };

    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 48;
    const sctx = sprite.getContext('2d');
    const g = sctx.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, 'rgba(240,255,170,1)');
    g.addColorStop(0.18, 'rgba(211,232,107,.9)');
    g.addColorStop(1, 'rgba(211,232,107,0)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 48, 48);

    const COLORS = [
      ['#0b3122', '#0e3a28'],
      ['#13472f', '#185437', '#1d5f3d'],
      ['#226b40', '#2c7a45', '#6f9a3b', '#9bbf45'],
    ];

    const build = () => {
      layers = COLORS.map((cols, li) => {
        const blades = [];
        const count = Math.floor(W / (li === 2 ? 5 : 4));
        for (let i = 0; i < count; i++) {
          const x = (i / count) * W + (rnd() - 0.5) * 8;
          const wave = 0.65 + 0.35 * Math.sin(x * 0.004 + li);
          blades.push({
            x,
            h: (34 + rnd() * (li === 2 ? 110 : 80)) * wave * (W < 700 ? 0.7 : 1),
            w: 2.2 + rnd() * (li === 2 ? 4 : 3),
            c: cols[Math.floor(rnd() * cols.length)],
            ph: rnd() * 6.28,
            stiff: 0.55 + rnd() * 0.45,
            bend: 0,
          });
        }
        return { blades, depth: li };
      });
      flies = Array.from({ length: Math.round(W / 62) }, () => ({
        x: rnd() * W, y: H * 0.2 + rnd() * H * 0.75,
        a: rnd() * 6.28, s: 0.25 + rnd() * 0.5, p: rnd() * 6.28, r: 8 + rnd() * 10,
      }));
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = footer.clientWidth; H = footer.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
      draw(performance.now());
    };

    footer.addEventListener('pointermove', (e) => {
      const r = footer.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = true;
    });
    footer.addEventListener('pointerleave', () => { mouse.on = false; });

    const draw = (now) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, W, H);

      // fireflies
      flies.forEach((f) => {
        if (!F.reduce) {
          f.a += (Math.sin(t * 0.7 + f.p) * 0.06) + (Math.random() - 0.5) * 0.18;
          f.x += Math.cos(f.a) * f.s;
          f.y += Math.sin(f.a) * f.s * 0.6;
          if (mouse.on) {
            const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
            if (d < 150 && d > 0.1) { f.x += (dx / d) * (150 - d) * 0.03; f.y += (dy / d) * (150 - d) * 0.03; }
          }
          if (f.x < -20) f.x = W + 20; if (f.x > W + 20) f.x = -20;
          if (f.y < H * 0.12) f.a = Math.PI / 2; if (f.y > H - 20) f.a = -Math.PI / 2;
        }
        const glow = 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.7 + f.p));
        ctx.globalAlpha = glow;
        ctx.drawImage(sprite, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      });
      ctx.globalAlpha = 1;

      // grass, three layers, batched by colour
      const base = H + 2;
      layers.forEach((layer) => {
        const byColor = {};
        const lift = (2 - layer.depth) * 14;
        layer.blades.forEach((b) => {
          const wind = F.reduce ? 0.05 : Math.sin(t * 1.25 + b.x * 0.007) * 0.16 + Math.sin(t * 0.6 + b.x * 0.021 + b.ph) * 0.07;
          let push = 0;
          if (mouse.on) {
            const dx = b.x - mouse.x, dy = (base - lift - b.h * 0.6) - mouse.y;
            const d = Math.hypot(dx * 0.9, dy);
            if (d < 160) push = Math.sign(dx || 1) * (1 - d / 160) * 1.15;
          }
          b.bend += ((wind + push) / b.stiff - b.bend) * 0.1;
          (byColor[b.c] = byColor[b.c] || []).push(b);
        });
        Object.entries(byColor).forEach(([c, list]) => {
          ctx.beginPath();
          list.forEach((b) => {
            const by = base - lift;
            const tipX = b.x + Math.sin(b.bend) * b.h, tipY = by - Math.cos(b.bend) * b.h;
            const cx = b.x + Math.sin(b.bend * 0.45) * b.h * 0.5, cy = by - b.h * 0.55;
            ctx.moveTo(b.x - b.w / 2, by + lift);
            ctx.lineTo(b.x - b.w / 2, by);
            ctx.quadraticCurveTo(cx, cy, tipX, tipY);
            ctx.quadraticCurveTo(cx + b.w * 0.3, cy, b.x + b.w / 2, by);
            ctx.lineTo(b.x + b.w / 2, by + lift);
            ctx.closePath();
          });
          ctx.fillStyle = c;
          ctx.fill();
        });
      });
    };

    resize();
    let rT;
    addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(resize, 150); });
    ScrollTrigger.addEventListener('refresh', () => { if (footer.clientHeight !== H || footer.clientWidth !== W) resize(); });

    if (!F.reduce) F.whileVisible(footer, () => draw(performance.now()), '0px');

    if (!F.reduce) {
      gsap.from('.meadow__word span', {
        yPercent: 70, opacity: 0, rotate: (i) => (i % 2 ? 8 : -8), duration: 1.5, ease: 'expo.out', stagger: 0.07,
        scrollTrigger: { trigger: '.meadow__word', start: 'top 98%', once: true },
        onComplete: function () { gsap.set(this.targets(), { clearProps: 'transform,opacity' }); },
      });
      gsap.from('.meadow__moon', {
        y: 140, opacity: 0, duration: 2, ease: 'expo.out',
        scrollTrigger: { trigger: '.meadow', start: 'top 80%', once: true },
      });
    }
  };
})();
