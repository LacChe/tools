// The Attentive Dark: the drawn art (docs/stories/attentive-dark.md). A few uneven stars that now and then blink, and
// the notice after a save. It is never shown: only what happens to the light. It reads no data and keeps no memory.
(() => {
  const OUT_MS = 400, DARK_MS = 600, BACK_MS = 400;
  const SLIDE_END = 600, HOLD_END = 1300, NOTICE_MS = 2000;
  const SLIDE_PX = 5;
  const NEAR = 0.65; // how far from the lower-left corner, in screen units, a star still moves in the notice

  const rules = {
    BLINK_MS: OUT_MS + DARK_MS + BACK_MS,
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
      const lit = blink ? rules.blinkLight(now - blink.at) : 1;
      const sky = now - opened >= rules.LINGER_MS && !isLogin() ? [...stars, rules.LINGER_STAR] : stars;
      sky.forEach((star, i) => {
        const near = Math.hypot(star.x, 1 - star.y) < NEAR ? shift : 0;
        pen.globalAlpha = star.a * (blink?.pair.includes(i) ? lit : 1);
        pen.beginPath();
        pen.arc(star.x * width - near * 0.8, star.y * height + near * 0.6, star.r, 0, Math.PI * 2);
        pen.fill();
      });
    }

    // Frames run only while something is happening; otherwise the sky is motionless.
    function run(now) {
      frame = 0;
      if (blink && now - blink.at >= rules.BLINK_MS) blink = null;
      paint(now);
      if (blink || (notice !== null && now - notice < NOTICE_MS)) frame = requestAnimationFrame(run);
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

  // Part of a circle far larger than what holds it, so it runs out of the frame.
  function arc(layer, path) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    const line = document.createElementNS(NS, "path");
    line.setAttribute("d", path);
    svg.append(line);
    layer.append(svg);
  }

  window.hubArt = {
    backdrop,
    empty(layer) { arc(layer, "M -5 12 C 45 20, 80 55, 88 105"); },
    // The notice. The stars lean in the backdrop; here a faint cold arc rises from the lower left.
    done(layer, { still }) {
      arc(layer, "M -2 83 C 14 85, 26 92, 31 102");
      if (!still) {
        notice = performance.now();
        wake();
      }
    },
  };
})();
