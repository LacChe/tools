// The Hearthside Apothecary: the painted art (docs/stories/hearthside-apothecary.md). Everything is painted in code.
// The backdrop also paints the textures (plaster, paper, wood, small shelf things) once per page and hands them to the
// theme's CSS through a <style> inside its own layer. It reads no data and keeps nothing.
(() => {
  const DONE_MS = 2000, STEAM_CURLS = 3;
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const rules = {
    DONE_MS,
    STEAM_CURLS,
    // Who keeps a waiting line company. classes: the line's class names, text: what it says.
    resident(classes, text) {
      if (!text.trim()) return null;
      return [...classes].includes("list-end") ? "cinder" : "copper";
    },
    // words: one language of the theme's words. An empty list says one of its empty lines.
    isEmptyList(text, words) {
      return Object.values(words ?? {}).some((strings) => Object.entries(strings)
        .some(([key, line]) => !["loading", "end", "prHint"].includes(key) && line === text.trim()) || strings.prHint === text.trim());
    },
    // Only one resident moves at a time: of those on screen, the first in this order.
    mover: (onScreen) => ["jar", "copper", "cinder", "bristle", "wick"].find((who) => onScreen.includes(who)) ?? null,
    // t ms into the save: how far the cork has gone in, then how far the wax seal is pressed.
    doneFrame: (t) => ({ cork: clamp(t / 600), seal: clamp((t - 800) / 400) }),
  };
  window.hubArtRules = rules;
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  const INK = "#3b2440";
  const P = (d) => new Path2D(d);

  // Painting tools. `brush(canvas context, seed)` gives a set that paints the same picture every time.
  function brush(g, start = 11) {
    let seed = start;
    const R = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const r = (a, b) => a + R() * (b - a);
    const blot = (x, y, rad, col, a) => {
      const q = g.createRadialGradient(x, y, 0, x, y, rad);
      q.addColorStop(0, col);
      q.addColorStop(1, col + "00");
      g.globalAlpha = a;
      g.fillStyle = q;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      g.globalAlpha = 1;
    };
    // A soft flat shadow under something: wide, low, and fading out before the canvas edge.
    const shadow = (x, y, rx, ry, a) => {
      g.save();
      g.translate(x, y);
      g.scale(1, ry / rx);
      blot(0, 0, rx, "#5a3a1c", a);
      g.restore();
    };
    const grain = (x, y, w, h, n, a) => {
      for (let i = 0; i < n; i++) {
        g.globalAlpha = r(0.02, a);
        g.fillStyle = R() < 0.5 ? "#5a3a1c" : "#fffaf0";
        g.fillRect(x + R() * w, y + R() * h, r(0.4, 1.2), r(0.4, 1.2));
      }
      g.globalAlpha = 1;
    };
    const fibers = (x, y, w, h, n) => {
      g.lineWidth = 0.35;
      for (let i = 0; i < n; i++) {
        const X = x + R() * w, Y = y + R() * h;
        g.strokeStyle = R() < 0.6 ? "rgba(130,95,55,.2)" : "rgba(255,255,250,.7)";
        g.beginPath();
        g.moveTo(X, Y);
        g.quadraticCurveTo(X + r(-5, 5), Y + r(-5, 5), X + r(-8, 8), Y + r(-4, 4));
        g.stroke();
      }
    };
    // A slightly unsteady ink line.
    const ink = (path, width = 1.3) => {
      g.save();
      g.strokeStyle = INK;
      g.lineCap = g.lineJoin = "round";
      g.globalAlpha = 0.9;
      g.lineWidth = width;
      g.stroke(path);
      g.translate(r(-0.5, 0.5), r(0.2, 0.8));
      g.globalAlpha = 0.4;
      g.lineWidth = width * 0.55;
      g.setLineDash([r(12, 30), r(2, 5)]);
      g.stroke(path);
      g.restore();
    };
    // Watercolour: base wash, pooled colour below, pale bloom above, darker rim, speckle.
    const wash = (path, base, dark, pale, [x, y, w, h]) => {
      g.save();
      g.clip(path);
      g.fillStyle = base;
      g.fillRect(x, y, w, h);
      for (let i = 0; i < 24; i++) blot(x + R() * w, y + h * 0.55 + R() * h * 0.5, r(3, w * 0.28), dark, r(0.08, 0.22));
      for (let i = 0; i < 13; i++) blot(x + R() * w * 0.8, y + R() * h * 0.4, r(3, w * 0.22), pale, r(0.2, 0.5));
      g.strokeStyle = dark;
      g.globalAlpha = 0.5;
      g.lineWidth = 4;
      g.stroke(path);
      g.globalAlpha = 1;
      grain(x, y, w, h, (w * h) / 6, 0.22);
      g.restore();
    };
    const hatch = (path, cx, cy, w, h, n, col) => {
      g.save();
      g.clip(path);
      g.strokeStyle = col;
      g.lineWidth = 0.45;
      for (let i = 0; i < n; i++) {
        const X = cx + r(-w, w), Y = cy + r(-h, h), L = r(3, 8);
        g.globalAlpha = r(0.25, 0.6);
        g.beginPath();
        g.moveTo(X, Y);
        g.lineTo(X + L * 0.6, Y - L);
        g.stroke();
      }
      g.restore();
    };
    const oval = (x, y, a, b) => {
      const p = new Path2D();
      p.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
      return p;
    };
    const blush = (x, y, rad = 4) => blot(x, y, rad, "#d8405c", 0.55);
    // A narrow satin ribbon: dark edge, rose-plum body, a line of sheen. (Twine, the resident, ties it.)
    const twine = (x1, y1, x2, y2, sag) => {
      const p = P(`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag} ${x2} ${y2}`);
      g.lineCap = "round";
      for (const [col, width] of [["#4e2350", 2.8], ["#9c5a8e", 1.9], ["#f0cbe6", 0.6]]) {
        g.strokeStyle = col;
        g.lineWidth = width;
        g.stroke(p);
      }
    };
    // A gilt four-point star.
    const star = (x, y, k) => {
      const p = P(`M${x} ${y - k}Q${x} ${y} ${x + k} ${y}Q${x} ${y} ${x} ${y + k}Q${x} ${y} ${x - k} ${y}Q${x} ${y} ${x} ${y - k}Z`);
      g.fillStyle = "#b8924a";
      g.fill(p);
    };
    const leaf = (x, y, a, L, col, dk) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      const p = P(`M0 0C${L * 0.25} ${-L * 0.28} ${L * 0.7} ${-L * 0.22} ${L} 0C${L * 0.7} ${L * 0.2} ${L * 0.25} ${L * 0.24} 0 0Z`);
      g.fillStyle = col;
      g.fill(p);
      g.save();
      g.clip(p);
      g.fillStyle = dk;
      g.globalAlpha *= 0.55;
      g.fillRect(0, 0, L, L);
      g.restore();
      g.strokeStyle = INK;
      g.globalAlpha *= 0.65;
      g.lineWidth = 0.55;
      g.stroke(p);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(L * 0.5, -1, L * 0.9, 0);
      g.stroke();
      g.restore();
    };
    return { g, R, r, blot, shadow, grain, fibers, ink, wash, hatch, oval, blush, twine, leaf, star };
  }

  // A canvas w by h CSS pixels, painted by paint(brush).
  function picture(w, h, paint, seed, scale = Math.min(2, window.devicePixelRatio || 1)) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.style.cssText = `display:block;width:${w}px;height:${h}px`;
    const g = canvas.getContext("2d");
    g.scale(scale, scale);
    paint(brush(g, seed));
    return canvas;
  }
  // Paints across the edges of a repeating tile, so no seam shows.
  const wrapped = (w, h, x, y, rad, draw) => {
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      if (x + dx + rad > 0 && x + dx - rad < w && y + dy + rad > 0 && y + dy - rad < h) draw(x + dx, y + dy);
    }
  };

  // ---- textures ----
  const speckled = (w, h, blots, colours, alpha, grains, hairs, base) => (b) => {
    if (base) { b.g.fillStyle = base; b.g.fillRect(0, 0, w, h); }
    for (let i = 0; i < blots; i++) {
      const x = b.R() * w, y = b.R() * h, rad = b.r(10, 46), col = colours[i % colours.length], a = b.r(alpha / 3, alpha);
      wrapped(w, h, x, y, rad, (X, Y) => b.blot(X, Y, rad, col, a));
    }
    b.grain(0, 0, w, h, grains, 0.16);
    b.fibers(0, 0, w, h, hairs);
  };

  function woodTile(w, h) {
    return (b) => {
      const { g, R, r } = b;
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, "#cf9a74");
      q.addColorStop(0.45, "#b57c58");
      q.addColorStop(1, "#96603f");
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      const knots = [[w * 0.14, h * 0.55], [w * 0.83, h * 0.35]];
      for (let i = 0; i < h * 1.4; i++) {
        const Y = R() * h, ph = R() * 9;
        g.strokeStyle = R() < 0.7 ? "#653624" : "#f3cfae";
        g.globalAlpha = r(0.12, 0.42);
        g.lineWidth = r(0.3, 1.3);
        g.beginPath();
        for (let X = 0; X <= w; X += 5) {
          const turn = (X / w) * Math.PI * 2; // whole waves across the tile, so it repeats
          let y = Y + Math.sin(turn * 2 + ph) * 1.6 + Math.sin(turn * 7 + ph) * 0.5;
          for (const [kx, ky] of knots) {
            const d = (X - kx) / 22;
            y += (Y < ky ? -1 : 1) * 7 * Math.exp(-d * d) * Math.exp(-Math.abs(Y - ky) / 12);
          }
          if (X) g.lineTo(X, y); else g.moveTo(X, y);
        }
        g.stroke();
      }
      g.strokeStyle = "#5a3014";
      g.lineWidth = 1;
      for (const [kx, ky] of knots) for (let j = 0; j < 5; j++) {
        g.globalAlpha = 0.55 - j * 0.09;
        g.stroke(b.oval(kx, ky, 2 + j * 2.6, 1 + j * 1.1));
      }
      g.globalAlpha = 1;
      b.grain(0, 0, w, h, (w * h) / 10, 0.22);
      const sheen = g.createLinearGradient(0, 0, 0, h * 0.55);
      sheen.addColorStop(0, "rgba(255,240,225,0)");
      sheen.addColorStop(0.4, "rgba(255,240,225,.28)");
      sheen.addColorStop(1, "rgba(255,240,225,0)");
      g.fillStyle = sheen;
      g.fillRect(0, 0, w, h * 0.55);
    };
  }

  // ---- small things ----
  const things = {
    bow: [40, 34, (b) => {
      const p = P("M20 16C6 2-2 18 6 22C12 26 18 20 20 16C24 2 40 0 36 12C33 20 24 18 20 16Z");
      b.wash(p, "#b04c72", "#6d2244", "#e58aa8", [0, 0, 40, 30]);
      b.ink(p, 1);
      b.twine(20, 17, 11, 33, 2);
      b.twine(21, 17, 33, 32, -2);
      b.ink(b.oval(20, 16, 3, 3), 1);
    }],
    jar: [40, 44, (b) => {
      const body = P("M11 9h18q0 5 5 8q4 3 4 10v8q0 8-9 8h-18q-9 0-9-8v-8q0-7 4-10q5-3 5-8z");
      b.wash(body, "#bcd0b4", "#5f7f60", "#f4fbef", [0, 8, 40, 36]);
      b.g.save();
      b.g.clip(body);
      for (let i = 0; i < 46; i++) b.leaf(b.r(3, 36), b.r(27, 43), b.r(0, 7), b.r(3, 7), ["#9a8a4e", "#7c8f55", "#b98f4a"][i % 3], "#5c5a30");
      b.g.strokeStyle = "rgba(255,255,255,.85)";
      b.g.lineCap = "round";
      b.g.lineWidth = 2.4;
      b.g.stroke(P("M7 22q-2 8 0 14"));
      b.g.restore();
      b.ink(body, 1.1);
      const cork = P("M12 2q0-1 2-1h12q2 0 2 1v8h-16z");
      b.wash(cork, "#c39262", "#7a4f2a", "#e8c595", [12, 0, 16, 10]);
      b.ink(cork, 1);
      for (let i = 0; i < 3; i++) b.twine(9, 11 + i * 1.6, 31, 11 + i * 1.6, 2);
    }],
    toadstool: [44, 34, (b) => {
      for (const [x, y, k] of [[15, 0, 1], [31, 13, 0.62]]) {
        b.g.save();
        b.g.translate(x, y);
        b.g.scale(k, k);
        const stem = P("M-4 18q-2 12-3 15h14q-3-3-2-15z"), cap = P("M-14 20c1-25 27-25 28 0q-14 6-28 0z");
        b.wash(stem, "#f4e6c8", "#b89a68", "#fffaea", [-8, 16, 16, 18]);
        b.ink(stem, 1);
        b.wash(cap, "#bc4a34", "#6f1d14", "#ee8a62", [-15, 0, 30, 24]);
        b.g.fillStyle = "#fbeed0";
        for (const [a, c, s] of [[-7, 13, 2.4], [2, 7, 1.9], [8, 15, 2.1], [-1, 18, 1.3]]) b.g.fill(b.oval(a, c, s, s * 0.75));
        b.ink(cap, 1.1);
        b.g.restore();
      }
    }],
    pot: [40, 40, (b) => {
      for (let i = 0; i < 11; i++) b.leaf(20 + b.r(-3, 3), b.r(16, 24), b.r(-2.9, -0.2), b.r(9, 15), "#8fb07c", "#4f6b45");
      const pot = P("M10 26h20l-3 13h-14z"), rim = P("M8 22h24v5h-24z");
      b.wash(pot, "#c0754a", "#7a3d1e", "#eab089", [8, 24, 24, 16]);
      b.ink(pot, 1);
      b.wash(rim, "#d08a5a", "#8a4a26", "#f0c098", [8, 22, 24, 5]);
      b.ink(rim, 1);
    }],
    sprig: [30, 18, (b) => {
      b.g.strokeStyle = "#5f6b3a";
      b.g.lineWidth = 0.9;
      b.g.stroke(P("M1 16Q14 12 27 3"));
      for (let i = 0; i < 6; i++) b.leaf(4 + i * 4, 15 - i * 2.2, i % 2 ? -1.4 : 0.1, 8, "#8aa268", "#56703f");
    }],
  };

  let textures = ""; // painted once per page
  function paintTextures() {
    if (textures) return textures;
    const tile = (w, h, paint, seed) => ({ url: picture(w, h, paint, seed, 2).toDataURL(), w, h });
    const made = {
      plaster: tile(320, 320, speckled(320, 320, 120, ["#ecdcc8", "#fffaf3", "#e4d3d6"], 0.17, 3500, 70, "#f9f1e8"), 5),
      paper: tile(240, 240, speckled(240, 240, 55, ["#f3e6d6", "#ffffff"], 0.2, 1800, 140, "#fffaf3"), 9),
      wood: tile(360, 64, woodTile(360, 64), 23),
    };
    for (const [name, [w, h, paint]] of Object.entries(things)) made[name] = tile(w, h, paint, 31);
    const vars = Object.entries(made).map(([name, t]) => `--ap-${name}:url(${t.url});--ap-${name}-size:${t.w}px ${t.h}px;`);
    textures = `[data-theme="hearthside-apothecary"]{${vars.join("")}}`;
    return textures;
  }

  // ---- the page: faded herbal drawings in the margins and a stone hearth along the bottom ----
  function paintPage(b, w, h) {
    const { g, r } = b;
    if (!root.dataset.tool && root.dataset.app !== "login") {
      g.globalAlpha = 0.22;
      const sprig = (x, y, lean, tall, kind) => {
        const ex = x + lean * tall, ey = y - tall;
        g.strokeStyle = "#4f7a68";
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x, y - tall * 0.6, ex, ey);
        g.stroke();
        for (let i = 1; i < 5; i++) {
          const t = i / 5;
          b.leaf(x + (ex - x) * t * t, y + (ey - y) * t, i % 2 ? -0.5 : -2.6, r(18, 28) * (1 - t / 2), "#93b7a2", "#4f7a68");
        }
        if (kind === "lavender") {
          for (let i = 0; i < 14; i++) b.leaf(ex + r(-4, 4), ey + 26 - i * 3, i % 2 ? -0.5 : -2.6, r(6, 9), "#a98bc6", "#6a4d8c");
          return;
        }
        for (let k = 0; k < 5; k++) b.leaf(ex, ey, k * 1.2566, 17, "#d9cdee", "#8e7ab8");
        b.blot(ex, ey, 6, "#f3cf6a", 1);
      };
      sprig(-4, h * 0.62, 0.12, 170, "moon");
      sprig(w + 4, h * 0.42, -0.12, 150, "lavender");
      g.globalAlpha = 0.55;
      for (const [x, y, k] of [[9, h * 0.3, 5], [w - 8, h * 0.6, 6], [12, h * 0.8, 4], [w - 13, h * 0.2, 4]]) b.star(x, y, k);
      g.globalAlpha = 1;
    }
    // A low hearth of glazed tiles, kept pale so anything scrolling over them stays readable.
    const wide = 48;
    for (let i = 0, x = -10; x < w; i++, x += wide) {
      const tile = new Path2D();
      tile.roundRect(x + 1, h - 18, wide - 2, 26, 7);
      const [base, dark] = i % 2 ? ["#bfd9d3", "#6f9f98"] : ["#f6ecdd", "#cbb29a"];
      b.wash(tile, base, dark, "#fffaf3", [x, h - 20, wide, 24]);
      g.strokeStyle = "rgba(59,36,64,.5)";
      g.lineWidth = 1.1;
      g.stroke(tile);
      g.strokeStyle = "rgba(255,255,255,.9)"; // the glaze catching the light
      g.lineWidth = 2;
      g.stroke(P(`M${x + 7} ${h - 7}q0-6 9-7`));
      if (i % 2) b.star(x + wide / 2, h - 8, 5);
    }
    g.fillStyle = "#b8924a";
    g.fillRect(0, h - 22, w, 2.5);
    b.blot(w / 2, h + 50, Math.max(w, 300) * 0.8, "#f08a35", 0.22);
  }

  // ---- residents ----
  // Cinder, asleep, chin down: drawn on a 118 x 82 field.
  function cinder(b) {
    const { g, r, blot, wash, hatch } = b;
    const ink = (path, width = 1.3) => b.ink(path, Math.max(0.5, width / 1.75)); // she is drawn at 1.75 times
    b.shadow(62, 74, 56, 7, 0.5);
    const ridge = P("M60 33l4-9 6 7 6-8 5 9 8-6 2 11 9-2-3 10"),
      body = P("M44 66C40 40 57 29 74 30C95 31 106 48 101 62C97 73 84 74 70 73Z"),
      tail = P("M97 50C112 58 110 74 88 74C70 75 46 76 30 74C22 73 14 75 7 73C18 68 30 67 52 67C68 67 84 68 92 62C97 58 98 54 97 50Z"),
      head = P("M9 61C10 55 16 53 24 53C29 52 31 50 33 46C36 38 49 37 53 45C58 47 62 50 64 55L60 57L64 63C59 70 52 73 42 73H20C13 72 9 68 9 61Z"),
      horn = P("M51 45q6-10 15-11q-4 6-5 14z");
    const scales = (p, cx, cy, w, h, n) => {
      g.save();
      g.clip(p);
      g.lineWidth = 0.45;
      for (let i = 0; i < n; i++) {
        const X = cx + r(-w, w), Y = cy + r(-h, h), s = r(1.1, 2.4);
        g.globalAlpha = r(0.3, 0.65);
        for (const [col, dy, from, to] of [["#8a2e18", 0, 0.15, 2.9], ["#ffd9a0", -0.7, 0.6, 2.4]]) {
          g.strokeStyle = col;
          g.beginPath();
          g.arc(X, Y + dy, s, from, to);
          g.stroke();
        }
      }
      g.restore();
    };
    wash(ridge, "#b2432c", "#6e1f16", "#e57a4c", [56, 20, 50, 28]);
    ink(ridge, 1);
    wash(body, "#e4763c", "#a43a1c", "#ffbe72", [42, 28, 64, 48]);
    scales(body, 76, 48, 30, 24, 110);
    hatch(body, 88, 66, 22, 10, 70, "#6e2410");
    for (const [x, y, s] of [[68, 40, 3], [90, 51, 2.8], [78, 45, 2]]) {
      blot(x, y, s * 2, "#ffd25e", 0.7);
      blot(x, y, s, "#fff0b0", 0.6);
    }
    ink(body);
    wash(tail, "#d4602f", "#8f2f16", "#f89a58", [6, 48, 108, 30]);
    scales(tail, 70, 71, 40, 6, 45);
    ink(tail);
    wash(head, "#ee8d4c", "#b0421f", "#ffcb85", [8, 36, 58, 38]);
    scales(head, 50, 50, 14, 10, 25);
    g.save();
    g.clip(head);
    g.fillStyle = "#fbdcaa";
    g.fill(P("M11 68Q28 72 46 66Q48 75 30 76H14Z"));
    b.grain(8, 66, 42, 8, 70, 0.3);
    g.restore();
    hatch(head, 56, 66, 10, 8, 30, "#8a2e18");
    b.blush(44, 59, 7);
    ink(head);
    wash(horn, "#f6ddaa", "#a87b45", "#fff6de", [50, 32, 18, 18]);
    ink(horn, 1);
    ink(P("M11 66Q26 70 45 65Q50 63 52 60"), 1.1);
    ink(P("M36 49q6 5 13 1"), 1.6);
    for (const d of ["M38 51l-1 3", "M42 53v3", "M47 51l2 3", "M35 45q8-6 17 0"]) ink(P(d), 0.7);
    ink(P("M68 72c-7 0-10 2-10 4M68 72c-3 0-4 2-4 4M68 72q3 1 3 4"), 1.3);
    g.fillStyle = INK;
    g.fill(b.oval(15.5, 59, 1.4, 1.1));
  }

  // Wick in her cup: 40 x 46.
  function wick(b) {
    const { wash, ink, oval } = b;
    const dish = oval(18, 41, 17, 4.2);
    wash(dish, "#b0713c", "#5e3414", "#f0c088", [0, 36, 36, 10]);
    ink(dish, 1);
    ink(P("M27 28q11-2 8 7q-3 5-9 2"), 2.2);
    const wax = P("M9 22q9-5 18 0q2 8 1 18q-10 4-20 0q-1-10 1-18z");
    wash(wax, "#fbf0d4", "#d2b57e", "#ffffff", [7, 18, 23, 25]);
    const drip = P("M10 22q4 2 4 8q0 4 2 3q2-2 1-9q5 0 9-2q-8-4-16 0z");
    b.g.fillStyle = "#fffaea";
    b.g.fill(drip);
    ink(drip, 0.6);
    ink(wax, 1.1);
    ink(P("M12 31q2-2.5 4 0M21 31q2-2.5 4 0M16 34q2 2 4 0"), 1);
    b.blush(12, 34, 3.5);
    b.blush(25, 34, 3.5);
  }

  function flame(b) {
    const fire = P("M18 2C28 11 24 19 18 19C11 19 9 11 18 2Z");
    b.wash(fire, "#f7a93a", "#e2601e", "#ffe9a0", [9, 2, 18, 17]);
    b.blot(18, 14, 5, "#fffbe0", 1);
    b.ink(fire, 0.8);
  }
  const glow = (b) => b.blot(20, 20, 20, "#ffc24d", 0.65);

  // Bristle, napping against a bare shelf: 150 x 120.
  function shelf(b) {
    const { wash, ink } = b;
    b.shadow(70, 112, 66, 7, 0.4);
    const floor = P("M8 108h134q3 3 0 6h-134q-3-3 0-6z"), shelf = P("M74 34h62q3 4 0 8h-62q-3-4 0-8z");
    for (const [p, box] of [[floor, [6, 108, 138, 6]], [shelf, [72, 34, 68, 8]]]) {
      wash(p, "#b57c58", "#653624", "#f3cfae", box);
      ink(p, 1);
    }
    const brackets = P("M84 42q0 13 13 13q6 0 5-5q-1-3-4-1M126 42q0 13-13 13q-6 0-5-5q1-3 4-1");
    ink(brackets, 2.8);
    b.g.strokeStyle = "#d8b56a";
    b.g.lineWidth = 1.4;
    b.g.stroke(brackets);
    const jar = P("M108 15h12q0 4 4 6q3 2 3 6q0 7-7 7h-12q-7 0-7-7q0-4 3-6q4-2 4-6z");
    wash(jar, "#dcedf0", "#8fb4bd", "#ffffff", [101, 14, 26, 20]);
    ink(jar, 1);
    const stopper = P("M114 4l6 6l-3 5h-6l-3-5z");
    wash(stopper, "#c9b6e4", "#7d64a8", "#ffffff", [108, 4, 12, 11]);
    ink(stopper, 0.9);
    b.twine(108, 17, 120, 17, 2);
    b.star(132, 16, 4);
  }
  function broom(b) {
    const { g, wash, ink, twine, r } = b;
    g.save();
    g.translate(56, 108);
    g.rotate(0.3);
    g.translate(-56, -108);
    const handle = P("M53 62V11q3-5 6 0v51z");
    wash(handle, "#b9824f", "#6b3f1c", "#e3b27c", [52, 6, 8, 58]);
    ink(handle, 1.1);
    const straw = P("M46 60h20q3 14 16 44q-5 6-10 1q-4 8-11 2q-5 7-10 0q-7 6-11-2q-5 5-10-1q13-30 16-44z");
    wash(straw, "#e8bd5c", "#a8741f", "#ffe7a4", [28, 58, 56, 54]);
    g.save();
    g.clip(straw);
    g.lineWidth = 0.6;
    for (let i = 0; i < 90; i++) {
      const top = r(46, 66), end = (top - 56) * 3.2 + 56 + r(-4, 4);
      g.strokeStyle = i % 3 ? "#8a5a18" : "#fff1bc";
      g.globalAlpha = r(0.35, 0.8);
      g.beginPath();
      g.moveTo(top, 62);
      g.quadraticCurveTo(top, 84, end, r(98, 112));
      g.stroke();
    }
    g.restore();
    ink(straw, 1.4);
    const band = P("M48 56h16q4 0 4 4.5t-4 4.5h-16q-4 0-4-4.5t4-4.5z");
    wash(band, "#8e3b5e", "#57193a", "#c9688e", [44, 56, 24, 9]);
    ink(band, 1.1);
    twine(46, 60, 66, 61, 3);
    ink(P("M44 80q4.5 4.5 9 0M61 80q4.5 4.5 9 0"), 1.5);
    const mouth = b.oval(57, 88, 2.4, 3);
    g.fillStyle = "#8a4a35";
    g.fill(mouth);
    ink(mouth, 0.8);
    b.blush(44, 86, 5);
    b.blush(71, 86, 5);
    g.restore();
  }

  // Old Copper, the kettle: 76 x 62. The steam is painted apart so it can rise.
  function copper(b) {
    const { blot, wash, ink, hatch, oval } = b;
    b.shadow(36, 55, 34, 6, 0.45);
    ink(P("M20 26C18 4 54 4 52 26"), 3.4);
    const spout = P("M54 36q10-2 12-14l7 2q-2 20-17 24z"),
      body = P("M14 32q4-10 22-10t22 10q7 16-2 22q-20 7-40 0q-9-6-2-22z"),
      lid = P("M22 24q14-9 28 0z");
    for (const [p, box] of [[spout, [52, 20, 24, 30]], [body, [6, 20, 60, 40]], [lid, [20, 16, 32, 10]]]) {
      wash(p, "#c4703c", "#7a3414", "#f6b184", box);
      ink(p, 1.2);
    }
    hatch(body, 50, 48, 12, 10, 26, "#5e2408");
    b.g.strokeStyle = "rgba(255,235,210,.85)";
    b.g.lineWidth = 2.4;
    b.g.lineCap = "round";
    b.g.stroke(P("M16 36q-3 8 1 13"));
    const knob = oval(36, 18, 3.5, 3);
    wash(knob, "#8a5a30", "#4a2a12", "#d09a68", [32, 15, 8, 6]);
    ink(knob, 1);
    // A grumble of a face.
    ink(P("M25 39l8 2M47 39l-8 2"), 1.4);
    b.g.fillStyle = INK;
    b.g.fill(oval(29, 43, 1.5, 1.7));
    b.g.fill(oval(43, 43, 1.5, 1.7));
    ink(P("M32 50q4-3 8 0"), 1.2);
  }
  const curl = (b) => {
    b.g.strokeStyle = "#8a6a47";
    b.g.lineWidth = 1.6;
    b.g.lineCap = "round";
    b.g.stroke(P("M7 17q-7-5 0-9q6-3 3-6q-3-1-3 1"));
  };

  // ---- who is moving ----
  const stage = new Set(); // { who, el, moves: paused animations }
  const onScreen = (el) => {
    if (!el.isConnected || (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.bottom > 0 && box.top < innerHeight;
  };
  function direct() {
    const acts = [...stage];
    const seen = acts.filter((act) => onScreen(act.el));
    const turn = rules.mover(seen.map((act) => act.who));
    const lead = seen.find((act) => act.who === turn);
    for (const act of acts) for (const move of act.moves) if (act === lead) move.play(); else move.pause();
  }
  const watch = new IntersectionObserver(direct);
  for (const event of ["transitionend", "scrollend"]) document.addEventListener(event, direct, true);

  // Joins the stage: el is who is seen, parts are [element, keyframes, options] that repeat while it is their turn.
  function act(who, el, parts) {
    const moves = parts.map(([part, frames, options]) => {
      const move = part.animate(frames, { iterations: Infinity, easing: "ease-in-out", ...options });
      move.pause();
      return move;
    });
    const me = { who, el, moves };
    stage.add(me);
    watch.observe(el);
    direct();
    return () => {
      stage.delete(me);
      watch.unobserve(el);
      moves.forEach((move) => move.cancel());
      direct();
    };
  }
  // A sleeper's "z", drifting up and fading.
  const snore = (size) => (b) => b.ink(P(`M2 2h${size}l-${size} ${size}h${size}`), 1.3);
  const drift = (z, delay) => [z, [{ translate: "0 4px", opacity: 0 }, { opacity: 1, offset: 0.35 }, { translate: "6px -10px", opacity: 0 }], { duration: 3600, delay, fill: "backwards" }];

  const place = (el, css) => { el.style.cssText += `;position:absolute;${css}`; return el; };

  function backdrop(layer, { still }) {
    const style = document.createElement("style");
    style.textContent = paintTextures();
    layer.append(style);
    let canvas = null;
    const draw = () => {
      const w = innerWidth, h = innerHeight;
      canvas?.remove();
      canvas = picture(w, h, (b) => paintPage(b, w, h), 41);
      layer.append(canvas);
    };
    draw();
    addEventListener("resize", draw);
    return () => removeEventListener("resize", draw);
  }

  // Herb bundles hanging from the beam, and Wick standing just after the title.
  function header(layer, { still }) {
    const bar = layer.parentElement;
    const herb = (b, x, kind) => {
      const cols = { lavender: ["#8e6fae", "#b79bd0"], sage: ["#8ea57c", "#b4c49c"], moonflower: ["#ded3f2", "#e8b23c"], rose: ["#a8404e", "#cf7078"] }[kind];
      const { g, r, leaf, twine } = b;
      twine(x, 0, x, 9, 0);
      for (let s = 0; s < 7; s++) {
        const a = r(-0.34, 0.34), L = r(28, 38), ex = x + Math.sin(a) * L, ey = 7 + Math.cos(a) * L;
        g.strokeStyle = "#5f6b3a";
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(x, 7);
        g.quadraticCurveTo(x + Math.sin(a) * L * 0.3, 7 + L * 0.55, ex, ey);
        g.stroke();
        for (let i = 1; i < 6; i++) {
          const t = i / 6;
          leaf(x + (ex - x) * t, 7 + (ey - 7) * t, 1.57 - a + (i % 2 ? 0.8 : -0.8), r(5, 9), kind === "sage" ? "#a9bd92" : "#8aa268", "#56703f");
        }
        if (kind === "lavender") for (let i = 0; i < 8; i++) leaf(ex + r(-2.5, 2.5), ey - i * 2, r(0.6, 2.5), r(3.2, 4.6), cols[i % 2], "#5d4580");
        if (kind === "moonflower" || kind === "rose") {
          for (let k = 0; k < 9; k++) leaf(ex, ey, k * 0.7, kind === "rose" ? 4.4 : 4.8, cols[0], kind === "rose" ? "#7c2435" : "#9c88c4");
          g.fillStyle = cols[1];
          g.fill(b.oval(ex, ey, 1.8, 1.8));
        }
      }
      for (let i = 0; i < 4; i++) twine(x - 4, 6 + i * 1.8, x + 4, 7 + i * 1.8, 1);
      twine(x + 2, 9, x + 7, 20, 2);
      for (const side of [-1, 1]) {
        const loop = P(`M${x} 9C${x + side * 5} 2 ${x + side * 11} 5 ${x + side * 9} 10C${x + side * 7} 14 ${x + side * 3} 12 ${x} 9Z`);
        g.fillStyle = "#9c5a8e";
        g.fill(loop);
        b.ink(loop, 0.7);
      }
    };
    const bunch = (kinds, side, seed) => {
      const canvas = picture(70, 52, (b) => kinds.forEach((k, i) => herb(b, 18 + i * 33, k)), seed);
      return place(canvas, `top:58px;${side}:2px`);
    };
    const bunches = [bunch(["lavender", "moonflower"], "left", 13), bunch(["sage", "rose"], "right", 17)];
    layer.append(...bunches);
    const candle = place(document.createElement("span"), "top:8px;left:0;width:40px;height:46px;visibility:hidden");
    const halo = place(picture(40, 40, glow, 3), "top:-9px;left:-2px");
    const fire = place(picture(40, 46, flame, 7), "top:0;left:0;transform-origin:18px 19px");
    candle.append(halo, place(picture(40, 46, wick, 19), "top:0;left:0"), fire);
    layer.append(candle);
    const settle = () => {
      const title = [...bar.querySelectorAll("h1")].find((h) => h.getClientRects().length);
      if (!title) { candle.style.visibility = "hidden"; return; }
      const words = document.createRange();
      words.selectNodeContents(title);
      const from = bar.getBoundingClientRect(), text = words.getBoundingClientRect();
      // Never over a button: only if there is room between the title and whatever follows it.
      const taken = [...bar.querySelectorAll("button, .btn")].map((el) => el.getBoundingClientRect())
        .filter((box) => box.width && box.left >= text.right).map((box) => box.left);
      const left = text.right - from.left + 4;
      const room = Math.min(from.right, ...taken) - from.left - left;
      candle.style.left = `${left}px`;
      candle.style.visibility = text.width && room >= 40 ? "visible" : "hidden";
    };
    const watcher = new ResizeObserver(settle);
    watcher.observe(bar);
    for (const title of bar.querySelectorAll("h1")) watcher.observe(title);
    settle();
    let leave = () => {};
    if (!still) {
      // The herbs swing once each time the page is shown (opened or returned to), then hang still. The replay is on purpose.
      bunches.forEach((bunch, i) => bunch.animate([{ rotate: "0deg" }, { rotate: `${i ? -4 : 4}deg` }, { rotate: `${i ? 2.5 : -2.5}deg` }, { rotate: `${i ? -1 : 1}deg` }, { rotate: "0deg" }],
        { duration: 2200, easing: "ease-in-out" }));
      leave = act("wick", candle, [
        [fire, [{ transform: "none" }, { transform: "skewX(5deg) scaleY(1.09)" }, { transform: "skewX(-2deg) scaleY(.95)" }, { transform: "skewX(-5deg) scaleY(1.05)" }, { transform: "none" }], { duration: 2600 }],
        [halo, [{ opacity: 0.7 }, { opacity: 1 }, { opacity: 0.7 }], { duration: 3800 }],
      ]);
    }
    return () => { watcher.disconnect(); leave(); };
  }

  function wait(layer, { still }) {
    const host = layer.parentElement;
    const who = rules.resident(host.classList, host.textContent);
    if (!who) return undefined;
    const box = document.createElement("span");
    box.className = `ap-${who}`;
    if (who === "cinder") {
      box.style.cssText = "position:absolute;top:0;left:50%;margin-left:-103px";
      const sleeper = picture(206, 143, (b) => { b.g.scale(1.75, 1.75); cinder(b); }, 11);
      sleeper.style.transformOrigin = "50% 92%";
      box.append(sleeper);
      layer.append(box);
      if (still) return undefined;
      const zs = [[46, 58, 7], [58, 40, 10]].map(([x, y, size]) => place(picture(size + 4, size + 4, snore(size), 5), `left:${x}px;top:${y}px;opacity:0`));
      box.append(...zs);
      // Slow breathing.
      return act("cinder", box, [[sleeper, [{ scale: "1 1" }, { scale: "1.012 1.04" }, { scale: "1 1" }], { duration: 4200 }],
        drift(zs[0], 0), drift(zs[1], 1500)]);
    }
    box.style.cssText = "position:absolute;top:0;left:50%;margin-left:-38px;width:76px;height:84px";
    box.append(place(picture(76, 62, copper, 29), "top:22px;left:0"));
    const puffs = [];
    for (let i = 0; i < rules.STEAM_CURLS; i++) {
      const steam = place(picture(14, 19, curl, 3), `top:${18 - i * 8}px;left:${66 - i * 7}px;opacity:${1 - i * 0.25}`);
      box.append(steam);
      puffs.push([steam, [{ transform: "translateY(4px)", opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: "translateY(-6px)", opacity: 0 }],
        { duration: 2400, delay: i * 500, fill: "backwards" }]);
    }
    layer.append(box);
    return still ? undefined : act("copper", box, puffs);
  }

  function empty(layer, { still }) {
    // Bristle keeps only an empty list company, not a caption or a hint: those the theme has no words for.
    const host = layer.parentElement;
    if (!rules.isEmptyList(host.textContent, window.hubWords?.[root.lang.startsWith("zh") ? "zh" : "en"])) return;
    const box = place(document.createElement("span"), "top:8px;left:50%;margin-left:-75px;width:150px;height:120px");
    const leaning = place(picture(150, 120, broom, 37), "top:0;left:0;transform-origin:56px 108px");
    const zs = [[94, 72, 8], [108, 57, 6]].map(([x, y, size]) => place(picture(size + 4, size + 4, snore(size), 5), `left:${x}px;top:${y}px`));
    box.append(place(picture(150, 120, shelf, 39), "top:0;left:0"), leaning, ...zs);
    layer.append(box);
    if (still) return undefined;
    // Nodding off: tips a little, slowly, and catches herself.
    return act("bristle", box, [[leaning, [{ rotate: "0deg" }, { rotate: "0deg", offset: 0.25 }, { rotate: "4deg", offset: 0.72 }, { rotate: "-1deg", offset: 0.8 }, { rotate: "0deg" }], { duration: 5600 }],
      drift(zs[0], 0), drift(zs[1], 1400)]);
  }

  // A cork pops into one jar, then it is sealed with wax.
  function done(layer, { still }) {
    const holder = document.createElement("span");
    holder.style.cssText = "position:absolute;left:50%;bottom:52px;margin-left:-50px;width:100px;height:130px";
    const jar = place(picture(100, 110, (b) => {
      b.shadow(50, 103, 48, 7, 0.55);
      const body = P("M32 14h36q0 10 10 16q10 6 10 20v32q0 18-20 18h-36q-20 0-20-18v-32q0-14 10-20q10-6 10-16z");
      b.wash(body, "#bcd0b4", "#5f7f60", "#f4fbef", [12, 12, 76, 90]);
      b.g.save();
      b.g.clip(body);
      for (let i = 0; i < 130; i++) b.leaf(b.r(14, 86), b.r(68, 100), b.r(0, 7), b.r(6, 13), ["#9a8a4e", "#7c8f55", "#b98f4a"][i % 3], "#5c5a30");
      b.g.strokeStyle = "rgba(255,255,255,.85)";
      b.g.lineCap = "round";
      b.g.lineWidth = 5;
      b.g.stroke(P("M20 46q-4 16 0 34"));
      b.g.restore();
      b.ink(body, 1.8);
      for (let i = 0; i < 3; i++) b.twine(30, 18 + i * 3, 70, 18 + i * 3, 4);
    }, 43), "top:20px;left:0");
    const cork = place(picture(38, 24, (b) => {
      const p = P("M3 2h32q2 0 1 3l-4 17h-26l-4-17q-1-3 1-3z");
      b.wash(p, "#c39262", "#7a4f2a", "#e8c595", [0, 0, 38, 24]);
      b.ink(p, 1.4);
    }, 47), "top:12px;left:31px");
    const seal = place(picture(40, 40, (b) => {
      const p = P("M20 4q9-1 12 6q7 4 3 12q1 10-9 11q-6 7-13 1q-10-1-9-10q-4-9 5-12q3-8 11-8z");
      b.wash(p, "#a32f3a", "#5e1119", "#e06a6a", [0, 0, 40, 40]);
      b.ink(p, 1.2);
      b.ink(b.oval(20, 20, 9, 9), 1);
      b.leaf(15, 26, -0.8, 15, "#c4525a", "#7a1c26");
    }, 53), "top:66px;left:30px");
    holder.append(jar, cork, seal);
    layer.append(holder);
    const show = (t) => {
      const { cork: c, seal: s } = rules.doneFrame(t);
      cork.style.transform = `translateY(${-34 * (1 - c * c)}px)`;
      seal.style.opacity = s;
      seal.style.transform = `scale(${1.8 - 0.8 * s})`;
      // The jar gives a little when the cork lands.
      const give = Math.max(0, 1 - Math.abs(t - 680) / 140) * 0.06;
      jar.style.transformOrigin = "50% 100%";
      jar.style.scale = `${1 + give} ${1 - give}`;
    };
    if (still) { show(DONE_MS); return undefined; }
    const began = performance.now();
    let frame = 0;
    const leave = act("jar", holder, []); // the others hold still meanwhile
    const run = (now) => {
      const t = now - began;
      show(t);
      holder.style.opacity = clamp((DONE_MS - t) / 300);
      if (t < DONE_MS) frame = requestAnimationFrame(run);
    };
    run(began);
    return () => { cancelAnimationFrame(frame); leave(); };
  }

  // ---- hub icons: the same shapes as icon.svg, painted ----
  function paintIcon(b, svg) {
    const { g } = b;
    const colour = (value) => {
      const grad = /url\(["']?(#[\w-]+)/.exec(value)?.[1];
      const from = grad && svg.querySelector(grad);
      if (from) {
        const m = svg.querySelector("path, rect, circle").getCTM(), at = (n) => Number(from.getAttribute(n));
        const line = g.createLinearGradient(at("x1") * m.a + m.e, at("y1") * m.d + m.f, at("x2") * m.a + m.e, at("y2") * m.d + m.f);
        for (const stop of from.querySelectorAll("stop")) line.addColorStop(Number(stop.getAttribute("offset")), getComputedStyle(stop).stopColor);
        return line;
      }
      return value;
    };
    g.lineCap = g.lineJoin = "round";
    for (const el of svg.querySelectorAll("path, rect, circle")) {
      const n = (name) => Number(el.getAttribute(name) ?? 0);
      let local;
      if (el.tagName === "path") local = P(el.getAttribute("d"));
      else {
        local = new Path2D();
        if (el.tagName === "rect") local.roundRect(n("x"), n("y"), n("width"), n("height"), n("rx"));
        else local.arc(n("cx"), n("cy"), n("r"), 0, Math.PI * 2);
      }
      const m = el.getCTM(), path = new Path2D();
      path.addPath(local, new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]));
      const style = getComputedStyle(el), scale = Math.hypot(m.a, m.b);
      const line = parseFloat(style.strokeWidth) * scale, paint = colour(style.stroke);
      if (style.fill !== "none") {
        const size = g.canvas.clientWidth || 48;
        g.save();
        g.clip(path);
        g.fillStyle = "#fffaf3";
        g.fillRect(0, 0, size, size);
        g.globalAlpha = 0.34;
        g.fillStyle = paint;
        g.fillRect(0, 0, size, size);
        g.globalAlpha = 1;
        for (let i = 0; i < 5; i++) b.blot(b.r(0, size), b.r(0, size * 0.5), b.r(5, 12), "#ffffff", b.r(0.25, 0.55));
        b.grain(0, 0, size, size, size * 6, 0.18);
        g.restore();
      }
      g.strokeStyle = INK;
      g.lineWidth = line + 0.8;
      g.stroke(path);
      g.strokeStyle = paint;
      g.lineWidth = Math.max(1, line - 0.6);
      g.stroke(path);
    }
  }

  // The flat icon is hidden only once its painting is there.
  function tile(layer) {
    const svg = layer.parentElement.querySelector(".icon svg");
    if (!svg) return undefined;
    let canvas = null;
    const draw = () => {
      const box = svg.getBoundingClientRect(), from = layer.getBoundingClientRect();
      if (!box.width) return;
      const next = place(picture(box.width, box.height, (b) => paintIcon(b, svg), 61), `left:${box.left - from.left}px;top:${box.top - from.top}px`);
      canvas?.remove();
      canvas = next;
      layer.append(canvas);
      svg.style.visibility = "hidden";
    };
    const watcher = new ResizeObserver(draw);
    watcher.observe(layer.parentElement);
    draw();
    return () => { watcher.disconnect(); svg.style.visibility = ""; };
  }

  window.hubArt = { backdrop, header, wait, empty, done, tile };
})();
