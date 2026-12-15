const slides = [
  { stage: "", number: "01 / 02", headline: "", body: "", caption: "", cta: "", imageUrl: "", imageUrl2: "", imageFit: "cover", focal: "center", focal2: "center", layout: "photo-first", backdrop: "none", contrast: "standard", hideText: true, hideBorder: false, isItalic: false, font: "playfair", frame: "none", borderColor: "gold", textOffsets: {} },
  { stage: "", number: "02 / 02", headline: "", body: "", caption: "", cta: "", imageUrl: "", imageUrl2: "", imageFit: "cover", focal: "center", focal2: "center", layout: "photo-first", backdrop: "none", contrast: "standard", hideText: true, hideBorder: false, isItalic: false, font: "playfair", frame: "none", borderColor: "gold", textOffsets: {} },
];

// Headline and body type. Scale and spacing even out how big each face looks at the same size.
const FONTS = {
  playfair: { label: "Playfair Display (editorial serif)", group: "Editorial", family: '"Playfair Display", serif', head: 700, body: 400, scale: 1, headLine: 0.96, headTracking: -0.05, bodyLine: 1.5, bodyTracking: 0.02 },
  franklin: { label: "Libre Franklin (clean sans)", group: "Editorial", family: '"Libre Franklin", sans-serif', head: 800, body: 400, scale: 0.88, headLine: 1, headTracking: -0.03, bodyLine: 1.5, bodyTracking: 0.01 },
  caveat: { label: "Caveat (casual marker)", group: "Handwriting", family: '"Caveat", cursive', head: 700, body: 500, scale: 1.3, headLine: 0.95, headTracking: 0, bodyLine: 1.3, bodyTracking: 0 },
  dancing: { label: "Dancing Script (flowing script)", group: "Handwriting", family: '"Dancing Script", cursive', head: 700, body: 400, scale: 1.15, headLine: 1, headTracking: 0, bodyLine: 1.35, bodyTracking: 0 },
  homemade: { label: "Homemade Apple (pen on paper)", group: "Handwriting", family: '"Homemade Apple", cursive', head: 400, body: 400, scale: 0.72, headLine: 1.35, headTracking: 0, bodyLine: 1.7, bodyTracking: 0 },
  kalam: { label: "Kalam (neat print)", group: "Handwriting", family: '"Kalam", cursive', head: 700, body: 400, scale: 0.95, headLine: 1.05, headTracking: -0.01, bodyLine: 1.4, bodyTracking: 0 },
  marker: { label: "Permanent Marker (bold marker)", group: "Handwriting", family: '"Permanent Marker", cursive', head: 400, body: 400, scale: 0.9, headLine: 1.05, headTracking: 0, bodyLine: 1.4, bodyTracking: 0.01 },
  shadows: { label: "Shadows Into Light (loose pencil)", group: "Handwriting", family: '"Shadows Into Light", cursive', head: 400, body: 400, scale: 1.15, headLine: 1, headTracking: 0, bodyLine: 1.35, bodyTracking: 0.02 }
};

const BORDER_COLORS = {
  gold: "rgba(200, 152, 52, 0.55)",
  cream: "rgba(255, 250, 240, 0.85)",
  white: "rgba(255, 255, 255, 0.95)",
  black: "rgba(16, 25, 29, 0.85)",
  teal: "rgba(30, 136, 133, 0.8)",
  blue: "rgba(12, 49, 80, 0.8)"
};

// The frame mat that fills from the card's edge in to the photo
const FRAME_COLORS = { white: "#fbf9f4", cream: "#efe3c6", black: "#151515", gold: "#c89834", teal: "#1e8885", blue: "#0c3150" };

// The slide's frame colour, or null for no frame. "custom" uses the colour picked for that slide.
function getFrameColor(slide) {
  if (slide.frame === "custom") return /^#[0-9a-f]{6}$/i.test(slide.frameColor) ? slide.frameColor : FRAME_COLORS.white;
  return FRAME_COLORS[slide.frame] || null;
}

function getFont(slide) { return FONTS[slide.font] || FONTS.playfair; }

// TEXTURED WALLPAPERS for text-only slides. Each is painted once on a canvas from a fixed seed, so the same key
// always gives the same texture: only the key is saved in the project, and the preview and the export share the art.
const WALLPAPER_W = 1080;
const WALLPAPER_H = 1350;

// Whether this browser blurs canvas drawings (ctx.filter). Safari before 18 does not, so soft shapes fall back to gradients there.
const CANVAS_BLUR = (() => {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  ctx.filter = "blur(2px)";
  ctx.fillRect(4, 4, 1, 1);
  return ctx.getImageData(1, 4, 1, 1).data[3] > 0;
})();

// "#rrggbb" as a fully transparent rgba(), for gradients that fade a colour out
function transparentOf(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, 0)`;
}

function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const paint = {
  fill(ctx, colour) { ctx.fillStyle = colour; ctx.fillRect(0, 0, WALLPAPER_W, WALLPAPER_H); },
  // Film-like grain: every pixel nudged lighter or darker
  grain(ctx, rand, amount) {
    // Per pixel of the canvas, whatever scale it is painted at, so a bigger canvas gets finer grain
    const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rand() - 0.5) * amount;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    ctx.putImageData(image, 0, 0);
  },
  // Soft, blurred patches of colour
  mottle(ctx, rand, colours, count, radius, alpha, blur) {
    for (let i = 0; i < count; i++) {
      const a = alpha * (0.5 + rand() * 0.5);
      const colour = colours[Math.floor(rand() * colours.length)];
      const x = rand() * WALLPAPER_W, y = rand() * WALLPAPER_H;
      const rx = radius * (0.5 + rand()), ry = radius * (0.5 + rand());
      paint.softEllipse(ctx, x, y, rx, ry, rand() * Math.PI, colour, a, blur);
    }
  },
  // A soft-edged ellipse: blurred with the canvas filter where the browser has it, otherwise a radial gradient that fades out
  softEllipse(ctx, x, y, rx, ry, rotation, colour, alpha, blur) {
    ctx.save();
    ctx.globalAlpha = alpha;
    if (CANVAS_BLUR) {
      // Filter lengths ignore the canvas transform, so scale the blur with the painting
      ctx.filter = `blur(${blur * ctx.getTransform().a}px)`;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.scale(1, ry / rx);
      const r = rx + blur;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, colour);
      g.addColorStop(Math.max(0, (rx - blur) / r), colour);
      g.addColorStop(1, transparentOf(colour));
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    }
    ctx.restore();
  },
  // Short curved strands, like the fibres in handmade paper
  fibres(ctx, rand, colour, count, length, alpha) {
    ctx.save();
    ctx.strokeStyle = colour;
    for (let i = 0; i < count; i++) {
      const x = rand() * WALLPAPER_W, y = rand() * WALLPAPER_H, a = rand() * Math.PI * 2, l = length * (0.4 + rand());
      ctx.globalAlpha = alpha * rand();
      ctx.lineWidth = 0.5 + rand();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.6, y + Math.sin(a + 0.6) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
    ctx.restore();
  },
  speckle(ctx, rand, colours, count, minR, maxR, alpha) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      ctx.globalAlpha = alpha * (0.4 + rand() * 0.6);
      ctx.fillStyle = colours[Math.floor(rand() * colours.length)];
      ctx.beginPath();
      ctx.arc(rand() * WALLPAPER_W, rand() * WALLPAPER_H, minR + rand() * (maxR - minR), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
  vignette(ctx, colour, alpha) {
    const g = ctx.createRadialGradient(WALLPAPER_W / 2, WALLPAPER_H / 2, WALLPAPER_W * 0.3, WALLPAPER_W / 2, WALLPAPER_H / 2, WALLPAPER_H * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, colour);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WALLPAPER_W, WALLPAPER_H);
    ctx.restore();
  },
  // Irregular polygon, roughened by splitting every edge and pushing the midpoint out
  roughShape(rand, x, y, r, sides, depth, variance) {
    let points = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
    });
    for (let d = 0; d < depth; d++) {
      points = points.flatMap((p, i) => {
        const q = points[(i + 1) % points.length];
        const len = Math.hypot(q.x - p.x, q.y - p.y);
        return [p, { x: (p.x + q.x) / 2 + (rand() - 0.5) * len * variance, y: (p.y + q.y) / 2 + (rand() - 0.5) * len * variance }];
      });
    }
    return points;
  },
  shape(ctx, points) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
  },
  // Watercolour: many faint, slightly different layers of one rough shape build up soft, bleeding edges
  watercolour(ctx, rand, colour, x, y, r, layers = 36, alpha = 0.035) {
    const base = paint.roughShape(rand, x, y, r, 10, 3, 0.9);
    ctx.save();
    ctx.fillStyle = colour;
    for (let i = 0; i < layers; i++) {
      ctx.globalAlpha = alpha;
      let points = base;
      for (let d = 0; d < 3; d++) {
        points = points.flatMap((p, j) => {
          const q = points[(j + 1) % points.length];
          const len = Math.hypot(q.x - p.x, q.y - p.y);
          return [p, { x: (p.x + q.x) / 2 + (rand() - 0.5) * len * 0.8, y: (p.y + q.y) / 2 + (rand() - 0.5) * len * 0.8 }];
        });
      }
      paint.shape(ctx, points);
    }
    ctx.restore();
  },
  // A wandering line from the top edge downwards, for marble veins and chalk scratches
  vein(ctx, rand, colour, width, alpha, blur = 0) {
    let x = rand() * WALLPAPER_W * 1.4 - WALLPAPER_W * 0.2, y = -40;
    const heading = Math.PI * (0.3 + rand() * 0.4);
    let a = heading;
    ctx.save();
    ctx.strokeStyle = colour;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    if (blur && CANVAS_BLUR) ctx.filter = `blur(${blur * ctx.getTransform().a}px)`;
    else if (blur) ctx.globalAlpha = alpha * 0.5; // a faint hard line where the browser can't blur
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (y < WALLPAPER_H + 40 && x > -300 && x < WALLPAPER_W + 300) {
      a += (rand() - 0.5) * 0.7 + (heading - a) * 0.08;
      x += Math.cos(a) * 14;
      y += Math.sin(a) * 14;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
};

// text: the text colour (a contrast key) that reads best on it; border: the border line colour that suits it
const WALLPAPERS = {
  paper: {
    label: "Cream paper", text: "standard", border: "gold",
    paint(ctx, rand) {
      paint.fill(ctx, "#f5ecd8");
      paint.mottle(ctx, rand, ["#eadcbc", "#fbf5e8"], 40, 160, 0.5, 70);
      paint.vignette(ctx, "#b89c66", 0.28);
      paint.fibres(ctx, rand, "#7d6644", 2200, 12, 0.18);
      paint.speckle(ctx, rand, ["#4d3e2a", "#8a7350"], 320, 0.4, 1.4, 0.55);
      paint.grain(ctx, rand, 16);
    }
  },
  watercolour: {
    label: "Watercolour wash", text: "blue", border: "teal",
    paint(ctx, rand) {
      paint.fill(ctx, "#fbf6ea");
      // Washes kept to the corners, clear of the text
      paint.watercolour(ctx, rand, "#1e8885", WALLPAPER_W * 0.96, WALLPAPER_H * 0.02, WALLPAPER_W * 0.3);
      paint.watercolour(ctx, rand, "#0c3150", WALLPAPER_W * 1.02, WALLPAPER_H * 0.24, WALLPAPER_W * 0.12, 30, 0.03);
      paint.watercolour(ctx, rand, "#d6a440", WALLPAPER_W * 0.04, WALLPAPER_H * 0.98, WALLPAPER_W * 0.32);
      paint.watercolour(ctx, rand, "#d98a7a", WALLPAPER_W * 0.34, WALLPAPER_H * 1.04, WALLPAPER_W * 0.13, 28, 0.03);
      paint.fibres(ctx, rand, "#8a7350", 1200, 10, 0.1);
      paint.grain(ctx, rand, 14);
    }
  },
  riso: {
    label: "Riso glow", text: "standard", border: "black",
    paint(ctx, rand) {
      paint.fill(ctx, "#f3e8d2");
      const glow = (colour, x, y, r, alpha) => paint.softEllipse(ctx, x * WALLPAPER_W, y * WALLPAPER_H, r * WALLPAPER_W, r * WALLPAPER_W, 0, colour, alpha, 110);
      glow("#1e8885", 0.1, 0.12, 0.5, 0.7);
      glow("#e0a93c", 0.92, 0.8, 0.55, 0.75);
      glow("#d9806e", 0.85, 0.1, 0.32, 0.55);
      glow("#0c3150", 0.05, 0.95, 0.3, 0.35);
      paint.grain(ctx, rand, 48);
    }
  },
  marble: {
    label: "Gold-vein marble", text: "standard", border: "gold",
    paint(ctx, rand) {
      paint.fill(ctx, "#f4efe5");
      paint.mottle(ctx, rand, ["#e6dfd2", "#fbf8f2"], 30, 180, 0.6, 80);
      for (let i = 0; i < 6; i++) paint.vein(ctx, rand, "#8f887d", 10 + rand() * 18, 0.1, 10);
      for (let i = 0; i < 9; i++) paint.vein(ctx, rand, "#7d776d", 0.8 + rand() * 1.4, 0.35);
      for (let i = 0; i < 3; i++) {
        paint.vein(ctx, rand, "#e2bd6a", 6, 0.25, 4);
        paint.vein(ctx, rand, "#c89834", 1.5 + rand() * 2, 0.85);
      }
      paint.grain(ctx, rand, 8);
    }
  },
  terrazzo: {
    label: "Terrazzo", text: "standard", border: "black",
    paint(ctx, rand) {
      paint.fill(ctx, "#efe6d4");
      paint.mottle(ctx, rand, ["#e3d8c2", "#f8f1e3"], 30, 140, 0.5, 60);
      const chips = ["#1e8885", "#c89834", "#0c3150", "#d9806e", "#b9ad97", "#10191d"];
      ctx.save();
      for (let i = 0; i < 170; i++) {
        const big = rand() < 0.15;
        ctx.globalAlpha = 0.45 + rand() * 0.3;
        ctx.fillStyle = chips[Math.floor(rand() * chips.length)];
        paint.shape(ctx, paint.roughShape(rand, rand() * WALLPAPER_W, rand() * WALLPAPER_H, big ? 10 + rand() * 12 : 2 + rand() * 6, 5 + Math.floor(rand() * 3), 1, 0.7));
      }
      ctx.restore();
      paint.grain(ctx, rand, 12);
    }
  },
  kraft: {
    label: "Kraft paper", text: "standard", border: "black",
    paint(ctx, rand) {
      paint.fill(ctx, "#b78c5d");
      paint.mottle(ctx, rand, ["#a27848", "#c89f6e", "#ad8352"], 60, 150, 0.55, 60);
      paint.fibres(ctx, rand, "#5e4024", 3200, 16, 0.3);
      paint.fibres(ctx, rand, "#e2c49a", 1400, 12, 0.25);
      paint.speckle(ctx, rand, ["#3d2a17", "#4f3820"], 700, 0.4, 1.6, 0.6);
      paint.vignette(ctx, "#5e4024", 0.3);
      paint.grain(ctx, rand, 24);
    }
  },
  midnight: {
    label: "Midnight gold leaf", text: "cream", border: "gold",
    paint(ctx, rand) {
      const g = ctx.createLinearGradient(0, 0, WALLPAPER_W, WALLPAPER_H);
      g.addColorStop(0, "#123e63");
      g.addColorStop(1, "#06141f");
      paint.fill(ctx, g);
      paint.mottle(ctx, rand, ["#1b4b70", "#04101a"], 40, 170, 0.5, 70);
      paint.speckle(ctx, rand, ["#c89834", "#e8c77e", "#a87d24"], 420, 0.5, 2.2, 0.85);
      ctx.save();
      for (let i = 0; i < 26; i++) {
        ctx.globalAlpha = 0.55 + rand() * 0.35;
        ctx.fillStyle = rand() < 0.5 ? "#d4a845" : "#e8c77e";
        paint.shape(ctx, paint.roughShape(rand, rand() * WALLPAPER_W, rand() * WALLPAPER_H, 3 + rand() * 8, 5, 2, 0.9));
      }
      ctx.restore();
      paint.vignette(ctx, "#02080d", 0.5);
      paint.grain(ctx, rand, 16);
    }
  },
  chalk: {
    label: "Chalkboard", text: "cream", border: "cream",
    paint(ctx, rand) {
      paint.fill(ctx, "#252b2e");
      paint.mottle(ctx, rand, ["#ffffff"], 26, 160, 0.06, 50);
      paint.mottle(ctx, rand, ["#14181a"], 20, 160, 0.4, 60);
      for (let i = 0; i < 40; i++) paint.vein(ctx, rand, "#ffffff", 0.6 + rand(), 0.06);
      paint.speckle(ctx, rand, ["#ffffff"], 900, 0.3, 1.1, 0.2);
      paint.vignette(ctx, "#000000", 0.45);
      paint.grain(ctx, rand, 20);
    }
  }
};

const wallpaperArt = {};
const wallpaperThumbs = {};

// Paints a wallpaper at a scale of its 1080 x 1350 design size. The seed makes the picture the same at every scale, only finer.
function paintWallpaper(key, scale) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(WALLPAPER_W * scale);
  canvas.height = Math.round(WALLPAPER_H * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const seed = [...key].reduce((hash, char) => Math.imul(hash, 31) + char.charCodeAt(0), 7);
  WALLPAPERS[key].paint(ctx, seededRandom(seed));
  return canvas;
}

// The preview picture, painted the first time a slide shows that wallpaper
function getWallpaperArt(key) {
  if (!wallpaperArt[key]) wallpaperArt[key] = { url: paintWallpaper(key, 1).toDataURL("image/jpeg", 0.9) };
  return wallpaperArt[key];
}

// A small picture for the swatches and the slide rail: quick to paint, and light enough to rebuild the rail on every key press
function getWallpaperThumb(key) {
  if (!wallpaperThumbs[key]) wallpaperThumbs[key] = paintWallpaper(key, 0.12).toDataURL("image/jpeg", 0.85);
  return wallpaperThumbs[key];
}

// The export paints each wallpaper at the export's own size so the grain stays sharp. Kept only while one export runs (each is about 23 MB).
const exportWallpapers = new Map();
function getExportWallpaper(key, width) {
  const id = key + "@" + width;
  if (!exportWallpapers.has(id)) exportWallpapers.set(id, paintWallpaper(key, width / WALLPAPER_W));
  return exportWallpapers.get(id);
}

// The slide's wallpaper key, or null for a photo slide. A text-only slide without one gets cream paper.
function getWallpaperKey(slide) {
  if (slide.layout !== "text-only") return null;
  return WALLPAPERS[slide.wallpaper] ? slide.wallpaper : "paper";
}

// Makes the slide a text-only slide on that wallpaper, with the text shown and coloured to read well on it
function applyWallpaper(slide, key) {
  // Remember the photo slide's look, so Photo can put it back
  if (slide.layout !== "text-only") slide.photoLook = { layout: slide.layout, backdrop: slide.backdrop, contrast: slide.contrast, borderColor: slide.borderColor };
  slide.layout = "text-only";
  slide.wallpaper = key;
  slide.hideText = false;
  slide.backdrop = "none";
  slide.contrast = WALLPAPERS[key].text;
  slide.borderColor = WALLPAPERS[key].border;
}

// Turns a text-only slide back into a photo slide with the layout, tint and colours it had before. A layout passed in wins.
function restorePhotoLook(slide, layout) {
  const look = slide.photoLook || {};
  slide.layout = layout || (look.layout && look.layout !== "text-only" ? look.layout : "photo-first");
  ["backdrop", "contrast", "borderColor"].forEach((key) => { if (look[key]) slide[key] = look[key]; });
  delete slide.photoLook;
}

const CONTRAST_COLOURS = { standard: "#10191d", cream: "#fffaf0", gold: "#c89834", teal: "#1e8885", blue: "#0c3150" };

// Where each photo sits, as fractions of the card. A frame insets the photos by the same distance on every side.
function getPhotoRects(slide) {
  const framed = !!getFrameColor(slide);
  const side = framed ? 0.05 : 0;   // of the width
  const top = framed ? 0.04 : 0;    // of the height, the same distance as the sides on a 4:5 card
  const bottom = top;
  const width = 1 - side * 2;
  if (slide.layout === "stacked") {
    const gap = framed ? 0.015 : 0;
    const height = (1 - top - bottom - gap) / 2;
    return [{ x: side, y: top, w: width, h: height }, { x: side, y: top + height + gap, w: width, h: height }];
  }
  if (slide.layout === "text-first") {
    const y = framed ? 0.5 : 0.6;
    return [{ x: side, y, w: width, h: 1 - y - bottom }];
  }
  return [{ x: side, y: top, w: width, h: 1 - top - bottom }];
}

const TEXT_KEYS = ["stage", "number", "headline", "body", "caption", "cta"];

// Offsets are stored as a percentage of the card's width (x) and height (y), so they match the export at any size
function getTextOffset(slide, key) {
  const offset = slide.textOffsets?.[key];
  const x = Number(offset?.x);
  const y = Number(offset?.y);
  return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
}

// Always a fresh object, because Duplicate makes a shallow copy and the two slides must not share offsets
function setTextOffset(slide, key, offset) {
  slide.textOffsets = { ...(slide.textOffsets || {}), [key]: { x: Math.round(offset.x * 100) / 100, y: Math.round(offset.y * 100) / 100 } };
}

// How much bigger or smaller than standard a text piece is. Set by dragging its stretch handle.
const MIN_TEXT_SCALE = 0.3;
const MAX_TEXT_SCALE = 10;
function getTextScale(slide, key) {
  const scale = Number(slide.textScales?.[key]);
  return Number.isFinite(scale) && scale > 0 ? Math.max(MIN_TEXT_SCALE, Math.min(MAX_TEXT_SCALE, scale)) : 1;
}

// A fresh object for the same reason as setTextOffset
function setTextScale(slide, key, scale) {
  slide.textScales = { ...(slide.textScales || {}), [key]: Math.round(scale * 1000) / 1000 };
}

// How wide a text piece's box is, as a percentage of the card's width, or null for its standard width.
// Set by dragging the grips on its sides.
const MIN_TEXT_WIDTH = 6;
function getTextWidth(slide, key) {
  const width = Number(slide.textWidths?.[key]);
  return Number.isFinite(width) && width > 0 ? Math.max(MIN_TEXT_WIDTH, Math.min(100, width)) : null;
}

// null goes back to the standard width
function setTextWidth(slide, key, width) {
  slide.textWidths = { ...(slide.textWidths || {}), [key]: width === null ? null : Math.round(width * 100) / 100 };
}

// The small pieces share a row (beat and number, caption and call to action). A resized one takes no room in its
// row, through a negative margin on its inner side, so it never pushes the other along.
function applyTextWidth(element, key, width) {
  const size = width === null ? "" : `${width}cqw`;
  element.classList.toggle("has-width", width !== null);
  element.style.width = size;
  element.style.marginRight = size && (key === "stage" || key === "caption") ? `-${size}` : "";
  element.style.marginLeft = size && (key === "number" || key === "cta") ? `-${size}` : "";
}

function textTransform(offset) {
  // The card is 4:5, so 1% of its height is 1.25% of its width
  return offset.x || offset.y ? `translate(${offset.x}cqw, ${offset.y * 1.25}cqw)` : "";
}

let activeIndex = 0;
const selectedSlides = new Set();
let selectionAnchor = null;

const fields = {
  stage: document.getElementById("story-stage"),
  number: document.getElementById("slide-number"),
  headline: document.getElementById("headline"),
  body: document.getElementById("body-copy"),
  caption: document.getElementById("caption"),
  cta: document.getElementById("cta-copy"),
  layout: document.getElementById("layout-type"),
  backdrop: document.getElementById("backdrop-treatment"),
  contrast: document.getElementById("text-contrast"),
  hideText: document.getElementById("hide-text"),
  isItalic: document.getElementById("italic-toggle"),
  font: document.getElementById("text-font"),
  frame: document.getElementById("photo-frame"),
  frameColor: document.getElementById("frame-color"),
  borderColor: document.getElementById("border-color")
};

// Fill the font menu, grouped, from FONTS
Object.entries(FONTS).reduce((groups, [key, font]) => {
  if (!groups[font.group]) {
    groups[font.group] = document.createElement("optgroup");
    groups[font.group].label = font.group;
    fields.font.appendChild(groups[font.group]);
  }
  groups[font.group].appendChild(new Option(font.label, key));
  return groups;
}, {});

// THE WATERMARK: a source credit at the bottom of every slide, so a reshared slide still says where it came from.
// Each slide stores the text (missing or empty is none), but it's one setting for the whole carousel. The last choice
// is remembered in this browser for new carousels.
const DEFAULT_WATERMARK = "@akingkind";
const watermarkFields = { on: document.getElementById("watermark-on"), text: document.getElementById("watermark-text") };

function getWatermark(slide) { return typeof slide.watermark === "string" ? slide.watermark.trim() : ""; }

// What the controls say, for slides being added
function currentWatermark() { return watermarkFields.on.checked ? safeText(watermarkFields.text.value) : ""; }

try {
  const saved = JSON.parse(localStorage.getItem("carousel-watermark")) || {};
  watermarkFields.on.checked = saved.on === true;
  watermarkFields.text.value = safeText(saved.text) || DEFAULT_WATERMARK;
} catch { /* unreadable: keep the defaults */ }
slides.forEach((slide) => { slide.watermark = currentWatermark(); });

function safeText(value) { return String(value || "").trim(); }

function clampPosition(value) {
  return Math.max(0, Math.min(100, Number(value)));
}

function getPhotoPosition(slide, second = false) {
  const stored = second ? slide.photoPosition2 : slide.photoPosition;
  const focal = second ? slide.focal2 : slide.focal;
  const legacyY = focal === "top" ? 0 : focal === "bottom" ? 100 : 50;
  const x = Number(stored?.x);
  const y = Number(stored?.y);
  return {
    x: Number.isFinite(x) ? clampPosition(x) : 50,
    y: Number.isFinite(y) ? clampPosition(y) : legacyY
  };
}

function getFocalPreset(position) {
  if (position.x !== 50) return "custom";
  if (position.y === 0) return "top";
  if (position.y === 100) return "bottom";
  return position.y === 50 ? "center" : "custom";
}

function setPhotoPosition(slide, position, second = false) {
  const normalized = { x: clampPosition(position.x), y: clampPosition(position.y) };
  if (second) {
    slide.photoPosition2 = normalized;
    slide.focal2 = getFocalPreset(normalized);
  } else {
    slide.photoPosition = normalized;
    slide.focal = getFocalPreset(normalized);
  }
  return normalized;
}

// ZOOM: 1 shows the photo at its fit (filling or fitting the area); up to 4 times that. The position then picks
// which part shows, as before.
const MAX_ZOOM = 4;
function getPhotoZoom(slide, second = false) {
  const zoom = Number(second ? slide.photoZoom2 : slide.photoZoom);
  return Number.isFinite(zoom) ? Math.max(1, Math.min(MAX_ZOOM, zoom)) : 1;
}

function setPhotoZoom(slide, zoom, second = false) {
  const normalized = Math.round(Math.max(1, Math.min(MAX_ZOOM, zoom)) * 100) / 100;
  if (second) slide.photoZoom2 = normalized;
  else slide.photoZoom = normalized;
  return normalized;
}

// A photo's width / height, needed to size it when zoomed. Loads in the background the first time, then repaints.
const imageAspects = new Map();
function getImageAspect(url) {
  if (!url) return null;
  if (imageAspects.has(url)) return imageAspects.get(url);
  imageAspects.set(url, null);
  const img = new Image();
  img.onload = () => {
    imageAspects.set(url, img.naturalWidth / img.naturalHeight);
    paintCard(slides[activeIndex]);
    renderRail();
    if (review.active) renderReview();
  };
  img.src = url;
  return null;
}

// Whether the photo, at zoom 1, fills the area's height (and overflows its width) rather than its width
function photoFillsHeight(slide, aspect, boxAspect) {
  const wider = aspect > boxAspect;
  return slide.imageFit === "contain" ? !wider : wider;
}

// The CSS background-size for a zoomed photo; "" leaves the fit's own cover / contain
function photoBackgroundSize(slide, second, boxAspect) {
  const zoom = getPhotoZoom(slide, second);
  const aspect = getImageAspect(second ? slide.imageUrl2 : slide.imageUrl);
  if (zoom === 1 || !aspect) return "";
  return photoFillsHeight(slide, aspect, boxAspect) ? `auto ${zoom * 100}%` : `${zoom * 100}% auto`;
}

// The photo's size on screen, in pixels, for dragging and zooming
function photoGeometry(element, slide, second) {
  const box = element.getBoundingClientRect();
  const aspect = getImageAspect(second ? slide.imageUrl2 : slide.imageUrl);
  if (!aspect || !box.width || !box.height) return null;
  const zoom = getPhotoZoom(slide, second);
  const fillHeight = photoFillsHeight(slide, aspect, box.width / box.height);
  const baseW = fillHeight ? box.height * aspect : box.width;
  const baseH = fillHeight ? box.height : box.width / aspect;
  return { box, baseW, baseH, w: baseW * zoom, h: baseH * zoom };
}

// Zooms keeping the point under (clientX, clientY), or the middle, where it is
function zoomPhoto(element, second, zoom, clientX, clientY) {
  const slide = slides[activeIndex];
  const before = photoGeometry(element, slide, second);
  const newZoom = setPhotoZoom(slide, zoom, second);
  if (before) {
    const position = getPhotoPosition(slide, second);
    const axis = (box, oldSize, newSize, percent, at) => {
      const offset = (box - oldSize) * percent / 100;
      const newOffset = at - (at - offset) / oldSize * newSize;
      return Math.abs(box - newSize) < 0.5 ? percent : newOffset / (box - newSize) * 100;
    };
    const x = clientX === undefined ? before.box.width / 2 : clientX - before.box.left;
    const y = clientY === undefined ? before.box.height / 2 : clientY - before.box.top;
    setPhotoPosition(slide, {
      x: axis(before.box.width, before.w, before.baseW * newZoom, position.x, x),
      y: axis(before.box.height, before.h, before.baseH * newZoom, position.y, y)
    }, second);
  }
  paintCard(slide);
  syncPhotoFields(slide);
}

// The zoom controls follow the photo after a drag or zoom in the preview
function syncPhotoFields(slide) {
  const whole = document.getElementById("photo-whole");
  whole.setAttribute("aria-pressed", String(slide.imageFit === "contain"));
  whole.classList.toggle("is-on", slide.imageFit === "contain");
  [["", false], ["-2", true]].forEach(([suffix, second]) => {
    const percent = Math.round(getPhotoZoom(slide, second) * 100);
    document.getElementById("photo-zoom" + suffix).value = percent;
    document.getElementById("photo-zoom-value" + suffix).textContent = percent + "%";
  });
}

let railTimer = null;
function renderRailSoon() {
  clearTimeout(railTimer);
  railTimer = setTimeout(renderRail, 250);
}

function normalizeNumbers() {
  slides.forEach((slide, index) => {
    if (slide.number === undefined || /^\d{1,2}\s*\/\s*\d{1,2}$/.test(slide.number)) {
      slide.number = String(index + 1).padStart(2, "0") + " / " + String(slides.length).padStart(2, "0");
    }
  });
}

// Status messages show under the editor and, because the buttons that report back are often far from there,
// in a toast at the bottom of the window. Messages ending in "…" are progress and stay until the next one.
let toastTimer = null;
function setMessage(message) {
  document.getElementById("editor-message").textContent = message;
  const toast = document.getElementById("toast");
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle("is-visible", !!message);
  toast.classList.toggle("is-error", /^(error|couldn't|download failed)/i.test(message));
  if (message && !message.endsWith("…")) toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 6000);
}

function updatePhotoControls(slide) {
  const isStacked = slide.layout === "stacked";
  // Photos, fit, focal point and frame do nothing on a text-only slide
  const textOnly = slide.layout === "text-only";
  ["photo-upload-row", "photo-frame-wrapper"].forEach((id) => { document.getElementById(id).style.display = textOnly ? "none" : ""; });
  updateWallpaperSwatches(slide);
  document.getElementById("upload-1-container").style.gridColumn = isStacked ? "" : "1 / -1";
  document.getElementById("upload-2-container").style.display = isStacked ? "" : "none";
  document.getElementById("focal-2-wrapper").style.display = isStacked ? "block" : "none";
  document.getElementById("image-upload-text").textContent = slide.imageUrl ? "🔄 Replace photo" : "🖼 Add photo";
  document.getElementById("image-upload-text-2").textContent = slide.imageUrl2 ? "🔄 Replace photo 2" : "🖼 Add photo 2";
  document.getElementById("photo-label-1").textContent = isStacked ? "Photo 1 (top)" : "Photo on this slide";
  document.getElementById("zoom-label-1").textContent = isStacked ? "Zoom 1 (top)" : "Zoom";
  document.getElementById("zoom-1-wrapper").style.display = textOnly ? "none" : "";
  document.getElementById("image-name").textContent = slide.imageName || "";
  document.getElementById("image-name-2").textContent = slide.imageName2 || "";
  [["image-ai-warning", slide.imageUrl && slide.aiFlags], ["image-ai-warning-2", slide.imageUrl2 && slide.aiFlags2]].forEach(([id, flags]) => {
    const warning = document.getElementById(id);
    const reasons = flags || [];
    warning.classList.toggle("hidden", reasons.length === 0);
    warning.textContent = reasons.length ? "⚠ Metadata says generative AI was used: " + reasons.join(", ") : "";
  });
}

function fillEditor() {
  const slide = slides[activeIndex];
  fields.stage.value = slide.stage || "";
  fields.number.value = slide.number || ""; 
  fields.headline.value = slide.headline || "";
  fields.body.value = slide.body || "";
  fields.caption.value = slide.caption || "";
  fields.cta.value = slide.cta || "";
  syncPhotoFields(slide);
  fields.layout.value = slide.layout || "text-first";
  fields.backdrop.value = slide.backdrop || "none";
  fields.contrast.value = slide.contrast || "standard";
  fields.hideText.checked = !!slide.hideText;
  fields.isItalic.checked = !!slide.isItalic;
  fields.font.value = FONTS[slide.font] ? slide.font : "playfair";
  fields.frame.value = getFrameColor(slide) ? slide.frame : "none";
  if (/^#[0-9a-f]{6}$/i.test(slide.frameColor)) fields.frameColor.value = slide.frameColor;
  fields.frameColor.classList.toggle("hidden", fields.frame.value !== "custom");
  // "None" is stored as hideBorder, keeping the colour for when the border comes back
  fields.borderColor.value = slide.hideBorder ? "none" : BORDER_COLORS[slide.borderColor] ? slide.borderColor : "gold";
  
  if (document.activeElement !== watermarkFields.text) { // never rewrite it mid-word
    watermarkFields.on.checked = !!getWatermark(slide);
    if (getWatermark(slide)) watermarkFields.text.value = getWatermark(slide);
  }
  
  updatePhotoControls(slide);
  
  document.getElementById("image-upload").value = ""; 
  document.getElementById("image-upload-2").value = ""; 
}

function paintCard(slide, card = document.getElementById("carousel-card")) {
  // A photo being looked at from the Photo bucket shows on the open slide's preview without changing the slide
  const looking = typeof bucketPreview !== "undefined" && bucketPreview;
  if (looking && card.id === "carousel-card" && slide === slides[activeIndex]) {
    slide = { ...slide, imageUrl: looking.url, photoZoom: 1, photoPosition: { x: 50, y: 50 }, focal: "center", layout: slide.layout === "text-only" ? "photo-first" : slide.layout };
  }
  const photo = card.querySelector(".photo-surface");
  const photo2 = card.querySelector(".photo-surface-2");
  const content = card.querySelector(".card-content");
  
  card.className = "carousel-card layout-" + slide.layout;
  content.className = "card-content overlay-" + slide.backdrop + " contrast-" + slide.contrast;
  
  if (slide.hideBorder) card.classList.add("no-border");
  if (slide.hideText) content.classList.add("hide-text");
  if (slide.isItalic) {
    card.classList.add("is-italicized");
  } else {
    card.classList.remove("is-italicized");
  }
  
  const font = getFont(slide);
  card.style.setProperty("--text-font", font.family);
  card.style.setProperty("--head-weight", font.head);
  card.style.setProperty("--body-weight", font.body);
  card.style.setProperty("--font-scale", font.scale);
  card.style.setProperty("--head-line", font.headLine);
  card.style.setProperty("--head-tracking", font.headTracking + "em");
  card.style.setProperty("--body-line", font.bodyLine);
  card.style.setProperty("--body-tracking", font.bodyTracking + "em");
  card.style.setProperty("--border-color", BORDER_COLORS[slide.borderColor] || BORDER_COLORS.gold);
  const wallpaperKey = getWallpaperKey(slide);
  card.style.setProperty("--frame-bg", wallpaperKey ? `url(${getWallpaperArt(wallpaperKey).url}) center / cover no-repeat` : getFrameColor(slide) || "var(--paper)");

  const rects = getPhotoRects(slide);
  [photo, photo2].forEach((surface, i) => {
    const rect = rects[i] || rects[0];
    Object.assign(surface.style, { top: rect.y * 100 + "%", left: rect.x * 100 + "%", width: rect.w * 100 + "%", height: rect.h * 100 + "%", right: "auto", bottom: "auto" });
  });

  photo.className = "photo-surface fit-" + slide.imageFit;
  const photoPosition = getPhotoPosition(slide);
  photo.style.cursor = slide.imageUrl ? "grab" : "default";
  if (slide.imageUrl) {
    photo.style.backgroundImage = `url(${slide.imageUrl})`;
    photo.style.backgroundPosition = `${photoPosition.x}% ${photoPosition.y}%`;
    photo.style.backgroundSize = photoBackgroundSize(slide, false, rects[0].w * 0.8 / rects[0].h);
  } else {
    photo.style.backgroundSize = "";
    photo.style.backgroundImage = "linear-gradient(180deg, rgba(5,24,36,0.10), rgba(5,24,36,0.58))";
  }

  photo2.className = "photo-surface-2 fit-" + slide.imageFit;
  const photoPosition2 = getPhotoPosition(slide, true);
  photo2.style.cursor = slide.imageUrl2 ? "grab" : "default";
  if (slide.imageUrl2) {
    photo2.style.backgroundImage = `url(${slide.imageUrl2})`;
    photo2.style.backgroundPosition = `${photoPosition2.x}% ${photoPosition2.y}%`;
    const rect2 = rects[1] || rects[0];
    photo2.style.backgroundSize = photoBackgroundSize(slide, true, rect2.w * 0.8 / rect2.h);
  } else {
    photo2.style.backgroundSize = "";
    photo2.style.backgroundImage = "linear-gradient(180deg, rgba(30,136,133,0.10), rgba(30,136,133,0.4))";
  }

  TEXT_KEYS.forEach((key) => { content.querySelector(`[data-text-key="${key}"]`).textContent = slide[key] || ""; });

  TEXT_KEYS.forEach((key) => {
    const element = content.querySelector(`[data-text-key="${key}"]`);
    element.style.transform = textTransform(getTextOffset(slide, key));
    applyTextWidth(element, key, getTextWidth(slide, key));
    element.title = element.textContent ? "Drag to move. Side grips change the box's width, the round handle the text size. Double-click to put it back." : "";
  });
  fitText(slide, card);
  const watermark = card.querySelector(".card-watermark");
  watermark.textContent = getWatermark(slide);
  watermark.hidden = !watermark.textContent;
  if (card.id === "carousel-card") placeTextHandle();
}

// The biggest scale from MIN_TEXT_SCALE to max that passes the test, left set on the element
function largestScale(element, max, passes) {
  const set = (scale) => element.style.setProperty("--piece-scale", scale);
  let low = MIN_TEXT_SCALE;
  let high = max;
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2;
    set(middle);
    if (passes()) low = middle;
    else high = middle;
  }
  set(low);
  return low;
}

// Sizes every text piece, shrinking the headline and body when they'd run off the slide, so long text always fits
function fitText(slide, card) {
  const content = card.querySelector(".card-content");
  const piece = (key) => content.querySelector(`[data-text-key="${key}"]`);
  TEXT_KEYS.forEach((key) => piece(key).style.setProperty("--piece-scale", getTextScale(slide, key)));
  if (slide.hideText || !content.clientHeight) return; // nothing showing to measure

  const [column, footer] = content.children;
  const padding = getComputedStyle(content);
  const room = content.clientHeight - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom);
  const fit = (key) => {
    const element = piece(key);
    const scale = getTextScale(slide, key);
    if (!element.textContent) return;
    // Enlarged text stops growing when its longest word is as wide as the slide, rather than breaking the word
    const passes = () => column.offsetHeight + footer.offsetHeight <= room + 1
      && (parseFloat(element.style.getPropertyValue("--piece-scale")) <= 1 || element.scrollWidth <= element.clientWidth + 1);
    element.style.overflowWrap = "normal";
    if (!passes()) largestScale(element, scale, passes);
    element.style.overflowWrap = "";
  };
  const body = piece("body");
  body.style.display = "none"; // the headline gets its size first, and the body has the room that's left
  fit("headline");
  body.style.display = "";
  fit("body");
}

// Fonts arrive after the first paint and change how much fits
document.fonts.addEventListener("loadingdone", () => {
  if (review.active) renderReview();
  else paintCard(slides[activeIndex]);
});

// THE STRETCH HANDLE: a round grip on the edge of the text piece last clicked, or whose field is being typed in.
// Dragging it makes the text bigger or smaller, up to filling the slide.
let handleKey = null;
const textHandle = document.createElement("div");
textHandle.className = "text-handle";
textHandle.title = "Drag to make this text bigger or smaller";
textHandle.hidden = true;
document.getElementById("carousel-card").appendChild(textHandle);

// The side grips make the box wider or narrower. The words keep their size and wrap to the new width.
const sideGrips = ["left", "right"].map((side) => {
  const grip = document.createElement("div");
  grip.className = `text-handle text-grip is-${side}`;
  grip.title = "Drag to make this text box wider or narrower";
  grip.hidden = true;
  document.getElementById("carousel-card").appendChild(grip);
  let drag = null;
  grip.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const bounds = cardPiece(handleKey).getBoundingClientRect();
    drag = { pointerId: event.pointerId, key: handleKey, x: event.clientX, left: bounds.left, right: bounds.right, width: bounds.width };
    grip.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });
  grip.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const slide = slides[activeIndex];
    const element = cardPiece(drag.key);
    const card = document.getElementById("carousel-card").getBoundingClientRect();
    const width = drag.width + (event.clientX - drag.x) * (side === "right" ? 1 : -1);
    setTextWidth(slide, drag.key, Math.max(MIN_TEXT_WIDTH, Math.min(100, width / card.width * 100)));
    paintCard(slide);
    // The side not being dragged stays where it was
    const bounds = element.getBoundingClientRect();
    const shift = side === "right" ? drag.left - bounds.left : drag.right - bounds.right;
    const offset = getTextOffset(slide, drag.key);
    setTextOffset(slide, drag.key, { x: offset.x + shift / card.width * 100, y: offset.y });
    element.style.transform = textTransform(getTextOffset(slide, drag.key));
    placeTextHandle();
  });
  const finish = (event) => { if (drag && event.pointerId === drag.pointerId) drag = null; };
  grip.addEventListener("pointerup", finish);
  grip.addEventListener("pointercancel", finish);
  return grip;
});

const cardPiece = (key) => document.querySelector(`#carousel-card [data-text-key="${key}"]`);
// The caption and call to action sit on the bottom of the slide and grow upwards, so their grip is on top
const growsUp = (key) => key === "caption" || key === "cta";

function placeTextHandle() {
  const slide = slides[activeIndex];
  textHandle.hidden = !handleKey || !slide[handleKey] || !!slide.hideText;
  sideGrips.forEach((grip) => { grip.hidden = textHandle.hidden; });
  TEXT_KEYS.forEach((key) => cardPiece(key).classList.toggle("is-open", !textHandle.hidden && key === handleKey));
  if (textHandle.hidden) return;
  const card = document.getElementById("carousel-card").getBoundingClientRect();
  const bounds = cardPiece(handleKey).getBoundingClientRect();
  const inside = (value, size) => Math.max(14, Math.min(size - 14, value));
  textHandle.style.left = inside((bounds.left + bounds.right) / 2 - card.left, card.width) + "px";
  // Just outside the box, so small pieces can still be taken hold of
  textHandle.style.top = inside((growsUp(handleKey) ? bounds.top - 14 : bounds.bottom + 14) - card.top, card.height) + "px";
  textHandle.classList.toggle("is-above", growsUp(handleKey));
  sideGrips.forEach((grip, i) => {
    grip.style.left = inside((i ? bounds.right + 11 : bounds.left - 11) - card.left, card.width) + "px";
    grip.style.top = inside((bounds.top + bounds.bottom) / 2 - card.top, card.height) + "px";
  });
}

function showTextHandle(key) {
  handleKey = key;
  placeTextHandle();
}

(() => {
  let drag = null;
  textHandle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const slide = slides[activeIndex];
    // On a text-only slide the headline and body are centred and grow both ways, so the edge moves half as fast
    const centred = slide.layout === "text-only" && (handleKey === "headline" || handleKey === "body");
    drag = { pointerId: event.pointerId, key: handleKey, y: event.clientY, height: cardPiece(handleKey).offsetHeight, rate: (centred ? 2 : 1) * (growsUp(handleKey) ? -1 : 1) };
    textHandle.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });
  textHandle.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const slide = slides[activeIndex];
    const element = cardPiece(drag.key);
    const height = Math.max(4, drag.height + (event.clientY - drag.y) * drag.rate);
    setTextScale(slide, drag.key, largestScale(element, MAX_TEXT_SCALE, () => element.offsetHeight <= height));
    paintCard(slide);
    // Keep the size that fitted, so dragging back responds at once
    setTextScale(slide, drag.key, parseFloat(element.style.getPropertyValue("--piece-scale")));
  });
  const finish = (event) => { if (drag && event.pointerId === drag.pointerId) drag = null; };
  textHandle.addEventListener("pointerup", finish);
  textHandle.addEventListener("pointercancel", finish);
})();

// Drag any text piece anywhere on the card, over an edge too. Enough stays on the card to take hold of again.
// Double-clicking puts it back at its standard place and size.
function enableTextDragging(element) {
  const key = element.dataset.textKey;
  let drag = null;
  element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !element.textContent) return;
    const card = document.getElementById("carousel-card").getBoundingClientRect();
    // The words themselves: the box around a short headline is nearly as wide as the card
    const words = document.createRange();
    words.selectNodeContents(element);
    const bounds = words.getBoundingClientRect();
    const keepX = Math.min(bounds.width, card.width * 0.12);
    const keepY = Math.min(bounds.height, card.height * 0.06);
    showTextHandle(key);
    drag = {
      pointerId: event.pointerId, x: event.clientX, y: event.clientY, card,
      offset: getTextOffset(slides[activeIndex], key),
      minX: card.left + keepX - bounds.right, maxX: card.right - keepX - bounds.left,
      minY: card.top + keepY - bounds.bottom, maxY: card.bottom - keepY - bounds.top
    };
    element.setPointerCapture(event.pointerId);
    element.classList.add("is-dragging");
    event.preventDefault();
    event.stopPropagation();
  });
  element.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const limit = (value, min, max) => Math.max(min, Math.min(max, value));
    const dx = limit(event.clientX - drag.x, drag.minX, drag.maxX);
    const dy = limit(event.clientY - drag.y, drag.minY, drag.maxY);
    const slide = slides[activeIndex];
    setTextOffset(slide, key, { x: drag.offset.x + dx / drag.card.width * 100, y: drag.offset.y + dy / drag.card.height * 100 });
    element.style.transform = textTransform(getTextOffset(slide, key));
    placeTextHandle();
  });
  const finishDrag = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag = null;
    element.classList.remove("is-dragging");
  };
  element.addEventListener("pointerup", finishDrag);
  element.addEventListener("pointercancel", finishDrag);
  element.addEventListener("dblclick", () => {
    const slide = slides[activeIndex];
    setTextOffset(slide, key, { x: 0, y: 0 });
    setTextScale(slide, key, 1);
    setTextWidth(slide, key, null);
    paintCard(slide);
  });
}

document.querySelectorAll("#carousel-card .text-drag").forEach(enableTextDragging);

document.getElementById("reset-text-positions").addEventListener("click", () => {
  slides[activeIndex].textOffsets = {};
  slides[activeIndex].textScales = {};
  slides[activeIndex].textWidths = {};
  paintCard(slides[activeIndex]);
  setMessage("Text is back to its standard positions and sizes on this slide.");
});

// Typing in a field puts the handle on that piece; pressing on the photo takes it away
// (Not on focus: coming back to the window refocuses the last field, which would move the handles mid-press)
TEXT_KEYS.forEach((key) => ["click", "input"].forEach((type) => fields[key].addEventListener(type, () => {
  if (fields[key].value) showTextHandle(key); // an empty field has nothing to resize
})));
document.getElementById("carousel-card").addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".text-handle") && !event.target.closest(".text-drag")) showTextHandle(null);
});

// Asks for the biggest size there is; fitText() brings it down to what fits, now and as the text changes
document.getElementById("fill-body").addEventListener("click", () => {
  const slide = slides[activeIndex];
  if (!slide.body) return setMessage("Type some body text first.");
  setTextOffset(slide, "body", { x: 0, y: 0 });
  setTextScale(slide, "body", MAX_TEXT_SCALE);
  setTextWidth(slide, "body", null);
  handleKey = "body";
  paintCard(slide);
  setMessage("Body text fills the space on this slide, and resizes as you type.");
});

// Drag the photo to move it; pinch (two fingers), or Ctrl/⌘ + scroll, to zoom; double-click to zoom back out
function enablePhotoDragging(element, second = false) {
  const hasPhoto = () => !!(second ? slides[activeIndex].imageUrl2 : slides[activeIndex].imageUrl);
  const pointers = new Map();
  let drag = null;
  let pinch = null;
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };
  element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !hasPhoto()) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    element.setPointerCapture(event.pointerId);
    event.preventDefault();
    const slide = slides[activeIndex];
    if (pointers.size === 2) {
      drag = null;
      pinch = { distance: distance(), zoom: getPhotoZoom(slide, second) };
    } else if (pointers.size === 1) {
      // The photo's size, measured once: it doesn't change while dragging
      drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, position: getPhotoPosition(slide, second), geometry: photoGeometry(element, slide, second) };
      element.style.cursor = "grabbing";
    }
  });
  element.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      zoomPhoto(element, second, pinch.zoom * distance() / pinch.distance, (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    if (!drag || event.pointerId !== drag.pointerId) return;
    const slide = slides[activeIndex];
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const g = drag.geometry;
    // Moves the photo with the pointer: the position runs 0-100 across the part of the photo that can show
    const move = (percent, delta, box, size) => Math.abs(box - size) >= 1 ? percent + delta / (box - size) * 100 : percent;
    setPhotoPosition(slide, g ? {
      x: move(drag.position.x, dx, g.box.width, g.w),
      y: move(drag.position.y, dy, g.box.height, g.h)
    } : {
      x: drag.position.x - dx / element.clientWidth * 100,
      y: drag.position.y - dy / element.clientHeight * 100
    }, second);
    syncPhotoFields(slide);
    paintCard(slide);
  });
  const finishDrag = (event) => {
    if (!pointers.delete(event.pointerId)) return;
    // Lifting one finger of a pinch doesn't turn into a drag, which would make the photo jump
    if (pointers.size < 2) pinch = null;
    drag = null;
    if (pointers.size === 0) {
      element.style.cursor = hasPhoto() ? "grab" : "default";
      renderRail();
    }
  };
  element.addEventListener("pointerup", finishDrag);
  element.addEventListener("pointercancel", finishDrag);
  // Trackpad pinches arrive as wheel events with Ctrl held
  element.addEventListener("wheel", (event) => {
    if (!(event.ctrlKey || event.metaKey) || !hasPhoto()) return;
    event.preventDefault();
    const delta = Math.max(-20, Math.min(20, event.deltaY * (event.deltaMode === 1 ? 20 : 1)));
    zoomPhoto(element, second, getPhotoZoom(slides[activeIndex], second) * Math.exp(-delta * 0.01), event.clientX, event.clientY);
    renderRailSoon();
  }, { passive: false });
  element.addEventListener("dblclick", () => {
    if (!hasPhoto()) return;
    zoomPhoto(element, second, 1);
    renderRail();
  });
}

enablePhotoDragging(document.getElementById("photo-surface"));
enablePhotoDragging(document.getElementById("photo-surface-2"), true);

[["", false, "photo-surface"], ["-2", true, "photo-surface-2"]].forEach(([suffix, second, surfaceId]) => {
  const surface = document.getElementById(surfaceId);
  const slider = document.getElementById("photo-zoom" + suffix);
  slider.addEventListener("input", () => zoomPhoto(surface, second, slider.value / 100));
  slider.addEventListener("change", renderRail);
  document.getElementById("photo-zoom-reset" + suffix).addEventListener("click", () => {
    zoomPhoto(surface, second, 1);
    renderRail();
  });
});

// Whole photo: the photo shrinks to fit inside its area, uncropped, with paper around it. Pressing it again
// fills the area again. (Saved as imageFit "contain" / "cover".)
document.getElementById("photo-whole").addEventListener("click", () => {
  const slide = slides[activeIndex];
  slide.imageFit = slide.imageFit === "contain" ? "cover" : "contain";
  setPhotoZoom(slide, 1);
  setPhotoZoom(slide, 1, true);
  setPhotoPosition(slide, { x: 50, y: 50 });
  setPhotoPosition(slide, { x: 50, y: 50 }, true);
  syncPhotoFields(slide);
  paintCard(slide);
  renderRail();
});

const COPY_SUFFIX = /(\s*[-_]?\s*copy(\s*\d+)?|\s*\(\d+\))+$/;

// Groups slides whose photo file names match, ignoring case, extension, and copy markers like "IMG_1 (1)" or "IMG_1 - Copy".
// A bare "(1)" only counts when the unnumbered name is also present, so a batch-renamed "photo (1)", "photo (2)" is not flagged.
function findDuplicatePhotos() {
  const photos = [];
  slides.forEach((slide, index) => {
    if (slide.layout === "text-only") return; // its photo is kept but not shown or exported
    [slide.imageUrl && slide.imageName, slide.imageUrl2 && slide.imageName2].forEach((name, n) => {
      if (name) photos.push({ name, index, first: n === 0, base: name.toLowerCase().replace(/\.[^.]+$/, "") });
    });
  });
  const bases = new Set(photos.map((photo) => photo.base));
  const groups = new Map();
  photos.forEach((photo) => {
    // Photo 1 from a shoot set is known by its Nextcloud file, as every set may have an IMG_1.jpg
    const source = photo.first && slides[photo.index].photoSource;
    if (source) {
      const key = "set-photo:" + source.fileId;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(photo);
      return;
    }
    const stripped = photo.base.replace(COPY_SUFFIX, "");
    const isNamedCopy = /copy(\s*\d+)?(\s*\(\d+\))?$/.test(photo.base);
    const key = isNamedCopy || bases.has(stripped) ? stripped : photo.base;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(photo);
  });
  return [...groups.values()].filter((group) => group.length > 1);
}

// The slides to delete from each group of matching photos. Each group keeps one slide: the first whose photo has
// the original name (IMG_1 rather than IMG_1 (1) or IMG_1 - Copy), or else the first. A slide kept for any photo
// is never deleted, so at least one slide always remains.
function duplicateSlidesToDelete(duplicates) {
  const keep = new Set(duplicates.map((group) => {
    const originals = group.filter((photo) => photo.base.replace(COPY_SUFFIX, "") === photo.base);
    return Math.min(...(originals.length ? originals : group).map((photo) => photo.index));
  }));
  const remove = new Set();
  duplicates.forEach((group) => group.forEach((photo) => { if (!keep.has(photo.index)) remove.add(photo.index); }));
  return [...remove].sort((a, b) => a - b);
}

function renderDuplicateNotice(duplicates) {
  const notice = document.getElementById("duplicate-notice");
  notice.classList.toggle("hidden", duplicates.length === 0);
  document.getElementById("delete-duplicates").hidden = duplicateSlidesToDelete(duplicates).length === 0;
  document.getElementById("duplicate-text").textContent = duplicates.length === 0 ? "" : "Possible duplicates: " + duplicates.map((group) => {
    const slideNumbers = [...new Set(group.map((photo) => photo.index + 1))].join(", ");
    const names = [...new Set(group.map((photo) => photo.name))].join(" / ");
    return `${names} (slides ${slideNumbers})`;
  }).join("; ");
}

function renderAiNotice() {
  const notice = document.getElementById("ai-notice");
  const flagged = slides.map((slide, index) => ({ index, reasons: aiReasonsFor(slide) })).filter((entry) => entry.reasons.length);
  notice.classList.toggle("hidden", flagged.length === 0);
  notice.textContent = flagged.length === 0 ? "" : "⚠ Generative AI in photo metadata: " +
    flagged.map((entry) => `slide ${entry.index + 1} (${[...new Set(entry.reasons)].join(", ")})`).join("; ") +
    ". This only reads metadata, so photos without these markers may still be AI.";
}

let railActiveShown = null;
function renderRail() {
  if (typeof markBucket === "function") markBucket();
  const rail = document.getElementById("thumbnail-rail");
  // On phones the rail scrolls sideways; rebuilding it would jump back to the start
  const railScroll = rail.scrollLeft;
  rail.innerHTML = "";

  const duplicates = findDuplicatePhotos();
  renderDuplicateNotice(duplicates);
  renderAiNotice();

  slides.forEach((slide, index) => {
    // A div rather than a button, because Firefox will not drag buttons
    const item = document.createElement("div");
    item.setAttribute("role", "button");
    item.tabIndex = 0;
    item.className = "thumb-item" + (index === activeIndex ? " is-active" : "") + (selectedSlides.has(slide) ? " is-selected" : "");
    item.dataset.index = index;
    item.draggable = true; 
    
    const thumbPosition = getPhotoPosition(slide);
    const thumbWallpaper = getWallpaperKey(slide);
    let bgStyle = thumbWallpaper ? `background-image: url(${getWallpaperThumb(thumbWallpaper)});` : slide.imageUrl ? `background-image: url(${slide.imageUrl}); background-position: ${thumbPosition.x}% ${thumbPosition.y}%;${photoBackgroundSize(slide, false, 0.8) ? ` background-size: ${photoBackgroundSize(slide, false, 0.8)};` : ""}` : `background: #0c3150;`;
    const thumbText = slide.headline || slide.stage || (slide.layout === "text-only" && (slide.body || "").trim().slice(0, 60)) || "Slide " + (index + 1);
    
    item.innerHTML = `<span class="thumb-photo fit-${thumbWallpaper ? "cover" : slide.imageFit}" style="${bgStyle}"></span>
                      <span class="thumb-copy">
                        <span class="thumb-title" style="font-family: ${getFont(slide).family.replace(/"/g, "'")};"></span>
                      </span>`;
    item.querySelector(".thumb-title").textContent = thumbText;
    // The photo's file name, always shown, so slides can be told apart at a glance. Text-only slides show none.
    const fileNames = thumbWallpaper ? [] : [slide.imageUrl && slide.imageName, slide.layout === "stacked" && slide.imageUrl2 && slide.imageName2].filter(Boolean);
    if (fileNames.length) {
      const file = document.createElement("span");
      file.className = "thumb-file";
      file.textContent = fileNames.join(" + ");
      item.querySelector(".thumb-copy").append(file);
      item.title = fileNames.join("\n");
    }

    const duplicateNames = duplicates.flat().filter((photo) => photo.index === index).map((photo) => photo.name);
    if (duplicateNames.length > 0) {
      item.classList.add("is-duplicate");
      item.title = (item.title ? item.title + "\n" : "") + "Possible duplicate: " + duplicateNames.join(", ");
      item.insertAdjacentHTML("beforeend", `<span class="thumb-duplicate">Duplicate</span>`);
    }

    const aiReasons = aiReasonsFor(slide);
    if (aiReasons.length > 0) {
      item.classList.add("is-ai");
      item.title = (item.title ? item.title + "\n" : "") + "Metadata says generative AI was used: " + [...new Set(aiReasons)].join(", ");
      item.insertAdjacentHTML("beforeend", `<span class="thumb-ai${duplicateNames.length > 0 ? " below-duplicate" : ""}">AI</span>`);
    }

    const check = document.createElement("input");
    check.type = "checkbox";
    check.className = "thumb-check";
    check.checked = selectedSlides.has(slide);
    check.setAttribute("aria-label", "Select slide " + (index + 1));
    check.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleSlideSelection(slide);
      selectionAnchor = slide;
      renderRail();
    });
    item.appendChild(check);

    item.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey) {
        // The open slide joins the selection on the first Ctrl-click, as in a file manager
        if (selectedSlides.size === 0) selectedSlides.add(slides[activeIndex]);
        if (index !== activeIndex) toggleSlideSelection(slide);
        selectionAnchor = slide;
        renderRail();
      } else if (e.shiftKey) {
        const anchorIndex = slides.includes(selectionAnchor) ? slides.indexOf(selectionAnchor) : activeIndex;
        const [start, end] = [Math.min(anchorIndex, index), Math.max(anchorIndex, index)];
        slides.slice(start, end + 1).forEach((rangeSlide) => selectedSlides.add(rangeSlide));
        renderRail();
      } else {
        selectedSlides.clear();
        selectionAnchor = slide;
        activeIndex = index;
        updateInterface();
      }
    });

    item.addEventListener("keydown", (e) => {
      if (e.target !== item) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        item.click();
      }
    });

    item.addEventListener("dragstart", (e) => {
      e.dataTransfer.effectAllowed = "move";
      // A custom type, so dropping a thumb on a text field does not type its index there
      e.dataTransfer.setData("application/x-carousel-slide", index);
      railDrag = { fromIndex: index, insertIndex: null };
      rail.appendChild(dropLine);
      dropLine.style.display = "none";
      setTimeout(() => item.classList.add("is-dragging"), 0);
    });
    item.addEventListener("dragend", () => {
      item.classList.remove("is-dragging");
      endRailDrag();
    });

    rail.appendChild(item);
  });
  // Shown only on phones, where the rail is the bar along the bottom and the slide buttons are out of reach
  const addTile = document.createElement("button");
  addTile.type = "button";
  addTile.className = "rail-add-tile";
  addTile.title = "Add photo slides after the open one";
  addTile.innerHTML = `<span aria-hidden="true">＋</span>Photos`;
  addTile.addEventListener("click", () => document.getElementById("new-slide-photo").click());
  rail.appendChild(addTile);

  rail.scrollLeft = railScroll;
  // Moving to another slide brings its thumb to the middle of the bar; other changes leave the bar where it is
  if (railActiveShown !== slides[activeIndex]) {
    railActiveShown = slides[activeIndex];
    const thumb = rail.querySelector(".thumb-item.is-active");
    if (thumb && rail.scrollWidth > rail.clientWidth) {
      rail.scrollTo({ left: thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2, behavior: railScroll ? "smooth" : "auto" });
    }
  }

  document.getElementById("rail-count").textContent = slides.length + " slides";
  renderSelectionBar();
}

function toggleSlideSelection(slide) {
  if (selectedSlides.has(slide)) selectedSlides.delete(slide);
  else selectedSlides.add(slide);
}

function renderSelectionBar() {
  // Selected slides are tracked by object so the selection survives reordering; drop any since deleted
  selectedSlides.forEach((slide) => { if (!slides.includes(slide)) selectedSlides.delete(slide); });
  const count = selectedSlides.size;
  document.getElementById("selection-bar").classList.toggle("hidden", count === 0);
  document.getElementById("selection-count").textContent = count + (count === 1 ? " slide selected" : " slides selected");
}

// Slide reordering: the whole "Slide sequence" section accepts the drop, and the line shows where the slide will land
const railElement = document.getElementById("thumbnail-rail");
const railDropZone = railElement.parentElement;
const dropLine = document.createElement("div");
dropLine.className = "drop-line";
let railDrag = null;

function endRailDrag() {
  railDrag = null;
  dropLine.remove();
}

// Finds the slot nearest the pointer. Uses offset metrics, which ignore the hover and dragging transforms.
function findInsertionPoint(clientX, clientY) {
  const bounds = railElement.getBoundingClientRect();
  const x = clientX - bounds.left + railElement.scrollLeft;
  const y = clientY - bounds.top;
  const thumbs = [...railElement.querySelectorAll(".thumb-item")];
  const verticalDistance = (thumb) => Math.max(thumb.offsetTop - y, y - (thumb.offsetTop + thumb.offsetHeight), 0);
  const nearest = thumbs.reduce((best, thumb) => verticalDistance(thumb) < verticalDistance(best) ? thumb : best);
  const row = thumbs.filter((thumb) => thumb.offsetTop === nearest.offsetTop);
  const next = row.find((thumb) => x < thumb.offsetLeft + thumb.offsetWidth / 2);
  const last = row[row.length - 1];
  return {
    index: next ? Number(next.dataset.index) : Number(last.dataset.index) + 1,
    left: next ? next.offsetLeft - 8 : last.offsetLeft + last.offsetWidth + 4,
    top: nearest.offsetTop,
    height: nearest.offsetHeight
  };
}

function handleRailDragOver(e) {
  if (!railDrag) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  const point = findInsertionPoint(e.clientX, e.clientY);
  // The slots either side of the dragged slide would not move it, so no line is shown there
  const wouldMove = point.index !== railDrag.fromIndex && point.index !== railDrag.fromIndex + 1;
  railDrag.insertIndex = wouldMove ? point.index : null;
  dropLine.style.display = wouldMove ? "" : "none";
  dropLine.style.left = point.left + "px";
  dropLine.style.top = point.top + "px";
  dropLine.style.height = point.height + "px";
}

railDropZone.addEventListener("dragenter", handleRailDragOver);
railDropZone.addEventListener("dragover", handleRailDragOver);
railDropZone.addEventListener("dragleave", (e) => {
  if (!railDrag || railDropZone.contains(e.relatedTarget)) return;
  railDrag.insertIndex = null;
  dropLine.style.display = "none";
});
railDropZone.addEventListener("drop", (e) => {
  if (!railDrag) return;
  e.preventDefault();
  const { fromIndex, insertIndex } = railDrag;
  endRailDrag();
  if (insertIndex === null) return;

  const toIndex = insertIndex > fromIndex ? insertIndex - 1 : insertIndex;
  const [movedSlide] = slides.splice(fromIndex, 1);
  slides.splice(toIndex, 0, movedSlide);
  if (activeIndex === fromIndex) { activeIndex = toIndex; }
  else if (activeIndex > fromIndex && activeIndex <= toIndex) { activeIndex--; }
  else if (activeIndex < fromIndex && activeIndex >= toIndex) { activeIndex++; }
  updateInterface();
  railElement.querySelector(`[data-index="${toIndex}"]`).classList.add("just-moved");
  setMessage(`Moved slide to position ${toIndex + 1}`);
});

// The text fields follow the open slide. The roomier layout needs every slide's text hidden, so the thumbs do not jump between columns while moving through slides with mixed settings.
function applyTextLayout() {
  const textHidden = !!slides[activeIndex].hideText;
  document.getElementById("story-structure-panel").hidden = textHidden;
  document.getElementById("words-panel").hidden = textHidden;

  const allTextHidden = slides.every((slide) => slide.hideText);
  document.querySelector(".workspace-grid").classList.toggle("text-collapsed", allTextHidden);
  const railColumn = document.getElementById(allTextHidden ? "rail-slot-editor" : "preview-column");
  // In the preview column the slides sit above the Photo bucket; with all text hidden they move left, and the bucket
  // takes their place under the preview
  const before = railColumn.id === "preview-column" ? document.getElementById("photo-bucket") : null;
  if (railDropZone.parentElement !== railColumn || railDropZone.nextElementSibling !== before) railColumn.insertBefore(railDropZone, before);
}

function updateInterface() {
  // Moving to another slide (or adding or removing slides) ends a look at a bucket photo
  if (typeof bucketPreview !== "undefined" && bucketPreview && (bucketPreview.slide !== slides[activeIndex])) endBucketPreview(false);
  scheduleAutosave();
  normalizeNumbers();
  fillEditor();
  paintCard(slides[activeIndex]);
  renderRail();
  applyTextLayout();
  
  document.getElementById("inline-previous").disabled = activeIndex === 0;
  document.getElementById("inline-next").disabled = activeIndex === slides.length - 1;
  document.getElementById("inline-counter").textContent = "Slide " + (activeIndex + 1) + " of " + slides.length;
}

function syncFromEditor() {
  const slide = slides[activeIndex];
  slide.stage = fields.stage.value;
  slide.number = fields.number.value;
  slide.headline = safeText(fields.headline.value);
  slide.body = fields.body.value; 
  slide.caption = safeText(fields.caption.value);
  slide.cta = safeText(fields.cta.value);
  const previousLayout = slide.layout;
  slide.layout = fields.layout.value;
  slide.backdrop = fields.backdrop.value;
  slide.contrast = fields.contrast.value;
  slide.hideText = fields.hideText.checked;
  slide.isItalic = fields.isItalic.checked;
  slide.font = fields.font.value;
  slide.frame = fields.frame.value;
  // Kept even when another frame is chosen, so switching back to Custom brings the same colour back
  if (slide.frame === "custom" || slide.frameColor) slide.frameColor = fields.frameColor.value;
  fields.frameColor.classList.toggle("hidden", slide.frame !== "custom");
  slide.hideBorder = fields.borderColor.value === "none";
  if (!slide.hideBorder) slide.borderColor = fields.borderColor.value;
  if (previousLayout !== "text-only" && slide.layout === "text-only") {
    slide.layout = previousLayout; // so applyWallpaper remembers the photo layout
    applyWallpaper(slide, WALLPAPERS[slide.wallpaper] ? slide.wallpaper : "paper");
    fillEditor();
  } else if (previousLayout === "text-only" && slide.layout !== "text-only") {
    restorePhotoLook(slide, slide.layout);
    fillEditor();
  }
  
  updatePhotoControls(slide);

  paintCard(slide);
  renderRail();
  applyTextLayout();
}

// Pressing Enter in a field must not submit (and reload) the page
document.getElementById("slide-form").addEventListener("submit", (event) => event.preventDefault());

document.getElementById('clear-text').addEventListener('click', () => {
  fields.stage.value = "";
  fields.number.value = "";
  fields.headline.value = "";
  fields.body.value = "";
  fields.caption.value = "";
  fields.cta.value = "";
  syncFromEditor();
  setMessage("All text cleared on this slide.");
});

Object.values(fields).forEach(field => {
  field.addEventListener("input", syncFromEditor);
  field.addEventListener("change", syncFromEditor);
});

// The border is one look for the whole carousel: choosing a colour, or None, sets it on every slide
fields.borderColor.addEventListener("change", () => {
  const value = fields.borderColor.value;
  slides.forEach((slide) => {
    slide.hideBorder = value === "none";
    if (value !== "none") slide.borderColor = value;
  });
  renderRail();
  setMessage(value === "none" ? `Border removed from all ${slides.length} slides.` : `Border set to ${fields.borderColor.selectedOptions[0].textContent.toLowerCase()} on all ${slides.length} slides.`);
});

function setWatermark() {
  const text = currentWatermark();
  slides.forEach((slide) => { slide.watermark = text; });
  localStorage.setItem("carousel-watermark", JSON.stringify({ on: watermarkFields.on.checked, text: safeText(watermarkFields.text.value) }));
  paintCard(slides[activeIndex]);
}
watermarkFields.on.addEventListener("change", () => {
  if (!safeText(watermarkFields.text.value)) watermarkFields.text.value = DEFAULT_WATERMARK;
  setWatermark();
  setMessage(watermarkFields.on.checked ? `${currentWatermark()} added to the bottom of all ${slides.length} slides.` : `Watermark removed from all ${slides.length} slides.`);
});
// Typing a name is asking for it to show
watermarkFields.text.addEventListener("input", () => {
  watermarkFields.on.checked = true;
  setWatermark();
});
watermarkFields.text.addEventListener("change", () => {
  if (safeText(watermarkFields.text.value)) return;
  watermarkFields.text.value = DEFAULT_WATERMARK; // cleared: back to the usual name, switched off
  watermarkFields.on.checked = false;
  setWatermark();
});

// AI METADATA CHECK
// Reads only the metadata parts of an image (EXIF, XMP, IPTC, PNG text chunks, C2PA Content Credentials),
// never the pixels, and looks for markers that generative AI tools write. It can only see what the metadata says:
// most social platforms and screenshots strip metadata, so a clean result does not prove a photo is not AI.
const AI_MARKERS = [
  { label: "IPTC source type: AI-generated", pattern: /trainedAlgorithmicMedia(?!\w)/ },
  { label: "IPTC source type: edited with generative AI", pattern: /compositeWithTrainedAlgorithmicMedia/ },
  { label: "IPTC source type: synthetic composite", pattern: /compositeSynthetic/ },
  { label: "Stable Diffusion settings", pattern: /Steps: \d+, Sampler: / },
  { label: "ComfyUI workflow", pattern: /"class_type"\s*:/ },
  { label: "Midjourney", pattern: /midjourney/i },
  { label: "DALL·E", pattern: /DALL[-·Ee ]{0,3}E\b/ },
  { label: "OpenAI / ChatGPT", pattern: /\b(OpenAI|ChatGPT|GPT-4o|gpt-image)\b/ },
  { label: "Adobe Firefly", pattern: /Firefly/ },
  { label: "Google Imagen / Gemini", pattern: /Google Imagen|Imagen \d|Google Gemini|Gemini Image|Made with Google AI|SynthID/ },
  { label: "Stable Diffusion", pattern: /stable[ _-]?diffusion|\bSDXL\b|Automatic1111|InvokeAI|Fooocus/i },
  { label: "NovelAI", pattern: /NovelAI/ },
  { label: "Ideogram", pattern: /Ideogram/ },
  { label: "Leonardo.Ai", pattern: /Leonardo\.?Ai/i },
  { label: "Black Forest Labs FLUX", pattern: /Black Forest Labs|FLUX\.1/ },
  { label: "Microsoft Designer / Bing Image Creator", pattern: /Bing Image Creator|Microsoft Designer/ },
  { label: "Meta AI", pattern: /\bImagine with Meta\b|\bMeta AI\b/ },
  { label: "Runway", pattern: /RunwayML|Runway Gen/ },
];

const latin1 = new TextDecoder("latin1");

async function inflate(bytes) {
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (err) {
    return new Uint8Array(0);
  }
}

// Returns the metadata bytes of a JPEG, PNG or WebP as text; other formats fall back to the head and tail of the file
async function extractMetadataText(bytes) {
  const parts = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (start, length) => latin1.decode(bytes.subarray(start, start + length));

  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    // JPEG: APPn and COM segments until the image data starts
    let offset = 2;
    while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
      const marker = bytes[offset + 1];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01 || marker === 0xff) { offset += marker === 0xff ? 1 : 2; continue; }
      const length = view.getUint16(offset + 2);
      if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) parts.push(bytes.subarray(offset + 4, offset + 2 + length));
      offset += 2 + length;
    }
  } else if (ascii(1, 3) === "PNG") {
    // PNG: every chunk except the pixel data, inflating compressed text chunks
    let offset = 8;
    while (offset + 8 <= bytes.length) {
      const length = view.getUint32(offset);
      const type = ascii(offset + 4, 4);
      const data = bytes.subarray(offset + 8, offset + 8 + length);
      if (type === "IEND") break;
      if (type === "zTXt") {
        const nul = data.indexOf(0);
        parts.push(data.subarray(0, nul), await inflate(data.subarray(nul + 2)));
      } else if (type === "iTXt") {
        const nul = data.indexOf(0);
        if (data[nul + 1] === 1) {
          let textStart = nul + 3;
          for (let n = 0; n < 2; n++) textStart = data.indexOf(0, textStart) + 1;
          parts.push(data.subarray(0, textStart), await inflate(data.subarray(textStart)));
        } else parts.push(data);
      } else if (type !== "IDAT") parts.push(data);
      offset += 12 + length;
    }
  } else if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    // WebP: every chunk except image frames
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const type = ascii(offset, 4);
      const length = view.getUint32(offset + 4, true);
      if (!["VP8 ", "VP8L", "VP8X", "ALPH", "ANMF"].includes(type)) parts.push(bytes.subarray(offset + 8, offset + 8 + length));
      offset += 8 + length + (length % 2);
    }
  } else {
    parts.push(bytes.subarray(0, 512 * 1024), bytes.subarray(Math.max(0, bytes.length - 128 * 1024)));
  }
  return parts.map((part) => latin1.decode(part)).join("\n");
}

// Returns a list of reasons the metadata says the image was made or edited with generative AI, or [] if none
async function detectAiMetadata(bytes) {
  const text = await extractMetadataText(bytes);
  const reasons = AI_MARKERS.filter((marker) => marker.pattern.test(text)).map((marker) => marker.label);
  // "AI-generated" text labels some tools add, e.g. in the XMP or PNG description
  if (/\b(AI[- ]generated|Generated (with|by) AI|Made with AI)\b/i.test(text)) reasons.push("Labelled as AI-generated");
  return [...new Set(reasons)];
}

function dataUrlToBytes(dataUrl) {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function checkPhotoForAi(source) {
  try {
    const bytes = typeof source === "string" ? dataUrlToBytes(source) : new Uint8Array(await source.arrayBuffer());
    return await detectAiMetadata(bytes);
  } catch (err) {
    return [];
  }
}

function aiReasonsFor(slide) {
  if (slide.layout === "text-only") return []; // its photo is kept but not shown or exported
  return [
    ...(slide.imageUrl && slide.aiFlags ? slide.aiFlags : []),
    ...(slide.imageUrl2 && slide.aiFlags2 ? slide.aiFlags2 : []),
  ];
}

// Helper to convert uploaded local image files into Base64 strings for self-contained saving
function fileToDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.readAsDataURL(file);
  });
}

document.getElementById('image-upload').addEventListener('change', async function(e) {
  const file = e.target.files[0];
  if (file) {
    const slide = slides[activeIndex];
    slide.imageName = file.name;
    slide.aiFlags = [];
    delete slide.photoSource; // no longer a photo from a shoot set
    // A new photo starts uncropped: the old zoom and custom position were for the old one
    slide.photoZoom = 1;
    if (slide.focal === "custom") setPhotoPosition(slide, { x: 50, y: 50 });
    syncPhotoFields(slide);
    updatePhotoControls(slide);
    slide.imageUrl = await fileToDataUrl(file);
    slide.aiFlags = await checkPhotoForAi(file);
    if (slide === slides[activeIndex]) updatePhotoControls(slide);
    if (slide.aiFlags.length) setMessage("Warning: this photo's metadata says it was made or edited with generative AI (" + slide.aiFlags.join(", ") + ").");
    paintCard(slides[activeIndex]);
    renderRail();
  }
});

document.getElementById('image-upload-2').addEventListener('change', async function(e) {
  const file = e.target.files[0];
  if (file) {
    const slide = slides[activeIndex];
    slide.imageName2 = file.name;
    slide.aiFlags2 = [];
    slide.photoZoom2 = 1;
    if (slide.focal2 === "custom") setPhotoPosition(slide, { x: 50, y: 50 }, true);
    syncPhotoFields(slide);
    updatePhotoControls(slide);
    slide.imageUrl2 = await fileToDataUrl(file);
    slide.aiFlags2 = await checkPhotoForAi(file);
    if (slide === slides[activeIndex]) updatePhotoControls(slide);
    if (slide.aiFlags2.length) setMessage("Warning: this photo's metadata says it was made or edited with generative AI (" + slide.aiFlags2.join(", ") + ").");
    paintCard(slides[activeIndex]);
    renderRail();
  }
});

function createBlankSlide() {
  return {
    stage: "", number: "00 / 00",
    headline: "", body: "",
    caption: "", cta: "", imageUrl: "", imageUrl2: "", imageFit: "cover", focal: "center", focal2: "center", layout: "photo-first", backdrop: "none", contrast: "standard", hideText: true, hideBorder: false, isItalic: false,
    font: "playfair", frame: "none", borderColor: "gold", textOffsets: {}, watermark: currentWatermark()
  };
}

// ＋ Photo slides: each photo gets a new slide after the open one, in the open slide's style
document.getElementById("new-slide-photo").addEventListener("change", async function(e) {
  const files = [...e.target.files]
    .filter((file) => file.type.startsWith("image/"))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
  e.target.value = "";
  if (files.length === 0) return;
  const current = slides[activeIndex];
  setMessage(files.length === 1 ? "Adding the photo…" : `Adding ${files.length} photos…`);
  let flagged = 0;
  for (const file of files) {
    const slide = createBlankSlide();
    // Same look as the open slide; a text-only or stacked slide would hide or half-show the photo
    if (current.layout === "text-first") slide.layout = "text-first";
    ["font", "frame", "frameColor", "borderColor", "hideBorder", "imageFit"].forEach((key) => { if (current[key] !== undefined) slide[key] = current[key]; });
    slide.imageName = file.name;
    slide.imageUrl = await fileToDataUrl(file);
    slide.aiFlags = await checkPhotoForAi(file);
    if (slide.aiFlags.length) flagged++;
    slides.splice(activeIndex + 1, 0, slide);
    activeIndex++;
  }
  updateInterface();
  setMessage((files.length === 1 ? "Added a slide with the photo." : `Added ${files.length} slides, one per photo.`) + (flagged ? ` Warning: ${flagged} ${flagged === 1 ? "has" : "have"} metadata saying generative AI was used.` : ""));
});

// Folder upload: one slide per photo in file name order, filling empty slides before adding new ones
document.getElementById('folder-upload').addEventListener('change', async function(e) {
  const files = [...e.target.files]
    .filter((file) => file.type.startsWith("image/"))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
  e.target.value = "";
  if (files.length === 0) return setMessage("No photos found in that folder.");

  setMessage(`Loading ${files.length} photos...`);
  let slideIndex = 0;
  let firstFilled = -1;
  let flagged = 0;
  for (const file of files) {
    // Text-only slides show no photo, so they are not empty slides to fill
    while (slideIndex < slides.length && (slides[slideIndex].imageUrl || slides[slideIndex].layout === "text-only")) slideIndex++;
    if (slideIndex === slides.length) slides.push(createBlankSlide());
    if (firstFilled === -1) firstFilled = slideIndex;
    slides[slideIndex].imageName = file.name;
    delete slides[slideIndex].photoSource;
    slides[slideIndex].imageUrl = await fileToDataUrl(file);
    slides[slideIndex].aiFlags = await checkPhotoForAi(file);
    if (slides[slideIndex].aiFlags.length) flagged++;
  }
  activeIndex = firstFilled;
  updateInterface();
  setMessage(`Loaded ${files.length} photos.` + (flagged ? ` Warning: ${flagged} ${flagged === 1 ? "has" : "have"} metadata saying generative AI was used.` : ""));
});

// PROJECT FILES: the whole carousel, photos included, as one JSON file

// The open carousel's name, for file names: its Nextcloud name, or "carousel"
function currentProjectName() {
  return typeof nextcloud !== "undefined" && nextcloud && nextcloud.file ? projectName(nextcloud.file) : "carousel";
}

// Characters file systems refuse become dashes
function safeFileName(name) {
  return name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "carousel";
}

function downloadBlob(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before letting the file go
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

document.getElementById("export-project").addEventListener("click", () => {
  closeExportMenu();
  const blob = new Blob([JSON.stringify(slides, null, 2)], { type: "application/json" });
  const name = safeFileName(currentProjectName()) + ".carousel.json";
  downloadBlob(blob, name);
  setMessage(`Downloaded ${name}, photos included. Open it again with ${typeof nextcloud !== "undefined" && nextcloud ? "Export ▸ Import a project file" : "Open file"}.`);
});

// Swaps in another carousel's slides and shows its first slide
function replaceSlides(newSlides) {
  slides.length = 0;
  slides.push(...newSlides);
  activeIndex = 0;
  selectedSlides.clear();
  selectionAnchor = null;
  updateInterface();
  recheckAiFlags(newSlides);
}

// Backups saved before the AI check existed have no flags yet, so scan their embedded photos
async function recheckAiFlags(importedSlides) {
  let checked = false;
  for (const slide of importedSlides) {
    if (slide.imageUrl && !slide.aiFlags) { slide.aiFlags = await checkPhotoForAi(slide.imageUrl); checked = true; }
    if (slide.imageUrl2 && !slide.aiFlags2) { slide.aiFlags2 = await checkPhotoForAi(slide.imageUrl2); checked = true; }
  }
  if (checked) updateInterface();
}

document.getElementById("import-project").addEventListener("change", async (e) => {
  closeExportMenu();
  const file = e.target.files[0];
  e.target.value = ""; // so the same file can be opened again
  if (!file) return;
  try {
    replaceSlides(parseProject(await file.text()));
    if (typeof nextcloud !== "undefined" && nextcloud) {
      // It isn't the carousel that was open, so Save must ask for a name rather than overwrite that one
      nextcloud.file = null;
      showNextcloudFile();
      setMessage(`Imported ${file.name}. Press Save to keep it in your Carousels folder.`);
    } else {
      setMessage(`Opened ${file.name}.`);
    }
  } catch (err) {
    console.error(err);
    setMessage(`Couldn't open ${file.name}: it isn't a carousel project file.`);
  }
});

// The wallpaper picker in the Story structure panel: Photo, then one swatch per texture
const swatchRow = document.getElementById("wallpaper-swatches");
[["photo", "Photo"], ...Object.entries(WALLPAPERS).map(([key, wallpaper]) => [key, wallpaper.label])].forEach(([key, label]) => {
  const swatch = document.createElement("button");
  swatch.type = "button";
  swatch.className = "wallpaper-swatch" + (key === "photo" ? " is-photo" : "");
  swatch.dataset.wallpaper = key;
  swatch.setAttribute("role", "radio");
  swatch.setAttribute("aria-label", label);
  swatch.title = label;
  swatch.textContent = key === "photo" ? "Photo" : "Aa";
  if (key !== "photo") swatch.style.color = CONTRAST_COLOURS[WALLPAPERS[key].text];
  swatch.addEventListener("click", () => {
    const slide = slides[activeIndex];
    if (key === "photo") {
      if (slide.layout === "text-only") restorePhotoLook(slide);
    } else {
      applyWallpaper(slide, key);
    }
    updateInterface();
    setMessage(key === "photo" ? "Photo background back on this slide." : `${label} wallpaper on this slide. Type your words below.`);
  });
  swatchRow.appendChild(swatch);
});

// Painting a texture takes a moment, so the swatch pictures fill in one at a time after the page is up
function paintSwatchPictures() {
  const keys = Object.keys(WALLPAPERS);
  const next = () => {
    const key = keys.shift();
    if (!key) return;
    swatchRow.querySelector(`[data-wallpaper="${key}"]`).style.backgroundImage = `url(${getWallpaperThumb(key)})`;
    setTimeout(next, 0);
  };
  setTimeout(next, 0);
}

function updateWallpaperSwatches(slide) {
  const current = getWallpaperKey(slide) || "photo";
  swatchRow.querySelectorAll(".wallpaper-swatch").forEach((swatch) => {
    swatch.setAttribute("aria-checked", String(swatch.dataset.wallpaper === current));
    // One Tab stop for the group, as a radio group has; the arrow keys move between swatches
    swatch.tabIndex = swatch.dataset.wallpaper === current ? 0 : -1;
  });
  document.getElementById("wallpaper-name").textContent = current === "photo" ? "Photo" : WALLPAPERS[current].label;
}

swatchRow.addEventListener("keydown", (e) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  e.stopPropagation(); // not the slide-switching arrow keys
  const swatches = [...swatchRow.querySelectorAll(".wallpaper-swatch")];
  const next = swatches[(swatches.indexOf(document.activeElement) + step + swatches.length) % swatches.length];
  next.click();
  next.focus();
});

document.getElementById("add-text-slide").addEventListener("click", () => {
  const slide = createBlankSlide();
  // Follows the open slide's wallpaper, so a run of text slides keeps one look
  applyWallpaper(slide, getWallpaperKey(slides[activeIndex]) || "paper");
  slides.splice(activeIndex + 1, 0, slide);
  activeIndex++;
  updateInterface();
  fields.headline.focus();
  setMessage("Text slide added. Type a headline, or just body text, and pick a wallpaper above.");
});

document.getElementById("inline-previous").addEventListener("click", () => {
  if(activeIndex > 0) { activeIndex--; updateInterface(); }
});
document.getElementById("inline-next").addEventListener("click", () => {
  if(activeIndex < slides.length - 1) { activeIndex++; updateInterface(); }
});

document.getElementById("download-selected-slide").addEventListener("click", async () => {
  try {
    setMessage("Rendering the slide…");
    const [file] = await renderSlidesToFiles({ mimeType: "image/png", quality: 1, extension: "png" }, [activeIndex]);
    const name = `${safeFileName(currentProjectName())}-slide-${String(activeIndex + 1).padStart(2, "0")}.png`;
    downloadBlob(file, name);
    setMessage(`Downloaded ${name}.`);
  } catch (err) {
    console.error(err);
    setMessage("Couldn't download the slide: " + err.message);
  }
});

document.getElementById("add-slide").addEventListener("click", () => {
  slides.push(createBlankSlide());
  activeIndex = slides.length - 1;
  updateInterface();
});

// SHUFFLE: a random order for all the slides, or, with slides ticked, for just those in their places.
// The open slide stays open wherever it lands. Undo puts back the order from before, while the slides are the same.
let orderBeforeShuffle = null;
const undoShuffleButton = document.getElementById("undo-shuffle");
function forgetShuffle() {
  orderBeforeShuffle = null;
  undoShuffleButton.hidden = true;
}

document.getElementById("shuffle-slides").addEventListener("click", () => {
  const picked = selectedSlides.size >= 2 ? slides.filter((slide) => selectedSlides.has(slide)) : slides.slice();
  if (picked.length < 2) return setMessage("Add another slide to shuffle.");
  const positions = slides.map((slide, index) => selectedSlides.size >= 2 && !selectedSlides.has(slide) ? -1 : index).filter((index) => index >= 0);
  const before = slides.slice();
  const shuffled = picked.slice();
  // Fisher-Yates, again if it happens to come out unchanged
  do {
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
  } while (shuffled.every((slide, i) => slide === picked[i]));
  const activeSlide = slides[activeIndex];
  positions.forEach((position, i) => { slides[position] = shuffled[i]; });
  activeIndex = slides.indexOf(activeSlide);
  updateInterface();
  orderBeforeShuffle = before;
  undoShuffleButton.hidden = false;
  setMessage(selectedSlides.size >= 2 ? `Shuffled the ${picked.length} ticked slides.` : `Shuffled all ${picked.length} slides.`);
});

undoShuffleButton.addEventListener("click", () => {
  // Only while it's the same slides; anything added or deleted since makes the old order meaningless
  if (!orderBeforeShuffle || orderBeforeShuffle.length !== slides.length || !orderBeforeShuffle.every((slide) => slides.includes(slide))) {
    forgetShuffle();
    return setMessage("Slides have been added or deleted since the shuffle, so it can't be undone.");
  }
  const activeSlide = slides[activeIndex];
  slides.splice(0, slides.length, ...orderBeforeShuffle);
  activeIndex = slides.indexOf(activeSlide);
  forgetShuffle();
  updateInterface();
  setMessage("Put the slides back in their order from before the shuffle.");
});

document.getElementById("duplicate-slide").addEventListener("click", () => {
  const duplicate = { ...slides[activeIndex], headline: slides[activeIndex].headline ? slides[activeIndex].headline + " (copy)" : "" };
  slides.splice(activeIndex + 1, 0, duplicate);
  activeIndex++;
  updateInterface();
});

document.getElementById("delete-slide").addEventListener("click", () => {
  if (slides.length === 1) return setMessage("Keep at least one slide.");
  slides.splice(activeIndex, 1);
  activeIndex = Math.min(activeIndex, slides.length - 1);
  updateInterface();
});

document.getElementById("select-all-slides").addEventListener("click", () => {
  slides.forEach((slide) => selectedSlides.add(slide));
  renderRail();
});

document.getElementById("clear-selection").addEventListener("click", () => {
  selectedSlides.clear();
  renderRail();
});

document.getElementById("delete-duplicates").addEventListener("click", () => {
  const indexes = duplicateSlidesToDelete(findDuplicatePhotos());
  if (indexes.length === 0) return;
  const numbers = indexes.map((index) => index + 1);
  const list = numbers.length === 1 ? `slide ${numbers[0]}` : `slides ${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`;
  if (!window.confirm(`Delete ${list}? For each photo, the slide with the original file name (or else the first) is kept. Duplicates are matched by file name, so check they really are the same photo. This can't be undone.`)) return;

  const doomed = new Set(indexes.map((index) => slides[index]));
  const activeSlide = slides[activeIndex];
  const deletedBeforeActive = indexes.filter((index) => index < activeIndex).length;
  const remaining = slides.filter((slide) => !doomed.has(slide));
  slides.length = 0;
  slides.push(...remaining);
  doomed.forEach((slide) => selectedSlides.delete(slide));
  activeIndex = slides.includes(activeSlide) ? slides.indexOf(activeSlide) : Math.min(Math.max(activeIndex - deletedBeforeActive, 0), slides.length - 1);
  updateInterface();
  setMessage(`Deleted ${indexes.length} duplicate ${indexes.length === 1 ? "slide" : "slides"}.`);
});

document.getElementById("delete-selected").addEventListener("click", () => {
  const count = selectedSlides.size;
  const deletingAll = count === slides.length;
  const prompt = deletingAll
    ? `Delete all ${count} slides? You will start again with one blank slide. This can't be undone.`
    : `Delete ${count} ${count === 1 ? "slide" : "slides"}? This can't be undone.`;
  if (!window.confirm(prompt)) return;

  const activeSlide = slides[activeIndex];
  const deletedBeforeActive = slides.slice(0, activeIndex).filter((slide) => selectedSlides.has(slide)).length;
  const remaining = slides.filter((slide) => !selectedSlides.has(slide));
  slides.length = 0;
  slides.push(...(remaining.length > 0 ? remaining : [createBlankSlide()]));
  // Stay on the open slide if it survived, otherwise on whichever slide moved into its place
  activeIndex = slides.includes(activeSlide) ? slides.indexOf(activeSlide) : Math.min(activeIndex - deletedBeforeActive, slides.length - 1);
  selectedSlides.clear();
  updateInterface();
  setMessage(`Deleted ${count} ${count === 1 ? "slide" : "slides"}.`);
});

function isTypingTarget(element) {
  if (element.isContentEditable || element.tagName === "TEXTAREA" || element.tagName === "SELECT") return true;
  return element.tagName === "INPUT" && element.type !== "checkbox" && element.type !== "file";
}

// The slide directly above or below the open one, or the last in that row if the row is shorter
function findSlideInAdjacentRow(direction) {
  const thumbs = [...railElement.querySelectorAll(".thumb-item")];
  const current = thumbs[activeIndex];
  const rowTops = [...new Set(thumbs.map((thumb) => thumb.offsetTop))];
  const targetTop = rowTops[rowTops.indexOf(current.offsetTop) + direction];
  if (targetTop === undefined) return activeIndex;
  const row = thumbs.filter((thumb) => thumb.offsetTop === targetTop);
  const target = row.find((thumb) => thumb.offsetLeft === current.offsetLeft) || row[row.length - 1];
  return Number(target.dataset.index);
}

document.addEventListener("keydown", (e) => {
  if (review.active || railDrag || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
  // The Photo bucket has its own keys (see PHOTO BUCKET)
  if (e.target.closest && e.target.closest("#photo-bucket")) return;

  if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    document.getElementById(selectedSlides.size > 0 ? "delete-selected" : "delete-slide").click();
    return;
  }
  if (e.key === "Escape") {
    selectedSlides.clear();
    renderRail();
    return;
  }

  const targets = {
    ArrowLeft: () => activeIndex - 1,
    ArrowRight: () => activeIndex + 1,
    ArrowUp: () => findSlideInAdjacentRow(-1),
    ArrowDown: () => findSlideInAdjacentRow(1)
  };
  if (!targets[e.key]) return;
  e.preventDefault();
  const nextIndex = Math.max(0, Math.min(slides.length - 1, targets[e.key]()));
  if (e.shiftKey) {
    selectedSlides.add(slides[activeIndex]);
    selectedSlides.add(slides[nextIndex]);
  }
  activeIndex = nextIndex;
  selectionAnchor = slides[activeIndex];
  updateInterface();
  railElement.querySelector(`[data-index="${activeIndex}"]`).scrollIntoView({ block: "nearest" });
});

const EXPORT_W = 2160;
const EXPORT_H = 2700;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The browser could not create an export file."));
    }, mimeType, quality);
  });
}

async function drawSlideOnCanvas(ctx, slide, targetW, targetH) {
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.fillStyle = getFrameColor(slide) || "#fffaf0";
  ctx.fillRect(0, 0, targetW, targetH);

  const wallpaperKey = getWallpaperKey(slide);
  if (wallpaperKey) {
    ctx.drawImage(getExportWallpaper(wallpaperKey, targetW), 0, 0, targetW, targetH);
  }

  const img1 = wallpaperKey ? null : await loadImage(slide.imageUrl);
  const img2 = wallpaperKey ? null : await loadImage(slide.imageUrl2);
  const rects = getPhotoRects(slide).map((r) => ({ x: r.x * targetW, y: r.y * targetH, w: r.w * targetW, h: r.h * targetH }));

  if (slide.layout === "stacked") {
    [[img1, rects[0], false, "rgba(5,24,36,0.15)"], [img2, rects[1], true, "rgba(30,136,133,0.15)"]].forEach(([img, r, second, placeholder]) => {
      if (img) {
        drawNativeImage(ctx, img, r.x, r.y, r.w, r.h, slide.imageFit, getPhotoPosition(slide, second), getPhotoZoom(slide, second));
      } else {
        ctx.fillStyle = placeholder;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    });
  } else if (img1) {
    const r = rects[0];
    ctx.save();
    if (slide.layout === "text-first") ctx.filter = "saturate(0.88)";
    drawNativeImage(ctx, img1, r.x, r.y, r.w, r.h, slide.imageFit, getPhotoPosition(slide), getPhotoZoom(slide));
    ctx.restore();
  }

  if (slide.backdrop === "dark") {
    const grad = ctx.createLinearGradient(0, 0, 0, targetH);
    grad.addColorStop(0, "rgba(7, 25, 38, 0.3)");
    grad.addColorStop(1, "rgba(7, 25, 38, 0.85)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, targetW, targetH);
  } else if (slide.backdrop === "teal") {
    const grad = ctx.createLinearGradient(0, 0, 0, targetH);
    grad.addColorStop(0, "rgba(30, 136, 133, 0.3)");
    grad.addColorStop(1, "rgba(30, 136, 133, 0.85)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  if (!slide.hideBorder) {
    ctx.strokeStyle = BORDER_COLORS[slide.borderColor] || BORDER_COLORS.gold;
    ctx.lineWidth = 4; // the preview's 1px line on a 498px-wide card
    ctx.strokeRect(60, 60, targetW - 120, targetH - 120);
  }

  if (!slide.hideText) drawTextLines(ctx, await measureSlideText(slide, targetW));
  await drawWatermark(ctx, getWatermark(slide), targetW, targetH);
}

// The same tag as .card-watermark in carousel.css
async function drawWatermark(ctx, text, targetW, targetH) {
  if (!text) return;
  const size = targetW * 0.024;
  const font = `700 ${size}px "Libre Franklin", sans-serif`;
  await document.fonts.load(font, text).catch(() => {});
  ctx.save();
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const width = metrics.width + size * 1.6;
  const height = size * 1.6;
  const middle = targetH * (1 - 0.042);
  ctx.fillStyle = "rgba(7, 25, 38, 0.6)";
  ctx.beginPath();
  ctx.roundRect((targetW - width) / 2, middle - height / 2, width, height, height / 2);
  ctx.fill();
  ctx.fillStyle = "#fffaf0";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, (targetW - metrics.width) / 2, middle + (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2);
  ctx.restore();
}

// Lays the slide out on a hidden copy of the preview card and reads back every line of text: where the browser
// broke the lines, where each sits (drag offsets included), and its font, colour and shadow. The export then draws
// those same lines, so the PNG matches the preview rather than approximating it.
async function measureSlideText(slide, targetW) {
  const card = document.getElementById("carousel-card").cloneNode(true);
  card.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
  card.removeAttribute("id");
  document.body.appendChild(card);
  try {
    paintCard(slide, card);
    card.classList.add("export-measure");
    const pieces = [...card.querySelectorAll(".text-drag")].filter((element) => element.textContent.trim());
    // A face that has not downloaded yet would be laid out and drawn in a fallback font
    await Promise.all(pieces.map((element) => {
      const style = getComputedStyle(element);
      return document.fonts.load(`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`).catch(() => {});
    }));
    fitText(slide, card); // again, now the card has its export size and fonts

    const cardBounds = card.getBoundingClientRect();
    const scale = targetW / cardBounds.width;
    const lines = [];
    pieces.forEach((element) => {
      const style = getComputedStyle(element);
      const shadow = style.textShadow.match(/^(rgba?\([^)]*\)|#[0-9a-f]+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/i);
      const look = {
        font: `${style.fontStyle} ${style.fontWeight} ${parseFloat(style.fontSize) * scale}px ${style.fontFamily}`,
        letterSpacing: style.letterSpacing === "normal" ? 0 : parseFloat(style.letterSpacing) * scale,
        color: style.color,
        alpha: Number(style.opacity),
        shadow: shadow ? { color: shadow[1], x: shadow[2] * scale, y: shadow[3] * scale, blur: shadow[4] * scale } : null
      };
      const upper = style.textTransform === "uppercase";
      const node = element.firstChild;
      const range = document.createRange();
      let line = null;
      // One character at a time: a character that sits lower than the line it follows starts a new line
      for (let i = 0; i < node.length; i++) {
        const char = node.data[i];
        if (char === "\n") { line = null; continue; }
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = range.getClientRects()[0];
        if (!rect || (!rect.width && /\s/.test(char))) continue;
        if (!line || rect.top > line.top + rect.height / 2) {
          if (/\s/.test(char)) continue; // a space at a wrap point belongs to neither line
          line = { ...look, text: "", left: rect.left, top: rect.top };
          lines.push(line);
        }
        line.text += upper ? char.toUpperCase() : char;
      }
      lines.forEach((l) => {
        if (l.x !== undefined) return;
        l.text = l.text.trimEnd();
        l.x = (l.left - cardBounds.left) * scale;
        l.y = (l.top - cardBounds.top) * scale;
      });
    });
    return lines;
  } finally {
    card.remove();
  }
}

function drawTextLines(ctx, lines) {
  lines.forEach((line) => {
    ctx.save();
    ctx.font = line.font;
    if ("letterSpacing" in ctx) ctx.letterSpacing = line.letterSpacing + "px";
    ctx.fillStyle = line.color;
    ctx.globalAlpha = line.alpha;
    if (line.shadow) {
      ctx.shadowColor = line.shadow.color;
      ctx.shadowOffsetX = line.shadow.x;
      ctx.shadowOffsetY = line.shadow.y;
      ctx.shadowBlur = line.shadow.blur;
    }
    ctx.textBaseline = "alphabetic";
    // The browser measured the top of each glyph box; the font's ascent puts the baseline below it
    const ascent = ctx.measureText(line.text).fontBoundingBoxAscent;
    ctx.fillText(line.text, line.x, line.y + ascent);
    ctx.restore();
  });
}

async function renderSlidesToFiles({ mimeType, quality, extension }, slideIndices = null) {
  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_W;
  canvas.height = EXPORT_H;
  const ctx = canvas.getContext("2d");
  const files = [];

  const indicesToProcess = slideIndices || Array.from({length: slides.length}, (_, i) => i);
  
  try {
    for (let i = 0; i < indicesToProcess.length; i++) {
      const index = indicesToProcess[i];
      if (index >= 0 && index < slides.length) {
        await drawSlideOnCanvas(ctx, slides[index], EXPORT_W, EXPORT_H);
        const blob = await canvasToBlob(canvas, mimeType, quality);
        const name = `carousel-slide-${String(index + 1).padStart(2, "0")}.${extension}`;
        files.push(new File([blob], name, { type: mimeType }));
      }
    }
  } finally {
    exportWallpapers.clear(); // the full-size wallpapers are big, so let them go
  }

  return files;
}

async function downloadFiles(files) {
  for (const file of files) {
    downloadBlob(file, file.name);
    await sleep(250);
  }
}

// Renders every slide as a PNG, one at a time so the message can say how far it's got.
// Files are named <carousel>-slide-01.png and so on.
async function renderAllSlides(verb) {
  const prefix = safeFileName(currentProjectName());
  const files = [];
  for (let i = 0; i < slides.length; i++) {
    setMessage(`${verb} slide ${i + 1} of ${slides.length}…`);
    const [file] = await renderSlidesToFiles({ mimeType: "image/png", quality: 1, extension: "png" }, [i]);
    files.push(new File([file], `${prefix}-slide-${String(i + 1).padStart(2, "0")}.png`, { type: "image/png" }));
  }
  return files;
}

document.getElementById("download-carousel").addEventListener("click", async () => {
  closeExportMenu();
  try {
    const files = await renderAllSlides("Rendering");
    await downloadFiles(files);
    setMessage(`Downloaded ${files.length} slides as PNGs. If your browser asks, allow it to download several files.`);
  } catch (err) {
    console.error(err);
    setMessage("Download failed: " + err.message);
  }
});


function drawNativeImage(ctx, img, x, y, w, h, fit, position, zoom = 1) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let renderW, renderH, renderX, renderY;

  if (fit === 'contain') {
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(x, y, w, h);
  }
  // The size at zoom 1, as the preview's background-size cover / contain, then zoomed. The position places it
  // the way background-position does: 0% lines up the left (top) edges, 100% the right (bottom) ones.
  const fillHeight = fit === 'contain' ? imgRatio <= boxRatio : imgRatio > boxRatio;
  renderH = (fillHeight ? h : w / imgRatio) * zoom;
  renderW = (fillHeight ? h * imgRatio : w) * zoom;
  renderX = x + (w - renderW) * position.x / 100;
  renderY = y + (h - renderH) * position.y / 100;
  ctx.drawImage(img, renderX, renderY, renderW, renderH);
  ctx.restore();
}

// REVIEW MODE: the deck read-only, one slide at a time, for people giving feedback.
// From the editor it shows the slides being edited. From a link (?project=<url>) it loads a saved project and
// has no way back to the editor, so a reviewer can't change anything. ?review on its own asks for a project file.
const review = { active: false, index: 0, fromEditor: false };
const reviewElement = document.getElementById("review-mode");
const reviewCard = document.getElementById("carousel-card").cloneNode(true);
reviewCard.removeAttribute("id");
reviewCard.querySelectorAll(".text-handle").forEach((handle) => handle.remove());
reviewCard.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
document.getElementById("review-card-wrap").appendChild(reviewCard);

// Photos in a project must be embedded images. Anything else (a web address, say) is dropped, so opening
// someone's project link never makes the browser fetch files from elsewhere.
const EMBEDDED_IMAGE = /^data:image\/(png|jpe?g|gif|webp|avif|bmp);base64,/i;
function parseProject(text) {
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every((slide) => slide && typeof slide === "object" && !Array.isArray(slide))) {
    throw new Error("Not a carousel project");
  }
  parsed.forEach((slide) => {
    ["imageUrl", "imageUrl2"].forEach((key) => {
      if (typeof slide[key] !== "string" || !EMBEDDED_IMAGE.test(slide[key])) slide[key] = "";
    });
  });
  return parsed;
}

function showReviewEmpty(message, isError = false) {
  const empty = document.getElementById("review-empty");
  empty.hidden = !message;
  empty.classList.toggle("is-error", isError);
  document.getElementById("review-empty-text").textContent = message || "";
  ["review-card-wrap", "review-previous", "review-next", "review-dots", "review-counter"].forEach((id) => {
    document.getElementById(id).style.visibility = message ? "hidden" : "";
  });
}

function renderReview() {
  const slide = slides[review.index];
  paintCard(slide, reviewCard);
  reviewCard.querySelectorAll("[title]").forEach((element) => element.removeAttribute("title"));
  reviewCard.setAttribute("aria-label", `Slide ${review.index + 1} of ${slides.length}`);

  document.getElementById("review-counter").textContent = `Slide ${review.index + 1} of ${slides.length}`;
  document.getElementById("review-previous").disabled = review.index === 0;
  document.getElementById("review-next").disabled = review.index === slides.length - 1;

  const dots = document.getElementById("review-dots");
  if (dots.children.length !== slides.length) {
    dots.replaceChildren(...slides.map((_, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "review-dot";
      dot.setAttribute("aria-label", `Slide ${i + 1}`);
      dot.addEventListener("click", () => goToReviewSlide(i));
      return dot;
    }));
  }
  [...dots.children].forEach((dot, i) => dot.setAttribute("aria-current", i === review.index ? "true" : "false"));
}

function goToReviewSlide(index) {
  const next = Math.max(0, Math.min(slides.length - 1, index));
  if (next === review.index) return;
  review.index = next;
  renderReview();
}

function openReview({ fromEditor }) {
  review.active = true;
  review.fromEditor = fromEditor;
  review.index = fromEditor ? activeIndex : 0;
  document.getElementById("close-review").hidden = !fromEditor;
  normalizeNumbers();
  reviewElement.hidden = false;
  document.body.classList.add("is-reviewing");
  showReviewEmpty("");
  renderReview();
}

function closeReview() {
  if (!review.fromEditor) return;
  review.active = false;
  reviewElement.hidden = true;
  document.body.classList.remove("is-reviewing");
  activeIndex = review.index;
  updateInterface();
  fitPreviewToWindow();
}

// Swaps in a loaded project and shows it from the first slide
function showReviewProject(projectSlides) {
  slides.length = 0;
  slides.push(...projectSlides);
  document.getElementById("review-dots").replaceChildren();
  review.index = 0;
  normalizeNumbers();
  showReviewEmpty("");
  renderReview();
}

async function loadReviewFromUrl(source) {
  let url;
  try {
    url = new URL(source, location.href);
    if (!/^https?:$/.test(url.protocol)) throw new Error("Unsupported link");
  } catch {
    showReviewEmpty("That project link isn't a web address the review page can open.", true);
    return;
  }
  showReviewEmpty("Loading the carousel…");
  document.getElementById("review-empty").querySelector("label").hidden = true;
  try {
    const response = await fetch(url, { credentials: "omit" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    showReviewProject(parseProject(await response.text()));
  } catch (err) {
    console.error(err);
    document.getElementById("review-empty").querySelector("label").hidden = false;
    showReviewEmpty("Couldn't load the carousel from that link. The file may have moved, or the site it's on doesn't let other sites read it. If you have the project file, open it here instead.", true);
  }
}

document.getElementById("open-review").addEventListener("click", () => openReview({ fromEditor: true }));
document.getElementById("close-review").addEventListener("click", closeReview);
document.getElementById("review-previous").addEventListener("click", () => goToReviewSlide(review.index - 1));
document.getElementById("review-next").addEventListener("click", () => goToReviewSlide(review.index + 1));

document.getElementById("review-open-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    showReviewProject(parseProject(await file.text()));
  } catch (err) {
    console.error(err);
    showReviewEmpty("That file isn't a carousel project. Pick a .json file saved with 💾 Save Project.", true);
  }
});

document.addEventListener("keydown", (e) => {
  if (!review.active || e.ctrlKey || e.metaKey || e.altKey) return;
  const targets = { ArrowLeft: review.index - 1, ArrowRight: review.index + 1, Home: 0, End: slides.length - 1 };
  if (e.key in targets) {
    e.preventDefault();
    goToReviewSlide(targets[e.key]);
  } else if (e.key === "Escape") {
    closeReview();
  }
});

// Swipe left or right on the card to move between slides
let reviewSwipe = null;
reviewCard.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  reviewSwipe = { x: e.clientX, y: e.clientY };
});
reviewCard.addEventListener("pointerup", (e) => {
  if (!reviewSwipe) return;
  const dx = e.clientX - reviewSwipe.x;
  const dy = e.clientY - reviewSwipe.y;
  reviewSwipe = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) goToReviewSlide(review.index + (dx < 0 ? 1 : -1));
});
reviewCard.addEventListener("pointercancel", () => { reviewSwipe = null; });

// PREVIEW SIZE: the card is as big as fits between its top and the bottom of the window (4:5, so its width is
// 0.8 × that height), and never so small it's hard to work on. Re-measured when the window or header changes size.
const PREVIEW_MIN_HEIGHT = 360;
const PREVIEW_BOTTOM_GAP = 24;
function fitPreviewToWindow() {
  const card = document.getElementById("carousel-card");
  if (!card.offsetParent) return; // hidden, e.g. in review mode
  const top = card.getBoundingClientRect().top + window.scrollY;
  // On phones the slide bar covers the bottom of the window
  const rail = document.getElementById("thumbnail-rail");
  const dock = getComputedStyle(rail).position === "fixed" ? rail.offsetHeight : 0;
  const height = Math.max(PREVIEW_MIN_HEIGHT, window.innerHeight - dock - top - PREVIEW_BOTTOM_GAP);
  document.documentElement.style.setProperty("--card-max-w", Math.floor(height * 0.8) + "px");
}
window.addEventListener("resize", fitPreviewToWindow);
new ResizeObserver(fitPreviewToWindow).observe(document.querySelector("header"));
document.fonts.ready.then(fitPreviewToWindow);

// HELP: the ? button, or the ? key outside text fields
const helpDialog = document.getElementById("help-dialog");
document.getElementById("open-help").addEventListener("click", () => helpDialog.showModal());
document.addEventListener("keydown", (e) => {
  if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target) || document.querySelector("dialog[open]")) return;
  e.preventDefault();
  helpDialog.showModal();
});

// NEXTCLOUD APP. When the Nextcloud app serves this page, <html> carries its settings as data- attributes:
// data-host="nextcloud" for the editor, "nextcloud-review" for a review link, or "nextcloud-guest" for an edit link
// (a guest editing a shared carousel). Opened as a plain file there are none and none of this runs.
const host = document.documentElement.dataset;
const nextcloud = host.host === "nextcloud" ? {
  folder: host.folder,       // where carousels are saved, e.g. "/Carousels"
  dav: host.dav,             // the user's files over WebDAV
  shares: host.shares,       // Nextcloud's sharing API
  reviewUrl: host.reviewUrl, // a review link, with __TOKEN__ for the share token
  file: null,                // the open carousel's path in the user's files, once opened or saved
  etag: null                 // the version of that file this editor has, so a save can't replace newer changes
} : null;
const guest = host.host === "nextcloud-guest" ? {
  projectUrl: host.projectUrl, // the shared project file
  saveUrl: host.saveUrl,       // where saves go
  title: projectNameFromFile(host.projectName || ""),
  name: host.guestName || "",  // the name the owner gave the link
  etag: null
} : null;

// Leaving with unsaved changes asks first. What was last opened or saved is kept as text to compare with.
// A save passes in the text it sent, so changes made while it uploaded still count as unsaved.
let savedSnapshot = null;
function markSaved(snapshot = JSON.stringify(slides)) {
  savedSnapshot = snapshot;
}
function hasUnsavedChanges() {
  return savedSnapshot !== null && savedSnapshot !== JSON.stringify(slides);
}
window.addEventListener("beforeunload", (e) => {
  if ((nextcloud || guest) && hasUnsavedChanges()) e.preventDefault();
});

// Saves run one at a time, so an autosave and a press of Save never both send the same version tag
let saveQueue = Promise.resolve();
function saveSerially(save) {
  const run = saveQueue.then(save);
  saveQueue = run.catch(() => {});
  return run;
}

// AUTOSAVE: once a carousel has been saved (or, for a guest, opened through an edit link), changes save themselves
// a few seconds after the last one. Saving sends the whole carousel, photos included, so it waits for a pause rather
// than saving on every keystroke, and only when something actually changed. It can be turned off in the header.
var autosaveTimer = null; // var, not let: updateInterface() may call scheduleAutosave() before this line has run
const AUTOSAVE_DELAY = 3000;
const AUTOSAVE_RETRY = 30000;
// paused: a save clashed with someone else's and they chose Cancel, so asking again after every edit would nag;
// the next Save (button or Ctrl/⌘+S) settles it and autosave carries on
const autosave = { on: localStorage.getItem("carousel-autosave") !== "off", failed: false, paused: false };
const saveState = document.getElementById("save-state");

function canAutosave() {
  return autosave.on && !autosave.paused && savedSnapshot !== null && (guest ? !!guest.etag : !!(nextcloud && nextcloud.file));
}

function scheduleAutosave(delay = AUTOSAVE_DELAY) {
  if (!document.documentElement.dataset.host?.startsWith("nextcloud")) return;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(runAutosave, delay);
}

function showSaveState(text, isError = false) {
  saveState.textContent = text;
  saveState.classList.toggle("is-error", isError);
}

async function runAutosave() {
  clearTimeout(autosaveTimer);
  if (!canAutosave()) return;
  // Waits while a dialog is open (it may be the conflict question from a save already under way)
  if (ncDialog.open) return scheduleAutosave();
  if (!hasUnsavedChanges()) return;
  try {
    showSaveState("Saving…");
    const saved = await saveSerially(() => (guest ? guestSave({ quiet: true }) : saveToNextcloud({ quiet: true })));
    autosave.failed = false;
    if (saved === false && hasUnsavedChanges()) {
      autosave.paused = true;
      showSaveState("Not saved · press Save", true);
    }
  } catch (err) {
    console.error(err);
    showSaveState("Couldn't autosave", true);
    // Says why once, not on every retry
    if (!autosave.failed) setMessage("Error: " + err.message + " Autosave tries again shortly.");
    autosave.failed = true;
    scheduleAutosave(AUTOSAVE_RETRY);
  }
}

function savedAt() {
  autosave.paused = false;
  return "Saved " + new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

if (nextcloud || guest) {
  // Any edit: typing, picking, clicking a button, dragging the photo or a slide
  ["input", "change", "click", "pointerup", "drop", "wheel"].forEach((type) => document.addEventListener(type, () => scheduleAutosave(), { capture: true, passive: true }));
  // Leaving the tab (or locking a phone) saves straight away rather than waiting
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") runAutosave(); });
  const toggle = document.getElementById("autosave-toggle");
  toggle.checked = autosave.on;
  toggle.addEventListener("change", () => {
    autosave.on = toggle.checked;
    localStorage.setItem("carousel-autosave", autosave.on ? "on" : "off");
    showSaveState(autosave.on ? "" : "Autosave off");
    if (autosave.on) runAutosave();
  });
  if (!autosave.on) showSaveState("Autosave off");
}

// A file's version tag from a response. The web server's compression can add -zstd, -gzip or -br to it, which
// Nextcloud wouldn't recognise when it comes back in If-Match.
function etagOf(response) {
  const tag = response.headers.get("ETag");
  return tag ? tag.replace(/^W\//, "").replace(/-(zstd|gzip|br|deflate)"$/, '"') : null;
}

// Asked when a save finds the carousel was saved by someone else since it was opened here
function askAboutConflict() {
  return askDialog({
    title: "Changed since you opened it",
    body: [
      paragraph("Someone else saved this carousel after you opened it, perhaps through an edit link. Saving now replaces their changes."),
      paragraph("Load theirs to see their version (your changes since your last save are lost), or save yours over it.")
    ],
    actions: [{ label: "Load theirs", value: "reload" }, { label: "Save mine over it", value: "overwrite" }, { label: "Cancel", value: "", primary: true }]
  });
}
const PROJECT_EXTENSION = ".carousel.json";

// Nextcloud needs its request token on every change. The Nextcloud page around the editor's frame keeps a fresh
// one; the one in the page is the fallback.
function requestToken() {
  try {
    if (window.parent !== window && window.parent.OC && window.parent.OC.requestToken) return window.parent.OC.requestToken;
  } catch { /* not the same site */ }
  return host.requesttoken;
}

function projectNameFromFile(name) {
  return name.endsWith(".carousel.json") ? name.slice(0, -".carousel.json".length) : name.replace(/\.json$/i, "");
}

function projectName(path) {
  const name = path.split("/").pop();
  return name.endsWith(PROJECT_EXTENSION) ? name.slice(0, -PROJECT_EXTENSION.length) : name.replace(/\.json$/i, "");
}

async function dav(method, path, { body, headers = {} } = {}) {
  const url = nextcloud.dav + path.split("/").map(encodeURIComponent).join("/");
  return fetch(url, { method, body, credentials: "same-origin", headers: { requesttoken: requestToken(), ...headers } });
}

async function listProjects() {
  const response = await dav("PROPFIND", nextcloud.folder, {
    headers: { Depth: "1", "Content-Type": "application/xml; charset=utf-8" },
    body: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getlastmodified/><d:resourcetype/></d:prop></d:propfind>'
  });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`Couldn't read your ${nextcloud.folder} folder (${response.status}).`);
  const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
  return [...xml.getElementsByTagNameNS("DAV:", "response")]
    .filter((entry) => entry.getElementsByTagNameNS("DAV:", "collection").length === 0)
    .map((entry) => ({
      name: decodeURIComponent(entry.getElementsByTagNameNS("DAV:", "href")[0].textContent.split("/").filter(Boolean).pop()),
      modified: new Date(entry.getElementsByTagNameNS("DAV:", "getlastmodified")[0]?.textContent || 0)
    }))
    // A carousel's sets file sits next to it (see SETS)
    .filter((file) => file.name.toLowerCase().endsWith(".json") && !file.name.toLowerCase().endsWith(SETS_EXTENSION))
    .sort((a, b) => b.modified - a.modified);
}

async function ocs(method, params, suffix = "") {
  const url = new URL(nextcloud.shares + suffix, location.href);
  url.searchParams.set("format", "json");
  let body;
  if (method === "GET" || method === "DELETE") Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  else body = new URLSearchParams(params);
  const response = await fetch(url, {
    method, body, credentials: "same-origin",
    headers: { "OCS-APIRequest": "true", requesttoken: requestToken(), Accept: "application/json" }
  });
  const json = await response.json().catch(() => null);
  const meta = json && json.ocs && json.ocs.meta;
  if (!response.ok || !meta || meta.status !== "ok") throw new Error((meta && meta.message) || `Nextcloud said no (${response.status}).`);
  return json.ocs.data;
}

// One dialog for all three jobs. Resolves with the value of the button pressed, or "" for Esc.
const ncDialog = document.getElementById("nextcloud-dialog");
function askDialog({ title, body = [], actions, wide = false }) {
  ncDialog.classList.toggle("nc-dialog-wide", wide);
  document.getElementById("nextcloud-dialog-title").textContent = title;
  document.getElementById("nextcloud-dialog-body").replaceChildren(...body);
  document.getElementById("nextcloud-dialog-actions").replaceChildren(...actions.map(({ label, value, primary }) => {
    const button = document.createElement("button");
    button.value = value;
    button.textContent = label;
    button.className = "action-button " + (primary ? "bg-[#0c3150] text-white hover:bg-[#08243a]" : "border border-[#0c3150]/30 text-[#0c3150] bg-white hover:bg-[#f7f0df]");
    return button;
  }));
  ncDialog.returnValue = "";
  ncDialog.showModal();
  return new Promise((resolve) => ncDialog.addEventListener("close", () => resolve(ncDialog.returnValue), { once: true }));
}

function paragraph(text) {
  const p = document.createElement("p");
  p.textContent = text;
  return p;
}

function showNextcloudFile() {
  document.getElementById("nextcloud-file").textContent = nextcloud.file ? projectName(nextcloud.file) : "Not saved yet";
  document.getElementById("nextcloud-file").title = nextcloud.file || "";
}

// Asks for a name for a new carousel. Resolves with its path, or null if cancelled.
async function askSavePath() {
  const label = document.createElement("label");
  label.textContent = "Carousel name";
  label.htmlFor = "nextcloud-save-name";
  const input = document.createElement("input");
  input.id = "nextcloud-save-name";
  input.className = "field-control";
  input.maxLength = 120;
  input.value = nextcloud.file ? projectName(nextcloud.file) : "";
  setTimeout(() => input.select());
  const choice = await askDialog({
    title: "Save carousel",
    body: [paragraph(`It's saved in your ${nextcloud.folder} folder in Nextcloud Files.`), label, input],
    actions: [{ label: "Save", value: "save", primary: true }, { label: "Cancel", value: "" }]
  });
  // Slashes and characters Nextcloud refuses in file names become dashes
  const name = input.value.trim().replace(/[\\/:*?"<>|]+/g, "-").replace(/^\.+/, "");
  if (choice !== "save" || !name) return null;
  return `${nextcloud.folder}/${name}${PROJECT_EXTENSION}`;
}

async function saveToNextcloud({ askName = false, quiet = false } = {}) {
  let path = nextcloud.file;
  if (!path || askName) {
    path = await askSavePath();
    if (!path) return false;
    const exists = await dav("HEAD", path);
    if (exists.ok && path !== nextcloud.file) {
      const replace = await askDialog({
        title: "Replace it?",
        body: [paragraph(`There's already a carousel called "${projectName(path)}". Saving replaces it.`)],
        actions: [{ label: "Replace", value: "replace", primary: true }, { label: "Cancel", value: "" }]
      });
      if (replace !== "replace") return false;
    }
  }
  if (!quiet) setMessage("Saving to Nextcloud…");
  const folder = await dav("MKCOL", nextcloud.folder);
  // 405 means the folder is already there
  if (!folder.ok && folder.status !== 405) throw new Error(`Couldn't create your ${nextcloud.folder} folder (${folder.status}).`);
  const body = JSON.stringify(slides);
  // Saving over the open file only if it's still the version opened here; a guest may have saved since
  const checked = path === nextcloud.file && nextcloud.etag;
  let saved = await dav("PUT", path, { body, headers: { "Content-Type": "application/json", ...(checked ? { "If-Match": nextcloud.etag } : {}) } });
  if (saved.status === 412) {
    setMessage("");
    const choice = await askAboutConflict();
    if (choice === "reload") {
      await loadFromNextcloud(path);
      return false;
    }
    if (choice !== "overwrite") return false;
    setMessage("Saving to Nextcloud…");
    saved = await dav("PUT", path, { body, headers: { "Content-Type": "application/json" } });
  }
  if (!saved.ok) throw new Error(`Couldn't save the carousel (${saved.status}).`);
  nextcloud.etag = etagOf(saved);
  markSaved(body);
  const renamed = nextcloud.file !== path;
  nextcloud.file = path;
  if (renamed) loadBucket();
  showNextcloudFile();
  showSaveState(savedAt());
  if (!quiet) setMessage(`Saved "${projectName(path)}" to ${nextcloud.folder}.${autosave.on ? " Changes now save automatically." : ""}`);
  return true;
}

function el(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function formatDate(date, withTime = false) {
  if (!date || isNaN(date)) return "";
  return withTime ? date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function reviewLinkFor(share) {
  return nextcloud.reviewUrl.replace("__TOKEN__", encodeURIComponent(share.token));
}

// A Copy button for a link. Falls back to selecting the text when the browser won't allow the clipboard.
function copyButton(link, input = null) {
  const copy = el("button", "action-button bg-[#1e8885] text-white hover:bg-[#176e6b]", "Copy");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(link);
      copy.textContent = "Copied";
    } catch {
      if (input) input.select();
      copy.textContent = "Press ⌘C / Ctrl+C";
    }
    setTimeout(() => { copy.textContent = "Copy"; }, 2500);
  });
  return copy;
}

async function loadFromNextcloud(path) {
  setMessage(`Opening "${projectName(path)}"…`);
  const response = await dav("GET", path);
  if (!response.ok) throw new Error(`Couldn't open the carousel (${response.status}).`);
  const opened = parseProject(await response.text());
  nextcloud.file = path;
  nextcloud.etag = etagOf(response);
  showNextcloudFile();
  replaceSlides(opened);
  markSaved();
  showSaveState("");
  setMessage(`Opened "${projectName(path)}".`);
  loadBucket();
}

// Review links are Nextcloud public link shares on the project files. Returns them by file name, newest first.
async function listReviewLinks() {
  const shares = await ocs("GET", { path: nextcloud.folder, subfiles: "true", reshares: "false" });
  const byFile = new Map();
  shares
    .filter((share) => share.share_type === 3 && share.item_type === "file")
    .forEach((share) => {
      const name = String(share.path || share.file_target || "").split("/").pop();
      if (!byFile.has(name)) byFile.set(name, []);
      byFile.get(name).push(share);
    });
  byFile.forEach((list) => list.sort((a, b) => b.stime - a.stime));
  return byFile;
}

// CAROUSELS: every saved carousel, with its review links. Open one, or copy, add and remove its links.
async function openLibrary() {
  setMessage("Looking in your Carousels folder…");
  const files = await listProjects();
  const links = files.length ? await listReviewLinks() : new Map();
  setMessage("");
  const body = el("div", "nc-library-wrap");
  renderLibrary(body, files, links);
  const choice = await askDialog({ title: "Your carousels", body: [body], actions: [{ label: "Close", value: "" }], wide: true });
  if (choice.startsWith("open:")) {
    await runAutosave();
    await saveQueue;
  }
  if (choice.startsWith("open:")) await loadFromNextcloud(`${nextcloud.folder}/${choice.slice(5)}`);
}

// Moves a carousel to Nextcloud's trash, with its sets file (and so its picks links). Exported slides stay.
// Deleting the open carousel leaves its slides in the editor as a new, unsaved carousel.
async function deleteCarousel(path) {
  const response = await dav("DELETE", path);
  if (!response.ok && response.status !== 404) throw new Error(`Couldn't delete the carousel (${response.status}).`);
  const sets = await dav("DELETE", `${nextcloud.folder}/${projectName(path)}${SETS_EXTENSION}`);
  if (!sets.ok && sets.status !== 404) console.warn("Couldn't delete the sets file", sets.status);
  if (path === nextcloud.file) {
    nextcloud.file = null;
    nextcloud.etag = null;
    clearTimeout(autosaveTimer);
    showNextcloudFile();
    showSaveState("");
    loadBucket();
  }
}

function renderLibrary(container, files, links, notice = "") {
  const refresh = async (message = "") => renderLibrary(container, files, await listReviewLinks(), message);
  // Runs a change, then redraws the list; failures show at the top of the dialog
  const run = (button, action) => async () => {
    button.disabled = true;
    try {
      await action();
    } catch (err) {
      console.error(err);
      renderLibrary(container, files, links, "Error: " + err.message);
    }
  };

  const parts = [];
  if (notice) parts.push(el("p", notice.startsWith("Error") ? "nc-notice is-error" : "nc-notice", notice));
  if (!files.length) {
    parts.push(paragraph(`There are no carousels in your ${nextcloud.folder} folder yet. Save one to see it here.`));
    container.replaceChildren(...parts);
    return;
  }

  const list = el("ul", "nc-library");
  files.forEach((file) => {
    const path = `${nextcloud.folder}/${file.name}`;
    const item = el("li", "nc-carousel");

    const head = el("div", "nc-carousel-head");
    const title = el("div", "nc-carousel-title");
    title.append(el("strong", "", projectName(file.name)));
    if (path === nextcloud.file) title.append(el("span", "nc-badge", "Open now"));
    title.append(el("small", "", "Saved " + formatDate(file.modified, true)));
    const open = el("button", "action-button bg-[#0c3150] text-white hover:bg-[#08243a]", "Open");
    open.value = "open:" + file.name;
    // Delete asks in place first. The file goes to Nextcloud's trash, with the carousel's sets file; its links stop working.
    const del = el("button", "action-button border border-[#b65045] text-[#9d382f] bg-transparent hover:bg-[#f8dfd8]", "Delete");
    del.type = "button";
    const headButtons = el("div", "nc-link-buttons");
    del.addEventListener("click", () => {
      const confirm = el("div", "nc-link-buttons");
      const yes = el("button", "action-button bg-[#9d382f] text-white hover:bg-[#b65045]", "Delete carousel");
      yes.type = "button";
      const no = el("button", "action-button border border-[#0c3150]/30 text-[#0c3150] bg-white hover:bg-[#f7f0df]", "Keep");
      no.type = "button";
      no.addEventListener("click", () => confirm.replaceWith(headButtons));
      yes.addEventListener("click", run(yes, async () => {
        await deleteCarousel(path);
        files = files.filter((f) => f !== file);
        await refresh(`Deleted "${projectName(file.name)}". Its links no longer work. It's in Nextcloud's Deleted files if you need it back.`);
      }));
      const shares = (links.get(file.name) || []).length;
      confirm.append(el("small", "nc-confirm-text", shares ? `Its ${shares} link${shares === 1 ? "" : "s"} will stop working.` : "It goes to Nextcloud's Deleted files."), no, yes);
      headButtons.replaceWith(confirm);
    });
    headButtons.append(del, open);
    head.append(title, headButtons);

    const linkList = el("ul", "nc-links");
    const shares = links.get(file.name) || [];
    if (!shares.length) linkList.append(el("li", "nc-links-empty", "No links yet"));
    shares.forEach((share) => {
      const row = el("li", "nc-link");
      const info = el("div", "nc-link-info");
      const canEdit = (share.permissions & 2) !== 0;
      const label = el("span", "nc-link-label", share.label || (canEdit ? "Edit link" : "Review link"));
      label.append(el("span", canEdit ? "nc-badge nc-badge-edit" : "nc-badge nc-badge-view", canEdit ? "Can edit" : "View only"));
      info.append(label);
      const meta = ["Created " + formatDate(new Date(share.stime * 1000))];
      if (share.expiration) {
        const expires = new Date(share.expiration.replace(" ", "T"));
        meta.push((expires < new Date() ? "Expired " : "Expires ") + formatDate(expires));
      }
      if (share.password) meta.push("Has a password, so the review page won't open it");
      info.append(el("small", "", meta.join(" · ")));

      const link = reviewLinkFor(share);
      const buttons = el("div", "nc-link-buttons");
      const view = el("a", "action-button border border-[#0c3150]/30 text-[#0c3150] bg-white hover:bg-[#f7f0df]", "View");
      view.href = link;
      view.target = "_blank";
      view.rel = "noopener";
      const remove = el("button", "action-button border border-[#b65045] text-[#9d382f] bg-transparent hover:bg-[#f8dfd8]", "Remove");
      remove.type = "button";
      remove.addEventListener("click", () => {
        // Ask in place, so a stray click can't remove a link someone is using
        const confirm = el("div", "nc-link-buttons");
        const yes = el("button", "action-button bg-[#9d382f] text-white hover:bg-[#b65045]", "Remove link");
        yes.type = "button";
        const no = el("button", "action-button border border-[#0c3150]/30 text-[#0c3150] bg-white hover:bg-[#f7f0df]", "Keep");
        no.type = "button";
        no.addEventListener("click", () => confirm.replaceWith(buttons));
        yes.addEventListener("click", run(yes, async () => {
          await ocs("DELETE", {}, "/" + encodeURIComponent(share.id));
          await refresh(`Removed the link${share.label ? ` "${share.label}"` : ""}. It no longer works.`);
        }));
        confirm.append(el("small", "nc-confirm-text", "Anyone using it will lose access."), no, yes);
        buttons.replaceWith(confirm);
      });
      buttons.append(copyButton(link), view, remove);
      row.append(info, buttons);
      linkList.append(row);
    });

    const add = el("button", "nc-add-link", "+ New link");
    add.type = "button";
    add.addEventListener("click", () => {
      const form = el("div", "nc-new-link");
      const access = el("select", "field-control nc-access");
      access.setAttribute("aria-label", "What the link allows");
      [["view", "Can view"], ["edit", "Can edit"]].forEach(([value, text]) => {
        const option = el("option", "", text);
        option.value = value;
        access.append(option);
      });
      const labelInput = el("input", "field-control");
      labelInput.maxLength = 120;
      // An edit link needs a name, so its edits can be told apart: it's the name the guest edits under
      const setPlaceholder = () => {
        const edit = access.value === "edit";
        labelInput.placeholder = edit ? "Their name (needed), e.g. Jane" : "Label, e.g. For Jane";
        labelInput.setAttribute("aria-label", edit ? "Name of the person who'll edit" : "Label for the link");
        labelInput.required = edit;
      };
      setPlaceholder();
      access.addEventListener("change", () => { setPlaceholder(); labelInput.focus(); });
      const dateLabel = el("label", "nc-date-label", "Expires");
      const dateInput = el("input", "field-control");
      dateInput.type = "date";
      dateInput.min = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      dateInput.setAttribute("aria-label", "Expiry date (optional)");
      dateLabel.append(dateInput);
      const create = el("button", "action-button bg-[#1e8885] text-white hover:bg-[#176e6b]", "Create link");
      create.type = "button";
      const cancel = el("button", "action-button border border-[#0c3150]/30 text-[#0c3150] bg-white hover:bg-[#f7f0df]", "Cancel");
      cancel.type = "button";
      cancel.addEventListener("click", () => form.replaceWith(add));
      create.addEventListener("click", run(create, async () => {
        const edit = access.value === "edit";
        const name = labelInput.value.trim();
        if (edit && !name) {
          create.disabled = false;
          labelInput.focus();
          labelInput.reportValidity();
          return;
        }
        if (edit) {
          await createEditLink(path, name, dateInput.value);
        } else {
          const params = { path, shareType: "3", permissions: "1", label: name };
          if (dateInput.value) params.expireDate = dateInput.value;
          await ocs("POST", params);
        }
        await refresh(edit
          ? `Created an edit link for ${name}. Anyone with it can change this carousel, so send it only to them.`
          : "Created a new review link. Copy it to send it.");
      }));
      // Enter in the label makes the link instead of closing the dialog
      labelInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); create.click(); } });
      form.append(access, labelInput, dateLabel, cancel, create);
      add.replaceWith(form);
      labelInput.focus();
    });

    item.append(head, linkList, add);
    list.append(item);
  });
  parts.push(list);
  container.replaceChildren(...parts);
}

// Makes a link that lets the named person edit the carousel. Nextcloud quietly drops edit permission when public
// editing is turned off, so that case is undone and reported.
async function createEditLink(path, name, expireDate = "") {
  const params = { path, shareType: "3", permissions: "3", label: name };
  if (expireDate) params.expireDate = expireDate;
  const share = await ocs("POST", params);
  if (!(share.permissions & 2)) {
    await ocs("DELETE", {}, "/" + encodeURIComponent(share.id));
    throw new Error("Nextcloud wouldn't make an editable link. An admin may have turned off editing through public links (\"Allow public uploads\" in Sharing settings).");
  }
  return share;
}

// A read-only box holding a link, with Copy and Open
function linkRow(link, label) {
  const row = el("div", "nc-link-row");
  const input = el("input", "field-control");
  input.readOnly = true;
  input.value = link;
  input.setAttribute("aria-label", label);
  const open = el("a", "action-button border border-[#0c3150]/30 text-[#0c3150] bg-white hover:bg-[#f7f0df]", "Open");
  open.href = link;
  open.target = "_blank";
  open.rel = "noopener";
  row.append(input, copyButton(link, input), open);
  return row;
}

// SHARE: saves, then shows the general view-only review link (finding or making it), and offers an edit link
// for a named person
async function getReviewLink() {
  if (!(await saveToNextcloud())) return;
  setMessage("Getting the review link…");
  const path = nextcloud.file;
  const shares = await ocs("GET", { path, reshares: "false" });
  const now = new Date();
  // The general link: view only, no label (so not one made for a particular person), no password, not expired
  let share = shares.find((s) => s.share_type === 3 && !(s.permissions & 2) && !s.label && !s.password && !(s.expiration && new Date(s.expiration.replace(" ", "T")) < now));
  if (!share) share = await ocs("POST", { path, shareType: "3", permissions: "1" });
  setMessage("");

  const view = el("section", "nc-share-section");
  view.append(
    el("h3", "", "View only"),
    paragraph("Anyone with this link sees the carousel read-only, without signing in. It always shows the last saved version."),
    linkRow(reviewLinkFor(share), "Review link")
  );

  const edit = el("section", "nc-share-section");
  const form = el("div", "nc-link-row");
  const nameInput = el("input", "field-control");
  nameInput.placeholder = "Their name, e.g. Jane";
  nameInput.maxLength = 120;
  nameInput.setAttribute("aria-label", "Name of the person who'll edit");
  const make = el("button", "action-button bg-[#1e8885] text-white hover:bg-[#176e6b]", "Make edit link");
  make.type = "button";
  const status = el("p", "nc-notice");
  status.hidden = true;
  make.addEventListener("click", async () => {
    const name = nameInput.value.trim();
    if (!name) {
      status.hidden = false;
      status.className = "nc-notice is-error";
      status.textContent = "Type their name first. It's shown to them while they edit, and in Carousels.";
      nameInput.focus();
      return;
    }
    make.disabled = true;
    try {
      const editShare = await createEditLink(path, name);
      form.replaceWith(linkRow(reviewLinkFor(editShare), `Edit link for ${name}`));
      status.hidden = false;
      status.className = "nc-notice";
      status.textContent = `Made an edit link for ${name}. Anyone with it can change this carousel, so send it only to them. Remove it in Carousels when they're done.`;
    } catch (err) {
      console.error(err);
      make.disabled = false;
      status.hidden = false;
      status.className = "nc-notice is-error";
      status.textContent = "Error: " + err.message;
    }
  });
  // Enter makes the link instead of closing the dialog
  nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); make.click(); } });
  form.append(nameInput, make);
  edit.append(
    el("h3", "", "Let someone edit"),
    paragraph("Makes a link for one person that opens the editor. When they save, your carousel changes too."),
    form,
    status
  );

  await askDialog({
    title: "Share \u201c" + projectName(path) + "\u201d",
    body: [view, edit, el("p", "nc-share-footnote", "All links, with labels, expiry dates and Remove, are in Carousels.")],
    actions: [{ label: "Done", value: "done", primary: true }],
    wide: true
  });
}

// EXPORT MENU (Nextcloud): closes after a choice, a click elsewhere or Esc
const exportMenu = document.getElementById("export-menu");
function closeExportMenu() {
  exportMenu.open = false;
}
document.addEventListener("click", (e) => {
  if (exportMenu.open && !exportMenu.contains(e.target)) closeExportMenu();
});
exportMenu.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeExportMenu();
    exportMenu.querySelector("summary").focus();
  }
});

// Saves the carousel, then writes every slide as a PNG into a folder next to it: /Carousels/<name>/slide-01.png …
// Each export replaces the last, and slide files beyond the current number of slides go to the trash.
async function exportSlidesToNextcloud() {
  closeExportMenu();
  if (!(await saveToNextcloud())) return;
  const name = projectName(nextcloud.file);
  const folder = `${nextcloud.folder}/${name}`;
  const made = await dav("MKCOL", folder);
  if (!made.ok && made.status !== 405) throw new Error(`Couldn't create the folder ${folder} (${made.status}).`);

  for (let i = 0; i < slides.length; i++) {
    setMessage(`Saving slide ${i + 1} of ${slides.length} to Nextcloud…`);
    const [file] = await renderSlidesToFiles({ mimeType: "image/png", quality: 1, extension: "png" }, [i]);
    const put = await dav("PUT", `${folder}/slide-${String(i + 1).padStart(2, "0")}.png`, { body: file, headers: { "Content-Type": "image/png" } });
    if (!put.ok) throw new Error(`Couldn't save slide ${i + 1} (${put.status}).`);
  }

  // Slides from a longer earlier export would otherwise linger at the end of the folder
  const listing = await dav("PROPFIND", folder, { headers: { Depth: "1" } });
  if (listing.ok) {
    const xml = new DOMParser().parseFromString(await listing.text(), "application/xml");
    const leftovers = [...xml.getElementsByTagNameNS("DAV:", "href")]
      .map((href) => decodeURIComponent(href.textContent.split("/").filter(Boolean).pop()))
      .filter((file) => { const m = /^slide-(\d+)\.png$/.exec(file); return m && Number(m[1]) > slides.length; });
    for (const file of leftovers) await dav("DELETE", `${folder}/${file}`);
  }
  setMessage(`Saved ${slides.length} slides to ${folder}.`);

  const webroot = nextcloud.dav.split("/remote.php/")[0];
  const filesLink = el("a", "action-button bg-[#1e8885] text-white hover:bg-[#176e6b]", "Open the folder in Files");
  filesLink.href = `${webroot}/index.php/apps/files/?dir=${encodeURIComponent(folder)}`;
  filesLink.target = "_blank";
  filesLink.rel = "noopener";
  await askDialog({
    title: "Slides saved to Nextcloud",
    body: [
      paragraph(`${slides.length} slides are in ${folder}, as slide-01.png onwards, ready to download or post from any device.`),
      paragraph("Exporting again replaces them."),
      filesLink
    ],
    actions: [{ label: "Done", value: "done", primary: true }]
  });
}

// SETS: Nextcloud folders (one per set of a shoot) linked to the carousel. The Sets dialog lists each folder's
// photos as they are in Files now, so photos added later show up and deleted ones are noticed. Photos go in and out
// of the carousel from there, and picks links let models heart their favourites (see nextcloud/picks/).
// The folders are kept in /Carousels/<name>.sets.json, next to the carousel: {"sets": [{"path": "/Photos/Shoot/Set 1"}]}.
// A slide made from a set photo remembers where it came from in photoSource: { fileId, set }.
const SETS_EXTENSION = ".sets.json";
const SET_PHOTO_SIZE = 3200; // the long edge of the preview a slide gets: more than the 2160 × 2700 export needs

function setsFilePath() {
  return `${nextcloud.folder}/${projectName(nextcloud.file)}${SETS_EXTENSION}`;
}

async function readSetsFile() {
  const response = await dav("GET", setsFilePath());
  if (response.status === 404) return { sets: [] };
  if (!response.ok) throw new Error(`Couldn't read the carousel's sets (${response.status}).`);
  const data = await response.json().catch(() => ({}));
  const sets = Array.isArray(data.sets) ? data.sets.filter((set) => set && typeof set.path === "string" && set.path) : [];
  return { sets };
}

async function writeSetsFile(data) {
  const response = await dav("PUT", setsFilePath(), { body: JSON.stringify(data, null, 2), headers: { "Content-Type": "application/json" } });
  if (!response.ok) throw new Error(`Couldn't save the carousel's sets (${response.status}).`);
}

// A folder's sub-folders and photos (images directly in it), in file name order. null if the folder is gone.
async function listFolder(path) {
  const response = await dav("PROPFIND", path, {
    headers: { Depth: "1", "Content-Type": "application/xml; charset=utf-8" },
    body: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:prop><d:resourcetype/><d:getcontenttype/><oc:fileid/></d:prop></d:propfind>'
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Couldn't read the folder ${path} (${response.status}).`);
  const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
  const folders = [];
  const photos = [];
  [...xml.getElementsByTagNameNS("DAV:", "response")].slice(1).forEach((entry) => {
    const name = decodeURIComponent(entry.getElementsByTagNameNS("DAV:", "href")[0].textContent.split("/").filter(Boolean).pop());
    if (name.startsWith(".")) return;
    if (entry.getElementsByTagNameNS("DAV:", "collection").length) {
      folders.push({ name, path: `${path.replace(/\/$/, "")}/${name}` });
      return;
    }
    const type = entry.getElementsByTagNameNS("DAV:", "getcontenttype")[0]?.textContent || "";
    const id = Number(entry.getElementsByTagNameNS("http://owncloud.org/ns", "fileid")[0]?.textContent);
    if (type.startsWith("image/") && id) photos.push({ id, name, path: `${path.replace(/\/$/, "")}/${name}` });
  });
  return { folders: folders.sort(byName), photos: photos.sort(byName) };
}

// A preview of a set photo, from the app (which checks the photo is in one of this carousel's sets)
function previewUrl(id, size) {
  // A guest on an edit link gets them through the link
  if (guest) return new URL(`${host.setsUrl}/photo/${encodeURIComponent(id)}/${size}`, location.href).href;
  const url = new URL(host.setPhotoUrl, location.href);
  url.search = new URLSearchParams({ path: setsFilePath(), fileId: id, size }).toString();
  return url.href;
}

async function setsApi(method, params) {
  const url = new URL(host.setsUrl, location.href);
  let body;
  if (method === "GET") Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  else body = new URLSearchParams(params);
  const response = await fetch(url, { method, body, credentials: "same-origin", headers: { requesttoken: requestToken(), Accept: "application/json" } });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error((data && data.message) || `Nextcloud said no (${response.status}).`);
  return data;
}

const slideFileId = (slide) => (slide.photoSource && slide.imageUrl ? slide.photoSource.fileId : null);
function slidesWithPhoto(id) {
  return slides.filter((slide) => slideFileId(slide) === id);
}

// Puts set photos in the carousel, one slide each, in the open slide's style: empty slides fill first, then new
// slides go at the end. Each slide gets a preview sized for the export rather than the original file, which keeps
// the carousel file small. The original's first megabyte is read for the AI metadata check.
// A set photo for a slide: a preview sized for the export, and what its metadata says about AI
async function fetchSetPhoto(photo) {
  let response;
  try {
    response = await fetch(previewUrl(photo.id, SET_PHOTO_SIZE), { credentials: "same-origin" });
  } catch (err) {
    throw new Error(`Couldn't load ${photo.name}: the connection to Nextcloud failed.`);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(`Couldn't load ${photo.name} (${(data && data.message) || response.status}).`);
  }
  const imageUrl = await fileToDataUrl(await response.blob());
  // The AI check is a bonus: a photo still goes in if its original can't be read (a guest can't read originals)
  let aiFlags = [];
  if (photo.path) try {
    const start = await dav("GET", photo.path, { headers: { Range: "bytes=0-1048575" } });
    if (start.ok) aiFlags = await checkPhotoForAi(await start.blob());
  } catch (err) {
    console.warn("Couldn't read the start of " + photo.path + " for the AI check", err);
  }
  return { imageUrl, aiFlags };
}

// A new slide in the style of another: a text-only or stacked slide would hide or half-show the photo
function newSlideLike(style) {
  const slide = createBlankSlide();
  if (style.layout === "text-first") slide.layout = "text-first";
  ["font", "frame", "frameColor", "borderColor", "hideBorder", "imageFit"].forEach((key) => { if (style[key] !== undefined) slide[key] = style[key]; });
  return slide;
}

// Puts a set photo on a slide as photo 1, uncropped
function putSetPhoto(slide, photo, setPath, { imageUrl, aiFlags }) {
  Object.assign(slide, { imageUrl, imageName: photo.name, aiFlags, photoZoom: 1, photoSource: { fileId: photo.id, set: setPath } });
  if (slide.focal === "custom") setPhotoPosition(slide, { x: 50, y: 50 });
}


// Takes the slides showing these photos out of the carousel. The last slide is never removed, only emptied.
function takeOutPhotos(ids) {
  const out = new Set(ids);
  const open = slides[activeIndex];
  const keep = slides.filter((slide) => !out.has(slideFileId(slide)));
  const removed = slides.length - keep.length;
  if (!removed) return 0;
  slides.length = 0;
  slides.push(...(keep.length ? keep : [createBlankSlide()]));
  activeIndex = Math.max(0, slides.indexOf(open));
  selectedSlides.clear();
  selectionAnchor = null;
  forgetShuffle();
  updateInterface();
  setMessage(`Took ${removed} slide${removed === 1 ? "" : "s"} out of the carousel.`);
  return removed;
}

async function openSets() {
  if (!(await saveToNextcloud())) return;
  setMessage("Reading the carousel's sets…");
  const view = { data: await readSetsFile(), listings: new Map(), links: [], browsing: null, notice: "" };
  await refreshSets(view);
  setMessage("");
  const body = el("div", "nc-sets-wrap");
  view.container = body;
  renderSets(view);
  await askDialog({ title: `Sets for “${projectName(nextcloud.file)}”`, body: [body], actions: [{ label: "Done", value: "done", primary: true }], wide: true });
  showBucket(view);
}

// Reads every set folder and the picks links again
async function refreshSets(view) {
  const listings = await Promise.all(view.data.sets.map((set) => listFolder(set.path).catch(() => null)));
  view.listings = new Map(view.data.sets.map((set, i) => [set.path, listings[i]]));
  view.links = (await setsApi("GET", { path: setsFilePath() })).links;
}

// Who picked each photo: file id → names
function picksByPhoto(view) {
  const byPhoto = new Map();
  view.links.forEach((link) => link.picks.forEach((id) => {
    if (!byPhoto.has(id)) byPhoto.set(id, []);
    byPhoto.get(id).push(link.label || "Someone");
  }));
  return byPhoto;
}

function renderSets(view) {
  const container = view.container;
  // Runs a change, then redraws; a failure shows at the top of the dialog
  const run = (button, action) => async () => {
    if (button) button.disabled = true;
    try {
      view.notice = (await action()) || "";
    } catch (err) {
      console.error(err);
      view.notice = "Error: " + err.message;
      setMessage("");
    }
    renderSets(view);
  };
  const smallButton = (text, kind = "outline") => {
    const button = el("button", "action-button " + (kind === "primary" ? "bg-[#1e8885] text-white hover:bg-[#176e6b]" : kind === "danger" ? "border border-[#b65045] text-[#9d382f] bg-transparent hover:bg-[#f8dfd8]" : "border border-[#0c3150]/30 text-[#0c3150] bg-white hover:bg-[#f7f0df]"), text);
    button.type = "button";
    return button;
  };
  const picks = picksByPhoto(view);
  const parts = [];
  if (view.notice) parts.push(el("p", view.notice.startsWith("Error") ? "nc-notice is-error" : "nc-notice", view.notice));

  // PICKS LINKS
  const linksSection = el("section", "nc-share-section");
  linksSection.append(el("h3", "", "Picks links"), paragraph("Send a model their own link. They see every set below and tap a heart on their favourites, without signing in. They can't download the photos."));
  const linkList = el("ul", "nc-links");
  if (!view.links.length) linkList.append(el("li", "nc-links-empty", "No picks links yet"));
  view.links.forEach((link) => {
    const row = el("li", "nc-link");
    const info = el("div", "nc-link-info");
    const label = el("span", "nc-link-label", link.label || "Picks link");
    label.append(el("span", "nc-badge nc-badge-picks", `♥ ${link.picks.length} pick${link.picks.length === 1 ? "" : "s"}`));
    info.append(label);
    const meta = ["Created " + formatDate(new Date(link.created * 1000))];
    if (link.expires) meta.push("Expires " + formatDate(new Date(link.expires + "T00:00")));
    if (link.password) meta.push("Has a password, so the picks page won't open it");
    info.append(el("small", "", meta.join(" · ")));
    const buttons = el("div", "nc-link-buttons");
    const open = el("a", "action-button border border-[#0c3150]/30 text-[#0c3150] bg-white hover:bg-[#f7f0df]", "Open");
    open.href = link.url;
    open.target = "_blank";
    open.rel = "noopener";
    const remove = smallButton("Remove", "danger");
    remove.addEventListener("click", () => {
      const confirm = el("div", "nc-link-buttons");
      const yes = el("button", "action-button bg-[#9d382f] text-white hover:bg-[#b65045]", "Remove link");
      yes.type = "button";
      const no = smallButton("Keep");
      no.addEventListener("click", () => confirm.replaceWith(buttons));
      yes.addEventListener("click", run(yes, async () => {
        await ocs("DELETE", {}, "/" + encodeURIComponent(link.id));
        await refreshSets(view);
        return `Removed ${link.label ? link.label + "'s" : "the"} picks link. It no longer works, and its picks are gone.`;
      }));
      confirm.append(el("small", "nc-confirm-text", "Their picks go too."), no, yes);
      buttons.replaceWith(confirm);
    });
    buttons.append(copyButton(link.url), open, remove);
    row.append(info, buttons);
    linkList.append(row);
  });
  const form = el("div", "nc-link-row nc-picks-form");
  const nameInput = el("input", "field-control");
  nameInput.placeholder = "Model's name, e.g. Jane";
  nameInput.maxLength = 120;
  nameInput.setAttribute("aria-label", "Name of the model the link is for");
  const make = smallButton("Make picks link", "primary");
  make.addEventListener("click", () => {
    const name = nameInput.value.trim();
    if (!name) { nameInput.focus(); view.notice = ""; return; }
    run(make, async () => {
      if (!view.data.sets.length) await writeSetsFile(view.data);
      const link = await setsApi("POST", { path: setsFilePath(), label: name });
      await refreshSets(view);
      try { await navigator.clipboard.writeText(link.url); } catch { /* the Copy button is there */ }
      return `Made a picks link for ${name}${view.data.sets.length ? "" : ". Add a set so they have photos to see"}. It's copied, ready to send.`;
    })();
  });
  nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); make.click(); } });
  form.append(nameInput, make);
  linksSection.append(linkList, form);

  // THE SETS
  const setsSection = el("section", "nc-share-section");
  setsSection.append(el("h3", "", "Sets"));
  if (!view.data.sets.length) setsSection.append(paragraph("No sets yet. Add the folders of a shoot, one per set. Their photos go in the Photo bucket under the preview, ready to drop into slides."));
  const list = el("ul", "nc-library nc-sets");
  view.data.sets.forEach((set) => {
    const listing = view.listings.get(set.path);
    const item = el("li", "nc-carousel nc-set");
    const head = el("div", "nc-carousel-head");
    const title = el("div", "nc-carousel-title");
    title.append(el("strong", "", set.path.split("/").filter(Boolean).pop() || set.path), el("small", "", set.path));
    head.append(title);
    item.append(head);

    if (!listing) {
      item.append(el("p", "nc-notice is-error", "This folder isn't there any more. It may have been moved, renamed or deleted."));
    }
    const photos = listing ? listing.photos : [];
    const inCarousel = photos.filter((photo) => slidesWithPhoto(photo.id).length);
    const picked = photos.filter((photo) => picks.has(photo.id));
    title.append(el("small", "", [
      `${photos.length} photo${photos.length === 1 ? "" : "s"}`,
      `${inCarousel.length} in the carousel`,
      picked.length ? `${picked.length} picked` : ""
    ].filter(Boolean).join(" · ")));

    // Sets are whole folders: their photos are picked from the Photo bucket, under the preview
    const unlink = smallButton("Unlink", "danger");
    unlink.title = "Stop using this folder. Its photos already in the carousel stay.";
    unlink.addEventListener("click", run(unlink, async () => {
      view.data.sets = view.data.sets.filter((s) => s.path !== set.path);
      await writeSetsFile(view.data);
      view.listings.delete(set.path);
      return `Unlinked ${set.path}. Its photos already in the carousel stay.`;
    }));
    head.append(unlink);
    list.append(item);
  });
  if (view.data.sets.length) setsSection.append(list);

  const toolbar = el("div", "nc-link-buttons nc-sets-toolbar");
  const add = smallButton("+ Add set folders");
  add.addEventListener("click", run(add, async () => {
    // Starts next to the last set added, as a shoot's sets are usually side by side
    const last = view.data.sets[view.data.sets.length - 1];
    let start = last ? last.path.split("/").slice(0, -1).join("/") || "/" : "/";
    let listing = await listFolder(start);
    if (!listing) { start = "/"; listing = await listFolder("/"); }
    if (!listing) throw new Error("Couldn't read your files.");
    view.browsing = { path: start, listing };
  }));
  const reload = smallButton("Check for new photos");
  reload.addEventListener("click", run(reload, async () => {
    await refreshSets(view);
    return "Up to date with Files.";
  }));
  toolbar.append(add);
  if (view.data.sets.length) toolbar.append(reload);
  setsSection.append(toolbar);
  if (view.browsing) setsSection.append(renderFolderBrowser(view, run, smallButton));

  parts.push(setsSection, linksSection);
  container.replaceChildren(...parts);
}

// Browses the user's folders to add sets: one folder, or all the sub-folders of a shoot folder at once
function renderFolderBrowser(view, run, smallButton) {
  const { path, listing } = view.browsing;
  const box = el("div", "nc-browser");
  const crumbs = el("div", "nc-browser-crumbs");
  const steps = path.split("/").filter(Boolean);
  [["Files", "/"], ...steps.map((name, i) => [name, "/" + steps.slice(0, i + 1).join("/")])].forEach(([name, target], i, all) => {
    if (i) crumbs.append(document.createTextNode(" / "));
    if (i === all.length - 1) { crumbs.append(el("strong", "", name)); return; }
    const crumb = el("button", "nc-browser-crumb", name);
    crumb.type = "button";
    crumb.addEventListener("click", run(crumb, async () => { view.browsing = { path: target, listing: await listFolder(target), ticked: view.browsing.ticked }; }));
    crumbs.append(crumb);
  });
  box.append(crumbs, el("p", "nc-browser-hint", "Tick each set folder you want, then press Add ticked folders. Click a folder's name to look inside it."));

  const linked = new Set(view.data.sets.map((set) => set.path));
  const folders = el("ul", "nc-browser-folders");
  if (!listing.folders.length) folders.append(el("li", "nc-links-empty", "No folders in here"));
  // Tick boxes pick several folders to add at once; clicking a name goes into the folder
  const ticked = view.browsing.ticked || (view.browsing.ticked = new Set());
  listing.folders.forEach((folder) => {
    const row = el("li");
    const tick = el("input");
    tick.type = "checkbox";
    tick.checked = ticked.has(folder.path);
    tick.disabled = linked.has(folder.path);
    tick.setAttribute("aria-label", "Add " + folder.name + " as a set");
    tick.addEventListener("change", () => {
      if (tick.checked) ticked.add(folder.path); else ticked.delete(folder.path);
      updateTicked();
    });
    row.append(tick);
    const open = el("button", "nc-browser-folder", "📁 " + folder.name);
    open.type = "button";
    open.addEventListener("click", run(open, async () => { view.browsing = { path: folder.path, listing: await listFolder(folder.path), ticked: view.browsing.ticked }; }));
    row.append(open);
    if (linked.has(folder.path)) row.append(el("span", "nc-badge", "Linked"));
    folders.append(row);
  });
  box.append(folders);

  const addSets = async (paths) => {
    const fresh = paths.filter((p) => !linked.has(p));
    if (!fresh.length) return "Those folders are already linked.";
    view.data.sets.push(...fresh.map((p) => ({ path: p })));
    await writeSetsFile(view.data);
    view.browsing = null;
    await refreshSets(view);
    return `Linked ${fresh.length} set${fresh.length === 1 ? "" : "s"}. Their photos are in the Photo bucket under the preview.`;
  };
  const buttons = el("div", "nc-link-buttons");
  const others = [];
  if (path !== "/" && listing.photos.length) {
    const useThis = smallButton(`Add this folder (${listing.photos.length} photo${listing.photos.length === 1 ? "" : "s"})`, "primary");
    useThis.disabled = linked.has(path);
    useThis.addEventListener("click", run(useThis, () => addSets([path])));
    buttons.append(useThis);
    others.push(useThis);
  }
  const useTicked = smallButton("", "primary");
  useTicked.addEventListener("click", run(useTicked, () => addSets([...ticked])));
  // With folders ticked, the ticked ones are the only thing to add, so the other buttons step aside
  function updateTicked() {
    useTicked.textContent = `Add ${ticked.size} ticked folder${ticked.size === 1 ? "" : "s"} as sets`;
    useTicked.style.display = ticked.size ? "" : "none";
    others.forEach((button) => { button.style.display = ticked.size ? "none" : ""; });
  }
  buttons.prepend(useTicked);
  if (listing.folders.length) {
    const useSubs = smallButton(`Add all ${listing.folders.length} sub-folder${listing.folders.length === 1 ? "" : "s"} as sets`, "primary");
    useSubs.addEventListener("click", run(useSubs, () => addSets(listing.folders.map((f) => f.path))));
    buttons.append(useSubs);
    others.push(useSubs);
  }
  const cancel = smallButton("Cancel");
  cancel.addEventListener("click", () => { view.browsing = null; view.notice = ""; renderSets(view); });
  buttons.append(cancel);
  updateTicked();
  box.append(buttons);
  return box;
}

// PHOTO BUCKET: every photo from the carousel's shoot sets, under the preview. Click a photo to look at it on the
// preview, then Put on this slide / Add as new slide (or Take out, for a ticked photo already in). Its ＋ adds it as
// a new slide straight away; dragging one onto the preview swaps the open slide's photo. Picks show as hearts.
// var, not const: renderRail() calls markBucket() and may run before this line
var bucket = { sets: [], picks: new Map(), set: "all", filter: "all", busy: false };
var bucketElement = document.getElementById("photo-bucket");

// Reads the sets and picks again and redraws the bucket. Hidden until the carousel is saved.
async function loadBucket() {
  if (guest) return loadGuestBucket();
  if (!nextcloud || !nextcloud.file) {
    bucketElement.hidden = true;
    return;
  }
  try {
    const view = { data: await readSetsFile(), listings: new Map(), links: [] };
    await refreshSets(view);
    showBucket(view);
  } catch (err) {
    console.error(err);
    bucketElement.hidden = false;
    document.getElementById("bucket-grid").replaceChildren(el("p", "bucket-empty is-error", "Couldn't read the sets: " + err.message));
  }
}

// An edit link's guest gets the sets, photos and picks in one go from the link
async function loadGuestBucket() {
  try {
    const response = await fetch(host.setsUrl, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) throw new Error(`Nextcloud said no (${response.status}).`);
    const data = await response.json();
    bucket.sets = (data.sets || []).map((set) => ({ path: set.path, name: set.name, photos: set.photos || [] }));
    bucket.picks = new Map(Object.entries(data.picks || {}).map(([id, names]) => [Number(id), names]));
    if (bucket.set !== "all" && !bucket.sets.some((set) => set.path === bucket.set)) bucket.set = "all";
    renderBucket();
  } catch (err) {
    console.error(err);
    bucketElement.hidden = false;
    document.getElementById("bucket-grid").replaceChildren(el("p", "bucket-empty is-error", "Couldn't read the photo sets: " + err.message));
  }
}

// Shows what the Sets dialog (or loadBucket) read
function showBucket(view) {
  bucket.sets = view.data.sets.map((set) => ({ path: set.path, name: set.path.split("/").filter(Boolean).pop() || set.path, photos: view.listings.get(set.path)?.photos || [] }));
  bucket.picks = picksByPhoto(view);
  if (bucket.set !== "all" && !bucket.sets.some((set) => set.path === bucket.set)) bucket.set = "all";
  renderBucket();
}

function renderBucket() {
  bucketElement.hidden = false;
  const chips = document.getElementById("bucket-sets");
  const chip = (label, value) => {
    const button = el("button", "bucket-chip" + (bucket.set === value ? " is-on" : ""), label);
    button.type = "button";
    button.setAttribute("aria-pressed", String(bucket.set === value));
    button.addEventListener("click", () => { bucket.set = value; renderBucket(); });
    return button;
  };
  chips.replaceChildren(...(bucket.sets.length > 1 ? [chip("All sets", "all")] : []), ...bucket.sets.map((set) => chip(`${set.name} (${set.photos.length})`, set.path)));
  document.querySelectorAll("#bucket-filter button").forEach((button) => {
    const on = button.dataset.filter === bucket.filter;
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", String(on));
  });

  const grid = document.getElementById("bucket-grid");
  if (!bucket.sets.length) {
    if (guest) {
      grid.replaceChildren(el("p", "bucket-empty", "There are no shoot photos linked to this carousel yet."));
      return;
    }
    const empty = el("p", "bucket-empty", "No photos yet. Link your shoot's set folders and their photos appear here, ready to drop into slides. ");
    const link = el("button", "bucket-link", "Add set folders");
    link.type = "button";
    link.addEventListener("click", nextcloudAction(openSets));
    empty.append(link);
    grid.replaceChildren(empty);
    return;
  }
  const shown = bucket.sets
    .filter((set) => bucket.set === "all" || set.path === bucket.set)
    .flatMap((set) => set.photos.map((photo) => ({ set, photo })))
    .filter(({ photo }) => bucket.filter === "all" || (bucket.filter === "picked" ? bucket.picks.has(photo.id) : !slidesWithPhoto(photo.id).length));
  if (!shown.length) {
    grid.replaceChildren(el("p", "bucket-empty", bucket.filter === "picked" ? "Nothing picked here yet. Send a model a picks link from Sets." : bucket.filter === "unused" ? "Every photo here is in the carousel." : "This set has no photos."));
    return;
  }
  grid.replaceChildren(...shown.map(({ set, photo }) => {
    const who = bucket.picks.get(photo.id) || [];
    const tile = el("button", "bucket-photo");
    tile.type = "button";
    tile.dataset.id = photo.id;
    tile.dataset.set = set.path;
    tile.draggable = true;
    const img = el("img");
    img.src = previewUrl(photo.id, 256);
    img.alt = photo.name;
    img.loading = "lazy";
    img.draggable = false;
    const plus = el("span", "bucket-plus", "＋");
    plus.title = "Add as a new slide after the open one";
    plus.addEventListener("click", (e) => { e.stopPropagation(); if (bucketPreview) endBucketPreview(); bucketAdd(set, photo, true); });
    tile.append(img, el("span", "bucket-tick", "✓"), plus);
    if (who.length) tile.append(el("span", "bucket-heart", `♥ ${who.length}`));
    tile.title = `${set.name} · ${photo.name}${who.length ? "\nPicked by " + who.join(", ") : ""}`;
    tile.addEventListener("click", () => bucketClick(set, photo));
    tile.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("application/x-set-photo", JSON.stringify({ set: set.path, photo }));
      e.dataTransfer.effectAllowed = "copy";
      document.body.classList.add("bucket-dragging");
    });
    tile.addEventListener("dragend", () => document.body.classList.remove("bucket-dragging"));
    return tile;
  }));
  markBucket();
}

function bucketTilePhoto(tile) {
  const set = bucket.sets.find((s) => s.path === tile.dataset.set);
  const photo = set && set.photos.find((p) => p.id === Number(tile.dataset.id));
  return photo ? { set, photo } : null;
}

// Ticks the photos that are in the carousel. Runs whenever the slides change (from renderRail).
function markBucket() {
  if (!bucketElement || bucketElement.hidden) return;
  bucketElement.querySelectorAll(".bucket-photo").forEach((tile) => {
    const used = slidesWithPhoto(Number(tile.dataset.id)).length > 0;
    tile.classList.toggle("is-in", used);
    tile.setAttribute("aria-label", `${tile.querySelector("img").alt}${used ? ", in the carousel" : ""}: click to see it on the preview`);
  });
  const used = bucket.sets.reduce((n, set) => n + set.photos.filter((photo) => slidesWithPhoto(photo.id).length).length, 0);
  const total = bucket.sets.reduce((n, set) => n + set.photos.length, 0);
  document.getElementById("bucket-count").textContent = total ? `${used} of ${total} in the carousel` : "";
  const takeAll = document.getElementById("bucket-take-all");
  takeAll.hidden = used === 0;
  takeAll.textContent = `Take all out (${used})`;
}

// Runs one bucket action at a time, showing failures under the editor
async function bucketBusy(action) {
  if (bucket.busy) return;
  bucket.busy = true;
  bucketElement.classList.add("is-busy");
  try {
    await action();
  } catch (err) {
    console.error(err);
    setMessage("Error: " + err.message);
  } finally {
    bucket.busy = false;
    bucketElement.classList.remove("is-busy");
  }
}

// Clicking a photo shows it on the preview, over the open slide, without changing anything. The bar under the
// preview then puts it on the slide, adds it as a new slide, or (for a photo already in) takes it out.
var bucketPreview = null; // { set, photo, url, slide }
function bucketClick(set, photo) {
  if (bucketPreview && bucketPreview.photo.id === photo.id) return endBucketPreview();
  showBucketPreview(set, photo);
}

function showBucketPreview(set, photo) {
  bucketPreview = { set, photo, url: previewUrl(photo.id, 1600), slide: slides[activeIndex] };
  paintCard(slides[activeIndex]);
  const used = slidesWithPhoto(photo.id).length > 0;
  document.getElementById("bucket-preview-name").textContent = `${photo.name}${used ? " · in the carousel" : ""}`;
  document.getElementById("bucket-preview-put").hidden = used || slides[activeIndex].layout === "text-only";
  document.getElementById("bucket-preview-add").hidden = used;
  document.getElementById("bucket-preview-out").hidden = !used;
  document.getElementById("bucket-preview-bar").hidden = false;
  bucketElement.querySelectorAll(".bucket-photo").forEach((tile) => tile.classList.toggle("is-previewing", Number(tile.dataset.id) === photo.id));
}

function endBucketPreview(repaint = true) {
  bucketPreview = null;
  document.getElementById("bucket-preview-bar").hidden = true;
  bucketElement.querySelectorAll(".bucket-photo.is-previewing").forEach((tile) => tile.classList.remove("is-previewing"));
  if (repaint) paintCard(slides[activeIndex]);
}

// Puts a photo on the open slide, or (asNew, or when the open slide is text only) on a new slide after it
function bucketAdd(set, photo, asNew) {
  bucketBusy(async () => {
    setMessage(`Adding ${photo.name}…`);
    const fetched = await fetchSetPhoto(photo);
    const open = slides[activeIndex];
    if (!asNew && open.layout !== "text-only") {
      putSetPhoto(open, photo, set.path, fetched);
    } else {
      const slide = newSlideLike(open);
      putSetPhoto(slide, photo, set.path, fetched);
      slides.splice(activeIndex + 1, 0, slide);
      activeIndex++;
    }
    updateInterface();
    setMessage(`Slide ${activeIndex + 1} now shows ${photo.name}.` + (fetched.aiFlags.length ? ` Warning: its metadata says generative AI was used (${fetched.aiFlags.join(", ")}).` : ""));
  });
}

// Dropping a bucket photo on the preview swaps the open slide's photo
if (nextcloud || guest) {
  const card = document.getElementById("carousel-card");
  card.addEventListener("dragover", (e) => {
    if (!e.dataTransfer.types.includes("application/x-set-photo")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    card.classList.add("bucket-drop");
  });
  card.addEventListener("dragleave", () => card.classList.remove("bucket-drop"));
  card.addEventListener("drop", (e) => {
    card.classList.remove("bucket-drop");
    const data = e.dataTransfer.getData("application/x-set-photo");
    if (!data) return;
    e.preventDefault();
    const { set, photo } = JSON.parse(data);
    const slide = slides[activeIndex];
    if (slide.layout === "text-only") return setMessage("This slide is text only. Pick Photo above the wallpapers first, or click the photo in the bucket to add it as a new slide.");
    bucketBusy(async () => {
      setMessage(`Swapping in ${photo.name}…`);
      const fetched = await fetchSetPhoto(photo);
      putSetPhoto(slide, photo, set, fetched);
      updateInterface();
      setMessage(`Slide ${slides.indexOf(slide) + 1} now shows ${photo.name}.`);
    });
  });
  document.querySelectorAll("#bucket-filter button").forEach((button) => button.addEventListener("click", () => { bucket.filter = button.dataset.filter; renderBucket(); }));
  if (guest) document.getElementById("bucket-manage").remove();
  else document.getElementById("bucket-manage").addEventListener("click", nextcloudAction(openSets));
  const fromPreview = (action) => () => {
    if (!bucketPreview) return;
    const { set, photo } = bucketPreview;
    endBucketPreview();
    action(set, photo);
  };
  document.getElementById("bucket-preview-put").addEventListener("click", fromPreview((set, photo) => bucketAdd(set, photo, false)));
  document.getElementById("bucket-preview-add").addEventListener("click", fromPreview((set, photo) => bucketAdd(set, photo, true)));
  document.getElementById("bucket-preview-out").addEventListener("click", fromPreview((set, photo) => {
    takeOutPhotos([photo.id]);
    setMessage(`Took ${photo.name} out of the carousel.`);
  }));
  document.getElementById("bucket-preview-cancel").addEventListener("click", () => endBucketPreview());
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && bucketPreview && !document.querySelector("dialog[open]")) endBucketPreview(); });
  // KEYS in the bucket: arrows move between photos and show each on the preview; Enter (or +) adds it as a new slide
  // after the open one; Shift+Enter puts it on the open slide; Delete or Backspace takes a ticked photo out; [ and ]
  // change the open slide; Space shows or hides it on the preview.
  document.getElementById("bucket-grid").addEventListener("keydown", (e) => {
    const tile = e.target.closest(".bucket-photo");
    if (!tile || e.ctrlKey || e.metaKey || e.altKey) return;
    const tiles = [...bucketElement.querySelectorAll(".bucket-photo")];
    const at = tiles.indexOf(tile);
    const found = bucketTilePhoto(tile);
    if (!found) return;
    const { set, photo } = found;
    const used = slidesWithPhoto(photo.id).length > 0;
    const columns = Math.max(1, Math.round(tile.parentElement.clientWidth / tile.offsetWidth));
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns, Home: -at, End: tiles.length - 1 - at }[e.key];
    if (move !== undefined) {
      e.preventDefault();
      const next = tiles[Math.min(tiles.length - 1, Math.max(0, at + move))];
      // Scrolls only the bucket's own grid, never the page, so the preview stays where it is
      next.focus({ preventScroll: true });
      const grid = next.parentElement;
      const box = grid.getBoundingClientRect();
      const rect = next.getBoundingClientRect();
      if (rect.top < box.top) grid.scrollTop -= box.top - rect.top;
      else if (rect.bottom > box.bottom) grid.scrollTop += rect.bottom - box.bottom;
      const target = bucketTilePhoto(next);
      if (target) showBucketPreview(target.set, target.photo);
    } else if (e.key === "Enter" || e.key === "+" || e.key === "=") {
      // Enter (or +) adds it as a new slide after the open one; Shift+Enter puts it on the open slide instead
      e.preventDefault();
      if (used) return setMessage(`${photo.name} is already in the carousel. Delete takes it out.`);
      endBucketPreview();
      bucketAdd(set, photo, !(e.key === "Enter" && e.shiftKey));
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      if (!used) return;
      endBucketPreview();
      takeOutPhotos([photo.id]);
      setMessage(`Took ${photo.name} out of the carousel.`);
      showBucketPreview(set, photo);
    } else if (e.key === " ") {
      e.preventDefault();
      bucketClick(set, photo);
    } else if (e.key === "[" || e.key === "]") {
      e.preventDefault();
      const index = activeIndex + (e.key === "]" ? 1 : -1);
      if (index < 0 || index >= slides.length) return;
      const keep = bucketPreview;
      activeIndex = index;
      updateInterface();
      if (keep) showBucketPreview(keep.set, keep.photo);
      tile.focus({ preventScroll: true });
    }
  });
  document.getElementById("bucket-take-all").addEventListener("click", () => {
    const ids = bucket.sets.flatMap((set) => set.photos.map((photo) => photo.id));
    const removed = takeOutPhotos(ids);
    if (removed) setMessage(`Took ${removed} photo slide${removed === 1 ? "" : "s"} out of the carousel. Text-only slides and your own uploads stay.`);
  });
  document.getElementById("bucket-refresh").addEventListener("click", nextcloudAction(async () => { await loadBucket(); setMessage("The bucket is up to date with Files."); }));
}

// EDIT LINKS: a guest opens the shared carousel in the editor, and Save writes it back through the link
async function loadGuestProject() {
  setMessage("Opening the carousel…");
  const response = await fetch(guest.projectUrl, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(response.status === 404 ? "This link isn't available any more. Ask whoever sent it for a new one." : `Couldn't open the carousel (${response.status}).`);
  const opened = parseProject(await response.text());
  guest.etag = etagOf(response);
  replaceSlides(opened);
  markSaved();
  setMessage("");
}

function guestPut(body, checked) {
  return fetch(guest.saveUrl, {
    method: "PUT", body, credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json", requesttoken: requestToken(), ...(checked && guest.etag ? { "If-Match": guest.etag } : {}) }
  });
}

async function guestSave({ quiet = false } = {}) {
  if (!quiet) setMessage("Saving…");
  const body = JSON.stringify(slides);
  let response = await guestPut(body, true);
  if (response.status === 409) {
    setMessage("");
    const choice = await askAboutConflict();
    if (choice === "reload") { await loadGuestProject(); return false; }
    if (choice !== "overwrite") return false;
    setMessage("Saving…");
    response = await guestPut(body, false);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const reason = response.status === 403 ? "This link no longer lets you edit." : response.status === 404 ? "This link isn't available any more." : (data && data.message) || `Nextcloud said no (${response.status}).`;
    throw new Error(`Couldn't save. ${reason}`);
  }
  guest.etag = data && data.etag ? `"${data.etag}"` : etagOf(response);
  markSaved(body);
  showSaveState(savedAt());
  if (!quiet) setMessage(`Saved "${guest.title}". Whoever shared it sees your changes.`);
  return true;
}

// Runs one of the Nextcloud actions, showing any failure under the editor
function nextcloudAction(action) {
  return async () => {
    try {
      await action();
    } catch (err) {
      console.error(err);
      setMessage("Error: " + err.message);
    }
  };
}

// The file actions move into the Export menu, renamed for what they do here
function moveFileActionsToExportMenu(items) {
  const panel = document.getElementById("export-menu-panel");
  items.forEach(([id, label, detail]) => {
    const item = document.getElementById(id);
    item.className = "export-menu-item";
    item.removeAttribute("title");
    const text = item.querySelector(".file-action-label");
    text.replaceChildren(el("strong", "", label), el("small", "", detail));
    panel.appendChild(item);
  });
  document.getElementById("file-actions").remove();
}

// Ctrl/⌘+S saves to Nextcloud instead of the browser's "save page"
function saveOnCtrlS(save) {
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s" && !review.active && !ncDialog.open) {
      e.preventDefault();
      nextcloudAction(save)();
    }
  });
}

if (nextcloud || guest) {
  document.getElementById("nextcloud-bar").classList.replace("hidden", "flex");
  document.getElementById("help-files-local").hidden = true;
}

if (nextcloud) {
  document.getElementById("help-nextcloud").hidden = false;
  document.getElementById("help-files-nextcloud").hidden = false;
  moveFileActionsToExportMenu([
    ["download-carousel", "Download slides", "PNGs to this computer"],
    ["export-project", "Download project file", "The carousel, photos included, as one file"],
    ["import-project-button", "Import a project file…", "From this computer, e.g. one saved by the editor opened locally"]
  ]);
  document.getElementById("export-to-nextcloud").addEventListener("click", nextcloudAction(exportSlidesToNextcloud));
  document.getElementById("nextcloud-open").addEventListener("click", nextcloudAction(openLibrary));
  document.getElementById("nextcloud-save").addEventListener("click", nextcloudAction(() => saveSerially(() => saveToNextcloud())));
  document.getElementById("nextcloud-share").addEventListener("click", nextcloudAction(getReviewLink));
  document.getElementById("nextcloud-sets").addEventListener("click", nextcloudAction(openSets));
  saveOnCtrlS(() => saveSerially(() => saveToNextcloud()));
}

if (guest) {
  // Only what a guest can do: save back through the link, review, and download
  // No Export slides menu either: a guest edits, the owner exports
  ["nextcloud-open", "nextcloud-share", "nextcloud-sets", "export-to-nextcloud", "export-menu"].forEach((id) => document.getElementById(id).remove());
  document.getElementById("help-guest").hidden = false;
  // Importing a file would replace the shared carousel wholesale, so guests don't get it
  document.getElementById("import-project-button").remove();
  document.getElementById("file-actions").remove();
  const file = document.getElementById("nextcloud-file");
  file.textContent = guest.name ? `${guest.title} · editing as ${guest.name}` : guest.title;
  file.title = "You're editing a carousel shared with you. Save sends your changes back to whoever shared it.";
  document.getElementById("nextcloud-save").title = "Save your changes to the shared carousel";
  document.title = `${guest.title} · Carousel editor`;
  document.getElementById("nextcloud-save").addEventListener("click", nextcloudAction(() => saveSerially(guestSave)));
  saveOnCtrlS(() => saveSerially(guestSave));
}

window.addEventListener("DOMContentLoaded", () => {
  updateInterface();
  paintSwatchPictures();
  fitPreviewToWindow();

  const params = new URLSearchParams(location.search);
  if (nextcloud) markSaved();
  if (guest) nextcloudAction(async () => { await loadGuestProject(); await loadBucket(); })();
  else if (host.host === "nextcloud-review") {
    // A Nextcloud review link: the page comes with the address of the shared project
    openReview({ fromEditor: false });
    const title = projectName(host.projectName || "");
    if (title) {
      document.querySelector(".review-title").textContent = title;
      document.title = title + " · Carousel review";
    }
    loadReviewFromUrl(host.projectUrl);
  } else if (params.has("project")) {
    openReview({ fromEditor: false });
    loadReviewFromUrl(params.get("project"));
  } else if (params.has("review")) {
    openReview({ fromEditor: false });
    showReviewEmpty("Open a carousel project file to review it. Nothing you open here is uploaded anywhere.");
  }
});


// Version label: the Nextcloud app fills in the version; opened locally it reads "dev"
(() => {
  const label = document.getElementById("app-version");
  if (label.textContent.startsWith("__")) label.textContent = "dev";
  if (!label.dataset.build.startsWith("__")) label.title = label.dataset.build;
})();
