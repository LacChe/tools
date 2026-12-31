// The Attentive Dark: the drawn art (docs/stories/attentive-dark.md). A few uneven stars that now and then blink, and
// the notice after a save. It is never shown: only what happens to the light. It reads no data and keeps no memory.
(() => {
  const OUT_MS = 400, DARK_MS = 600, BACK_MS = 400;
  const PULSE_OUT_MS = 300, NOTICE_MS = 2000;
  const TAIL_MS = 500, TAIL_PARTS = 10; // the tail is where a star has been in the last half second
  const ORIGIN = { x: 0.58, y: 0.42 }; // where the pulse comes from, in screen units: a little up and right of centre
  const PUSH_PX = 140; // how far a star one screen-diagonal from the origin would go

  const rules = {
    BLINK_MS: OUT_MS + DARK_MS + BACK_MS,
    NOTICE_MS,
    TAIL_MS,
    LINGER_MS: 60000,
    LINGER_STAR: { x: 0.11, y: 0.78, r: 1.1, a: 0.6 },
    blinkDelay: (random) => 40000 + random * 50000,
    // How lit the two stars are, t ms into a blink: 1 is normal.
    blinkLight(t) {
      if (t < OUT_MS) return 1 - t / OUT_MS;
      if (t <= OUT_MS + DARK_MS) return 0;
      return Math.min(1, (t - OUT_MS - DARK_MS) / BACK_MS);
    },
    PULSE_OUT_MS,
    ORIGIN,
    // How far out the pulse is, t ms into the notice: 0 to 1. Fast out, slow back.
    noticeShift(t) {
      if (t <= 0 || t >= NOTICE_MS) return 0;
      if (t < PULSE_OUT_MS) return 1 - (1 - t / PULSE_OUT_MS) ** 3;
      return (1 + Math.cos(((t - PULSE_OUT_MS) / (NOTICE_MS - PULSE_OUT_MS)) * Math.PI)) / 2;
    },
    // Where a star goes at the top of the pulse, in px from its place. The distance grows with the square of how far it
    // is from the origin, so the far ones are thrown much further.
    push(star, width, height) {
      const dx = (star.x - ORIGIN.x) * width, dy = (star.y - ORIGIN.y) * height;
      const far = Math.hypot(dx, dy) / Math.hypot(width, height);
      const scale = (PUSH_PX * far) / Math.hypot(width, height);
      return { x: dx * scale, y: dy * scale };
    },
    // The tail of a moving star, t ms into the notice: parts from the star backwards, each fainter. Every part runs
    // between two earlier places; parts where the star did not move are left out.
    tail(t) {
      const was = (part) => rules.noticeShift(t - (part * TAIL_MS) / TAIL_PARTS);
      return Array.from({ length: TAIL_PARTS }, (_, i) => ({ from: was(i), to: was(i + 1), alpha: 1 - (i + 1) / (TAIL_PARTS + 1) }))
        .filter((part) => Math.abs(part.from - part.to) > 0.001);
    },
    // A star and its nearest neighbour.
    pair(stars, random) {
      const first = Math.min(stars.length - 1, Math.floor(random * stars.length));
      const far = (i) => Math.hypot(stars[i].x - stars[first].x, stars[i].y - stars[first].y);
      let second = first === 0 ? 1 : 0;
      for (let i = 0; i < stars.length; i++) if (i !== first && far(i) < far(second)) second = i;
      return [first, second];
    },
  };
  window.hubArtRules = rules;
  if (typeof document === "undefined") return;

  // The same sky on every page: it is in one place.
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 38 }, () => ({ x: next(), y: next(), r: 0.5 + next() * 0.8, a: 0.18 + next() * 0.42 }));

  // Kept for the whole visit to a page: the art is redrawn when the page is hidden and shown again.
  const opened = performance.now();
  let notice = null; // when the last notice began
  let wake = () => {};

  const root = document.documentElement;
  const isLogin = () => root.dataset.app === "login"; // the airlock: the stillest screen

  function backdrop(layer, { still }) {
    if (root.dataset.tool) return undefined; // a reference page: no art behind code
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "width:100%;height:100%;display:block";
    layer.append(canvas);
    const pen = canvas.getContext("2d");
    const colour = getComputedStyle(root).getPropertyValue("--text").trim();
    let blink = null, frame = 0, timer = 0, lingerTimer = 0;

    function paint(now) {
      const { width, height } = canvas.getBoundingClientRect();
      const scale = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.fillStyle = colour;
      const shift = still || notice === null ? 0 : rules.noticeShift(now - notice);
      const tail = still || notice === null ? [] : rules.tail(now - notice);
      pen.strokeStyle = colour;
      pen.lineCap = "round";
      const lit = blink ? rules.blinkLight(now - blink.at) : 1;
      const sky = now - opened >= rules.LINGER_MS && !isLogin() ? [...stars, rules.LINGER_STAR] : stars;
      sky.forEach((star, i) => {
        const out = rules.push(star, width, height);
        const x = (lean) => star.x * width + out.x * lean, y = (lean) => star.y * height + out.y * lean;
        const alpha = star.a * (blink?.pair.includes(i) ? lit : 1);
        for (const part of tail) {
          pen.globalAlpha = alpha * part.alpha;
          pen.lineWidth = star.r * 2 * part.alpha; // thinner as it fades
          pen.beginPath();
          pen.moveTo(x(part.from), y(part.from));
          pen.lineTo(x(part.to), y(part.to));
          pen.stroke();
        }
        pen.globalAlpha = alpha;
        pen.beginPath();
        pen.arc(x(shift), y(shift), star.r, 0, Math.PI * 2);
        pen.fill();
      });
    }

    // Frames run only while something is happening; otherwise the sky is motionless.
    function run(now) {
      frame = 0;
      if (blink && now - blink.at >= rules.BLINK_MS) blink = null;
      paint(now);
      if (blink || (notice !== null && now - notice < NOTICE_MS + TAIL_MS)) frame = requestAnimationFrame(run);
    }
    const start = () => { if (!frame) frame = requestAnimationFrame(run); };

    function scheduleBlink() {
      timer = setTimeout(() => {
        blink = { at: performance.now(), pair: rules.pair(stars, Math.random()) };
        start();
        scheduleBlink();
      }, rules.blinkDelay(Math.random()));
    }

    const resize = () => paint(performance.now());
    addEventListener("resize", resize);
    paint(performance.now());
    const wait = rules.LINGER_MS - (performance.now() - opened);
    if (wait > 0) lingerTimer = setTimeout(start, wait);
    if (!still) {
      wake = start;
      if (!isLogin()) scheduleBlink();
    }
    return () => {
      removeEventListener("resize", resize);
      clearTimeout(timer);
      clearTimeout(lingerTimer);
      cancelAnimationFrame(frame);
      wake = () => {};
    };
  }

  window.hubArt = {
    backdrop,
    // The notice after a save. It draws nothing of its own: the stars pulse in the backdrop.
    done(layer, { still }) {
      if (still) return;
      notice = performance.now();
      wake();
    },
  };
})();
