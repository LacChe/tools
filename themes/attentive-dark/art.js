// Shimmering Void: the drawn art (docs/stories/attentive-dark.md). A spiral of dust that breathes and flows, a
// stretch after a save, and one hub icon shimmering now and then.
// It reads nothing recorded. The one thing it looks for is whether a loading line is showing.
(() => {
  const BREATH_MS = 7000, SURGE_MS = 2000, SHIMMER_MS = 1200, ENTRY_MS = 1600;
  const DOTS = 4000, FLOW = 1, SHIMMER = 1, GLARE = 10, SURGE = 0.1;
  const LOADING = /^(Loading…|加载中…)/;

  const rules = {
    ENTRY_MS,
    // The band that crosses every tile each time the hub is shown.
    entry: [
      { opacity: 0, backgroundPosition: "150% 0", easing: "ease-in-out" },
      { opacity: 1, offset: 0.5, easing: "ease-in-out" },
      { opacity: 0, backgroundPosition: "-50% 0" },
    ],
    breath: (ms) => 0.775 - 0.225 * Math.cos((ms / BREATH_MS) * 2 * Math.PI),
    surge: (ms) => (ms <= 0 || ms >= SURGE_MS ? 0 : Math.min(1, ms / 150) * (1 - ms / SURGE_MS) ** 1.5),
    // Brightness of the stretched copies behind each dot. All zero at rest, so a surge starts and ends seamlessly.
    trail: (strength) => [0.32, 0.24, 0.16, 0.08].map((weight) => weight * strength),
    flowSpeed: (loading) => (loading ? FLOW * 8 : FLOW),
    shimmerDelay: (random) => 2500 + random * 5500,
    pickTile(count, last, random) {
      if (count < 2) return 0;
      const i = Math.floor(random * (count - 1));
      return i >= last && last >= 0 ? i + 1 : i;
    },
  };
  window.hubArtRules = rules;
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const gauss = () => (next() + next() + next() - 1.5) / 1.5;
  const dust = Array.from({ length: DOTS }, (_, i) => {
    const core = next() < 0.16;
    return {
      core,
      r: core ? Math.abs(gauss()) * 0.16 : next() ** 0.85,
      arm: core ? next() * 2 * Math.PI : (i % 2) * Math.PI + gauss() * 0.75,
      phase: next() * 2 * Math.PI,
      a: 0.3 + next() * 0.7,
    };
  });

  const waits = new Set();
  const loading = () => [...waits].some((el) => el.getClientRects().length && LOADING.test(el.textContent));
  let saved = -Infinity;

  function backdrop(layer, { still }) {
    if (root.dataset.tool) return undefined;
    const calm = still || root.dataset.app === "login";
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "width:100%;height:100%;display:block";
    layer.append(canvas);
    const pen = canvas.getContext("2d");
    let W = 0, H = 0, scale = 1, image, pixels, light, frame = 0, last = 0, flowed = 0, speed = FLOW;

    function size() {
      const box = canvas.getBoundingClientRect();
      scale = Math.min(window.devicePixelRatio || 1, 1.5);
      W = canvas.width = Math.max(1, Math.round(box.width * scale));
      H = canvas.height = Math.max(1, Math.round(box.height * scale));
      image = pen.createImageData(W, H);
      pixels = new Uint32Array(image.data.buffer);
      light = new Uint16Array(W * H);
    }
    function dot(x, y, v) {
      x |= 0; y |= 0;
      if (x >= 0 && y >= 0 && x < W && y < H) light[y * W + x] += v;
    }
    function paint(now) {
      const t = calm ? 0 : now / 1000, age = now - saved;
      const strength = calm ? 0 : rules.surge(age);
      const power = strength * SURGE, trail = rules.trail(strength);
      const cx = W * 0.82, cy = H * 0.83, R = Math.max(W, H) * 0.85;
      const gain = GLARE * 24 * (calm ? 0.775 : rules.breath(now));
      light.fill(0);
      for (const d of dust) {
        const r = d.core ? d.r : (d.r + flowed) % 1;
        const a = d.arm + (d.core ? flowed * 20 : Math.log(r + 0.08) * 3.3);
        const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.72;
        const wave = Math.sin(r * 26 - t * 1.35 + d.arm * 2), glint = Math.sin(t * (2 + (d.phase % 1.7)) + d.phase * 7);
        const fade = d.core ? 1 : Math.min(1, r * 8, (1 - r) * 3);
        const v = gain * d.a * fade * Math.max(0.1, 1 + SHIMMER * (0.55 * wave + 0.35 * glint - 0.25));
        const px = cx + (x * 0.94 - y * 0.34) * R, py = cy + (x * 0.34 + y * 0.94) * R;
        const dx = px - cx, dy = py - cy, far = Math.hypot(dx, dy) || 1;
        const shake = Math.sin((age / 1000) * 115 + d.phase * 5) * power * 9 * scale || 0;
        const sx = px - (dy / far) * shake, sy = py + (dx / far) * shake;
        dot(sx, sy, v);
        if (d.a > 0.93) { dot(sx + 1, sy, v); dot(sx, sy + 1, v); }
        if (!strength) continue;
        trail.forEach((weight, k) => {
          const stretch = power * 0.1 * (k + 1);
          dot(sx + dx * stretch, sy + dy * stretch, v * weight);
        });
      }
      for (let p = 0; p < light.length; p++) {
        const v = light[p] < 255 ? light[p] : 255;
        pixels[p] = 0xff000000 | (v << 16) | (v << 8) | v;
      }
      pen.putImageData(image, 0, 0);
    }
    // 30 frames a second at rest to spare the battery, every frame during a surge.
    function run(now) {
      if (now - saved < SURGE_MS + 100 || now - last > 32) {
        const passed = Math.min(100, now - last) / 1000;
        speed += (rules.flowSpeed(loading()) - speed) * Math.min(1, passed * 4);
        flowed += passed * speed * 0.0025;
        last = now;
        paint(now);
      }
      frame = requestAnimationFrame(run);
    }
    const resize = () => { size(); paint(performance.now()); };
    addEventListener("resize", resize);
    resize();
    if (!calm) frame = requestAnimationFrame(run);
    return () => {
      removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }

  // Hub icons: one at a time, with a random rest between.
  const tiles = [];
  let lastTile = -1, timer = 0;
  function shimmer() {
    timer = setTimeout(() => {
      if (tiles.length) {
        lastTile = rules.pickTile(tiles.length, lastTile, Math.random());
        tiles[lastTile].animate(
          [{ backgroundPosition: "150% 0", opacity: 0 }, { opacity: 1 }, { backgroundPosition: "-50% 0", opacity: 0 }],
          { duration: SHIMMER_MS, easing: "ease-in-out" },
        );
      }
      timer = 0;
      if (tiles.length) shimmer();
    }, SHIMMER_MS + rules.shimmerDelay(Math.random()));
  }

  window.hubArt = {
    backdrop,
    tile(layer, { still }) {
      if (still) return undefined;
      // On purpose every time a tile is drawn: the hub opened, or returned to. Placed against the view ("fixed"),
      // each tile shows its own slice of one band, so the slices line up.
      layer.style.backgroundAttachment = "fixed";
      layer.animate(rules.entry, ENTRY_MS).onfinish = () => { layer.style.backgroundAttachment = ""; };
      tiles.push(layer);
      if (!timer) shimmer();
      return () => tiles.splice(tiles.indexOf(layer), 1);
    },
    wait(layer) {
      const host = layer.parentNode;
      waits.add(host);
      return () => waits.delete(host);
    },
    done(layer, { still }) {
      if (!still) saved = performance.now();
    },
  };
})();
