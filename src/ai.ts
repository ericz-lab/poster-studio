import {
  FORMATS,
  PALETTES,
  TEMPLATES,
  cleanText,
  getFormat,
  PALETTE_MAP,
  TEMPLATE_MAP,
  type FormatId,
  type PaletteId,
  type TemplateId,
} from "./schema.ts";

export interface CopySuggestion {
  title: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  badge: string;
  meta: string;
  footer: string;
  template: TemplateId;
  palette: PaletteId;
  artPrompt: string;
  usedFallback?: boolean;
}

export const COPY_SYSTEM_PROMPT = `You are a senior editorial graphic designer and creative copywriter for Poster Studio.
Given a user's brief and target poster format, return ONLY a single valid JSON object (no markdown fences, no commentary) with these exact keys:
- "title": concise poster project title (max 40 chars)
- "eyebrow": short category / issue / series kicker (max 40 chars)
- "headline": punchy, high-impact display headline (may include one "\\n" line break for balanced typography; max 60 chars)
- "subtitle": clear supporting deck or hook (1-2 short lines, max 120 chars)
- "badge": short pill highlight such as date, time, tag, or CTA (max 24 chars)
- "meta": structured speaker / venue / date / author line (max 90 chars)
- "footer": crisp bottom brand or action line (max 50 chars)
- "template": one of ${TEMPLATES.map((t) => `"${t.id}"`).join(", ")}
- "palette": one of ${PALETTES.map((p) => `"${p.id}"`).join(", ")}
- "artPrompt": a vivid, art-directed English visual prompt for generating a clean background / hero artwork that complements the poster (describe lighting, composition, texture, mood, and explicitly end with "no text, no typography, no watermark").

CRITICAL RULES:
1. Preserve the user's input language for title, eyebrow, headline, subtitle, badge, meta, and footer (Chinese brief -> natural idiomatic Chinese; English brief -> crisp editorial English).
2. Keep copy concise so it looks like a real magazine cover or curated design poster, never overcrowded.
3. Return strictly valid JSON.`;

export function buildCopyPrompt(brief: string, format: FormatId): string {
  const fmt = getFormat(format);
  return [
    `Target Format: ${fmt.nameEn} (${fmt.id}, ${fmt.width}x${fmt.height}, aspect ${fmt.ratioLabel})`,
    `Available Templates: ${TEMPLATES.map((t) => `${t.id} (${t.descEn})`).join("; ")}`,
    `Available Palettes: ${PALETTES.map((p) => `${p.id} (${p.nameEn}, ${p.dark ? "dark" : "light"})`).join("; ")}`,
    "",
    "User Brief:",
    brief.trim(),
    "",
    "Respond with JSON only.",
  ].join("\n");
}

/** Extracts the first JSON object from raw model output (handles code fences & extra prose). */
export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Try direct parse first.
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Continue to fenced / brace extraction.
  }

  // Strip ```json ... ``` fences.
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      const parsed = JSON.parse(fenceMatch[1].trim());
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Continue to balanced brace extraction.
    }
  }

  // Find outermost {...} span.
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(trimmed.slice(start, end + 1));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }

  return null;
}

function isMostlyChinese(text: string): boolean {
  const cjk = (text.match(/[\u3400-\u9FFF]/g) ?? []).length;
  return cjk >= 2;
}

function pickFallbackTemplate(brief: string, format: FormatId): TemplateId {
  const lower = brief.toLowerCase();
  if (/邀请|分享会|活动|直播|workshop|event|meetup|talk|ticket|summit|conference/.test(lower)) return "ticket";
  if (/金句|语录|思考|书摘|quote|wisdom|manifesto|note/.test(lower)) return "quote";
  if (/封面|杂志|特刊|cover|magazine|editorial|issue/.test(lower)) return "magazine";
  if (format === "wechat" || format === "video") return "split";
  return "swiss";
}

function pickFallbackPalette(brief: string): PaletteId {
  const lower = brief.toLowerCase();
  if (/ai|科技|代码|开发|tech|code|cyber|future|data|night/.test(lower)) return "midnight-cyan";
  if (/自然|茶|生态|健康|森林|forest|nature|wellness|organic/.test(lower)) return "matcha-forest";
  if (/奢华|黑金|颁奖|音乐|luxury|gold|award|gala/.test(lower)) return "obsidian-gold";
  if (/设计|艺术|展|design|art|studio|gallery/.test(lower)) return "vermilion-swiss";
  return "ink-ivory";
}

export function fallbackCopyFromBrief(brief: string, format: FormatId): CopySuggestion {
  const cleanBrief = brief.trim().replace(/\s+/g, " ");
  const zh = isMostlyChinese(cleanBrief);
  const parts = cleanBrief
    .split(/[，。！？,.;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const primary = parts[0] || cleanBrief || (zh ? "精选视觉海报" : "Curated Visual Story");
  const secondary = parts.slice(1).join(" · ");
  let headline = primary;
  if (zh && primary.length > 16) {
    headline = `${primary.slice(0, 12)}\n${primary.slice(12, 28)}`;
  } else if (!zh && primary.length > 26) {
    const words = primary.split(/\s+/);
    let line1 = "";
    let line2 = "";
    for (const w of words) {
      if (!line2 && (line1 ? `${line1} ${w}` : w).length <= 22) {
        line1 = line1 ? `${line1} ${w}` : w;
      } else if ((line2 ? `${line2} ${w}` : w).length <= 26) {
        line2 = line2 ? `${line2} ${w}` : w;
      }
    }
    headline = line2 ? `${line1}\n${line2}` : line1 || primary.slice(0, 40);
  }

  return {
    title: primary.slice(0, 40),
    eyebrow: zh ? "精选专题 · 视觉策划" : "FEATURED EDITION · STUDIO",
    headline,
    subtitle: secondary.slice(0, 120) || (zh ? "高审美视觉排版，聚焦核心信息传达" : "Editorial typography and curated visual composition."),
    badge: zh ? "特别推荐" : "HIGHLIGHT",
    meta: parts.length > 2 ? parts.slice(1, 3).join(" · ").slice(0, 90) : (zh ? "Poster Studio · 精选策划" : "Curated by Poster Studio"),
    footer: zh ? "海报工坊 · POSTER STUDIO" : "POSTER STUDIO · EDITORIAL",
    template: pickFallbackTemplate(cleanBrief, format),
    palette: pickFallbackPalette(cleanBrief),
    artPrompt: `Editorial minimalist poster background inspired by: ${cleanBrief.slice(0, 180)}. Soft studio lighting, refined geometric depth, subtle grain texture, rich color harmony, no text, no typography, no watermark`,
    usedFallback: true,
  };
}

export function parseCopyResponse(raw: string, brief: string, format: FormatId): CopySuggestion {
  const fallback = fallbackCopyFromBrief(brief, format);
  const obj = extractJsonObject(raw);
  if (!obj) return fallback;

  const str = (key: string, maxLen: number, def: string): string => {
    const val = obj[key];
    if (typeof val !== "string") return def;
    const cleaned = cleanText(val, maxLen).trim();
    return cleaned || def;
  };

  const rawTemplate = typeof obj.template === "string" ? obj.template.trim() : "";
  const rawPalette = typeof obj.palette === "string" ? obj.palette.trim() : "";

  const headline = str("headline", 200, fallback.headline);
  const title = str("title", 60, headline.split("\n")[0]?.slice(0, 40) || fallback.title);

  return {
    title,
    eyebrow: str("eyebrow", 100, fallback.eyebrow),
    headline,
    subtitle: str("subtitle", 260, fallback.subtitle),
    badge: str("badge", 60, fallback.badge),
    meta: str("meta", 160, fallback.meta),
    footer: str("footer", 100, fallback.footer),
    template: TEMPLATE_MAP.has(rawTemplate as TemplateId) ? (rawTemplate as TemplateId) : fallback.template,
    palette: PALETTE_MAP.has(rawPalette as PaletteId) ? (rawPalette as PaletteId) : fallback.palette,
    artPrompt: str("artPrompt", 1000, fallback.artPrompt),
    usedFallback: false,
  };
}

export function buildArtPrompt(userPrompt: string, format: FormatId): string {
  const fmt = FORMATS.find((f) => f.id === format) ?? FORMATS[0];
  const orientation =
    fmt.width > fmt.height * 1.2
      ? `wide horizontal composition (${fmt.ratioLabel})`
      : fmt.height > fmt.width * 1.2
        ? `tall vertical composition (${fmt.ratioLabel})`
        : "balanced square composition (1:1)";

  const core = userPrompt.trim();
  const suffix = /no text/i.test(core)
    ? ""
    : " Clean gallery-grade visual composition with breathing room for typography overlay, no text, no letters, no logos, no watermark.";

  return `${core}. Framed for a ${orientation} editorial poster background.${suffix}`;
}
