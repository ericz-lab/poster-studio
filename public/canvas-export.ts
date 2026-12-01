import {
  getFormat,
  resolvePalette,
  type AlignId,
  type BgStyleId,
  type PaletteSpec,
  type PosterRecord,
} from "../src/schema.ts";

const FONT_SANS = `system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif`;
const FONT_SERIF = `"Songti SC", "Noto Serif CJK SC", "STSong", Georgia, "Times New Roman", serif`;
const NO_LINE_START = new Set(["，", "。", "！", "？", "；", "：", "、", "》", "」", "）", "】", ",", ".", "!", "?", ";", ":", ")", "]"]);

function loadImage(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const cleaned = text.trim();
  if (!cleaned || maxLines <= 0) return [];
  const paragraphs = cleaned.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    const tokens = trimmed.match(/[<(\["'“‘]?[A-Za-z0-9]+(?:['’.-][A-Za-z0-9]+)*[>)\]"'”’.,!?;:]*|\s+|./gu) ?? [];
    let current = "";

    for (const token of tokens) {
      if (/^\s+$/.test(token)) {
        if (!current) continue;
        if (ctx.measureText(`${current} `).width <= maxWidth) current += " ";
        continue;
      }
      const candidate = current + token;
      if (current && ctx.measureText(candidate).width > maxWidth && !NO_LINE_START.has(token)) {
        lines.push(current.trimEnd());
        current = token;
        continue;
      }
      if (!current && ctx.measureText(token).width > maxWidth && token.length > 1) {
        for (const ch of token) {
          if (current && ctx.measureText(current + ch).width > maxWidth) {
            lines.push(current);
            current = ch;
          } else {
            current += ch;
          }
        }
      } else {
        current = candidate;
      }
    }
    if (current.trim()) lines.push(current.trimEnd());
    if (lines.length >= maxLines) break;
  }

  if (lines.length > maxLines) {
    const clipped = lines.slice(0, maxLines);
    const last = clipped[maxLines - 1] ?? "";
    clipped[maxLines - 1] = last.length > 1 ? `${last.slice(0, last.length - 1).trimEnd()}…` : `${last}…`;
    return clipped;
  }
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focalX: number,
  focalY: number,
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const fx = Math.max(0, Math.min(100, focalX)) / 100;
  const fy = Math.max(0, Math.min(100, focalY)) / 100;
  const dx = x - (drawW - w) * fx;
  const dy = y - (drawH - h) * fy;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function drawProceduralBg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  palette: PaletteSpec,
  bgStyle: BgStyleId,
): void {
  const [m0, m1, m2] = palette.mesh;
  const minSide = Math.min(w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const lin = ctx.createLinearGradient(x, y, x + w, y + h);
  lin.addColorStop(0, m0);
  lin.addColorStop(0.55, m1);
  lin.addColorStop(1, palette.bg);

  const drawOrb = (cx: number, cy: number, radius: number, color: string, alpha: number) => {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  };

  const drawDots = () => {
    ctx.save();
    ctx.fillStyle = palette.text;
    ctx.globalAlpha = palette.dark ? 0.08 : 0.07;
    for (let gy = y + 2; gy < y + h; gy += 28) {
      for (let gx = x + 2; gx < x + w; gx += 28) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  if (bgStyle === "mesh") {
    ctx.fillStyle = lin;
    ctx.fillRect(x, y, w, h);
    drawOrb(x + w * 0.22, y + h * 0.18, Math.max(w, h) * 0.62, m2, palette.dark ? 0.58 : 0.48);
    drawOrb(x + w * 0.84, y + h * 0.76, Math.max(w, h) * 0.58, palette.accent, palette.dark ? 0.42 : 0.28);
    ctx.strokeStyle = palette.text;
    ctx.globalAlpha = 0.09;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + w * 0.82, y + h * 0.22, minSide * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = palette.accent;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(x + w * 0.82, y + h * 0.22, minSide * 0.21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawDots();
  } else if (bgStyle === "geometric") {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.globalAlpha = palette.dark ? 0.6 : 0.75;
    ctx.fillStyle = m1;
    ctx.fillRect(x + w * 0.52, y, w * 0.48, h * 0.56);
    ctx.globalAlpha = palette.dark ? 0.38 : 0.26;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(x + w * 0.72, y + h * 0.32, minSide * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = palette.dark ? 0.32 : 0.38;
    ctx.fillStyle = m2;
    ctx.beginPath();
    ctx.arc(x + w * 0.22, y + h * 0.78, minSide * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.1;
    ctx.strokeStyle = palette.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.62);
    ctx.lineTo(x + w, y + h * 0.38);
    ctx.stroke();
    ctx.restore();
    drawDots();
  } else if (bgStyle === "editorial") {
    ctx.fillStyle = lin;
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.strokeStyle = palette.text;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.06;
    for (let i = 1; i < 6; i++) {
      const gx = x + (w / 6) * i;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.05;
    for (let j = 1; j < 5; j++) {
      const gy = y + (h / 5) * j;
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }
    ctx.globalAlpha = palette.dark ? 0.18 : 0.14;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(x + w * 0.78, y + h * 0.26, minSide * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(x, y, w, h);
    drawOrb(x + w * 0.84, y + h * 0.76, Math.max(w, h) * 0.58, palette.accent, palette.dark ? 0.2 : 0.14);
  }
  ctx.restore();
}

function drawArtwork(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  poster: PosterRecord,
  palette: PaletteSpec,
  bgImg: HTMLImageElement | null,
): void {
  drawProceduralBg(ctx, x, y, w, h, palette, poster.bgStyle);
  if (bgImg) {
    drawCoverImage(ctx, bgImg, x, y, w, h, poster.focalX, poster.focalY);
  }
}

function drawLogo(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  cx: number,
  cy: number,
  size: number,
  borderColor: string,
): void {
  if (!logoImg) return;
  const x = cx - size / 2;
  const y = cy - size / 2;
  const r = size * 0.24;
  ctx.save();
  drawRoundedRect(ctx, x - 2, y - 2, size + 4, size + 4, (size + 4) * 0.24);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, x, y, size, size, r);
  ctx.clip();
  drawCoverImage(ctx, logoImg, x, y, size, size, 50, 50);
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  label: string,
  boxX: number,
  boxW: number,
  y: number,
  align: AlignId,
  opts: { fontSize: number; fill: string; textFill: string },
): { width: number; height: number } {
  const text = label.trim();
  if (!text) return { width: 0, height: 0 };
  ctx.save();
  ctx.font = `700 ${Math.round(opts.fontSize)}px ${FONT_SANS}`;
  const padX = Math.round(opts.fontSize * 1.0);
  const h = Math.round(opts.fontSize * 2.05);
  const measured = ctx.measureText(text).width;
  const w = Math.min(boxW, Math.round(measured + padX * 2));
  let x = boxX;
  if (align === "center") x = boxX + (boxW - w) / 2;
  else if (align === "right") x = boxX + boxW - w;

  drawRoundedRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = opts.fill;
  ctx.fill();
  ctx.fillStyle = opts.textFill;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h * 0.52, w - padX);
  ctx.restore();
  return { width: w, height: h };
}

function alignProps(boxX: number, boxW: number, align: AlignId): { x: number; textAlign: CanvasTextAlign } {
  if (align === "center") return { x: boxX + boxW / 2, textAlign: "center" };
  if (align === "right") return { x: boxX + boxW, textAlign: "right" };
  return { x: boxX, textAlign: "left" };
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  startY: number,
  lineHeight: number,
  opts: { font: string; fill: string; textAlign?: CanvasTextAlign; baseline?: CanvasTextBaseline },
): void {
  if (!lines.length) return;
  ctx.save();
  ctx.font = opts.font;
  ctx.fillStyle = opts.fill;
  ctx.textAlign = opts.textAlign ?? "left";
  ctx.textBaseline = opts.baseline ?? "alphabetic";
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, Math.round(startY + idx * lineHeight));
  });
  ctx.restore();
}

/**
 * Renders the poster at full target resolution (e.g., 1080×1440, 1280×720, 1410×600)
 * onto an HTML5 Canvas and returns a crisp PNG Blob.
 */
export async function renderPosterToPngBlob(
  poster: PosterRecord,
  resolveMedia: (name: string) => string = (n) => (n ? `api/media/${encodeURIComponent(n)}` : ""),
): Promise<Blob> {
  const fmt = getFormat(poster.format);
  const W = fmt.width;
  const H = fmt.height;
  const u = Math.min(W, H);
  const isWide = W > H * 1.25;
  const isTall = H > W * 1.4;
  const palette = resolvePalette(poster.palette, poster.customAccent);
  const scale = poster.textScale || 1;
  const scrim = poster.scrimOpacity;

  const [bgImg, logoImg] = await Promise.all([
    loadImage(poster.bgMedia ? resolveMedia(poster.bgMedia) : ""),
    loadImage(poster.logoMedia ? resolveMedia(poster.logoMedia) : ""),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const logoSize = Math.round(u * 0.088);

  if (poster.template === "swiss") {
    const padX = Math.round(W * (isWide ? 0.062 : 0.078));
    const padY = Math.round(H * (isWide ? 0.095 : 0.065));
    drawArtwork(ctx, 0, 0, W, H, poster, palette, bgImg);
    const hasPhoto = Boolean(bgImg);
    if (hasPhoto) {
      ctx.save();
      ctx.fillStyle = palette.scrimColor;
      ctx.globalAlpha = Math.min(0.88, scrim + 0.14);
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    const inkText = hasPhoto ? "#FAF8F5" : palette.text;
    const inkMuted = hasPhoto ? "rgba(250,248,245,0.82)" : palette.muted;
    const ruleColor = hasPhoto ? "rgba(255,255,255,0.24)" : palette.border;

    const topY = padY;
    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, topY);
    ctx.lineTo(W - padX, topY);
    ctx.stroke();

    const eySize = Math.round(u * 0.025 * scale);
    const topRowY = topY + Math.round(u * 0.048);
    if (poster.eyebrow.trim()) {
      ctx.fillStyle = palette.accent;
      ctx.fillRect(padX, topRowY - Math.round(eySize * 0.82), Math.round(eySize * 0.75), Math.round(eySize * 0.75));
      drawLines(ctx, [poster.eyebrow.trim().toUpperCase()], padX + Math.round(eySize * 1.25), topRowY, eySize, {
        font: `700 ${eySize}px ${FONT_SANS}`,
        fill: inkMuted,
      });
    }
    if (logoImg) {
      drawLogo(ctx, logoImg, W - padX - logoSize / 2, topRowY + Math.round(logoSize * 0.12), logoSize, ruleColor);
    } else if (poster.badge.trim()) {
      drawPill(ctx, poster.badge, padX, W - padX * 2, topY + Math.round(u * 0.018), "right", {
        fontSize: Math.round(u * 0.024 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
    }

    const contentTop = topY + Math.round(u * (isWide ? 0.13 : 0.14));
    const footerH = Math.round(u * 0.135);
    const contentBottom = H - padY - footerH;
    const contentW = isWide ? Math.round((W - padX * 2) * 0.72) : W - padX * 2;
    const contentX = poster.align === "right" ? W - padX - contentW : poster.align === "center" ? Math.round((W - contentW) / 2) : padX;

    const barW = Math.round(u * 0.014);
    const headFont = Math.round(u * (isWide ? 0.095 : isTall ? 0.098 : 0.092) * scale);
    const headLH = Math.round(headFont * 1.18);
    ctx.font = `800 ${headFont}px ${FONT_SANS}`;
    const headLines = wrapCanvasText(ctx, poster.headline, contentW - (poster.align === "left" ? barW * 3 : 0), isWide ? 3 : 4);
    const headBlockH = headLines.length * headLH;

    const subFont = Math.round(u * (isWide ? 0.036 : 0.034) * scale);
    const subLH = Math.round(subFont * 1.52);
    ctx.font = `400 ${subFont}px ${FONT_SANS}`;
    const subLines = wrapCanvasText(ctx, poster.subtitle, contentW - (poster.align === "left" ? barW * 3 : 0), isWide ? 3 : 4);

    const totalTextH = headBlockH + (subLines.length ? Math.round(u * 0.04) + subLines.length * subLH : 0);
    const textStartY = Math.round(contentTop + Math.max(0, (contentBottom - contentTop - totalTextH) * 0.36));

    const textBoxX = poster.align === "left" ? contentX + barW * 2.6 : contentX;
    const textBoxW = poster.align === "left" ? contentW - barW * 2.6 : contentW;
    const { x: tx, textAlign } = alignProps(textBoxX, textBoxW, poster.align);

    if (poster.align === "left" && headLines.length > 0) {
      drawRoundedRect(ctx, contentX, textStartY - Math.round(headFont * 0.82), barW, Math.max(headFont, headBlockH - Math.round(headFont * 0.12)), barW / 2);
      ctx.fillStyle = palette.accent;
      ctx.fill();
    } else if (headLines.length > 0) {
      const ruleW = Math.round(u * 0.12);
      const rx = poster.align === "center" ? Math.round(W / 2 - ruleW / 2) : W - padX - ruleW;
      drawRoundedRect(ctx, rx, textStartY - Math.round(headFont * 1.15), ruleW, Math.round(barW * 0.75), 3);
      ctx.fillStyle = palette.accent;
      ctx.fill();
    }

    drawLines(ctx, headLines, tx, textStartY, headLH, {
      font: `800 ${headFont}px ${FONT_SANS}`,
      fill: inkText,
      textAlign,
    });
    if (subLines.length) {
      drawLines(ctx, subLines, tx, textStartY + headBlockH + Math.round(u * 0.038), subLH, {
        font: `400 ${subFont}px ${FONT_SANS}`,
        fill: inkMuted,
        textAlign,
      });
    }
    if (logoImg && poster.badge.trim()) {
      const badgeY = textStartY + headBlockH + (subLines.length ? Math.round(u * 0.055) + subLines.length * subLH : Math.round(u * 0.04));
      drawPill(ctx, poster.badge, textBoxX, textBoxW, Math.min(badgeY, contentBottom - Math.round(u * 0.07)), poster.align, {
        fontSize: Math.round(u * 0.025 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
    }

    const footTop = H - padY - Math.round(u * 0.095);
    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, footTop);
    ctx.lineTo(W - padX, footTop);
    ctx.stroke();

    const metaFont = Math.round(u * 0.026 * scale);
    const metaY = footTop + Math.round(u * 0.045);
    if (poster.meta.trim()) {
      ctx.font = `600 ${metaFont}px ${FONT_SANS}`;
      const mLines = wrapCanvasText(ctx, poster.meta, Math.round((W - padX * 2) * (isWide ? 0.62 : 0.96)), 1);
      drawLines(ctx, mLines, padX, metaY, metaFont * 1.3, { font: `600 ${metaFont}px ${FONT_SANS}`, fill: inkText });
    }
    if (poster.footer.trim()) {
      const fSize = Math.round(u * 0.023 * scale);
      const fy = isWide ? metaY : metaY + Math.round(u * 0.04);
      const fx = isWide ? W - padX : padX;
      drawLines(ctx, [poster.footer.trim()], fx, fy, fSize, {
        font: `600 ${fSize}px ${FONT_SANS}`,
        fill: inkMuted,
        textAlign: isWide ? "right" : "left",
      });
    }
  } else if (poster.template === "magazine") {
    const padX = Math.round(W * 0.072);
    const padY = Math.round(H * (isWide ? 0.085 : 0.058));
    drawArtwork(ctx, 0, 0, W, H, poster, palette, bgImg);

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, hexAlpha(palette.scrimColor, scrim * 0.28));
    grad.addColorStop(0.46, hexAlpha(palette.scrimColor, scrim * 0.55));
    grad.addColorStop(1, hexAlpha(palette.scrimColor, Math.min(0.95, scrim + 0.34)));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const onDarkText = "#FAF9F6";
    const onDarkMuted = "rgba(250, 249, 246, 0.82)";

    const mastSize = Math.round(u * (isWide ? 0.042 : 0.046) * scale);
    const mastText = (poster.eyebrow.trim() || "EDITORIAL EDITION").toUpperCase();
    drawLines(ctx, [mastText], W / 2, padY + mastSize, mastSize, {
      font: `700 ${mastSize}px ${FONT_SERIF}`,
      fill: onDarkText,
      textAlign: "center",
    });
    ctx.strokeStyle = "rgba(255,255,255,0.34)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, padY + Math.round(mastSize * 1.45));
    ctx.lineTo(W - padX, padY + Math.round(mastSize * 1.45));
    ctx.stroke();

    const underMastY = padY + Math.round(mastSize * 1.85);
    if (poster.badge.trim()) {
      drawPill(ctx, poster.badge, padX, W - padX * 2, underMastY, "left", {
        fontSize: Math.round(u * 0.024 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
    }
    if (logoImg) {
      drawLogo(ctx, logoImg, W - padX - logoSize / 2, underMastY + logoSize / 2, logoSize, "rgba(255,255,255,0.4)");
    }

    const boxW = W - padX * 2;
    const headFont = Math.round(u * (isWide ? 0.095 : 0.098) * scale);
    const headLH = Math.round(headFont * 1.15);
    ctx.font = `800 ${headFont}px ${FONT_SANS}`;
    const headLines = wrapCanvasText(ctx, poster.headline, boxW, isWide ? 2 : 4);

    const subFont = Math.round(u * 0.033 * scale);
    const subLH = Math.round(subFont * 1.48);
    ctx.font = `400 ${subFont}px ${FONT_SANS}`;
    const subLines = wrapCanvasText(ctx, poster.subtitle, boxW, isWide ? 2 : 3);

    const footY = H - padY;
    const metaFont = Math.round(u * 0.025 * scale);
    const metaY = footY - Math.round(u * (poster.footer.trim() ? 0.044 : 0.01));
    const subBlockH = subLines.length * subLH;
    const headBlockH = headLines.length * headLH;
    const dividerY = metaY - Math.round(u * 0.036);
    const subStartY = dividerY - subBlockH - Math.round(u * 0.01);
    const headStartY = (subLines.length ? subStartY : dividerY) - headBlockH - Math.round(u * 0.018);

    const { x: tx, textAlign } = alignProps(padX, boxW, poster.align);
    drawLines(ctx, headLines, tx, headStartY + headFont * 0.82, headLH, {
      font: `800 ${headFont}px ${FONT_SANS}`,
      fill: onDarkText,
      textAlign,
    });
    if (subLines.length) {
      drawLines(ctx, subLines, tx, subStartY + subFont * 0.85, subLH, {
        font: `400 ${subFont}px ${FONT_SANS}`,
        fill: onDarkMuted,
        textAlign,
      });
    }

    drawRoundedRect(ctx, padX, dividerY, Math.round(u * 0.09), 5, 2.5);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    if (poster.meta.trim()) {
      ctx.font = `600 ${metaFont}px ${FONT_SANS}`;
      const mLines = wrapCanvasText(ctx, poster.meta, boxW, 1);
      drawLines(ctx, mLines, padX, metaY, metaFont * 1.3, { font: `600 ${metaFont}px ${FONT_SANS}`, fill: onDarkText });
    }
    if (poster.footer.trim()) {
      const fSize = Math.round(u * 0.022 * scale);
      drawLines(ctx, [poster.footer.trim()], padX, footY, fSize, { font: `600 ${fSize}px ${FONT_SANS}`, fill: onDarkMuted });
    }
  } else if (poster.template === "glass") {
    drawArtwork(ctx, 0, 0, W, H, poster, palette, bgImg);
    if (bgImg) {
      ctx.save();
      ctx.fillStyle = palette.scrimColor;
      ctx.globalAlpha = scrim * 0.52;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    const marginX = Math.round(W * (isWide ? 0.065 : 0.075));
    const marginY = Math.round(H * (isWide ? 0.11 : 0.095));
    const cardX = marginX;
    const cardY = marginY;
    const cardW = W - marginX * 2;
    const cardH = H - marginY * 2;
    const cardRx = Math.round(u * 0.042);

    // Subtle real frosted backdrop blur inside the card!
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRx);
    ctx.shadowColor = "rgba(0,0,0,0.24)";
    ctx.shadowBlur = Math.round(u * 0.045);
    ctx.shadowOffsetY = Math.round(u * 0.018);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRx);
    ctx.clip();
    if ("filter" in ctx) {
      ctx.save();
      ctx.filter = "blur(22px)";
      ctx.globalAlpha = 0.25;
      drawArtwork(ctx, 0, 0, W, H, poster, palette, bgImg);
      ctx.restore();
    }
    ctx.fillStyle = palette.cardBg;
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.fillStyle = "#FFFFFF";
    ctx.globalAlpha = palette.dark ? 0.05 : 0.28;
    ctx.fillRect(cardX + 2, cardY + 2, cardW - 4, Math.round(cardH * 0.14));
    ctx.restore();

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRx);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    const innerX = cardX + Math.round(u * 0.072);
    const innerY = cardY + Math.round(u * 0.072);
    const innerW = cardW - Math.round(u * 0.144);
    const innerBottom = cardY + cardH - Math.round(u * 0.064);

    let cursorY = innerY;
    if (poster.badge.trim()) {
      const pill = drawPill(ctx, poster.badge, innerX, innerW, cursorY, poster.align === "right" ? "right" : "left", {
        fontSize: Math.round(u * 0.023 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
      cursorY += pill.height + Math.round(u * 0.036);
    }
    if (logoImg) {
      drawLogo(ctx, logoImg, cardX + cardW - Math.round(u * 0.072) - logoSize / 2, innerY + logoSize / 2, logoSize, palette.border);
    }

    const { x: tx, textAlign } = alignProps(innerX, innerW, poster.align);
    if (poster.eyebrow.trim()) {
      const eyFont = Math.round(u * 0.024 * scale);
      drawLines(ctx, [poster.eyebrow.trim().toUpperCase()], tx, cursorY + eyFont, eyFont, {
        font: `700 ${eyFont}px ${FONT_SANS}`,
        fill: palette.accent,
        textAlign,
      });
      cursorY += Math.round(eyFont * 2.1);
    }

    const headFont = Math.round(u * (isWide ? 0.088 : 0.086) * scale);
    const headLH = Math.round(headFont * 1.18);
    ctx.font = `800 ${headFont}px ${FONT_SANS}`;
    const headLines = wrapCanvasText(ctx, poster.headline, innerW, isWide ? 2 : 4);
    drawLines(ctx, headLines, tx, cursorY + headFont * 0.85, headLH, {
      font: `800 ${headFont}px ${FONT_SANS}`,
      fill: palette.text,
      textAlign,
    });
    cursorY += headLines.length * headLH + Math.round(u * 0.032);

    const subFont = Math.round(u * 0.032 * scale);
    const subLH = Math.round(subFont * 1.52);
    ctx.font = `400 ${subFont}px ${FONT_SANS}`;
    const subLines = wrapCanvasText(ctx, poster.subtitle, innerW, isWide ? 2 : 4);
    if (subLines.length) {
      drawLines(ctx, subLines, tx, cursorY + subFont * 0.85, subLH, {
        font: `400 ${subFont}px ${FONT_SANS}`,
        fill: palette.muted,
        textAlign,
      });
    }

    const footRuleY = innerBottom - Math.round(u * (isWide ? 0.068 : 0.088));
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(innerX, footRuleY);
    ctx.lineTo(innerX + innerW, footRuleY);
    ctx.stroke();

    const metaFont = Math.round(u * 0.025 * scale);
    if (poster.meta.trim()) {
      ctx.font = `600 ${metaFont}px ${FONT_SANS}`;
      const mLines = wrapCanvasText(ctx, poster.meta, Math.round(innerW * (isWide ? 0.62 : 1)), 1);
      drawLines(ctx, mLines, innerX, footRuleY + Math.round(u * 0.044), metaFont * 1.3, {
        font: `600 ${metaFont}px ${FONT_SANS}`,
        fill: palette.text,
      });
    }
    if (poster.footer.trim()) {
      const fSize = Math.round(u * 0.022 * scale);
      drawLines(ctx, [poster.footer.trim()], isWide ? innerX + innerW : innerX, isWide ? footRuleY + Math.round(u * 0.044) : innerBottom, fSize, {
        font: `600 ${fSize}px ${FONT_SANS}`,
        fill: palette.muted,
        textAlign: isWide ? "right" : "left",
      });
    }
  } else if (poster.template === "split") {
    const artW = isWide ? Math.round(W * 0.45) : W;
    const artH = isWide ? H : Math.round(H * 0.44);
    const panelX = isWide ? artW : 0;
    const panelY = isWide ? 0 : artH;
    const panelW = isWide ? W - artW : W;
    const panelH = isWide ? H : H - artH;

    drawArtwork(ctx, 0, 0, artW, artH, poster, palette, bgImg);
    if (bgImg) {
      ctx.save();
      ctx.fillStyle = palette.scrimColor;
      ctx.globalAlpha = scrim * 0.42;
      ctx.fillRect(0, 0, artW, artH);
      ctx.restore();
    }

    ctx.fillStyle = palette.surface;
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.fillStyle = palette.accent;
    if (isWide) ctx.fillRect(panelX, 0, 8, H);
    else ctx.fillRect(0, panelY, W, 8);

    if (poster.badge.trim()) {
      const bp = Math.round(u * 0.055);
      drawPill(ctx, poster.badge, bp, artW - bp * 2, bp, "left", {
        fontSize: Math.round(u * 0.024 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
    }
    if (logoImg) {
      const lp = Math.round(u * 0.055);
      drawLogo(ctx, logoImg, artW - lp - logoSize / 2, lp + logoSize / 2, logoSize, "rgba(255,255,255,0.4)");
    }

    const pad = Math.round(u * 0.072);
    const innerX = panelX + pad;
    const innerY = panelY + pad;
    const innerW = panelW - pad * 2;
    const innerBottom = panelY + panelH - Math.round(u * 0.058);
    let cursorY = innerY;
    const { x: tx, textAlign } = alignProps(innerX, innerW, poster.align);

    if (poster.eyebrow.trim()) {
      const eyFont = Math.round(u * 0.024 * scale);
      drawLines(ctx, [poster.eyebrow.trim().toUpperCase()], tx, cursorY + eyFont, eyFont, {
        font: `700 ${eyFont}px ${FONT_SANS}`,
        fill: palette.accent,
        textAlign,
      });
      cursorY += Math.round(eyFont * 2.1);
    }

    const headFont = Math.round(u * 0.082 * scale);
    const headLH = Math.round(headFont * 1.18);
    ctx.font = `800 ${headFont}px ${FONT_SANS}`;
    const headLines = wrapCanvasText(ctx, poster.headline, innerW, 3);
    drawLines(ctx, headLines, tx, cursorY + headFont * 0.85, headLH, {
      font: `800 ${headFont}px ${FONT_SANS}`,
      fill: palette.text,
      textAlign,
    });
    cursorY += headLines.length * headLH + Math.round(u * 0.028);

    const subFont = Math.round(u * 0.031 * scale);
    const subLH = Math.round(subFont * 1.5);
    ctx.font = `400 ${subFont}px ${FONT_SANS}`;
    const subLines = wrapCanvasText(ctx, poster.subtitle, innerW, 3);
    if (subLines.length) {
      drawLines(ctx, subLines, tx, cursorY + subFont * 0.85, subLH, {
        font: `400 ${subFont}px ${FONT_SANS}`,
        fill: palette.muted,
        textAlign,
      });
    }

    const footRuleY = innerBottom - Math.round(u * 0.082);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(innerX, footRuleY);
    ctx.lineTo(innerX + innerW, footRuleY);
    ctx.stroke();

    const metaFont = Math.round(u * 0.025 * scale);
    if (poster.meta.trim()) {
      ctx.font = `600 ${metaFont}px ${FONT_SANS}`;
      const mLines = wrapCanvasText(ctx, poster.meta, innerW, 1);
      drawLines(ctx, mLines, innerX, footRuleY + Math.round(u * 0.042), metaFont * 1.3, {
        font: `600 ${metaFont}px ${FONT_SANS}`,
        fill: palette.text,
      });
    }
    if (poster.footer.trim()) {
      const fSize = Math.round(u * 0.021 * scale);
      drawLines(ctx, [poster.footer.trim()], innerX, innerBottom, fSize, { font: `600 ${fSize}px ${FONT_SANS}`, fill: palette.muted });
    }
  } else if (poster.template === "ticket") {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, W, H);
    const outerPad = Math.round(u * 0.055);
    const cardX = outerPad;
    const cardY = outerPad;
    const cardW = W - outerPad * 2;
    const cardH = H - outerPad * 2;
    const rx = Math.round(u * 0.036);
    const notchR = Math.round(u * 0.032);

    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, rx);
    ctx.shadowColor = "rgba(0,0,0,0.2)";
    ctx.shadowBlur = Math.round(u * 0.04);
    ctx.shadowOffsetY = Math.round(u * 0.015);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, rx);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    if (!isWide) {
      const heroH = Math.round(cardH * 0.36);
      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardW, heroH + rx, rx);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(cardX, cardY, cardW, heroH);
      ctx.clip();
      drawArtwork(ctx, cardX, cardY, cardW, heroH, poster, palette, bgImg);
      ctx.fillStyle = palette.scrimColor;
      ctx.globalAlpha = Math.min(0.8, scrim + 0.16);
      ctx.fillRect(cardX, cardY, cardW, heroH);
      ctx.restore();

      const innerPad = Math.round(u * 0.062);
      if (poster.eyebrow.trim()) {
        const eySize = Math.round(u * 0.024 * scale);
        drawLines(ctx, [poster.eyebrow.trim().toUpperCase()], cardX + innerPad, cardY + innerPad + Math.round(u * 0.025), eySize, {
          font: `700 ${eySize}px ${FONT_SANS}`,
          fill: "#FAF8F5",
        });
      }
      if (logoImg) {
        drawLogo(ctx, logoImg, cardX + cardW - innerPad - logoSize / 2, cardY + innerPad + logoSize / 2, logoSize, "rgba(255,255,255,0.4)");
      }

      const seamY = cardY + heroH;
      ctx.save();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(cardX + notchR, seamY);
      ctx.lineTo(cardX + cardW - notchR, seamY);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = palette.bg;
      ctx.beginPath();
      ctx.arc(cardX, seamY, notchR, 0, Math.PI * 2);
      ctx.arc(cardX + cardW, seamY, notchR, 0, Math.PI * 2);
      ctx.fill();

      const bodyX = cardX + innerPad;
      const bodyW = cardW - innerPad * 2;
      let cursorY = seamY + Math.round(u * 0.068);
      const { x: tx, textAlign } = alignProps(bodyX, bodyW, poster.align);

      const headFont = Math.round(u * 0.08 * scale);
      const headLH = Math.round(headFont * 1.18);
      ctx.font = `800 ${headFont}px ${FONT_SANS}`;
      const headLines = wrapCanvasText(ctx, poster.headline, bodyW, 3);
      drawLines(ctx, headLines, tx, cursorY + headFont * 0.85, headLH, { font: `800 ${headFont}px ${FONT_SANS}`, fill: palette.text, textAlign });
      cursorY += headLines.length * headLH + Math.round(u * 0.028);

      const subFont = Math.round(u * 0.031 * scale);
      const subLH = Math.round(subFont * 1.48);
      ctx.font = `400 ${subFont}px ${FONT_SANS}`;
      const subLines = wrapCanvasText(ctx, poster.subtitle, bodyW, 3);
      if (subLines.length) {
        drawLines(ctx, subLines, tx, cursorY + subFont * 0.85, subLH, { font: `400 ${subFont}px ${FONT_SANS}`, fill: palette.muted, textAlign });
        cursorY += subLines.length * subLH + Math.round(u * 0.038);
      }

      if (poster.meta.trim()) {
        const boxH = Math.round(u * 0.095);
        const boxY = Math.min(cursorY, cardY + cardH - Math.round(u * 0.24));
        drawRoundedRect(ctx, bodyX, boxY, bodyW, boxH, 12);
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        drawRoundedRect(ctx, bodyX, boxY, 8, boxH, 4);
        ctx.fillStyle = palette.accent;
        ctx.fill();

        const metaFont = Math.round(u * 0.026 * scale);
        ctx.font = `600 ${metaFont}px ${FONT_SANS}`;
        const mLines = wrapCanvasText(ctx, poster.meta, bodyW - 44, 2);
        const mStartY = boxY + (mLines.length > 1 ? Math.round(boxH * 0.4) : Math.round(boxH * 0.59));
        drawLines(ctx, mLines, bodyX + 26, mStartY, metaFont * 1.32, { font: `600 ${metaFont}px ${FONT_SANS}`, fill: palette.text });
      }

      const footY = cardY + cardH - innerPad;
      if (poster.badge.trim()) {
        drawPill(ctx, poster.badge, bodyX, bodyW, footY - Math.round(u * 0.068), "left", {
          fontSize: Math.round(u * 0.026 * scale),
          fill: palette.accent,
          textFill: palette.onAccent,
        });
      }
      if (poster.footer.trim()) {
        const fSize = Math.round(u * 0.022 * scale);
        drawLines(ctx, [poster.footer.trim()], bodyX + bodyW, footY - Math.round(u * 0.022), fSize, {
          font: `600 ${fSize}px ${FONT_SANS}`,
          fill: palette.muted,
          textAlign: "right",
        });
      }
    } else {
      const stubW = Math.round(cardW * 0.34);
      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, stubW + rx, cardH, rx);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(cardX, cardY, stubW, cardH);
      ctx.clip();
      drawArtwork(ctx, cardX, cardY, stubW, cardH, poster, palette, bgImg);
      ctx.fillStyle = palette.scrimColor;
      ctx.globalAlpha = Math.min(0.82, scrim + 0.2);
      ctx.fillRect(cardX, cardY, stubW, cardH);
      ctx.restore();

      const innerPad = Math.round(u * 0.065);
      if (logoImg) {
        drawLogo(ctx, logoImg, cardX + innerPad + logoSize / 2, cardY + innerPad + logoSize / 2, logoSize, "rgba(255,255,255,0.4)");
      }
      if (poster.badge.trim()) {
        drawPill(ctx, poster.badge, cardX + innerPad, stubW - innerPad * 2, cardY + cardH - innerPad - Math.round(u * 0.068), "left", {
          fontSize: Math.round(u * 0.026 * scale),
          fill: palette.accent,
          textFill: palette.onAccent,
        });
      }

      const seamX = cardX + stubW;
      ctx.save();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(seamX, cardY + notchR);
      ctx.lineTo(seamX, cardY + cardH - notchR);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = palette.bg;
      ctx.beginPath();
      ctx.arc(seamX, cardY, notchR, 0, Math.PI * 2);
      ctx.arc(seamX, cardY + cardH, notchR, 0, Math.PI * 2);
      ctx.fill();

      const bodyX = seamX + innerPad;
      const bodyW = cardW - stubW - innerPad * 2;
      let cursorY = cardY + innerPad;
      const { x: tx, textAlign } = alignProps(bodyX, bodyW, poster.align);

      if (poster.eyebrow.trim()) {
        const eyFont = Math.round(u * 0.026 * scale);
        drawLines(ctx, [poster.eyebrow.trim().toUpperCase()], tx, cursorY + eyFont, eyFont, {
          font: `700 ${eyFont}px ${FONT_SANS}`,
          fill: palette.accent,
          textAlign,
        });
        cursorY += Math.round(eyFont * 2.1);
      }

      const headFont = Math.round(u * 0.088 * scale);
      const headLH = Math.round(headFont * 1.16);
      ctx.font = `800 ${headFont}px ${FONT_SANS}`;
      const headLines = wrapCanvasText(ctx, poster.headline, bodyW, 2);
      drawLines(ctx, headLines, tx, cursorY + headFont * 0.85, headLH, { font: `800 ${headFont}px ${FONT_SANS}`, fill: palette.text, textAlign });
      cursorY += headLines.length * headLH + Math.round(u * 0.025);

      const subFont = Math.round(u * 0.034 * scale);
      const subLH = Math.round(subFont * 1.46);
      ctx.font = `400 ${subFont}px ${FONT_SANS}`;
      const subLines = wrapCanvasText(ctx, poster.subtitle, bodyW, 2);
      if (subLines.length) {
        drawLines(ctx, subLines, tx, cursorY + subFont * 0.85, subLH, { font: `400 ${subFont}px ${FONT_SANS}`, fill: palette.muted, textAlign });
      }

      const footY = cardY + cardH - innerPad;
      if (poster.meta.trim()) {
        const metaFont = Math.round(u * 0.028 * scale);
        ctx.font = `600 ${metaFont}px ${FONT_SANS}`;
        const mLines = wrapCanvasText(ctx, poster.meta, Math.round(bodyW * 0.65), 1);
        drawLines(ctx, mLines, bodyX, footY, metaFont * 1.2, { font: `600 ${metaFont}px ${FONT_SANS}`, fill: palette.text });
      }
      if (poster.footer.trim()) {
        const fSize = Math.round(u * 0.023 * scale);
        drawLines(ctx, [poster.footer.trim()], bodyX + bodyW, footY, fSize, { font: `600 ${fSize}px ${FONT_SANS}`, fill: palette.muted, textAlign: "right" });
      }
    }
  } else {
    // quote
    drawArtwork(ctx, 0, 0, W, H, poster, palette, bgImg);
    const hasPhoto = Boolean(bgImg);
    if (hasPhoto) {
      ctx.save();
      ctx.fillStyle = palette.scrimColor;
      ctx.globalAlpha = Math.min(0.88, scrim + 0.18);
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    const inkText = hasPhoto ? "#FAF8F5" : palette.text;
    const inkMuted = hasPhoto ? "rgba(250,248,245,0.8)" : palette.muted;
    const frameStroke = hasPhoto ? "rgba(255,255,255,0.28)" : palette.border;

    const framePad = Math.round(u * 0.062);
    drawRoundedRect(ctx, framePad, framePad, W - framePad * 2, H - framePad * 2, 6);
    ctx.strokeStyle = frameStroke;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const tick = Math.round(u * 0.024);
    const fx2 = W - framePad;
    const fy2 = H - framePad;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(framePad, framePad + tick); ctx.lineTo(framePad, framePad); ctx.lineTo(framePad + tick, framePad);
    ctx.moveTo(fx2 - tick, framePad); ctx.lineTo(fx2, framePad); ctx.lineTo(fx2, framePad + tick);
    ctx.moveTo(framePad, fy2 - tick); ctx.lineTo(framePad, fy2); ctx.lineTo(framePad + tick, fy2);
    ctx.moveTo(fx2 - tick, fy2); ctx.lineTo(fx2, fy2); ctx.lineTo(fx2, fy2 - tick);
    ctx.stroke();

    const contentPadX = framePad + Math.round(u * 0.08);
    const contentW = W - contentPadX * 2;
    const { x: tx, textAlign } = alignProps(contentPadX, contentW, poster.align);

    const topY = framePad + Math.round(u * 0.068);
    if (poster.eyebrow.trim()) {
      const eySize = Math.round(u * 0.023 * scale);
      drawLines(ctx, [poster.eyebrow.trim().toUpperCase()], tx, topY, eySize, {
        font: `700 ${eySize}px ${FONT_SANS}`,
        fill: inkMuted,
        textAlign,
      });
    }
    if (logoImg) {
      drawLogo(ctx, logoImg, fx2 - Math.round(u * 0.055) - logoSize / 2, framePad + Math.round(u * 0.055) + logoSize / 2, logoSize, frameStroke);
    }

    const headFont = Math.round(u * (isWide ? 0.082 : 0.076) * scale);
    const headLH = Math.round(headFont * 1.32);
    ctx.font = `700 ${headFont}px ${FONT_SERIF}`;
    const headLines = wrapCanvasText(ctx, poster.headline, contentW, isWide ? 3 : 5);

    const subFont = Math.round(u * 0.032 * scale);
    const subLH = Math.round(subFont * 1.56);
    ctx.font = `400 ${subFont}px ${FONT_SANS}`;
    const subLines = wrapCanvasText(ctx, poster.subtitle, contentW, isWide ? 2 : 3);

    const totalH = headLines.length * headLH + (subLines.length ? Math.round(u * 0.04) + subLines.length * subLH : 0);
    const startY = Math.round(H * 0.5 - totalH * 0.48);

    const qSize = Math.round(u * 0.14);
    const qX = poster.align === "center" ? W / 2 : poster.align === "right" ? contentPadX + contentW : contentPadX;
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawLines(ctx, ["“"], qX, startY - headFont * 0.35, qSize, {
      font: `700 ${qSize}px ${FONT_SERIF}`,
      fill: palette.accent,
      textAlign,
    });
    ctx.restore();

    drawLines(ctx, headLines, tx, startY + headFont * 0.72, headLH, {
      font: `700 ${headFont}px ${FONT_SERIF}`,
      fill: inkText,
      textAlign,
    });

    let afterTextY = startY + headLines.length * headLH;
    if (subLines.length) {
      afterTextY += Math.round(u * 0.03);
      drawLines(ctx, subLines, tx, afterTextY + subFont * 0.85, subLH, {
        font: `400 ${subFont}px ${FONT_SANS}`,
        fill: inkMuted,
        textAlign,
      });
      afterTextY += subLines.length * subLH;
    }

    const ruleW = Math.round(u * 0.085);
    const ruleX = poster.align === "center" ? Math.round(W / 2 - ruleW / 2) : poster.align === "right" ? contentPadX + contentW - ruleW : contentPadX;
    const ruleY = Math.min(afterTextY + Math.round(u * 0.042), fy2 - Math.round(u * 0.14));
    drawRoundedRect(ctx, ruleX, ruleY, ruleW, 4, 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    if (poster.meta.trim()) {
      const mFont = Math.round(u * 0.027 * scale);
      drawLines(ctx, [poster.meta.trim()], tx, ruleY + Math.round(u * 0.048), mFont, {
        font: `600 ${mFont}px ${FONT_SANS}`,
        fill: inkText,
        textAlign,
      });
    }

    if (poster.badge.trim()) {
      drawPill(ctx, poster.badge, contentPadX, contentW, fy2 - Math.round(u * 0.082), poster.align, {
        fontSize: Math.round(u * 0.021 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
    } else if (poster.footer.trim()) {
      const fSize = Math.round(u * 0.021 * scale);
      drawLines(ctx, [poster.footer.trim()], tx, fy2 - Math.round(u * 0.042), fSize, {
        font: `600 ${fSize}px ${FONT_SANS}`,
        fill: inkMuted,
        textAlign,
      });
    }
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to encode PNG"));
    }, "image/png");
  });
}

function hexAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}
