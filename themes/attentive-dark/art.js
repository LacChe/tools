// The Attentive Dark: the drawn art (docs/stories/attentive-dark.md). A few uneven stars that now and then blink, and
// the notice after a save. It is never shown: only what happens to the light. It reads no data and keeps no memory.
(() => {
  const OUT_MS = 400, DARK_MS = 600, BACK_MS = 400;
  const SLIDE_END = 600, HOLD_END = 1300, NOTICE_MS = 2000;
  const SLIDE_PX = 16; // far enough for the tail to be seen
  const TAIL_MS = 500, TAIL_PARTS = 10; // the tail is where a star has been in the last half second
  const NEAR = 0.65; // how far from the lower-left corner, in screen units, a star still moves in the notice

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
    // How far the nearby stars have leaned, t ms into the notice: 0 to 1.
    noticeShift(t) {
      if (t <= 0 || t >= NOTICE_MS) return 0;
      if (t < SLIDE_END) return Math.sin((t / SLIDE_END) * (Math.PI / 2));
      if (t <= HOLD_END) return 1;
      return (1 + Math.cos(((t - HOLD_END) / (NOTICE_MS - HOLD_END)) * Math.PI)) / 2;
    },
    // The tail of a leaning star, t ms into the notice: parts from the star backwards, each fainter. Every part runs
    // between two earlier leans; parts where the star did not move are left out.
    tail(t) {
      const lean = (part) => rules.noticeShift(t - (part * TAIL_MS) / TAIL_PARTS);
      return Array.from({ length: TAIL_PARTS }, (_, i) => ({ from: lean(i), to: lean(i + 1), alpha: 1 - (i + 1) / (TAIL_PARTS + 1) }))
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
      const shift = still || notice === null ? 0 : rules.noticeShift(now - notice) * SLIDE_PX;
      const tail = still || notice === null ? [] : rules.tail(now - notice);
      pen.strokeStyle = colour;
      pen.lineCap = "round";
      const lit = blink ? rules.blinkLight(now - blink.at) : 1;
      const sky = now - opened >= rules.LINGER_MS && !isLogin() ? [...stars, rules.LINGER_STAR] : stars;
      sky.forEach((star, i) => {
        const near = Math.hypot(star.x, 1 - star.y) < NEAR;
        const x = (px) => star.x * width - px * 0.8, y = (px) => star.y * height + px * 0.6;
        const alpha = star.a * (blink?.pair.includes(i) ? lit : 1);
        if (near) {
          for (const part of tail) {
            pen.globalAlpha = alpha * part.alpha;
            pen.lineWidth = star.r * 2 * part.alpha; // thinner as it fades
            pen.beginPath();
            pen.moveTo(x(part.from * SLIDE_PX), y(part.from * SLIDE_PX));
            pen.lineTo(x(part.to * SLIDE_PX), y(part.to * SLIDE_PX));
            pen.stroke();
          }
        }
        const at = near ? shift : 0;
        pen.globalAlpha = alpha;
        pen.beginPath();
        pen.arc(x(at), y(at), star.r, 0, Math.PI * 2);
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
    // The notice after a save. It draws nothing of its own: the stars lean in the backdrop.
    done(layer, { still }) {
      if (still) return;
      notice = performance.now();
      wake();
    },
  };
})();
