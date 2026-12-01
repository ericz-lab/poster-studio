// Shared Poster Studio schema: formats, templates, curated palettes, and sanitization.

export type FormatId = "xhs" | "wechat" | "video" | "poster" | "square";
export type TemplateId = "swiss" | "magazine" | "glass" | "split" | "ticket" | "quote";
export type PaletteId =
  | "ink-ivory"
  | "vermilion-swiss"
  | "midnight-cyan"
  | "matcha-forest"
  | "sunset-coral"
  | "obsidian-gold"
  | "cobalt-pop"
  | "lilac-mist";
export type BgStyleId = "mesh" | "geometric" | "editorial" | "minimal";
export type AlignId = "left" | "center" | "right";

export interface FormatSpec {
  id: FormatId;
  width: number;
  height: number;
  ratioLabel: string;
  nameEn: string;
  nameZh: string;
  shortEn: string;
  shortZh: string;
}

export interface TemplateSpec {
  id: TemplateId;
  nameEn: string;
  nameZh: string;
  descEn: string;
  descZh: string;
  defaultAlign: AlignId;
}

export interface PaletteSpec {
  id: PaletteId;
  nameEn: string;
  nameZh: string;
  dark: boolean;
  bg: string;
  surface: string;
  cardBg: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  border: string;
  mesh: [string, string, string];
  scrimColor: string;
}

export interface PosterInput {
  title?: string;
  format?: FormatId;
  template?: TemplateId;
  palette?: PaletteId;
  customAccent?: string;
  bgStyle?: BgStyleId;
  eyebrow?: string;
  headline?: string;
  subtitle?: string;
  badge?: string;
  meta?: string;
  footer?: string;
  align?: AlignId;
  textScale?: number;
  scrimOpacity?: number;
  focalX?: number;
  focalY?: number;
  bgMedia?: string;
  logoMedia?: string;
  artPrompt?: string;
}

export interface PosterRecord {
  id: string;
  title: string;
  format: FormatId;
  template: TemplateId;
  palette: PaletteId;
  customAccent: string;
  bgStyle: BgStyleId;
  eyebrow: string;
  headline: string;
  subtitle: string;
  badge: string;
  meta: string;
  footer: string;
  align: AlignId;
  textScale: number;
  scrimOpacity: number;
  focalX: number;
  focalY: number;
  bgMedia: string;
  logoMedia: string;
  artPrompt: string;
  createdAt: string;
  updatedAt: string;
}

export const FORMATS: readonly FormatSpec[] = [
  {
    id: "xhs",
    width: 1080,
    height: 1440,
    ratioLabel: "3:4",
    nameEn: "Xiaohongshu Cover",
    nameZh: "小红书封面",
    shortEn: "3:4 Cover",
    shortZh: "小红书",
  },
  {
    id: "wechat",
    width: 1410,
    height: 600,
    ratioLabel: "2.35:1",
    nameEn: "WeChat Article Cover",
    nameZh: "公众号首图",
    shortEn: "2.35:1 Banner",
    shortZh: "公众号",
  },
  {
    id: "video",
    width: 1280,
    height: 720,
    ratioLabel: "16:9",
    nameEn: "Video Cover (Bilibili / YouTube)",
    nameZh: "B站 / YouTube 封面",
    shortEn: "16:9 Video",
    shortZh: "视频封面",
  },
  {
    id: "poster",
    width: 1080,
    height: 1920,
    ratioLabel: "9:16",
    nameEn: "Vertical Event Poster",
    nameZh: "竖版活动海报",
    shortEn: "9:16 Poster",
    shortZh: "竖版海报",
  },
  {
    id: "square",
    width: 1080,
    height: 1080,
    ratioLabel: "1:1",
    nameEn: "Square Share Card",
    nameZh: "方形分享卡片",
    shortEn: "1:1 Square",
    shortZh: "方形卡片",
  },
] as const;

export const TEMPLATES: readonly TemplateSpec[] = [
  {
    id: "swiss",
    nameEn: "Swiss Editorial",
    nameZh: "瑞士网格",
    descEn: "Bold typographic grid, accent bar, crisp hierarchy",
    descZh: "克制网格秩序、几何色条与强烈字体层级",
    defaultAlign: "left",
  },
  {
    id: "magazine",
    nameEn: "Magazine Cover",
    nameZh: "杂志封面",
    descEn: "Display masthead, floating badge, rich artwork scrim",
    descZh: "大字报刊头、浮动角标与底部渐变遮罩",
    defaultAlign: "left",
  },
  {
    id: "glass",
    nameEn: "Modern Glass Card",
    nameZh: "磨砂玻璃卡",
    descEn: "Lush visual backdrop with frosted editorial card",
    descZh: "氛围感背景之上悬浮通透磨砂内容卡",
    defaultAlign: "left",
  },
  {
    id: "split",
    nameEn: "Bold Split",
    nameZh: "双栏分屏",
    descEn: "Half artwork stage, half solid editorial panel",
    descZh: "一半视觉画面，一半纯色高对比排版区",
    defaultAlign: "left",
  },
  {
    id: "ticket",
    nameEn: "Event Invitation",
    nameZh: "活动邀请函",
    descEn: "Structured schedule grid, ticket divider, CTA pill",
    descZh: "活动票券撕裂线、日程信息栏与醒目按钮",
    defaultAlign: "left",
  },
  {
    id: "quote",
    nameEn: "Minimal Quote",
    nameZh: "金句知识卡",
    descEn: "Centered literary typography, subtle frame, signature",
    descZh: "居中书卷排版、极简画框与作者落款",
    defaultAlign: "center",
  },
] as const;

export const PALETTES: readonly PaletteSpec[] = [
  {
    id: "ink-ivory",
    nameEn: "Ink Ivory",
    nameZh: "墨韵象牙",
    dark: false,
    bg: "#F6F1E7",
    surface: "#FFFDF8",
    cardBg: "rgba(255, 253, 248, 0.84)",
    text: "#18181B",
    muted: "#57534E",
    accent: "#B83B28",
    onAccent: "#FFFDF8",
    border: "rgba(24, 24, 27, 0.14)",
    mesh: ["#EFE4D2", "#DFCCB2", "#C6AE8F"],
    scrimColor: "#181411",
  },
  {
    id: "vermilion-swiss",
    nameEn: "Vermilion Swiss",
    nameZh: "朱砂瑞士",
    dark: false,
    bg: "#FAF8F5",
    surface: "#FFFFFF",
    cardBg: "rgba(255, 255, 255, 0.86)",
    text: "#111113",
    muted: "#4A4A52",
    accent: "#E03E2D",
    onAccent: "#FFFFFF",
    border: "rgba(17, 17, 19, 0.13)",
    mesh: ["#F7E8E4", "#F2C6BA", "#E03E2D"],
    scrimColor: "#140D0B",
  },
  {
    id: "midnight-cyan",
    nameEn: "Midnight Cyan",
    nameZh: "午夜青蓝",
    dark: true,
    bg: "#0A1220",
    surface: "#121E33",
    cardBg: "rgba(15, 25, 44, 0.76)",
    text: "#F4F7FB",
    muted: "#A4B8D4",
    accent: "#22D3EE",
    onAccent: "#07131D",
    border: "rgba(244, 247, 251, 0.16)",
    mesh: ["#0A1220", "#122B4C", "#0E5874"],
    scrimColor: "#060B14",
  },
  {
    id: "matcha-forest",
    nameEn: "Matcha Forest",
    nameZh: "抹茶松林",
    dark: true,
    bg: "#12241C",
    surface: "#1A3328",
    cardBg: "rgba(21, 41, 32, 0.78)",
    text: "#F3F7F1",
    muted: "#B4C9B8",
    accent: "#9AE630",
    onAccent: "#102116",
    border: "rgba(243, 247, 241, 0.16)",
    mesh: ["#12241C", "#1E4232", "#3B6B4C"],
    scrimColor: "#0A1510",
  },
  {
    id: "sunset-coral",
    nameEn: "Sunset Coral",
    nameZh: "日落珊瑚",
    dark: false,
    bg: "#FFF5F0",
    surface: "#FFFFFF",
    cardBg: "rgba(255, 255, 255, 0.82)",
    text: "#241418",
    muted: "#6F4E55",
    accent: "#F95738",
    onAccent: "#FFFFFF",
    border: "rgba(36, 20, 24, 0.13)",
    mesh: ["#FFE4D6", "#FFC0AD", "#F96D51"],
    scrimColor: "#241013",
  },
  {
    id: "obsidian-gold",
    nameEn: "Obsidian Gold",
    nameZh: "黑曜流金",
    dark: true,
    bg: "#101012",
    surface: "#1B1A1D",
    cardBg: "rgba(22, 21, 24, 0.8)",
    text: "#FAF6EE",
    muted: "#B8AE9C",
    accent: "#D4AF37",
    onAccent: "#15120A",
    border: "rgba(250, 246, 238, 0.16)",
    mesh: ["#101012", "#262018", "#4B3B20"],
    scrimColor: "#09090B",
  },
  {
    id: "cobalt-pop",
    nameEn: "Cobalt Pop",
    nameZh: "钴蓝波普",
    dark: true,
    bg: "#0F229E",
    surface: "#172FC2",
    cardBg: "rgba(15, 34, 158, 0.78)",
    text: "#FFFFFF",
    muted: "#C9D6FF",
    accent: "#FACC15",
    onAccent: "#111827",
    border: "rgba(255, 255, 255, 0.2)",
    mesh: ["#0B1775", "#1D4ED8", "#38BDF8"],
    scrimColor: "#07104D",
  },
  {
    id: "lilac-mist",
    nameEn: "Lilac Mist",
    nameZh: "丁香雾紫",
    dark: false,
    bg: "#F5F1FB",
    surface: "#FFFFFF",
    cardBg: "rgba(255, 255, 255, 0.84)",
    text: "#1F1732",
    muted: "#5E507B",
    accent: "#7C3AED",
    onAccent: "#FFFFFF",
    border: "rgba(31, 23, 50, 0.13)",
    mesh: ["#ECE4F9", "#D7C6F6", "#A78BFA"],
    scrimColor: "#171026",
  },
] as const;

export const BG_STYLES: readonly BgStyleId[] = ["mesh", "geometric", "editorial", "minimal"] as const;
export const ALIGNS: readonly AlignId[] = ["left", "center", "right"] as const;

export const FORMAT_MAP = new Map<FormatId, FormatSpec>(FORMATS.map((f) => [f.id, f]));
export const TEMPLATE_MAP = new Map<TemplateId, TemplateSpec>(TEMPLATES.map((t) => [t.id, t]));
export const PALETTE_MAP = new Map<PaletteId, PaletteSpec>(PALETTES.map((p) => [p.id, p]));

export function getFormat(id: string | undefined): FormatSpec {
  return FORMAT_MAP.get(id as FormatId) ?? FORMATS[0];
}

export function getTemplate(id: string | undefined): TemplateSpec {
  return TEMPLATE_MAP.get(id as TemplateId) ?? TEMPLATES[0];
}

export function getPalette(id: string | undefined): PaletteSpec {
  return PALETTE_MAP.get(id as PaletteId) ?? PALETTES[0];
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

/** Picks readable text color (#FFFFFF or #111113) for a custom accent hex color. */
export function contrastOnHex(hex: string): string {
  if (!isValidHexColor(hex)) return "#FFFFFF";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#111113" : "#FFFFFF";
}

export function resolvePalette(paletteId: PaletteId, customAccent?: string): PaletteSpec {
  const base = getPalette(paletteId);
  const hex = (customAccent ?? "").trim();
  if (!isValidHexColor(hex)) return base;
  return {
    ...base,
    accent: hex.toUpperCase(),
    onAccent: contrastOnHex(hex),
  };
}

export function clamp(n: number, min: number, max: number, fallback: number): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function cleanText(v: unknown, maxLen: number): string {
  if (typeof v !== "string") return "";
  return v.replace(/\r\n/g, "\n").slice(0, maxLen);
}

export function cleanMediaName(v: unknown): string {
  if (typeof v !== "string") return "";
  const trimmed = v.trim();
  if (!trimmed) return "";
  // Safe basename only: prevents path traversal.
  return /^[a-zA-Z0-9._-]{1,120}$/.test(trimmed) && !trimmed.includes("..") ? trimmed : "";
}

export function normalizePosterInput(raw: PosterInput, base?: Partial<PosterRecord>): Omit<PosterRecord, "id" | "createdAt" | "updatedAt"> {
  const format = FORMAT_MAP.has(raw.format as FormatId)
    ? (raw.format as FormatId)
    : (base?.format ?? "xhs");
  const template = TEMPLATE_MAP.has(raw.template as TemplateId)
    ? (raw.template as TemplateId)
    : (base?.template ?? "swiss");
  const palette = PALETTE_MAP.has(raw.palette as PaletteId)
    ? (raw.palette as PaletteId)
    : (base?.palette ?? "vermilion-swiss");
  const bgStyle = BG_STYLES.includes(raw.bgStyle as BgStyleId)
    ? (raw.bgStyle as BgStyleId)
    : (base?.bgStyle ?? "mesh");
  const align = ALIGNS.includes(raw.align as AlignId)
    ? (raw.align as AlignId)
    : (base?.align ?? getTemplate(template).defaultAlign);

  const rawAccent = raw.customAccent !== undefined ? String(raw.customAccent).trim() : (base?.customAccent ?? "");
  const customAccent = isValidHexColor(rawAccent) ? rawAccent.toUpperCase() : "";

  const headline = raw.headline !== undefined ? cleanText(raw.headline, 240) : (base?.headline ?? "");
  const derivedTitle = headline.split("\n")[0]?.trim().slice(0, 60) || "Untitled Poster";
  const titleInput = raw.title !== undefined ? cleanText(raw.title, 80).trim() : (base?.title ?? "");

  return {
    title: titleInput || derivedTitle,
    format,
    template,
    palette,
    customAccent,
    bgStyle,
    eyebrow: raw.eyebrow !== undefined ? cleanText(raw.eyebrow, 120) : (base?.eyebrow ?? ""),
    headline,
    subtitle: raw.subtitle !== undefined ? cleanText(raw.subtitle, 320) : (base?.subtitle ?? ""),
    badge: raw.badge !== undefined ? cleanText(raw.badge, 80) : (base?.badge ?? ""),
    meta: raw.meta !== undefined ? cleanText(raw.meta, 180) : (base?.meta ?? ""),
    footer: raw.footer !== undefined ? cleanText(raw.footer, 120) : (base?.footer ?? ""),
    align,
    textScale: clamp(raw.textScale ?? base?.textScale ?? 1, 0.75, 1.35, 1),
    scrimOpacity: clamp(raw.scrimOpacity ?? base?.scrimOpacity ?? 0.42, 0, 0.9, 0.42),
    focalX: clamp(raw.focalX ?? base?.focalX ?? 50, 0, 100, 50),
    focalY: clamp(raw.focalY ?? base?.focalY ?? 50, 0, 100, 50),
    bgMedia: raw.bgMedia !== undefined ? cleanMediaName(raw.bgMedia) : (base?.bgMedia ?? ""),
    logoMedia: raw.logoMedia !== undefined ? cleanMediaName(raw.logoMedia) : (base?.logoMedia ?? ""),
    artPrompt: raw.artPrompt !== undefined ? cleanText(raw.artPrompt, 1200) : (base?.artPrompt ?? ""),
  };
}
