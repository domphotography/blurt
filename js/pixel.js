// Drawing: logos to mosaics, and the colour that floods the page after an answer.
const Pixel = (() => {
  const SIZE = 768;
  const make = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  // Full-size picture of a logo on its tile
  function load(logo) {
    return new Promise((done, fail) => {
      const img = new Image();
      img.onload = () => {
        const c = make(SIZE), x = c.getContext("2d");
        x.fillStyle = logo.bg; x.fillRect(0, 0, SIZE, SIZE);
        const r = img.width / img.height || 1;
        // Wide logos get more width; square ones more breathing room
        const box = SIZE * (r > 1.8 || r < .55 ? .8 : .64);
        const w = r >= 1 ? box : box * r, h = r >= 1 ? box / r : box;
        x.imageSmoothingQuality = "high";
        x.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
        done(c);
      };
      img.onerror = () => fail(new Error("Could not draw " + logo.name));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(logo.svg);
    });
  }

  // Average down by halves, then blow up without smoothing. n = blocks across, 0 = sharp.
  function mosaic(target, master, n) {
    const x = target.getContext("2d"), W = target.width, H = target.height;
    if (!n) { x.clearRect(0, 0, W, H); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(master, 0, 0, W, H); return; }
    let src = master, w = master.width, h = master.height;
    const nh = Math.max(1, Math.round(n * h / w));
    while (w > n * 2) {
      const c = make(Math.ceil(w / 2), Math.ceil(h / 2));
      c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
      src = c; w = c.width; h = c.height;
    }
    const small = make(n, nh);
    small.getContext("2d").drawImage(src, 0, 0, n, nh);
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, W, H);
    x.drawImage(small, 0, 0, W, H);
  }

  // The colour people would name if asked what colour the logo is
  function mainColour(logo, master) {
    if (logo.bg.toLowerCase() !== "#ffffff") return logo.bg;
    try {
      const c = make(48), x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(master, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data, bins = new Map();
      for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = [d[i], d[i + 1], d[i + 2]], hi = Math.max(r, g, b), lo = Math.min(r, g, b);
        if (lo > 225) continue;
        const key = (r >> 5) << 10 | (g >> 5) << 5 | b >> 5, e = bins.get(key) || [0, 0, 0, 0, 0];
        e[0] += .25 + (hi - lo) / 255; e[1] += r; e[2] += g; e[3] += b; e[4]++;
        bins.set(key, e);
      }
      const best = [...bins.values()].sort((a, b) => b[0] - a[0])[0];
      if (best) return "#" + [1, 2, 3].map(k => Math.round(best[k] / best[4]).toString(16).padStart(2, "0")).join("");
    } catch (e) { /* some browsers block reading pixels from local files */ }
    return "#15171c";
  }

  function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  }
  const inkOn = hex => luminance(hex) > .179 ? "#000000" : "#ffffff";

  // Fill (or clear) the page in blocks, spreading out from a point
  let raf = 0;
  function flood(canvas, colour, from, calm) {
    cancelAnimationFrame(raf);
    const x = canvas.getContext("2d");
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) { canvas.width = innerWidth; canvas.height = innerHeight; }
    const W = canvas.width, H = canvas.height;
    const paint = (a, b, w, h) => { if (colour) { x.fillStyle = colour; x.fillRect(a, b, w, h); } else x.clearRect(a, b, w, h); };
    if (calm) { paint(0, 0, W, H); return; }
    const s = Math.max(28, Math.round(Math.max(W, H) / 26)), far = Math.hypot(Math.max(from.x, W - from.x), Math.max(from.y, H - from.y));
    const cells = [];
    for (let a = 0; a < W; a += s) for (let b = 0; b < H; b += s)
      cells.push([Math.hypot(a + s / 2 - from.x, b + s / 2 - from.y) / far * .72 + Math.random() * .28, a, b]);
    cells.sort((p, q) => p[0] - q[0]);
    const start = performance.now(), ms = colour ? 620 : 280;
    let i = 0;
    (function frame(now) {
      const t = (now - start) / ms;
      while (i < cells.length && cells[i][0] <= t) { paint(cells[i][1], cells[i][2], s, s); i++; }
      if (i < cells.length) raf = requestAnimationFrame(frame);
    })(start);
  }

  return { SIZE, make, load, mosaic, mainColour, inkOn, flood };
})();
