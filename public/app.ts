import {
  ALIGNS,
  BG_STYLES,
  FORMATS,
  PALETTES,
  TEMPLATES,
  getFormat,
  isValidHexColor,
  resolvePalette,
  type AlignId,
  type BgStyleId,
  type FormatId,
  type PaletteId,
  type PosterRecord,
  type TemplateId,
} from "../src/schema.ts";
import { renderPosterSvg } from "../src/renderer.ts";
import { renderPosterToPngBlob } from "./canvas-export.ts";

const MESSAGES = {
  en: {
    title: "Poster Studio",
    language: "Language",
    theme_system: "Theme: system",
    theme_light: "Theme: light",
    theme_dark: "Theme: dark",
    themeNext: "click to change",
    newPoster: "New",
    exportSvg: "SVG",
    exportPng: "Export PNG",
    paneStage: "Canvas",
    paneEditor: "Studio",
    paneGallery: "Saved",
    tabDesign: "Design",
    tabCopy: "Copy",
    tabMedia: "Media",
    aiDirector: "AI Art Director",
    enterHint: "Enter · Shift+Enter",
    briefPlaceholder: "Describe your poster (e.g. Friday 8pm AI Workflow Workshop, hosted by Lin Xia, scan to RSVP)…",
    genCopy: "Generate Copy & Layout",
    generatingCopy: "Directing copy & layout…",
    artPromptLabel: "Artwork Prompt",
    artPromptPlaceholder: "Visual scene prompt for AI background artwork…",
    addRefImage: "+ Reference image (optional)",
    refSelected: "Ref: {name}",
    genArt: "Generate AI Artwork",
    generatingArt: "Painting artwork…",
    formatLabel: "Canvas Size",
    templateLabel: "Editorial Template",
    paletteLabel: "Color Palette",
    customAccent: "Accent",
    reset: "Reset",
    clear: "Clear",
    remove: "Remove",
    bgStyleLabel: "Procedural Backdrop",
    bg_mesh: "Mesh",
    bg_geometric: "Geometric",
    bg_editorial: "Grid",
    bg_minimal: "Minimal",
    contentLabel: "Editorial Copy",
    fTitle: "Project Name",
    fEyebrow: "Eyebrow / Kicker",
    fHeadline: "Headline (Enter for line break)",
    fSubtitle: "Subtitle / Deck",
    fBadge: "Badge / CTA Pill",
    fMeta: "Meta (Date · Speaker · Location)",
    fFooter: "Footer / Brand Line",
    typographyLabel: "Typography",
    textScale: "Type Scale",
    alignLabel: "Text Alignment",
    align_left: "Left",
    align_center: "Center",
    align_right: "Right",
    bgArtworkLabel: "Background Image",
    dropBgHint: "Drop photo here or click to upload (PNG / JPG / WebP)",
    bgUploaded: "Replace background photo",
    scrimOpacity: "Scrim Contrast",
    focalX: "Focal X",
    focalY: "Focal Y",
    focalTop: "Top",
    focalCenter: "Center",
    focalBottom: "Bottom",
    focalLeft: "Left",
    focalRight: "Right",
    logoLabel: "Brand Logo / Avatar",
    dropLogoHint: "Drop logo or click to upload (PNG / SVG / JPG)",
    logoUploaded: "Replace logo",
    shuffleStyle: "Remix",
    duplicate: "Duplicate",
    saveNow: "Save",
    savedPosters: "Saved Posters",
    savedStatus: "Saved",
    savingStatus: "Saving…",
    unsavedStatus: "Draft",
    emptyGallery: "No saved posters yet. Click New to start designing.",
    actCopy: "Remix",
    actDelete: "Delete",
    confirmDelete: "Delete \"{title}\"?",
    toastSaved: "Poster saved",
    toastCreated: "New poster created",
    toastDuplicated: "Poster duplicated",
    toastDeleted: "Poster deleted",
    toastCopyDone: "AI copy & layout applied",
    toastArtDone: "AI artwork generated & composited",
    toastPngDone: "Exported crisp {w}×{h} PNG",
    toastSvgDone: "Exported standalone SVG",
    toastMediaDone: "Image uploaded",
    toastBriefNeeded: "Type a short brief first",
    toastArtPromptNeeded: "Enter an artwork prompt first",
    toastError: "Error: {error}",
    untitled: "Untitled Poster",
    ariaWorkspace: "Workspace sections",
    ariaInspector: "Design inspector",
    ariaStage: "Live poster canvas",
    ariaGallery: "Saved posters",
  },
  zh: {
    title: "海报工坊",
    language: "语言",
    theme_system: "主题：跟随系统",
    theme_light: "主题：浅色",
    theme_dark: "主题：深色",
    themeNext: "点击切换",
    newPoster: "新建",
    exportSvg: "导出 SVG",
    exportPng: "导出高清 PNG",
    paneStage: "画布预览",
    paneEditor: "排版工坊",
    paneGallery: "历史作品",
    tabDesign: "设计",
    tabCopy: "文案",
    tabMedia: "素材",
    aiDirector: "AI 创意导演",
    enterHint: "Enter 发送 · Shift+Enter 换行",
    briefPlaceholder: "输入一句海报简报（例如：周五晚 8 点 AI 工作流实战分享会，主讲人林夏，扫码预约）…",
    genCopy: "AI 生成文案与版式",
    generatingCopy: "AI 正在策划文案与版式…",
    artPromptLabel: "画面提示词",
    artPromptPlaceholder: "描述想要生成的背景或主视觉画面…",
    addRefImage: "+ 上传参考图（可选）",
    refSelected: "参考图：{name}",
    genArt: "一键生成 AI 背景图",
    generatingArt: "AI 正在绘制背景图…",
    formatLabel: "画布尺寸",
    templateLabel: "精选排版模板",
    paletteLabel: "大师配色",
    customAccent: "点缀色",
    reset: "还原",
    clear: "清除",
    remove: "移除",
    bgStyleLabel: "内置矢量底纹",
    bg_mesh: "流光渐变",
    bg_geometric: "几何构成",
    bg_editorial: "编辑网格",
    bg_minimal: "极简纸感",
    contentLabel: "海报文案",
    fTitle: "作品名称",
    fEyebrow: "眉标 / 期号",
    fHeadline: "主标题（回车可手动换行）",
    fSubtitle: "副标题 / 导语",
    fBadge: "高亮角标 / 行动按钮",
    fMeta: "信息栏（时间 · 嘉宾 · 地点）",
    fFooter: "底部落款 / 品牌信息",
    typographyLabel: "字号与对齐",
    textScale: "字号缩放",
    alignLabel: "对齐方式",
    align_left: "左对齐",
    align_center: "居中",
    align_right: "右对齐",
    bgArtworkLabel: "背景图片 / 主视觉",
    dropBgHint: "拖拽图片到此处，或点击上传（PNG / JPG / WebP）",
    bgUploaded: "更换背景图片",
    scrimOpacity: "遮罩对比度",
    focalX: "焦点横向 X",
    focalY: "焦点纵向 Y",
    focalTop: "偏上",
    focalCenter: "居中",
    focalBottom: "偏下",
    focalLeft: "偏左",
    focalRight: "偏右",
    logoLabel: "品牌徽标 / 头像",
    dropLogoHint: "拖拽徽标到此处，或点击上传（PNG / SVG / JPG）",
    logoUploaded: "更换徽标",
    shuffleStyle: "换一套风格",
    duplicate: "复制一份",
    saveNow: "保存",
    savedPosters: "已保存作品",
    savedStatus: "已保存",
    savingStatus: "保存中…",
    unsavedStatus: "编辑中",
    emptyGallery: "还没有保存的海报，点击「新建」开始创作。",
    actCopy: "复制",
    actDelete: "删除",
    confirmDelete: "确认删除「{title}」？",
    toastSaved: "作品已保存",
    toastCreated: "已新建海报草稿",
    toastDuplicated: "已复制作品",
    toastDeleted: "作品已删除",
    toastCopyDone: "AI 文案与推荐版式已应用",
    toastArtDone: "AI 背景图已生成并合成",
    toastPngDone: "已导出高清 {w}×{h} PNG",
    toastSvgDone: "已导出独立 SVG 源文件",
    toastMediaDone: "图片已上传",
    toastBriefNeeded: "请先输入一句创意简报",
    toastArtPromptNeeded: "请先填写画面提示词",
    toastError: "操作失败：{error}",
    untitled: "未命名海报",
    ariaWorkspace: "工作区切换",
    ariaInspector: "排版参数面板",
    ariaStage: "实时海报画布",
    ariaGallery: "历史作品列表",
  },
} as const;

type Lang = keyof typeof MESSAGES;
type Key = keyof (typeof MESSAGES)["en"];
type Theme = "system" | "light" | "dark";

const THEME_ICONS: Record<Theme, string> = {
  system: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  dark: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
};

const TEMPLATE_WIREFRAMES: Record<TemplateId, string> = {
  swiss: `<svg viewBox="0 0 80 60"><rect width="80" height="60" fill="var(--surface)"/><line x1="8" y1="10" x2="72" y2="10" stroke="var(--border)" stroke-width="1.5"/><rect x="8" y="18" width="4" height="22" rx="1" fill="var(--accent)"/><rect x="16" y="19" width="44" height="6" rx="1.5" fill="var(--text)"/><rect x="16" y="28" width="32" height="5" rx="1.5" fill="var(--text)" opacity="0.7"/><rect x="16" y="36" width="40" height="3" rx="1" fill="var(--muted)" opacity="0.6"/><line x1="8" y1="49" x2="72" y2="49" stroke="var(--border)" stroke-width="1.5"/></svg>`,
  magazine: `<svg viewBox="0 0 80 60"><rect width="80" height="60" fill="var(--surface-2)"/><rect x="0" y="26" width="80" height="34" fill="var(--text)" opacity="0.55"/><rect x="18" y="7" width="44" height="5" rx="1" fill="var(--text)"/><rect x="8" y="17" width="18" height="6" rx="3" fill="var(--accent)"/><rect x="8" y="36" width="46" height="6" rx="1.5" fill="#fff"/><rect x="8" y="45" width="34" height="4" rx="1" fill="#fff" opacity="0.75"/></svg>`,
  glass: `<svg viewBox="0 0 80 60"><rect width="80" height="60" fill="var(--surface-2)"/><circle cx="66" cy="14" r="14" fill="var(--accent)" opacity="0.35"/><rect x="10" y="9" width="60" height="42" rx="6" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/><rect x="16" y="16" width="16" height="5" rx="2.5" fill="var(--accent)"/><rect x="16" y="25" width="42" height="6" rx="1.5" fill="var(--text)"/><rect x="16" y="34" width="32" height="3.5" rx="1" fill="var(--muted)"/></svg>`,
  split: `<svg viewBox="0 0 80 60"><rect x="0" y="0" width="36" height="60" fill="var(--surface-2)"/><rect x="36" y="0" width="44" height="60" fill="var(--surface)"/><rect x="36" y="0" width="3" height="60" fill="var(--accent)"/><rect x="8" y="8" width="16" height="5" rx="2.5" fill="var(--accent)"/><rect x="44" y="17" width="28" height="6" rx="1.5" fill="var(--text)"/><rect x="44" y="26" width="22" height="4" rx="1" fill="var(--muted)"/><line x1="44" y1="48" x2="72" y2="48" stroke="var(--border)" stroke-width="1.5"/></svg>`,
  ticket: `<svg viewBox="0 0 80 60"><rect width="80" height="60" fill="var(--bg)"/><rect x="8" y="6" width="64" height="48" rx="5" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/><rect x="8" y="6" width="64" height="17" rx="4" fill="var(--text)" opacity="0.22"/><line x1="12" y1="25" x2="68" y2="25" stroke="var(--border)" stroke-width="1.5" stroke-dasharray="3 3"/><circle cx="8" cy="25" r="3.5" fill="var(--bg)"/><circle cx="72" cy="25" r="3.5" fill="var(--bg)"/><rect x="14" y="31" width="38" height="5" rx="1.2" fill="var(--text)"/><rect x="14" y="42" width="20" height="6" rx="3" fill="var(--accent)"/></svg>`,
  quote: `<svg viewBox="0 0 80 60"><rect width="80" height="60" fill="var(--surface)"/><rect x="7" y="7" width="66" height="46" rx="2" fill="none" stroke="var(--border)" stroke-width="1.4"/><path d="M7 13 V7 H13 M67 7 H73 V13 M7 47 V53 H13 M67 53 H73 V47" fill="none" stroke="var(--accent)" stroke-width="2"/><rect x="20" y="23" width="40" height="5" rx="1.5" fill="var(--text)"/><rect x="25" y="31" width="30" height="4" rx="1" fill="var(--muted)"/><rect x="33" y="41" width="14" height="2.5" rx="1.2" fill="var(--accent)"/></svg>`,
};

const root = document.documentElement;
const savePref = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
};

let lang: Lang = root.lang.startsWith("zh") ? "zh" : "en";
let theme: Theme = (root.dataset.theme as Theme | undefined) ?? "system";
const initialQuery = new URLSearchParams(location.search);
if (initialQuery.get("lang")) savePref("poster-studio.lang", lang);

const t = (key: Key, vars: Record<string, string | number> = {}): string =>
  MESSAGES[lang][key].replace(/\{(\w+)\}/g, (m, k: string) => (vars[k] !== undefined ? String(vars[k]) : m));

// State
let posters: PosterRecord[] = [];
let draft: PosterRecord = makeBlankPoster();
let saveState: "saved" | "saving" | "unsaved" = "saved";
let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let refImageDataUrl = "";
let refImageName = "";
let busyCopy = false;
let busyArt = false;

function makeBlankPoster(): PosterRecord {
  const now = new Date().toISOString();
  return {
    id: "",
    title: lang === "zh" ? "未命名海报" : "Untitled Poster",
    format: "xhs",
    template: "swiss",
    palette: "vermilion-swiss",
    customAccent: "",
    bgStyle: "mesh",
    eyebrow: lang === "zh" ? "精选专题 · 视觉策划" : "EDITORIAL EDITION · VOL.01",
    headline: lang === "zh" ? "用好排版讲好\n每一个视觉故事" : "Design Bold Stories\nWith Editorial Clarity",
    subtitle: lang === "zh" ? "选择尺寸、模板与配色，或输入简报让 AI 帮你完成文案与视觉。" : "Pick a canvas, refine your message, or prompt AI for instant copy and bespoke artwork.",
    badge: lang === "zh" ? "立即体验" : "FEATURED",
    meta: lang === "zh" ? "海报工坊 · 高清成图导出" : "Poster Studio · High-DPI Export",
    footer: "POSTER STUDIO",
    align: "left",
    textScale: 1,
    scrimOpacity: 0.42,
    focalX: 50,
    focalY: 50,
    bgMedia: "",
    logoMedia: "",
    artPrompt: "",
    createdAt: now,
    updatedAt: now,
  };
}

// DOM refs
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const studioEl = $("#studio");
const posterFrameEl = $("#posterFrame");
const stageViewportEl = $("#stageViewport");
const dimensionPillEl = $("#dimensionPill");
const saveStatusEl = $("#saveStatus");
const toastEl = $("#toast");
const galleryListEl = $("#galleryList");
const posterCountEl = $("#posterCount");
const formatGridEl = $("#formatGrid");
const templateGridEl = $("#templateGrid");
const paletteGridEl = $("#paletteGrid");
const bgStyleRowEl = $("#bgStyleRow");
const alignRowEl = $("#alignRow");

const aiBriefEl = $<HTMLTextAreaElement>("#aiBrief");
const artPromptEl = $<HTMLTextAreaElement>("#artPromptInput");
const btnGenCopy = $<HTMLButtonElement>("#btnGenCopy");
const btnGenArt = $<HTMLButtonElement>("#btnGenArt");
const refFileInput = $<HTMLInputElement>("#refFileInput");
const refFileStatusEl = $("#refFileStatus");
const btnClearRef = $<HTMLButtonElement>("#btnClearRef");

const customAccentInput = $<HTMLInputElement>("#customAccentInput");
const btnResetAccent = $<HTMLButtonElement>("#btnResetAccent");

const fTitle = $<HTMLInputElement>("#fTitle");
const fEyebrow = $<HTMLInputElement>("#fEyebrow");
const fHeadline = $<HTMLTextAreaElement>("#fHeadline");
const fSubtitle = $<HTMLTextAreaElement>("#fSubtitle");
const fBadge = $<HTMLInputElement>("#fBadge");
const fMeta = $<HTMLInputElement>("#fMeta");
const fFooter = $<HTMLInputElement>("#fFooter");
const fTextScale = $<HTMLInputElement>("#fTextScale");
const textScaleVal = $("#textScaleVal");

const bgDropzone = $("#bgDropzone");
const bgFileInput = $<HTMLInputElement>("#bgFileInput");
const bgThumbWrap = $("#bgThumbWrap");
const bgThumbImg = $<HTMLImageElement>("#bgThumbImg");
const bgDropText = $("#bgDropText");
const btnClearBg = $<HTMLButtonElement>("#btnClearBg");

const fScrim = $<HTMLInputElement>("#fScrim");
const scrimVal = $("#scrimVal");
const fFocalX = $<HTMLInputElement>("#fFocalX");
const focalXVal = $("#focalXVal");
const fFocalY = $<HTMLInputElement>("#fFocalY");
const focalYVal = $("#focalYVal");

const logoDropzone = $("#logoDropzone");
const logoFileInput = $<HTMLInputElement>("#logoFileInput");
const logoThumbWrap = $("#logoThumbWrap");
const logoThumbImg = $<HTMLImageElement>("#logoThumbImg");
const logoDropText = $("#logoDropText");
const btnClearLogo = $<HTMLButtonElement>("#btnClearLogo");

function showToast(msg: string, tone: "normal" | "error" = "normal"): void {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.dataset.tone = tone;
  toastEl.hidden = false;
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, tone === "error" ? 4800 : 2800);
}

function updateSaveIndicator(): void {
  const key: Key = saveState === "saving" ? "savingStatus" : saveState === "unsaved" ? "unsavedStatus" : "savedStatus";
  saveStatusEl.textContent = t(key);
}

function fitPosterFrame(): void {
  const fmt = getFormat(draft.format);
  const vw = Math.max(200, stageViewportEl.clientWidth - 40);
  const vh = Math.max(220, stageViewportEl.clientHeight - 40);
  const scale = Math.min(vw / fmt.width, vh / fmt.height, 1);
  const drawW = Math.max(140, Math.floor(fmt.width * scale));
  const drawH = Math.max(120, Math.floor(fmt.height * scale));
  posterFrameEl.style.width = `${drawW}px`;
  posterFrameEl.style.height = `${drawH}px`;
}

function renderStage(): void {
  const fmt = getFormat(draft.format);
  dimensionPillEl.textContent = `${fmt.width} × ${fmt.height} px · ${fmt.ratioLabel}`;
  posterFrameEl.innerHTML = renderPosterSvg(draft, { idPrefix: "stage_" });
  fitPosterFrame();
}

function renderFormatGrid(): void {
  formatGridEl.innerHTML = "";
  for (const f of FORMATS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "format-card";
    btn.setAttribute("aria-pressed", String(draft.format === f.id));
    btn.title = `${lang === "zh" ? f.nameZh : f.nameEn} (${f.width}×${f.height})`;

    const maxBox = 20;
    const ratio = f.width / f.height;
    const bw = ratio >= 1 ? maxBox : Math.max(9, Math.round(maxBox * ratio));
    const bh = ratio >= 1 ? Math.max(9, Math.round(maxBox / ratio)) : maxBox;

    btn.innerHTML =
      `<span class="format-ratio-box" style="width:${bw}px;height:${bh}px"></span>` +
      `<span class="format-name">${lang === "zh" ? f.shortZh : f.shortEn}</span>` +
      `<span class="format-dim">${f.ratioLabel}</span>`;
    btn.addEventListener("click", () => {
      applyDraftChange({ format: f.id });
    });
    formatGridEl.appendChild(btn);
  }
}

function renderTemplateGrid(): void {
  templateGridEl.innerHTML = "";
  for (const tpl of TEMPLATES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "template-card";
    btn.setAttribute("aria-pressed", String(draft.template === tpl.id));
    btn.title = lang === "zh" ? tpl.descZh : tpl.descEn;
    btn.innerHTML =
      `<div class="template-wire">${TEMPLATE_WIREFRAMES[tpl.id]}</div>` +
      `<span class="template-label">${lang === "zh" ? tpl.nameZh : tpl.nameEn}</span>`;
    btn.addEventListener("click", () => {
      applyDraftChange({ template: tpl.id, align: tpl.defaultAlign });
    });
    templateGridEl.appendChild(btn);
  }
}

function renderPaletteGrid(): void {
  paletteGridEl.innerHTML = "";
  for (const pal of PALETTES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "palette-chip";
    btn.setAttribute("aria-pressed", String(draft.palette === pal.id));
    btn.innerHTML =
      `<span class="swatch-trio">` +
        `<span class="swatch-dot" style="background:${pal.bg}"></span>` +
        `<span class="swatch-dot" style="background:${pal.text}"></span>` +
        `<span class="swatch-dot" style="background:${pal.accent}"></span>` +
      `</span>` +
      `<span class="palette-name">${lang === "zh" ? pal.nameZh : pal.nameEn}</span>`;
    btn.addEventListener("click", () => {
      applyDraftChange({ palette: pal.id, customAccent: "" });
    });
    paletteGridEl.appendChild(btn);
  }

  const effective = resolvePalette(draft.palette, draft.customAccent);
  customAccentInput.value = effective.accent;
  btnResetAccent.hidden = !isValidHexColor(draft.customAccent);
}

function renderBgStyleChips(): void {
  bgStyleRowEl.innerHTML = "";
  for (const s of BG_STYLES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.setAttribute("aria-pressed", String(draft.bgStyle === s));
    btn.textContent = t(`bg_${s}` as Key);
    btn.addEventListener("click", () => applyDraftChange({ bgStyle: s }));
    bgStyleRowEl.appendChild(btn);
  }
}

function renderAlignChips(): void {
  alignRowEl.innerHTML = "";
  for (const a of ALIGNS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.setAttribute("aria-pressed", String(draft.align === a));
    btn.textContent = t(`align_${a}` as Key);
    btn.addEventListener("click", () => applyDraftChange({ align: a }));
    alignRowEl.appendChild(btn);
  }
}

function syncFormInputs(): void {
  fTitle.value = draft.title;
  fEyebrow.value = draft.eyebrow;
  fHeadline.value = draft.headline;
  fSubtitle.value = draft.subtitle;
  fBadge.value = draft.badge;
  fMeta.value = draft.meta;
  fFooter.value = draft.footer;
  artPromptEl.value = draft.artPrompt;

  fTextScale.value = String(draft.textScale);
  textScaleVal.textContent = `${Math.round(draft.textScale * 100)}%`;

  fScrim.value = String(draft.scrimOpacity);
  scrimVal.textContent = `${Math.round(draft.scrimOpacity * 100)}%`;

  fFocalX.value = String(draft.focalX);
  focalXVal.textContent = `${Math.round(draft.focalX)}%`;
  fFocalY.value = String(draft.focalY);
  focalYVal.textContent = `${Math.round(draft.focalY)}%`;

  if (draft.bgMedia) {
    bgThumbImg.src = `api/media/${encodeURIComponent(draft.bgMedia)}`;
    bgThumbWrap.hidden = false;
    btnClearBg.hidden = false;
    bgDropText.textContent = t("bgUploaded");
  } else {
    bgThumbWrap.hidden = true;
    bgThumbImg.removeAttribute("src");
    btnClearBg.hidden = true;
    bgDropText.textContent = t("dropBgHint");
  }

  if (draft.logoMedia) {
    logoThumbImg.src = `api/media/${encodeURIComponent(draft.logoMedia)}`;
    logoThumbWrap.hidden = false;
    btnClearLogo.hidden = false;
    logoDropText.textContent = t("logoUploaded");
  } else {
    logoThumbWrap.hidden = true;
    logoThumbImg.removeAttribute("src");
    btnClearLogo.hidden = true;
    logoDropText.textContent = t("dropLogoHint");
  }

  refFileStatusEl.textContent = refImageName ? t("refSelected", { name: refImageName }) : t("addRefImage");
  btnClearRef.hidden = !refImageDataUrl;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(lang === "zh" ? "zh-CN" : "en", { month: "short", day: "numeric" });
}

function renderGallery(): void {
  posterCountEl.textContent = String(posters.length);
  galleryListEl.innerHTML = "";
  if (posters.length === 0) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    empty.textContent = t("emptyGallery");
    galleryListEl.appendChild(empty);
    return;
  }

  posters.forEach((item, idx) => {
    const card = document.createElement("div");
    card.className = "gallery-card";
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.setAttribute("aria-current", String(item.id === draft.id));

    const thumb = document.createElement("div");
    thumb.className = "gallery-thumb";
    thumb.innerHTML = renderPosterSvg(item, { idPrefix: `th${idx}_` });

    const info = document.createElement("div");
    info.className = "gallery-info";
    const fmt = getFormat(item.format);

    const titleEl = document.createElement("div");
    titleEl.className = "gallery-title";
    titleEl.textContent = item.title || t("untitled");

    const metaEl = document.createElement("div");
    metaEl.className = "gallery-meta";
    metaEl.textContent = `${fmt.ratioLabel} · ${item.template} · ${formatShortDate(item.updatedAt)}`;

    const actions = document.createElement("div");
    actions.className = "gallery-actions";

    const dupBtn = document.createElement("button");
    dupBtn.type = "button";
    dupBtn.className = "gallery-act";
    dupBtn.textContent = t("actCopy");
    dupBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      void handleDuplicate(item.id);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "gallery-act danger";
    delBtn.textContent = t("actDelete");
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      void handleDelete(item);
    });

    actions.append(dupBtn, delBtn);
    info.append(titleEl, metaEl, actions);
    card.append(thumb, info);

    const openItem = () => {
      draft = { ...item };
      saveState = "saved";
      syncAll();
      if (window.innerWidth <= 1120) setActivePane("stage");
    };
    card.addEventListener("click", openItem);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openItem();
      }
    });

    galleryListEl.appendChild(card);
  });
}

function syncAll(): void {
  renderFormatGrid();
  renderTemplateGrid();
  renderPaletteGrid();
  renderBgStyleChips();
  renderAlignChips();
  syncFormInputs();
  renderStage();
  renderGallery();
  updateSaveIndicator();
}

function applyDraftChange(patch: Partial<PosterRecord>, opts: { skipFormSync?: boolean } = {}): void {
  draft = { ...draft, ...patch };
  if (patch.headline !== undefined && (!draft.title || draft.title === t("untitled"))) {
    const firstLine = draft.headline.split("\n")[0]?.trim().slice(0, 60);
    if (firstLine) draft.title = firstLine;
  }
  saveState = "unsaved";
  updateSaveIndicator();

  renderFormatGrid();
  renderTemplateGrid();
  renderPaletteGrid();
  renderBgStyleChips();
  renderAlignChips();
  if (!opts.skipFormSync) syncFormInputs();
  renderStage();

  // Debounced auto-save
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    void persistDraft(true);
  }, 650);
}

async function persistDraft(silent = false): Promise<PosterRecord | null> {
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = null;
  }
  saveState = "saving";
  updateSaveIndicator();

  try {
    const payload = {
      title: draft.title,
      format: draft.format,
      template: draft.template,
      palette: draft.palette,
      customAccent: draft.customAccent,
      bgStyle: draft.bgStyle,
      eyebrow: draft.eyebrow,
      headline: draft.headline,
      subtitle: draft.subtitle,
      badge: draft.badge,
      meta: draft.meta,
      footer: draft.footer,
      align: draft.align,
      textScale: draft.textScale,
      scrimOpacity: draft.scrimOpacity,
      focalX: draft.focalX,
      focalY: draft.focalY,
      bgMedia: draft.bgMedia,
      logoMedia: draft.logoMedia,
      artPrompt: draft.artPrompt,
    };

    const isExisting = Boolean(draft.id);
    const res = await fetch(isExisting ? `api/posters/${encodeURIComponent(draft.id)}` : "api/posters", {
      method: isExisting ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok: boolean; poster?: PosterRecord; error?: string };
    if (!res.ok || !data.ok || !data.poster) {
      throw new Error(data.error ?? `HTTP ${res.status}`);
    }

    draft = data.poster;
    posters = [data.poster, ...posters.filter((p) => p.id !== data.poster!.id)];
    saveState = "saved";
    updateSaveIndicator();
    renderGallery();
    if (!silent) showToast(t("toastSaved"));
    return data.poster;
  } catch (e) {
    saveState = "unsaved";
    updateSaveIndicator();
    if (!silent) showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
    return null;
  }
}

async function handleCreateNew(): Promise<void> {
  const fresh = makeBlankPoster();
  draft = fresh;
  syncAll();
  const saved = await persistDraft(true);
  if (saved) showToast(t("toastCreated"));
  if (window.innerWidth <= 768) setActivePane("inspector");
}

async function handleDuplicate(id: string): Promise<void> {
  if (!id) {
    await persistDraft(true);
    return;
  }
  try {
    const res = await fetch(`api/posters/${encodeURIComponent(id)}/duplicate`, { method: "POST" });
    const data = (await res.json()) as { ok: boolean; poster?: PosterRecord; error?: string };
    if (!res.ok || !data.ok || !data.poster) throw new Error(data.error ?? `HTTP ${res.status}`);
    draft = data.poster;
    posters = [data.poster, ...posters];
    saveState = "saved";
    syncAll();
    showToast(t("toastDuplicated"));
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  }
}

async function handleDelete(item: PosterRecord): Promise<void> {
  if (!confirm(t("confirmDelete", { title: item.title || t("untitled") }))) return;
  try {
    const res = await fetch(`api/posters/${encodeURIComponent(item.id)}`, { method: "DELETE" });
    const data = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !data.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
    posters = posters.filter((p) => p.id !== item.id);
    if (draft.id === item.id) {
      draft = posters[0] ? { ...posters[0] } : makeBlankPoster();
    }
    syncAll();
    showToast(t("toastDeleted"));
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  }
}

async function uploadImageFile(file: File, kind: "bg" | "logo"): Promise<void> {
  try {
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    const res = await fetch("api/media", { method: "POST", body: form });
    const data = (await res.json()) as { ok: boolean; media?: { name: string }; error?: string };
    if (!res.ok || !data.ok || !data.media) throw new Error(data.error ?? `HTTP ${res.status}`);
    if (kind === "bg") {
      applyDraftChange({ bgMedia: data.media.name });
    } else {
      applyDraftChange({ logoMedia: data.media.name });
    }
    showToast(t("toastMediaDone"));
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

async function handleGenerateCopy(): Promise<void> {
  if (busyCopy) return;
  const brief = aiBriefEl.value.trim();
  if (!brief) {
    showToast(t("toastBriefNeeded"), "error");
    aiBriefEl.focus();
    return;
  }
  busyCopy = true;
  btnGenCopy.disabled = true;
  btnGenCopy.textContent = t("generatingCopy");
  try {
    const res = await fetch("api/ai/copy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ brief, format: draft.format }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      copy?: {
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
      };
      error?: string;
    };
    if (!res.ok || !data.ok || !data.copy) throw new Error(data.error ?? `HTTP ${res.status}`);

    const c = data.copy;
    applyDraftChange({
      title: c.title,
      eyebrow: c.eyebrow,
      headline: c.headline,
      subtitle: c.subtitle,
      badge: c.badge,
      meta: c.meta,
      footer: c.footer,
      template: c.template,
      palette: c.palette,
      customAccent: "",
      artPrompt: c.artPrompt,
    });
    showToast(t("toastCopyDone"));
    if (window.innerWidth <= 768) setActivePane("stage");
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  } finally {
    busyCopy = false;
    btnGenCopy.disabled = false;
    btnGenCopy.textContent = t("genCopy");
  }
}

async function handleGenerateArt(): Promise<void> {
  if (busyArt) return;
  const prompt = artPromptEl.value.trim() || aiBriefEl.value.trim();
  if (!prompt) {
    showToast(t("toastArtPromptNeeded"), "error");
    artPromptEl.focus();
    return;
  }
  busyArt = true;
  btnGenArt.disabled = true;
  btnGenArt.textContent = t("generatingArt");
  try {
    const res = await fetch("api/ai/art", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        prompt,
        format: draft.format,
        ...(refImageDataUrl ? { referenceData: refImageDataUrl } : {}),
      }),
    });
    const data = (await res.json()) as { ok: boolean; media?: { name: string }; error?: string };
    if (!res.ok || !data.ok || !data.media) throw new Error(data.error ?? `HTTP ${res.status}`);
    applyDraftChange({ bgMedia: data.media.name, artPrompt: prompt });
    showToast(t("toastArtDone"));
    if (window.innerWidth <= 768) setActivePane("stage");
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  } finally {
    busyArt = false;
    btnGenArt.disabled = false;
    btnGenArt.textContent = t("genArt");
  }
}

function safeDownloadName(ext: string): string {
  const base = (draft.title || "poster").replace(/[^\w\u4e00-\u9fff-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return `${base || "poster"}-${draft.format}.${ext}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function handleExportPng(): Promise<void> {
  const fmt = getFormat(draft.format);
  try {
    const blob = await renderPosterToPngBlob(draft);
    triggerDownload(blob, safeDownloadName("png"));
    showToast(t("toastPngDone", { w: fmt.width, h: fmt.height }));
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  }
}

async function fetchAsDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) return url;
  const blob = await res.blob();
  return await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? url));
    reader.onerror = () => resolve(url);
    reader.readAsDataURL(blob);
  });
}

async function handleExportSvg(): Promise<void> {
  try {
    const inlineMap = new Map<string, string>();
    for (const name of [draft.bgMedia, draft.logoMedia]) {
      if (name && !inlineMap.has(name)) {
        inlineMap.set(name, await fetchAsDataUrl(`api/media/${encodeURIComponent(name)}`));
      }
    }
    const svg = renderPosterSvg(draft, {
      idPrefix: "exp_",
      resolveMedia: (name) => inlineMap.get(name) ?? "",
    });
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    triggerDownload(blob, safeDownloadName("svg"));
    showToast(t("toastSvgDone"));
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  }
}

function setActivePane(pane: "stage" | "inspector" | "gallery"): void {
  studioEl.dataset.activePane = pane;
  for (const btn of document.querySelectorAll<HTMLButtonElement>("#mobileNav [data-pane]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.pane === pane));
  }
  if (pane === "stage") requestAnimationFrame(fitPosterFrame);
}

function setActiveTab(tab: "design" | "copy" | "media"): void {
  for (const btn of document.querySelectorAll<HTMLButtonElement>("#inspectorTabs [data-tab]")) {
    btn.setAttribute("aria-selected", String(btn.dataset.tab === tab));
  }
  for (const panel of document.querySelectorAll<HTMLElement>(".tab-panel")) {
    panel.hidden = panel.dataset.panel !== tab;
  }
}

function paintI18nAndTheme(): void {
  root.lang = lang === "zh" ? "zh-CN" : "en";
  document.title = t("title");

  for (const el of document.querySelectorAll<HTMLElement>("[data-i18n]")) {
    el.textContent = t(el.dataset.i18n as Key);
  }
  for (const el of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-i18n-placeholder]")) {
    el.placeholder = t(el.dataset.i18nPlaceholder as Key);
  }
  for (const el of document.querySelectorAll<HTMLElement>("[data-i18n-aria]")) {
    el.setAttribute("aria-label", t(el.dataset.i18nAria as Key));
  }

  const langsEl = $("#langs");
  langsEl.setAttribute("aria-label", t("language"));
  for (const b of langsEl.querySelectorAll<HTMLElement>("[data-lang]")) {
    b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  }

  const themeBtn = $<HTMLButtonElement>("#theme");
  themeBtn.title = `${t(`theme_${theme}`)} (${t("themeNext")})`;
  themeBtn.setAttribute("aria-label", themeBtn.title);
  themeBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${THEME_ICONS[theme]}</svg>`;

  if (busyCopy) btnGenCopy.textContent = t("generatingCopy");
  if (busyArt) btnGenArt.textContent = t("generatingArt");

  syncAll();
}

function setupDropzone(zone: HTMLElement, input: HTMLInputElement, kind: "bg" | "logo"): void {
  zone.addEventListener("click", () => input.click());
  zone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      input.click();
    }
  });
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file) void uploadImageFile(file, kind);
    input.value = "";
  });
  zone.addEventListener("dragover", (e) => {
    e.preventDefault();
    zone.classList.add("dragover");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("dragover"));
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("dragover");
    const file = e.dataTransfer?.files?.[0];
    if (file) void uploadImageFile(file, kind);
  });
}

// Wire events
$("#langs").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-lang]");
  if (!b) return;
  lang = b.dataset.lang as Lang;
  savePref("poster-studio.lang", lang);
  paintI18nAndTheme();
});

$("#theme").addEventListener("click", () => {
  theme = ({ system: "light", light: "dark", dark: "system" } as const)[theme];
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  savePref("poster-studio.theme", theme);
  paintI18nAndTheme();
});
// In the system bar the panel's language and theme hold, and change while the page is open; not saved.
addEventListener("space-bar", (e) => {
  const panel = (e as CustomEvent<{ lang: Lang; theme: Theme }>).detail;
  theme = panel.theme;
  lang = panel.lang;
  paintI18nAndTheme();
});

$("#mobileNav").addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-pane]");
  if (btn?.dataset.pane) setActivePane(btn.dataset.pane as "stage" | "inspector" | "gallery");
});

$("#inspectorTabs").addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-tab]");
  if (btn?.dataset.tab) setActiveTab(btn.dataset.tab as "design" | "copy" | "media");
});

// IME-safe Enter to generate copy, Shift+Enter for newline
aiBriefEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    void handleGenerateCopy();
  }
});

btnGenCopy.addEventListener("click", () => void handleGenerateCopy());
btnGenArt.addEventListener("click", () => void handleGenerateArt());

refFileInput.addEventListener("change", async () => {
  const file = refFileInput.files?.[0];
  if (!file) return;
  try {
    refImageDataUrl = await readFileAsDataUrl(file);
    refImageName = file.name.slice(0, 26);
    syncFormInputs();
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  }
  refFileInput.value = "";
});

btnClearRef.addEventListener("click", () => {
  refImageDataUrl = "";
  refImageName = "";
  syncFormInputs();
});

customAccentInput.addEventListener("input", () => {
  applyDraftChange({ customAccent: customAccentInput.value.toUpperCase() }, { skipFormSync: true });
});

btnResetAccent.addEventListener("click", () => {
  applyDraftChange({ customAccent: "" });
});

// Live text bindings
fTitle.addEventListener("input", () => applyDraftChange({ title: fTitle.value }, { skipFormSync: true }));
fEyebrow.addEventListener("input", () => applyDraftChange({ eyebrow: fEyebrow.value }, { skipFormSync: true }));
fHeadline.addEventListener("input", () => applyDraftChange({ headline: fHeadline.value }, { skipFormSync: true }));
fSubtitle.addEventListener("input", () => applyDraftChange({ subtitle: fSubtitle.value }, { skipFormSync: true }));
fBadge.addEventListener("input", () => applyDraftChange({ badge: fBadge.value }, { skipFormSync: true }));
fMeta.addEventListener("input", () => applyDraftChange({ meta: fMeta.value }, { skipFormSync: true }));
fFooter.addEventListener("input", () => applyDraftChange({ footer: fFooter.value }, { skipFormSync: true }));
artPromptEl.addEventListener("input", () => applyDraftChange({ artPrompt: artPromptEl.value }, { skipFormSync: true }));

fTextScale.addEventListener("input", () => {
  const val = Number(fTextScale.value);
  textScaleVal.textContent = `${Math.round(val * 100)}%`;
  applyDraftChange({ textScale: val }, { skipFormSync: true });
});

fScrim.addEventListener("input", () => {
  const val = Number(fScrim.value);
  scrimVal.textContent = `${Math.round(val * 100)}%`;
  applyDraftChange({ scrimOpacity: val }, { skipFormSync: true });
});

fFocalX.addEventListener("input", () => {
  const val = Number(fFocalX.value);
  focalXVal.textContent = `${Math.round(val)}%`;
  applyDraftChange({ focalX: val }, { skipFormSync: true });
});

fFocalY.addEventListener("input", () => {
  const val = Number(fFocalY.value);
  focalYVal.textContent = `${Math.round(val)}%`;
  applyDraftChange({ focalY: val }, { skipFormSync: true });
});

$("#focalPresets").addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-fx]");
  if (!btn) return;
  applyDraftChange({ focalX: Number(btn.dataset.fx), focalY: Number(btn.dataset.fy) });
});

setupDropzone(bgDropzone, bgFileInput, "bg");
setupDropzone(logoDropzone, logoFileInput, "logo");

btnClearBg.addEventListener("click", () => applyDraftChange({ bgMedia: "" }));
btnClearLogo.addEventListener("click", () => applyDraftChange({ logoMedia: "" }));

$("#btnNew").addEventListener("click", () => void handleCreateNew());
$("#btnSave").addEventListener("click", () => void persistDraft(false));
$("#btnDuplicate").addEventListener("click", () => void handleDuplicate(draft.id));
$("#btnExportPng").addEventListener("click", () => void handleExportPng());
$("#btnExportSvg").addEventListener("click", () => void handleExportSvg());

$("#btnShuffle").addEventListener("click", () => {
  const nextTpl = TEMPLATES[(TEMPLATES.findIndex((x) => x.id === draft.template) + 1) % TEMPLATES.length]!;
  const nextPal = PALETTES[(PALETTES.findIndex((x) => x.id === draft.palette) + 1) % PALETTES.length]!;
  const nextBg = BG_STYLES[(BG_STYLES.indexOf(draft.bgStyle) + 1) % BG_STYLES.length]!;
  applyDraftChange({
    template: nextTpl.id,
    palette: nextPal.id,
    customAccent: "",
    bgStyle: nextBg,
    align: nextTpl.defaultAlign,
  });
});

window.addEventListener("resize", fitPosterFrame);
new ResizeObserver(fitPosterFrame).observe(stageViewportEl);

// Boot
paintI18nAndTheme();

async function init(): Promise<void> {
  try {
    const res = await fetch("api/posters");
    const data = (await res.json()) as { ok: boolean; posters?: PosterRecord[] };
    if (data.ok && Array.isArray(data.posters) && data.posters.length > 0) {
      posters = data.posters;
      const requestedId = initialQuery.get("id");
      const found = requestedId ? posters.find((p) => p.id === requestedId) : null;
      draft = { ...(found ?? posters[0]!) };
      saveState = "saved";
      syncAll();
    }
  } catch (e) {
    showToast(t("toastError", { error: String((e as Error).message ?? e) }), "error");
  }
}

void init();
