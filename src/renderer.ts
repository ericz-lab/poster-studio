import {
  getFormat,
  resolvePalette,
  type AlignId,
  type BgStyleId,
  type PaletteSpec,
  type PosterRecord,
} from "./schema.ts";

export interface RenderOptions {
  /** Base path or resolver for media filenames (e.g. "api/media/" or inline data URIs). */
  resolveMedia?: (name: string) => string;
  /** Unique prefix for SVG <defs> IDs when multiple mini thumbnails render in the same DOM. */
  idPrefix?: string;
}

const FONT_SANS = `system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif`;
const FONT_SERIF = `"Songti SC", "Noto Serif CJK SC", "STSong", Georgia, "Times New Roman", serif`;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Estimates glyph width relative to fontSize for mixed CJK + Latin typography. */
export function charWidthUnits(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef) ||
    (code >= 0x3000 && code <= 0x303f)
  ) {
    return 1.02;
  }
  if (ch === " " || ch === "\t") return 0.3;
  if ("ilI1.,:;'|!()[]".includes(ch)) return 0.34;
  if ("mwMW@%#&".includes(ch)) return 0.86;
  if (code >= 65 && code <= 90) return 0.67; // uppercase Latin
  return 0.56;
}

export function estimateTextWidth(text: string, fontSize: number, letterSpacing = 0): number {
  let units = 0;
  let count = 0;
  for (const ch of text) {
    units += charWidthUnits(ch);
    count++;
  }
  return units * fontSize + Math.max(0, count - 1) * letterSpacing;
}

const NO_LINE_START = new Set(["，", "。", "！", "？", "；", "：", "、", "》", "」", "）", "】", ",", ".", "!", "?", ";", ":", ")", "]"]);

/** Wraps CJK + Latin text cleanly, respecting explicit newlines and maxLines. */
export function wrapText(text: string, maxWidth: number, fontSize: number, maxLines: number, letterSpacing = 0): string[] {
  const cleaned = text.trim();
  if (!cleaned || maxLines <= 0) return [];
  const paragraphs = cleaned.split("\n");
  const lines: string[] = [];

  const pushWrappedParagraph = (para: string) => {
    const trimmed = para.trim();
    if (!trimmed) return;
    // Tokenize into Latin/bracketed words, spaces, and individual CJK characters so Latin breaks on words and CJK breaks per glyph.
    const tokens = trimmed.match(/[<(\["'“‘]?[A-Za-z0-9]+(?:['’.-][A-Za-z0-9]+)*[>)\]"'”’.,!?;:]*|\s+|./gu) ?? [];
    let current = "";
    let currentW = 0;

    for (const token of tokens) {
      if (/^\s+$/.test(token)) {
        if (!current) continue;
        const spaceW = estimateTextWidth(" ", fontSize, letterSpacing);
        if (currentW + spaceW <= maxWidth) {
          current += " ";
          currentW += spaceW;
        }
        continue;
      }

      const tokenW = estimateTextWidth(token, fontSize, letterSpacing);
      if (current && currentW + tokenW > maxWidth && !NO_LINE_START.has(token)) {
        lines.push(current.trimEnd());
        current = token;
        currentW = tokenW;
        continue;
      }

      // If a single long Latin word overflows maxWidth on an empty line, split by character.
      if (!current && tokenW > maxWidth && token.length > 1) {
        for (const ch of token) {
          const cw = estimateTextWidth(ch, fontSize, letterSpacing);
          if (current && currentW + cw > maxWidth) {
            lines.push(current);
            current = ch;
            currentW = cw;
          } else {
            current += ch;
            currentW += cw;
          }
        }
      } else {
        current += token;
        currentW += tokenW;
      }
    }
    if (current.trim()) lines.push(current.trimEnd());
  };

  for (const para of paragraphs) {
    pushWrappedParagraph(para);
    if (lines.length >= maxLines) break;
  }

  if (lines.length > maxLines) {
    const clipped = lines.slice(0, maxLines);
    const last = clipped[maxLines - 1] ?? "";
    clipped[maxLines - 1] = last.length > 1 ? `${last.slice(0, Math.max(1, last.length - 1)).trimEnd()}…` : `${last}…`;
    return clipped;
  }
  return lines;
}

function focalToPreserveAspectRatio(focalX: number, focalY: number): string {
  const x = focalX < 33 ? "xMin" : focalX > 67 ? "xMax" : "xMid";
  const y = focalY < 33 ? "YMin" : focalY > 67 ? "YMax" : "YMid";
  return `${x}${y} slice`;
}

function anchorX(boxX: number, boxW: number, align: AlignId): { x: number; anchor: "start" | "middle" | "end" } {
  if (align === "center") return { x: boxX + boxW / 2, anchor: "middle" };
  if (align === "right") return { x: boxX + boxW, anchor: "end" };
  return { x: boxX, anchor: "start" };
}

function renderMultilineSvg(
  lines: string[],
  x: number,
  startY: number,
  lineHeight: number,
  attrs: {
    fontSize: number;
    fontWeight?: number | string;
    fill: string;
    anchor?: "start" | "middle" | "end";
    letterSpacing?: number;
    fontFamily?: string;
    opacity?: number;
  },
): string {
  if (lines.length === 0) return "";
  const parts = lines.map((line, idx) => {
    const y = Math.round(startY + idx * lineHeight);
    return `<tspan x="${Math.round(x)}" y="${y}">${escapeXml(line)}</tspan>`;
  });
  const op = attrs.opacity !== undefined ? ` opacity="${attrs.opacity}"` : "";
  const ls = attrs.letterSpacing ? ` letter-spacing="${attrs.letterSpacing}"` : "";
  return `<text font-family='${attrs.fontFamily ?? FONT_SANS}' font-size="${Math.round(attrs.fontSize)}" font-weight="${attrs.fontWeight ?? 400}" fill="${attrs.fill}" text-anchor="${attrs.anchor ?? "start"}"${ls}${op}>${parts.join("")}</text>`;
}

function renderPillSvg(
  label: string,
  boxX: number,
  boxW: number,
  y: number,
  align: AlignId,
  opts: {
    fontSize: number;
    fill: string;
    textFill: string;
    stroke?: string;
    padX?: number;
    height?: number;
    radius?: number;
  },
): { svg: string; width: number; height: number } {
  const text = label.trim();
  if (!text) return { svg: "", width: 0, height: 0 };
  const padX = opts.padX ?? Math.round(opts.fontSize * 1.0);
  const h = opts.height ?? Math.round(opts.fontSize * 2.05);
  const w = Math.min(boxW, Math.round(estimateTextWidth(text, opts.fontSize, 0.6) + padX * 2));
  const rx = opts.radius ?? Math.round(h / 2);
  let x = boxX;
  if (align === "center") x = boxX + (boxW - w) / 2;
  else if (align === "right") x = boxX + boxW - w;

  const strokeAttr = opts.stroke ? ` stroke="${opts.stroke}" stroke-width="1.5"` : "";
  const svg = [
    `<rect x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.round(w)}" height="${Math.round(h)}" rx="${rx}" fill="${opts.fill}"${strokeAttr}/>`,
    `<text x="${Math.round(x + w / 2)}" y="${Math.round(y + h * 0.65)}" font-family='${FONT_SANS}' font-size="${Math.round(opts.fontSize)}" font-weight="700" fill="${opts.textFill}" text-anchor="middle" letter-spacing="0.6">${escapeXml(text)}</text>`,
  ].join("");
  return { svg, width: w, height: h };
}

function renderLogoBadge(
  logoUrl: string,
  cx: number,
  cy: number,
  size: number,
  borderColor: string,
  clipId: string,
): string {
  if (!logoUrl) return "";
  const r = size / 2;
  const x = Math.round(cx - r);
  const y = Math.round(cy - r);
  return [
    `<defs><clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${Math.round(size * 0.24)}"/></clipPath></defs>`,
    `<rect x="${x - 2}" y="${y - 2}" width="${size + 4}" height="${size + 4}" rx="${Math.round((size + 4) * 0.24)}" fill="rgba(255,255,255,0.16)" stroke="${borderColor}" stroke-width="2"/>`,
    `<image href="${escapeXml(logoUrl)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`,
  ].join("");
}

/** Procedural gallery-grade editorial artwork backdrop for a given bounding rect. */
function renderProceduralArt(
  x: number,
  y: number,
  w: number,
  h: number,
  palette: PaletteSpec,
  bgStyle: BgStyleId,
  p: string,
): { defs: string; body: string } {
  const [m0, m1, m2] = palette.mesh;
  const defs = [
    `<linearGradient id="${p}bgLin" x1="0%" y1="0%" x2="100%" y2="100%">`,
    `<stop offset="0%" stop-color="${m0}"/>`,
    `<stop offset="55%" stop-color="${m1}"/>`,
    `<stop offset="100%" stop-color="${palette.bg}"/>`,
    `</linearGradient>`,
    `<radialGradient id="${p}orb1" cx="22%" cy="18%" r="62%">`,
    `<stop offset="0%" stop-color="${m2}" stop-opacity="${palette.dark ? "0.58" : "0.48"}"/>`,
    `<stop offset="100%" stop-color="${m2}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="${p}orb2" cx="84%" cy="76%" r="58%">`,
    `<stop offset="0%" stop-color="${palette.accent}" stop-opacity="${palette.dark ? "0.42" : "0.28"}"/>`,
    `<stop offset="100%" stop-color="${palette.accent}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<pattern id="${p}dots" width="28" height="28" patternUnits="userSpaceOnUse">`,
    `<circle cx="2" cy="2" r="1.2" fill="${palette.text}" opacity="${palette.dark ? "0.08" : "0.07"}"/>`,
    `</pattern>`,
  ].join("");

  const minSide = Math.min(w, h);
  let shapes = "";

  if (bgStyle === "mesh") {
    shapes = [
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}bgLin)"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}orb1)"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}orb2)"/>`,
      `<circle cx="${Math.round(x + w * 0.82)}" cy="${Math.round(y + h * 0.22)}" r="${Math.round(minSide * 0.34)}" fill="none" stroke="${palette.text}" stroke-opacity="0.09" stroke-width="1.5"/>`,
      `<circle cx="${Math.round(x + w * 0.82)}" cy="${Math.round(y + h * 0.22)}" r="${Math.round(minSide * 0.21)}" fill="none" stroke="${palette.accent}" stroke-opacity="0.22" stroke-width="1.5"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}dots)"/>`,
    ].join("");
  } else if (bgStyle === "geometric") {
    shapes = [
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${palette.bg}"/>`,
      `<rect x="${Math.round(x + w * 0.52)}" y="${y}" width="${Math.round(w * 0.48)}" height="${Math.round(h * 0.56)}" fill="${m1}" opacity="${palette.dark ? "0.6" : "0.75"}"/>`,
      `<circle cx="${Math.round(x + w * 0.72)}" cy="${Math.round(y + h * 0.32)}" r="${Math.round(minSide * 0.28)}" fill="${palette.accent}" opacity="${palette.dark ? "0.38" : "0.26"}"/>`,
      `<circle cx="${Math.round(x + w * 0.22)}" cy="${Math.round(y + h * 0.78)}" r="${Math.round(minSide * 0.36)}" fill="${m2}" opacity="${palette.dark ? "0.32" : "0.38"}"/>`,
      `<path d="M ${x} ${Math.round(y + h * 0.62)} L ${x + w} ${Math.round(y + h * 0.38)}" stroke="${palette.text}" stroke-opacity="0.1" stroke-width="2"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}dots)"/>`,
    ].join("");
  } else if (bgStyle === "editorial") {
    const cols = 6;
    const gridLines: string[] = [];
    for (let i = 1; i < cols; i++) {
      const gx = Math.round(x + (w / cols) * i);
      gridLines.push(`<line x1="${gx}" y1="${y}" x2="${gx}" y2="${y + h}" stroke="${palette.text}" stroke-opacity="0.06" stroke-width="1"/>`);
    }
    const rows = 5;
    for (let j = 1; j < rows; j++) {
      const gy = Math.round(y + (h / rows) * j);
      gridLines.push(`<line x1="${x}" y1="${gy}" x2="${x + w}" y2="${gy}" stroke="${palette.text}" stroke-opacity="0.05" stroke-width="1"/>`);
    }
    shapes = [
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}bgLin)"/>`,
      ...gridLines,
      `<circle cx="${Math.round(x + w * 0.78)}" cy="${Math.round(y + h * 0.26)}" r="${Math.round(minSide * 0.3)}" fill="${palette.accent}" opacity="${palette.dark ? "0.18" : "0.14"}"/>`,
      `<circle cx="${Math.round(x + w * 0.78)}" cy="${Math.round(y + h * 0.26)}" r="${Math.round(minSide * 0.3)}" fill="none" stroke="${palette.accent}" stroke-opacity="0.34" stroke-width="1.5"/>`,
    ].join("");
  } else {
    // minimal
    shapes = [
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${palette.bg}"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${p}orb2)" opacity="0.45"/>`,
    ].join("");
  }

  return { defs, body: shapes };
}

function renderArtworkLayer(
  x: number,
  y: number,
  w: number,
  h: number,
  poster: PosterRecord,
  palette: PaletteSpec,
  bgUrl: string,
  p: string,
  clipId: string,
): { defs: string; body: string } {
  const proc = renderProceduralArt(x, y, w, h, palette, poster.bgStyle, p);
  const clipDef = `<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`;
  if (!bgUrl) {
    return {
      defs: `${clipDef}${proc.defs}`,
      body: `<g clip-path="url(#${clipId})">${proc.body}</g>`,
    };
  }
  const par = focalToPreserveAspectRatio(poster.focalX, poster.focalY);
  return {
    defs: `${clipDef}${proc.defs}`,
    body: `<g clip-path="url(#${clipId})">${proc.body}<image href="${escapeXml(bgUrl)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${par}"/></g>`,
  };
}

/**
 * Pure deterministic SVG poster renderer.
 * Supports all 5 formats, 6 editorial templates, 8 palettes (+ custom accent),
 * procedural art, uploaded/AI background photos with focal & scrim, and brand logo.
 */
export function renderPosterSvg(poster: PosterRecord, opts: RenderOptions = {}): string {
  const fmt = getFormat(poster.format);
  const W = fmt.width;
  const H = fmt.height;
  const u = Math.min(W, H);
  const isWide = W > H * 1.25;
  const isTall = H > W * 1.4;
  const palette = resolvePalette(poster.palette, poster.customAccent);
  const scale = poster.textScale || 1;
  const scrim = poster.scrimOpacity;
  const p = opts.idPrefix ?? "ps_";

  const resolveMedia = opts.resolveMedia ?? ((name: string) => (name ? `api/media/${encodeURIComponent(name)}` : ""));
  const bgUrl = poster.bgMedia ? resolveMedia(poster.bgMedia) : "";
  const logoUrl = poster.logoMedia ? resolveMedia(poster.logoMedia) : "";

  const defs: string[] = [];
  const layers: string[] = [];

  // Shared drop shadow filter for glass / cards.
  defs.push(
    `<filter id="${p}shadow" x="-12%" y="-12%" width="124%" height="128%">` +
      `<feDropShadow dx="0" dy="${Math.round(u * 0.018)}" stdDeviation="${Math.round(u * 0.025)}" flood-color="#000000" flood-opacity="0.22"/>` +
    `</filter>`,
  );

  // Scrim gradients used across templates.
  defs.push(
    `<linearGradient id="${p}scrimBottom" x1="0%" y1="0%" x2="0%" y2="100%">` +
      `<stop offset="0%" stop-color="${palette.scrimColor}" stop-opacity="${(scrim * 0.28).toFixed(3)}"/>` +
      `<stop offset="46%" stop-color="${palette.scrimColor}" stop-opacity="${(scrim * 0.55).toFixed(3)}"/>` +
      `<stop offset="100%" stop-color="${palette.scrimColor}" stop-opacity="${Math.min(0.95, scrim + 0.34).toFixed(3)}"/>` +
    `</linearGradient>`,
  );

  const logoSize = Math.round(u * 0.088);

  if (poster.template === "swiss") {
    const padX = Math.round(W * (isWide ? 0.062 : 0.078));
    const padY = Math.round(H * (isWide ? 0.095 : 0.065));
    const art = renderArtworkLayer(0, 0, W, H, poster, palette, bgUrl, `${p}sw_`, `${p}swClip`);
    defs.push(art.defs);
    layers.push(art.body);

    const hasPhoto = Boolean(bgUrl);
    if (hasPhoto) {
      layers.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${palette.scrimColor}" opacity="${Math.min(0.88, scrim + 0.14).toFixed(3)}"/>`);
    }

    const inkText = hasPhoto ? "#FAF8F5" : palette.text;
    const inkMuted = hasPhoto ? "rgba(250,248,245,0.82)" : palette.muted;
    const ruleColor = hasPhoto ? "rgba(255,255,255,0.24)" : palette.border;

    // Top bar: accent square + eyebrow + badge/logo
    const topY = padY;
    layers.push(`<line x1="${padX}" y1="${topY}" x2="${W - padX}" y2="${topY}" stroke="${ruleColor}" stroke-width="2"/>`);
    const eySize = Math.round(u * 0.025 * scale);
    const topRowY = topY + Math.round(u * 0.048);
    if (poster.eyebrow.trim()) {
      layers.push(`<rect x="${padX}" y="${topRowY - Math.round(eySize * 0.82)}" width="${Math.round(eySize * 0.75)}" height="${Math.round(eySize * 0.75)}" fill="${palette.accent}"/>`);
      layers.push(
        `<text x="${padX + Math.round(eySize * 1.25)}" y="${topRowY}" font-family='${FONT_SANS}' font-size="${eySize}" font-weight="700" fill="${inkMuted}" letter-spacing="2.4">${escapeXml(poster.eyebrow.trim().toUpperCase())}</text>`,
      );
    }
    if (logoUrl) {
      layers.push(renderLogoBadge(logoUrl, W - padX - logoSize / 2, topRowY + Math.round(logoSize * 0.12), logoSize, ruleColor, `${p}logoClip`));
    } else if (poster.badge.trim()) {
      const pill = renderPillSvg(poster.badge, padX, W - padX * 2, topY + Math.round(u * 0.018), "right", {
        fontSize: Math.round(u * 0.024 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
      layers.push(pill.svg);
    }

    // Main content grid
    const contentTop = topY + Math.round(u * (isWide ? 0.13 : 0.14));
    const footerH = Math.round(u * 0.135);
    const contentBottom = H - padY - footerH;
    const contentW = isWide ? Math.round((W - padX * 2) * 0.72) : W - padX * 2;
    const contentX = poster.align === "right" ? W - padX - contentW : poster.align === "center" ? Math.round((W - contentW) / 2) : padX;

    // Accent bar
    const barW = Math.round(u * 0.014);
    const headFont = Math.round(u * (isWide ? 0.095 : isTall ? 0.098 : 0.092) * scale);
    const headLH = Math.round(headFont * 1.18);
    const headLines = wrapText(poster.headline, contentW - (poster.align === "left" ? barW * 3 : 0), headFont, isWide ? 3 : 4);
    const headBlockH = headLines.length * headLH;

    const subFont = Math.round(u * (isWide ? 0.036 : 0.034) * scale);
    const subLH = Math.round(subFont * 1.52);
    const subLines = wrapText(poster.subtitle, contentW - (poster.align === "left" ? barW * 3 : 0), subFont, isWide ? 3 : 4);

    const totalTextH = headBlockH + (subLines.length ? Math.round(u * 0.04) + subLines.length * subLH : 0);
    const textStartY = Math.round(contentTop + Math.max(0, (contentBottom - contentTop - totalTextH) * 0.36));

    const textBoxX = poster.align === "left" ? contentX + barW * 2.6 : contentX;
    const textBoxW = poster.align === "left" ? contentW - barW * 2.6 : contentW;
    const { x: tx, anchor } = anchorX(textBoxX, textBoxW, poster.align);

    if (poster.align === "left" && headLines.length > 0) {
      layers.push(`<rect x="${contentX}" y="${textStartY - Math.round(headFont * 0.82)}" width="${barW}" height="${Math.max(headFont, headBlockH - Math.round(headFont * 0.12))}" rx="${Math.round(barW / 2)}" fill="${palette.accent}"/>`);
    } else if (headLines.length > 0) {
      const ruleW = Math.round(u * 0.12);
      const rx = poster.align === "center" ? Math.round(W / 2 - ruleW / 2) : W - padX - ruleW;
      layers.push(`<rect x="${rx}" y="${textStartY - Math.round(headFont * 1.15)}" width="${ruleW}" height="${Math.round(barW * 0.75)}" rx="3" fill="${palette.accent}"/>`);
    }

    layers.push(
      renderMultilineSvg(headLines, tx, textStartY, headLH, {
        fontSize: headFont,
        fontWeight: 800,
        fill: inkText,
        anchor,
        letterSpacing: -1.2,
      }),
    );

    if (subLines.length > 0) {
      const subY = textStartY + headBlockH + Math.round(u * 0.038);
      layers.push(
        renderMultilineSvg(subLines, tx, subY, subLH, {
          fontSize: subFont,
          fontWeight: 400,
          fill: inkMuted,
          anchor,
        }),
      );
    }

    if (logoUrl && poster.badge.trim()) {
      const badgeY = textStartY + headBlockH + (subLines.length ? Math.round(u * 0.055) + subLines.length * subLH : Math.round(u * 0.04));
      const pill = renderPillSvg(poster.badge, textBoxX, textBoxW, Math.min(badgeY, contentBottom - Math.round(u * 0.07)), poster.align, {
        fontSize: Math.round(u * 0.025 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
      layers.push(pill.svg);
    }

    // Bottom editorial metadata strip
    const footTop = H - padY - Math.round(u * 0.095);
    layers.push(`<line x1="${padX}" y1="${footTop}" x2="${W - padX}" y2="${footTop}" stroke="${ruleColor}" stroke-width="2"/>`);
    const metaFont = Math.round(u * 0.026 * scale);
    const metaY = footTop + Math.round(u * 0.045);
    if (poster.meta.trim()) {
      const metaLines = wrapText(poster.meta, Math.round((W - padX * 2) * (isWide ? 0.62 : 0.96)), metaFont, 1);
      layers.push(renderMultilineSvg(metaLines, padX, metaY, metaFont * 1.3, { fontSize: metaFont, fontWeight: 600, fill: inkText }));
    }
    if (poster.footer.trim()) {
      const fSize = Math.round(u * 0.023 * scale);
      const fy = isWide ? metaY : metaY + Math.round(u * 0.04);
      const fx = isWide ? W - padX : padX;
      const fa = isWide ? "end" : "start";
      layers.push(
        `<text x="${fx}" y="${fy}" font-family='${FONT_SANS}' font-size="${fSize}" font-weight="600" fill="${inkMuted}" text-anchor="${fa}" letter-spacing="1.4">${escapeXml(poster.footer.trim())}</text>`,
      );
    }
  } else if (poster.template === "magazine") {
    const padX = Math.round(W * 0.072);
    const padY = Math.round(H * (isWide ? 0.085 : 0.058));
    const art = renderArtworkLayer(0, 0, W, H, poster, palette, bgUrl, `${p}mg_`, `${p}mgClip`);
    defs.push(art.defs);
    layers.push(art.body);
    layers.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${p}scrimBottom)"/>`);

    const onDarkText = "#FAF9F6";
    const onDarkMuted = "rgba(250, 249, 246, 0.82)";

    // Masthead top
    const mastSize = Math.round(u * (isWide ? 0.042 : 0.046) * scale);
    const mastText = (poster.eyebrow.trim() || "EDITORIAL EDITION").toUpperCase();
    layers.push(
      `<text x="${Math.round(W / 2)}" y="${padY + mastSize}" font-family='${FONT_SERIF}' font-size="${mastSize}" font-weight="700" fill="${onDarkText}" text-anchor="middle" letter-spacing="${Math.round(mastSize * 0.2)}">${escapeXml(mastText)}</text>`,
    );
    layers.push(`<line x1="${padX}" y1="${padY + Math.round(mastSize * 1.45)}" x2="${W - padX}" y2="${padY + Math.round(mastSize * 1.45)}" stroke="rgba(255,255,255,0.34)" stroke-width="1.5"/>`);

    // Floating badge / logo under masthead
    const underMastY = padY + Math.round(mastSize * 1.85);
    if (poster.badge.trim()) {
      const pill = renderPillSvg(poster.badge, padX, W - padX * 2, underMastY, "left", {
        fontSize: Math.round(u * 0.024 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
      layers.push(pill.svg);
    }
    if (logoUrl) {
      layers.push(renderLogoBadge(logoUrl, W - padX - logoSize / 2, underMastY + logoSize / 2, logoSize, "rgba(255,255,255,0.4)", `${p}logoClip`));
    }

    // Bottom hero block
    const boxW = W - padX * 2;
    const headFont = Math.round(u * (isWide ? 0.095 : 0.098) * scale);
    const headLH = Math.round(headFont * 1.15);
    const headLines = wrapText(poster.headline, boxW, headFont, isWide ? 2 : 4);

    const subFont = Math.round(u * 0.033 * scale);
    const subLH = Math.round(subFont * 1.48);
    const subLines = wrapText(poster.subtitle, boxW, subFont, isWide ? 2 : 3);

    const footY = H - padY;
    const metaFont = Math.round(u * 0.025 * scale);
    const metaY = footY - Math.round(u * (poster.footer.trim() ? 0.044 : 0.01));
    const subBlockH = subLines.length * subLH;
    const headBlockH = headLines.length * headLH;
    const dividerY = metaY - Math.round(u * 0.036);
    const subStartY = dividerY - subBlockH - Math.round(u * 0.01);
    const headStartY = (subLines.length ? subStartY : dividerY) - headBlockH - Math.round(u * 0.018);

    const { x: tx, anchor } = anchorX(padX, boxW, poster.align);
    layers.push(
      renderMultilineSvg(headLines, tx, headStartY + headFont * 0.82, headLH, {
        fontSize: headFont,
        fontWeight: 800,
        fill: onDarkText,
        anchor,
        letterSpacing: -1,
      }),
    );
    if (subLines.length) {
      layers.push(
        renderMultilineSvg(subLines, tx, subStartY + subFont * 0.85, subLH, {
          fontSize: subFont,
          fontWeight: 400,
          fill: onDarkMuted,
          anchor,
        }),
      );
    }

    layers.push(`<rect x="${padX}" y="${dividerY}" width="${Math.round(u * 0.09)}" height="5" rx="2.5" fill="${palette.accent}"/>`);
    if (poster.meta.trim()) {
      const mLines = wrapText(poster.meta, boxW, metaFont, 1);
      layers.push(renderMultilineSvg(mLines, padX, metaY, metaFont * 1.3, { fontSize: metaFont, fontWeight: 600, fill: onDarkText }));
    }
    if (poster.footer.trim()) {
      layers.push(
        `<text x="${padX}" y="${footY}" font-family='${FONT_SANS}' font-size="${Math.round(u * 0.022 * scale)}" font-weight="600" fill="${onDarkMuted}" letter-spacing="1.6">${escapeXml(poster.footer.trim())}</text>`,
      );
    }
  } else if (poster.template === "glass") {
    const art = renderArtworkLayer(0, 0, W, H, poster, palette, bgUrl, `${p}gl_`, `${p}glClip`);
    defs.push(art.defs);
    layers.push(art.body);
    if (bgUrl) {
      layers.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${palette.scrimColor}" opacity="${(scrim * 0.52).toFixed(3)}"/>`);
    }

    const marginX = Math.round(W * (isWide ? 0.065 : 0.075));
    const marginY = Math.round(H * (isWide ? 0.11 : 0.095));
    const cardX = marginX;
    const cardY = marginY;
    const cardW = W - marginX * 2;
    const cardH = H - marginY * 2;
    const cardRx = Math.round(u * 0.042);

    // Frosted card panel
    layers.push(
      `<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="${cardRx}" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="2" filter="url(#${p}shadow)"/>`,
    );
    // Subtle top sheen
    layers.push(
      `<rect x="${cardX + 2}" y="${cardY + 2}" width="${cardW - 4}" height="${Math.round(cardH * 0.14)}" rx="${cardRx}" fill="#FFFFFF" opacity="${palette.dark ? "0.05" : "0.28"}"/>`,
    );

    const innerX = cardX + Math.round(u * 0.072);
    const innerY = cardY + Math.round(u * 0.072);
    const innerW = cardW - Math.round(u * 0.144);
    const innerBottom = cardY + cardH - Math.round(u * 0.064);

    // Top row: badge + eyebrow + logo
    let cursorY = innerY;
    if (poster.badge.trim()) {
      const pill = renderPillSvg(poster.badge, innerX, innerW, cursorY, poster.align === "right" ? "right" : "left", {
        fontSize: Math.round(u * 0.023 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
      layers.push(pill.svg);
      cursorY += pill.height + Math.round(u * 0.036);
    }
    if (logoUrl) {
      layers.push(renderLogoBadge(logoUrl, cardX + cardW - Math.round(u * 0.072) - logoSize / 2, innerY + logoSize / 2, logoSize, palette.border, `${p}logoClip`));
    }

    if (poster.eyebrow.trim()) {
      const eyFont = Math.round(u * 0.024 * scale);
      const { x: ex, anchor: ea } = anchorX(innerX, innerW, poster.align);
      layers.push(
        `<text x="${Math.round(ex)}" y="${Math.round(cursorY + eyFont)}" font-family='${FONT_SANS}' font-size="${eyFont}" font-weight="700" fill="${palette.accent}" text-anchor="${ea}" letter-spacing="2.1">${escapeXml(poster.eyebrow.trim().toUpperCase())}</text>`,
      );
      cursorY += Math.round(eyFont * 2.1);
    }

    const headFont = Math.round(u * (isWide ? 0.088 : 0.086) * scale);
    const headLH = Math.round(headFont * 1.18);
    const headLines = wrapText(poster.headline, innerW, headFont, isWide ? 2 : 4);
    const { x: tx, anchor } = anchorX(innerX, innerW, poster.align);

    layers.push(
      renderMultilineSvg(headLines, tx, cursorY + headFont * 0.85, headLH, {
        fontSize: headFont,
        fontWeight: 800,
        fill: palette.text,
        anchor,
        letterSpacing: -0.9,
      }),
    );
    cursorY += headLines.length * headLH + Math.round(u * 0.032);

    const subFont = Math.round(u * 0.032 * scale);
    const subLH = Math.round(subFont * 1.52);
    const subLines = wrapText(poster.subtitle, innerW, subFont, isWide ? 2 : 4);
    if (subLines.length) {
      layers.push(
        renderMultilineSvg(subLines, tx, cursorY + subFont * 0.85, subLH, {
          fontSize: subFont,
          fontWeight: 400,
          fill: palette.muted,
          anchor,
        }),
      );
    }

    // Bottom metadata strip inside card
    const footRuleY = innerBottom - Math.round(u * (isWide ? 0.068 : 0.088));
    layers.push(`<line x1="${innerX}" y1="${footRuleY}" x2="${innerX + innerW}" y2="${footRuleY}" stroke="${palette.border}" stroke-width="1.5"/>`);
    const metaFont = Math.round(u * 0.025 * scale);
    if (poster.meta.trim()) {
      const mLines = wrapText(poster.meta, Math.round(innerW * (isWide ? 0.62 : 1)), metaFont, 1);
      layers.push(renderMultilineSvg(mLines, innerX, footRuleY + Math.round(u * 0.044), metaFont * 1.3, { fontSize: metaFont, fontWeight: 600, fill: palette.text }));
    }
    if (poster.footer.trim()) {
      const fx = isWide ? innerX + innerW : innerX;
      const fa = isWide ? "end" : "start";
      const fy = isWide ? footRuleY + Math.round(u * 0.044) : innerBottom;
      layers.push(
        `<text x="${fx}" y="${fy}" font-family='${FONT_SANS}' font-size="${Math.round(u * 0.022 * scale)}" font-weight="600" fill="${palette.muted}" text-anchor="${fa}" letter-spacing="1.4">${escapeXml(poster.footer.trim())}</text>`,
      );
    }
  } else if (poster.template === "split") {
    // Landscape: left artwork / right solid panel. Portrait/square: top artwork / bottom solid panel.
    const artX = 0;
    const artY = 0;
    const artW = isWide ? Math.round(W * 0.45) : W;
    const artH = isWide ? H : Math.round(H * 0.44);

    const panelX = isWide ? artW : 0;
    const panelY = isWide ? 0 : artH;
    const panelW = isWide ? W - artW : W;
    const panelH = isWide ? H : H - artH;

    const art = renderArtworkLayer(artX, artY, artW, artH, poster, palette, bgUrl, `${p}sp_`, `${p}spClip`);
    defs.push(art.defs);
    layers.push(art.body);
    if (bgUrl) {
      layers.push(`<rect x="${artX}" y="${artY}" width="${artW}" height="${artH}" fill="${palette.scrimColor}" opacity="${(scrim * 0.42).toFixed(3)}"/>`);
    }

    // Solid editorial panel
    layers.push(`<rect x="${panelX}" y="${panelY}" width="${panelW}" height="${panelH}" fill="${palette.surface}"/>`);
    // Crisp accent seam
    if (isWide) {
      layers.push(`<rect x="${panelX}" y="0" width="8" height="${H}" fill="${palette.accent}"/>`);
    } else {
      layers.push(`<rect x="0" y="${panelY}" width="${W}" height="8" fill="${palette.accent}"/>`);
    }

    // Badge floating on artwork corner
    if (poster.badge.trim()) {
      const bp = Math.round(u * 0.055);
      const pill = renderPillSvg(poster.badge, bp, artW - bp * 2, bp, "left", {
        fontSize: Math.round(u * 0.024 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
      layers.push(pill.svg);
    }
    if (logoUrl) {
      const lp = Math.round(u * 0.055);
      layers.push(renderLogoBadge(logoUrl, artX + artW - lp - logoSize / 2, artY + lp + logoSize / 2, logoSize, "rgba(255,255,255,0.4)", `${p}logoClip`));
    }

    // Typography inside solid panel
    const pad = Math.round(u * (isWide ? 0.072 : 0.072));
    const innerX = panelX + pad;
    const innerY = panelY + pad;
    const innerW = panelW - pad * 2;
    const innerBottom = panelY + panelH - Math.round(u * 0.058);

    let cursorY = innerY;
    const { x: tx, anchor } = anchorX(innerX, innerW, poster.align);

    if (poster.eyebrow.trim()) {
      const eyFont = Math.round(u * 0.024 * scale);
      layers.push(
        `<text x="${Math.round(tx)}" y="${Math.round(cursorY + eyFont)}" font-family='${FONT_SANS}' font-size="${eyFont}" font-weight="700" fill="${palette.accent}" text-anchor="${anchor}" letter-spacing="2.2">${escapeXml(poster.eyebrow.trim().toUpperCase())}</text>`,
      );
      cursorY += Math.round(eyFont * 2.1);
    }

    const headFont = Math.round(u * (isWide ? 0.082 : 0.082) * scale);
    const headLH = Math.round(headFont * 1.18);
    const headLines = wrapText(poster.headline, innerW, headFont, isWide ? 3 : 3);
    layers.push(
      renderMultilineSvg(headLines, tx, cursorY + headFont * 0.85, headLH, {
        fontSize: headFont,
        fontWeight: 800,
        fill: palette.text,
        anchor,
        letterSpacing: -0.9,
      }),
    );
    cursorY += headLines.length * headLH + Math.round(u * 0.028);

    const subFont = Math.round(u * 0.031 * scale);
    const subLH = Math.round(subFont * 1.5);
    const subLines = wrapText(poster.subtitle, innerW, subFont, isWide ? 3 : 3);
    if (subLines.length) {
      layers.push(
        renderMultilineSvg(subLines, tx, cursorY + subFont * 0.85, subLH, {
          fontSize: subFont,
          fontWeight: 400,
          fill: palette.muted,
          anchor,
        }),
      );
    }

    // Bottom meta & footer
    const footRuleY = innerBottom - Math.round(u * 0.082);
    layers.push(`<line x1="${innerX}" y1="${footRuleY}" x2="${innerX + innerW}" y2="${footRuleY}" stroke="${palette.border}" stroke-width="1.5"/>`);
    const metaFont = Math.round(u * 0.025 * scale);
    if (poster.meta.trim()) {
      const mLines = wrapText(poster.meta, innerW, metaFont, 1);
      layers.push(renderMultilineSvg(mLines, innerX, footRuleY + Math.round(u * 0.042), metaFont * 1.3, { fontSize: metaFont, fontWeight: 600, fill: palette.text }));
    }
    if (poster.footer.trim()) {
      layers.push(
        `<text x="${innerX}" y="${innerBottom}" font-family='${FONT_SANS}' font-size="${Math.round(u * 0.021 * scale)}" font-weight="600" fill="${palette.muted}" letter-spacing="1.4">${escapeXml(poster.footer.trim())}</text>`,
      );
    }
  } else if (poster.template === "ticket") {
    // Outer frame background
    layers.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${palette.bg}"/>`);
    const outerPad = Math.round(u * 0.055);
    const cardX = outerPad;
    const cardY = outerPad;
    const cardW = W - outerPad * 2;
    const cardH = H - outerPad * 2;
    const rx = Math.round(u * 0.036);

    // Card base
    layers.push(`<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="${rx}" fill="${palette.surface}" stroke="${palette.border}" stroke-width="2" filter="url(#${p}shadow)"/>`);

    const notchR = Math.round(u * 0.032);
    if (!isWide) {
      // Portrait / Square ticket: top hero band + perforated horizontal seam + bottom details
      const heroH = Math.round(cardH * 0.36);
      const art = renderArtworkLayer(cardX, cardY, cardW, heroH, poster, palette, bgUrl, `${p}tk_`, `${p}tkHeroClip`);
      defs.push(art.defs);
      defs.push(`<clipPath id="${p}tkCardTop"><rect x="${cardX}" y="${cardY}" width="${cardW}" height="${heroH + rx}" rx="${rx}"/></clipPath>`);
      layers.push(`<g clip-path="url(#${p}tkCardTop)">${art.body}<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${heroH}" fill="${palette.scrimColor}" opacity="${Math.min(0.8, scrim + 0.16).toFixed(3)}"/></g>`);

      const innerPad = Math.round(u * 0.062);
      if (poster.eyebrow.trim()) {
        layers.push(
          `<text x="${cardX + innerPad}" y="${cardY + innerPad + Math.round(u * 0.025)}" font-family='${FONT_SANS}' font-size="${Math.round(u * 0.024 * scale)}" font-weight="700" fill="#FAF8F5" letter-spacing="2.2">${escapeXml(poster.eyebrow.trim().toUpperCase())}</text>`,
        );
      }
      if (logoUrl) {
        layers.push(renderLogoBadge(logoUrl, cardX + cardW - innerPad - logoSize / 2, cardY + innerPad + logoSize / 2, logoSize, "rgba(255,255,255,0.4)", `${p}logoClip`));
      }

      // Hero headline inside top band or below seam — place bold headline cleanly below top band so photo breathes!
      const seamY = cardY + heroH;
      layers.push(`<line x1="${cardX + notchR}" y1="${seamY}" x2="${cardX + cardW - notchR}" y2="${seamY}" stroke="${palette.border}" stroke-width="2.5" stroke-dasharray="10 10"/>`);
      layers.push(`<circle cx="${cardX}" cy="${seamY}" r="${notchR}" fill="${palette.bg}"/>`);
      layers.push(`<circle cx="${cardX + cardW}" cy="${seamY}" r="${notchR}" fill="${palette.bg}"/>`);

      const bodyX = cardX + innerPad;
      const bodyW = cardW - innerPad * 2;
      let cursorY = seamY + Math.round(u * 0.068);
      const { x: tx, anchor } = anchorX(bodyX, bodyW, poster.align);

      const headFont = Math.round(u * 0.08 * scale);
      const headLH = Math.round(headFont * 1.18);
      const headLines = wrapText(poster.headline, bodyW, headFont, 3);
      layers.push(renderMultilineSvg(headLines, tx, cursorY + headFont * 0.85, headLH, { fontSize: headFont, fontWeight: 800, fill: palette.text, anchor, letterSpacing: -0.8 }));
      cursorY += headLines.length * headLH + Math.round(u * 0.028);

      const subFont = Math.round(u * 0.031 * scale);
      const subLH = Math.round(subFont * 1.48);
      const subLines = wrapText(poster.subtitle, bodyW, subFont, 3);
      if (subLines.length) {
        layers.push(renderMultilineSvg(subLines, tx, cursorY + subFont * 0.85, subLH, { fontSize: subFont, fontWeight: 400, fill: palette.muted, anchor }));
        cursorY += subLines.length * subLH + Math.round(u * 0.038);
      }

      // Structured event meta box
      if (poster.meta.trim()) {
        const boxH = Math.round(u * 0.095);
        const boxY = Math.min(cursorY, cardY + cardH - Math.round(u * 0.24));
        layers.push(`<rect x="${bodyX}" y="${boxY}" width="${bodyW}" height="${boxH}" rx="12" fill="${palette.bg}" stroke="${palette.border}" stroke-width="1.5"/>`);
        layers.push(`<rect x="${bodyX}" y="${boxY}" width="8" height="${boxH}" rx="4" fill="${palette.accent}"/>`);
        const metaFont = Math.round(u * 0.026 * scale);
        const mLines = wrapText(poster.meta, bodyW - 44, metaFont, 2);
        const mStartY = boxY + (mLines.length > 1 ? Math.round(boxH * 0.4) : Math.round(boxH * 0.59));
        layers.push(renderMultilineSvg(mLines, bodyX + 26, mStartY, metaFont * 1.32, { fontSize: metaFont, fontWeight: 600, fill: palette.text }));
      }

      // Bottom CTA pill + footer
      const footY = cardY + cardH - innerPad;
      if (poster.badge.trim()) {
        const pill = renderPillSvg(poster.badge, bodyX, bodyW, footY - Math.round(u * 0.068), "left", {
          fontSize: Math.round(u * 0.026 * scale),
          fill: palette.accent,
          textFill: palette.onAccent,
        });
        layers.push(pill.svg);
      }
      if (poster.footer.trim()) {
        layers.push(
          `<text x="${bodyX + bodyW}" y="${footY - Math.round(u * 0.022)}" font-family='${FONT_SANS}' font-size="${Math.round(u * 0.022 * scale)}" font-weight="600" fill="${palette.muted}" text-anchor="end" letter-spacing="1.2">${escapeXml(poster.footer.trim())}</text>`,
        );
      }
    } else {
      // Landscape ticket: left stub (artwork + CTA) + vertical perforated divider + right details
      const stubW = Math.round(cardW * 0.34);
      const art = renderArtworkLayer(cardX, cardY, stubW, cardH, poster, palette, bgUrl, `${p}tk_`, `${p}tkHeroClip`);
      defs.push(art.defs);
      defs.push(`<clipPath id="${p}tkCardLeft"><rect x="${cardX}" y="${cardY}" width="${stubW + rx}" height="${cardH}" rx="${rx}"/></clipPath>`);
      layers.push(`<g clip-path="url(#${p}tkCardLeft)">${art.body}<rect x="${cardX}" y="${cardY}" width="${stubW}" height="${cardH}" fill="${palette.scrimColor}" opacity="${Math.min(0.82, scrim + 0.2).toFixed(3)}"/></g>`);

      const innerPad = Math.round(u * 0.065);
      if (logoUrl) {
        layers.push(renderLogoBadge(logoUrl, cardX + innerPad + logoSize / 2, cardY + innerPad + logoSize / 2, logoSize, "rgba(255,255,255,0.4)", `${p}logoClip`));
      }
      if (poster.badge.trim()) {
        const pill = renderPillSvg(poster.badge, cardX + innerPad, stubW - innerPad * 2, cardY + cardH - innerPad - Math.round(u * 0.068), "left", {
          fontSize: Math.round(u * 0.026 * scale),
          fill: palette.accent,
          textFill: palette.onAccent,
        });
        layers.push(pill.svg);
      }

      const seamX = cardX + stubW;
      layers.push(`<line x1="${seamX}" y1="${cardY + notchR}" x2="${seamX}" y2="${cardY + cardH - notchR}" stroke="${palette.border}" stroke-width="2.5" stroke-dasharray="10 10"/>`);
      layers.push(`<circle cx="${seamX}" cy="${cardY}" r="${notchR}" fill="${palette.bg}"/>`);
      layers.push(`<circle cx="${seamX}" cy="${cardY + cardH}" r="${notchR}" fill="${palette.bg}"/>`);

      const bodyX = seamX + innerPad;
      const bodyW = cardW - stubW - innerPad * 2;
      let cursorY = cardY + innerPad;
      const { x: tx, anchor } = anchorX(bodyX, bodyW, poster.align);

      if (poster.eyebrow.trim()) {
        const eyFont = Math.round(u * 0.026 * scale);
        layers.push(`<text x="${Math.round(tx)}" y="${cursorY + eyFont}" font-family='${FONT_SANS}' font-size="${eyFont}" font-weight="700" fill="${palette.accent}" text-anchor="${anchor}" letter-spacing="2.1">${escapeXml(poster.eyebrow.trim().toUpperCase())}</text>`);
        cursorY += Math.round(eyFont * 2.1);
      }

      const headFont = Math.round(u * 0.088 * scale);
      const headLH = Math.round(headFont * 1.16);
      const headLines = wrapText(poster.headline, bodyW, headFont, 2);
      layers.push(renderMultilineSvg(headLines, tx, cursorY + headFont * 0.85, headLH, { fontSize: headFont, fontWeight: 800, fill: palette.text, anchor, letterSpacing: -0.9 }));
      cursorY += headLines.length * headLH + Math.round(u * 0.025);

      const subFont = Math.round(u * 0.034 * scale);
      const subLH = Math.round(subFont * 1.46);
      const subLines = wrapText(poster.subtitle, bodyW, subFont, 2);
      if (subLines.length) {
        layers.push(renderMultilineSvg(subLines, tx, cursorY + subFont * 0.85, subLH, { fontSize: subFont, fontWeight: 400, fill: palette.muted, anchor }));
      }

      const footY = cardY + cardH - innerPad;
      if (poster.meta.trim()) {
        const metaFont = Math.round(u * 0.028 * scale);
        const mLines = wrapText(poster.meta, Math.round(bodyW * 0.65), metaFont, 1);
        layers.push(renderMultilineSvg(mLines, bodyX, footY, metaFont * 1.2, { fontSize: metaFont, fontWeight: 600, fill: palette.text }));
      }
      if (poster.footer.trim()) {
        layers.push(`<text x="${bodyX + bodyW}" y="${footY}" font-family='${FONT_SANS}' font-size="${Math.round(u * 0.023 * scale)}" font-weight="600" fill="${palette.muted}" text-anchor="end" letter-spacing="1.3">${escapeXml(poster.footer.trim())}</text>`);
      }
    }
  } else {
    // quote: Minimal Quote / Knowledge Card
    const art = renderArtworkLayer(0, 0, W, H, poster, palette, bgUrl, `${p}qt_`, `${p}qtClip`);
    defs.push(art.defs);
    layers.push(art.body);

    const hasPhoto = Boolean(bgUrl);
    if (hasPhoto) {
      layers.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${palette.scrimColor}" opacity="${Math.min(0.88, scrim + 0.18).toFixed(3)}"/>`);
    }
    const inkText = hasPhoto ? "#FAF8F5" : palette.text;
    const inkMuted = hasPhoto ? "rgba(250,248,245,0.8)" : palette.muted;
    const frameStroke = hasPhoto ? "rgba(255,255,255,0.28)" : palette.border;

    const framePad = Math.round(u * 0.062);
    layers.push(`<rect x="${framePad}" y="${framePad}" width="${W - framePad * 2}" height="${H - framePad * 2}" rx="6" fill="none" stroke="${frameStroke}" stroke-width="1.8"/>`);
    // Corner accent ticks
    const tick = Math.round(u * 0.024);
    const fx2 = W - framePad;
    const fy2 = H - framePad;
    layers.push(
      `<path d="M ${framePad} ${framePad + tick} L ${framePad} ${framePad} L ${framePad + tick} ${framePad} M ${fx2 - tick} ${framePad} L ${fx2} ${framePad} L ${fx2} ${framePad + tick} M ${framePad} ${fy2 - tick} L ${framePad} ${fy2} L ${framePad + tick} ${fy2} M ${fx2 - tick} ${fy2} L ${fx2} ${fy2} L ${fx2} ${fy2 - tick}" fill="none" stroke="${palette.accent}" stroke-width="3.5" stroke-linecap="square"/>`,
    );

    const contentPadX = framePad + Math.round(u * 0.08);
    const contentW = W - contentPadX * 2;
    const { x: tx, anchor } = anchorX(contentPadX, contentW, poster.align);

    // Top eyebrow & logo
    const topY = framePad + Math.round(u * 0.068);
    if (poster.eyebrow.trim()) {
      layers.push(
        `<text x="${Math.round(tx)}" y="${topY}" font-family='${FONT_SANS}' font-size="${Math.round(u * 0.023 * scale)}" font-weight="700" fill="${inkMuted}" text-anchor="${anchor}" letter-spacing="2.8">${escapeXml(poster.eyebrow.trim().toUpperCase())}</text>`,
      );
    }
    if (logoUrl) {
      layers.push(renderLogoBadge(logoUrl, fx2 - Math.round(u * 0.055) - logoSize / 2, framePad + Math.round(u * 0.055) + logoSize / 2, logoSize, frameStroke, `${p}logoClip`));
    }

    // Center literary typography
    const headFont = Math.round(u * (isWide ? 0.082 : 0.076) * scale);
    const headLH = Math.round(headFont * 1.32);
    const headLines = wrapText(poster.headline, contentW, headFont, isWide ? 3 : 5);

    const subFont = Math.round(u * 0.032 * scale);
    const subLH = Math.round(subFont * 1.56);
    const subLines = wrapText(poster.subtitle, contentW, subFont, isWide ? 2 : 3);

    const totalH = headLines.length * headLH + (subLines.length ? Math.round(u * 0.04) + subLines.length * subLH : 0);
    const startY = Math.round(H * 0.5 - totalH * 0.48);

    // Opening quotation mark
    const qSize = Math.round(u * 0.14);
    const qX = poster.align === "center" ? W / 2 : poster.align === "right" ? contentPadX + contentW : contentPadX;
    layers.push(
      `<text x="${Math.round(qX)}" y="${Math.round(startY - headFont * 0.35)}" font-family='${FONT_SERIF}' font-size="${qSize}" font-weight="700" fill="${palette.accent}" text-anchor="${anchor}" opacity="0.45">“</text>`,
    );

    layers.push(
      renderMultilineSvg(headLines, tx, startY + headFont * 0.72, headLH, {
        fontSize: headFont,
        fontWeight: 700,
        fill: inkText,
        anchor,
        fontFamily: FONT_SERIF,
      }),
    );

    let afterTextY = startY + headLines.length * headLH;
    if (subLines.length) {
      afterTextY += Math.round(u * 0.03);
      layers.push(
        renderMultilineSvg(subLines, tx, afterTextY + subFont * 0.85, subLH, {
          fontSize: subFont,
          fontWeight: 400,
          fill: inkMuted,
          anchor,
        }),
      );
      afterTextY += subLines.length * subLH;
    }

    // Short accent divider + author signature
    const ruleW = Math.round(u * 0.085);
    const ruleX = poster.align === "center" ? Math.round(W / 2 - ruleW / 2) : poster.align === "right" ? contentPadX + contentW - ruleW : contentPadX;
    const ruleY = Math.min(afterTextY + Math.round(u * 0.042), fy2 - Math.round(u * 0.14));
    layers.push(`<rect x="${ruleX}" y="${ruleY}" width="${ruleW}" height="4" rx="2" fill="${palette.accent}"/>`);

    if (poster.meta.trim()) {
      const mFont = Math.round(u * 0.027 * scale);
      layers.push(
        `<text x="${Math.round(tx)}" y="${ruleY + Math.round(u * 0.048)}" font-family='${FONT_SANS}' font-size="${mFont}" font-weight="600" fill="${inkText}" text-anchor="${anchor}">${escapeXml(poster.meta.trim())}</text>`,
      );
    }

    if (poster.badge.trim()) {
      const pill = renderPillSvg(poster.badge, contentPadX, contentW, fy2 - Math.round(u * 0.082), poster.align, {
        fontSize: Math.round(u * 0.021 * scale),
        fill: palette.accent,
        textFill: palette.onAccent,
      });
      layers.push(pill.svg);
    } else if (poster.footer.trim()) {
      layers.push(
        `<text x="${Math.round(tx)}" y="${fy2 - Math.round(u * 0.042)}" font-family='${FONT_SANS}' font-size="${Math.round(u * 0.021 * scale)}" font-weight="600" fill="${inkMuted}" text-anchor="${anchor}" letter-spacing="1.6">${escapeXml(poster.footer.trim())}</text>`,
      );
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXml(poster.title || "Poster")}">`,
    `<defs>${defs.join("")}</defs>`,
    layers.join(""),
    `</svg>`,
  ].join("");
}
