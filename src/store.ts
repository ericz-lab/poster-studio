import { Database } from "bun:sqlite";
import { mkdirSync, existsSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  cleanMediaName,
  normalizePosterInput,
  type PosterInput,
  type PosterRecord,
} from "./schema.ts";

export const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

export interface MediaInfo {
  name: string;
  mime: string;
  size: number;
}

interface PosterRow {
  id: string;
  title: string;
  format: string;
  template: string;
  palette: string;
  custom_accent: string;
  bg_style: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  badge: string;
  meta: string;
  footer: string;
  align: string;
  text_scale: number;
  scrim_opacity: number;
  focal_x: number;
  focal_y: number;
  bg_media: string;
  logo_media: string;
  art_prompt: string;
  created_at: string;
  updated_at: string;
}

function rowToRecord(r: PosterRow): PosterRecord {
  return {
    id: r.id,
    title: r.title,
    format: r.format as PosterRecord["format"],
    template: r.template as PosterRecord["template"],
    palette: r.palette as PosterRecord["palette"],
    customAccent: r.custom_accent,
    bgStyle: r.bg_style as PosterRecord["bgStyle"],
    eyebrow: r.eyebrow,
    headline: r.headline,
    subtitle: r.subtitle,
    badge: r.badge,
    meta: r.meta,
    footer: r.footer,
    align: r.align as PosterRecord["align"],
    textScale: r.text_scale,
    scrimOpacity: r.scrim_opacity,
    focalX: r.focal_x,
    focalY: r.focal_y,
    bgMedia: r.bg_media,
    logoMedia: r.logo_media,
    artPrompt: r.art_prompt,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** Sniffs image format from raw bytes. Returns extension & MIME or null if unsupported. */
export function sniffImageBytes(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length < 4) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // GIF: GIF87a or GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { ext: "gif", mime: "image/gif" };
  }
  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  // SVG (UTF-8 text starting with <svg or <?xml ... <svg), reject <script>
  const head = new TextDecoder().decode(bytes.slice(0, Math.min(bytes.length, 512))).trimStart();
  if ((head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) && !/<script/i.test(new TextDecoder().decode(bytes))) {
    return { ext: "svg", mime: "image/svg+xml" };
  }
  return null;
}

export function mimeForFilename(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

export class PosterStore {
  readonly dataDir: string;
  readonly mediaDir: string;
  readonly dbPath: string;
  private db: Database;

  constructor(dataDir?: string) {
    this.dataDir = dataDir || process.env.SPACE_APP_DATA_DIR || path.join(import.meta.dir, "..", ".data");
    this.mediaDir = path.join(this.dataDir, "media");
    this.dbPath = path.join(this.dataDir, "poster-studio.db");

    mkdirSync(this.mediaDir, { recursive: true });
    this.db = new Database(this.dbPath);
    this.db.run("PRAGMA journal_mode = WAL;");
    this.initSchema();
    this.seedIfEmpty();
  }

  private initSchema(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS posters (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        format TEXT NOT NULL,
        template TEXT NOT NULL,
        palette TEXT NOT NULL,
        custom_accent TEXT NOT NULL DEFAULT '',
        bg_style TEXT NOT NULL DEFAULT 'mesh',
        eyebrow TEXT NOT NULL DEFAULT '',
        headline TEXT NOT NULL DEFAULT '',
        subtitle TEXT NOT NULL DEFAULT '',
        badge TEXT NOT NULL DEFAULT '',
        meta TEXT NOT NULL DEFAULT '',
        footer TEXT NOT NULL DEFAULT '',
        align TEXT NOT NULL DEFAULT 'left',
        text_scale REAL NOT NULL DEFAULT 1,
        scrim_opacity REAL NOT NULL DEFAULT 0.42,
        focal_x REAL NOT NULL DEFAULT 50,
        focal_y REAL NOT NULL DEFAULT 50,
        bg_media TEXT NOT NULL DEFAULT '',
        logo_media TEXT NOT NULL DEFAULT '',
        art_prompt TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_posters_updated ON posters(updated_at DESC);
    `);
  }

  private seedIfEmpty(): void {
    const row = this.db.query("SELECT COUNT(*) as count FROM posters").get() as { count: number };
    if (row && row.count > 0) return;

    const now = Date.now();
    const firstTime = new Date(now - 60_000).toISOString();
    const secondTime = new Date(now).toISOString();

    this.insertWithTimestamps(
      "seed-en-systems",
      {
        title: "Crafting Calm Interfaces",
        format: "video",
        template: "glass",
        palette: "midnight-cyan",
        bgStyle: "mesh",
        eyebrow: "CREATIVE STUDIO · ISSUE 14",
        headline: "Crafting Calm Interfaces\nThat Actually Scale",
        subtitle: "A practical breakdown of grid rhythm, typographic contrast, and generative art direction for modern teams.",
        badge: "NEW EPISODE · 18 MIN",
        meta: "Hosted by Claire Lin · Architecture & Visual Systems",
        footer: "POSTER STUDIO · WATCH NOW",
        align: "left",
        textScale: 1,
        scrimOpacity: 0.38,
        focalX: 50,
        focalY: 50,
        artPrompt: "Abstract architectural glass prisms reflecting midnight navy and electric cyan light, soft editorial depth of field, minimalist studio photography, no text",
      },
      firstTime,
      firstTime,
    );

    this.insertWithTimestamps(
      "seed-zh-workshop",
      {
        title: "AI 工作流实战分享会",
        format: "xhs",
        template: "swiss",
        palette: "vermilion-swiss",
        bgStyle: "editorial",
        eyebrow: "DESIGN & AI WORKSHOP · VOL.08",
        headline: "用 AI 重构你的\n日常设计工作流",
        subtitle: "从一句创意简报到高清成品海报，90 分钟掌握高审美网格排版与视觉自动化方法。",
        badge: "周五 20:00 直播",
        meta: "主讲人 林夏 · 线上公开课 / 限额 200 席",
        footer: "海报工坊 · 立即预约席位",
        align: "left",
        textScale: 1.02,
        scrimOpacity: 0.35,
        focalX: 50,
        focalY: 50,
        artPrompt: "Minimalist Swiss graphic design composition with warm ivory paper texture, sculptural vermilion red geometric forms and soft architectural shadows, gallery lighting, no text",
      },
      secondTime,
      secondTime,
    );
  }

  private insertWithTimestamps(id: string, input: PosterInput, createdAt: string, updatedAt: string): PosterRecord {
    const clean = normalizePosterInput(input);
    this.db
      .query(
        `INSERT INTO posters (
          id, title, format, template, palette, custom_accent, bg_style,
          eyebrow, headline, subtitle, badge, meta, footer,
          align, text_scale, scrim_opacity, focal_x, focal_y,
          bg_media, logo_media, art_prompt, created_at, updated_at
        ) VALUES (
          $id, $title, $format, $template, $palette, $customAccent, $bgStyle,
          $eyebrow, $headline, $subtitle, $badge, $meta, $footer,
          $align, $textScale, $scrimOpacity, $focalX, $focalY,
          $bgMedia, $logoMedia, $artPrompt, $createdAt, $updatedAt
        )`,
      )
      .run({
        $id: id,
        $title: clean.title,
        $format: clean.format,
        $template: clean.template,
        $palette: clean.palette,
        $customAccent: clean.customAccent,
        $bgStyle: clean.bgStyle,
        $eyebrow: clean.eyebrow,
        $headline: clean.headline,
        $subtitle: clean.subtitle,
        $badge: clean.badge,
        $meta: clean.meta,
        $footer: clean.footer,
        $align: clean.align,
        $textScale: clean.textScale,
        $scrimOpacity: clean.scrimOpacity,
        $focalX: clean.focalX,
        $focalY: clean.focalY,
        $bgMedia: clean.bgMedia,
        $logoMedia: clean.logoMedia,
        $artPrompt: clean.artPrompt,
        $createdAt: createdAt,
        $updatedAt: updatedAt,
      });
    return this.getPoster(id)!;
  }

  listPosters(limit = 50): PosterRecord[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    const rows = this.db
      .query("SELECT * FROM posters ORDER BY updated_at DESC LIMIT ?")
      .all(safeLimit) as PosterRow[];
    return rows.map(rowToRecord);
  }

  countPosters(): number {
    const row = this.db.query("SELECT COUNT(*) as count FROM posters").get() as { count: number };
    return row?.count ?? 0;
  }

  getPoster(id: string): PosterRecord | null {
    const row = this.db.query("SELECT * FROM posters WHERE id = ?").get(id) as PosterRow | null;
    return row ? rowToRecord(row) : null;
  }

  createPoster(input: PosterInput): PosterRecord {
    const id = `pst_${crypto.randomBytes(6).toString("hex")}`;
    const now = new Date().toISOString();
    return this.insertWithTimestamps(id, input, now, now);
  }

  updatePoster(id: string, input: PosterInput): PosterRecord | null {
    const existing = this.getPoster(id);
    if (!existing) return null;
    const clean = normalizePosterInput(input, existing);
    const updatedAt = new Date().toISOString();

    this.db
      .query(
        `UPDATE posters SET
          title = $title,
          format = $format,
          template = $template,
          palette = $palette,
          custom_accent = $customAccent,
          bg_style = $bgStyle,
          eyebrow = $eyebrow,
          headline = $headline,
          subtitle = $subtitle,
          badge = $badge,
          meta = $meta,
          footer = $footer,
          align = $align,
          text_scale = $textScale,
          scrim_opacity = $scrimOpacity,
          focal_x = $focalX,
          focal_y = $focalY,
          bg_media = $bgMedia,
          logo_media = $logoMedia,
          art_prompt = $artPrompt,
          updated_at = $updatedAt
        WHERE id = $id`,
      )
      .run({
        $id: id,
        $title: clean.title,
        $format: clean.format,
        $template: clean.template,
        $palette: clean.palette,
        $customAccent: clean.customAccent,
        $bgStyle: clean.bgStyle,
        $eyebrow: clean.eyebrow,
        $headline: clean.headline,
        $subtitle: clean.subtitle,
        $badge: clean.badge,
        $meta: clean.meta,
        $footer: clean.footer,
        $align: clean.align,
        $textScale: clean.textScale,
        $scrimOpacity: clean.scrimOpacity,
        $focalX: clean.focalX,
        $focalY: clean.focalY,
        $bgMedia: clean.bgMedia,
        $logoMedia: clean.logoMedia,
        $artPrompt: clean.artPrompt,
        $updatedAt: updatedAt,
      });

    return this.getPoster(id);
  }

  duplicatePoster(id: string): PosterRecord | null {
    const existing = this.getPoster(id);
    if (!existing) return null;
    const copyTitle = existing.title.endsWith(" (Copy)")
      ? existing.title
      : `${existing.title.slice(0, 70)} (Copy)`;
    return this.createPoster({
      ...existing,
      title: copyTitle,
    });
  }

  deletePoster(id: string): boolean {
    const result = this.db.query("DELETE FROM posters WHERE id = ?").run(id);
    return result.changes > 0;
  }

  saveMedia(bytes: Uint8Array, prefix = "img"): MediaInfo {
    if (bytes.byteLength === 0) throw new Error("Empty image payload");
    if (bytes.byteLength > MAX_MEDIA_BYTES) {
      throw new Error(`Image exceeds ${Math.round(MAX_MEDIA_BYTES / (1024 * 1024))} MB limit`);
    }
    const sniffed = sniffImageBytes(bytes);
    if (!sniffed) {
      throw new Error("Unsupported image format. Please upload PNG, JPEG, WebP, GIF, or SVG.");
    }
    const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, "").slice(0, 12) || "img";
    const name = `${safePrefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}.${sniffed.ext}`;
    const target = path.join(this.mediaDir, name);
    writeFileSync(target, bytes);
    return { name, mime: sniffed.mime, size: bytes.byteLength };
  }

  getMediaPath(name: string): string | null {
    const clean = cleanMediaName(name);
    if (!clean) return null;
    const full = path.join(this.mediaDir, clean);
    if (!existsSync(full)) return null;
    return full;
  }

  readMediaBase64(name: string): { mime: string; base64: string; dataUri: string } | null {
    const full = this.getMediaPath(name);
    if (!full) return null;
    const buf = readFileSync(full);
    const mime = mimeForFilename(name);
    const base64 = buf.toString("base64");
    return { mime, base64, dataUri: `data:${mime};base64,${base64}` };
  }

  deleteMedia(name: string): boolean {
    const full = this.getMediaPath(name);
    if (!full) return false;
    unlinkSync(full);
    return true;
  }

  getWidgetPayload() {
    const total = this.countPosters();
    const recent = this.listPosters(5);
    const latest = recent[0];
    const items = recent.map((p) => ({
      text: `${p.title} · ${p.format.toUpperCase()} (${p.template})`,
      url: `/?id=${encodeURIComponent(p.id)}`,
      time: p.updatedAt,
    }));

    const blocks: Record<string, unknown>[] = [
      {
        type: "metric",
        label: { en: "Saved Posters", zh: "已保存海报" },
        value: total,
        format: "number",
        unit: { en: "designs", zh: "张作品" },
        url: "/",
      },
    ];

    if (latest) {
      blocks.push({
        type: "status",
        label: { en: "Latest Creation", zh: "最近创作" },
        value: latest.title,
        time: latest.updatedAt,
        tone: "positive",
        url: `/?id=${encodeURIComponent(latest.id)}`,
      });
    } else {
      blocks.push({
        type: "status",
        label: { en: "Studio Ready", zh: "工坊就绪" },
        value: { en: "Create your first poster", zh: "开始设计第一张海报" },
        tone: "neutral",
        url: "/",
      });
    }

    return {
      ok: true,
      asOf: new Date().toISOString(),
      items,
      blocks,
    };
  }

  close(): void {
    this.db.close();
  }
}
