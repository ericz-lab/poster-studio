import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FORMATS, PALETTES, TEMPLATES, type PosterRecord } from "../src/schema.ts";
import { escapeXml, renderPosterSvg, wrapText } from "../src/renderer.ts";

const basePoster: PosterRecord = {
  id: "test-1",
  title: "Test Poster",
  format: "xhs",
  template: "swiss",
  palette: "vermilion-swiss",
  customAccent: "",
  bgStyle: "mesh",
  eyebrow: "STUDIO ISSUE 01",
  headline: "设计高审美海报\nDesign Better Posters",
  subtitle: "Crisp editorial layouts for social covers, talks, and visual stories.",
  badge: "LIVE · 20:00",
  meta: "Lin Xia · Shanghai / Online",
  footer: "POSTER STUDIO",
  align: "left",
  textScale: 1,
  scrimOpacity: 0.45,
  focalX: 50,
  focalY: 50,
  bgMedia: "",
  logoMedia: "",
  artPrompt: "",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("SVG Poster Renderer", () => {
  test("renders valid SVG across every format and every template", () => {
    for (const fmt of FORMATS) {
      for (const tpl of TEMPLATES) {
        const svg = renderPosterSvg({
          ...basePoster,
          format: fmt.id,
          template: tpl.id,
          align: tpl.defaultAlign,
        });
        expect(svg.startsWith("<svg ")).toBe(true);
        expect(svg.endsWith("</svg>")).toBe(true);
        expect(svg).toContain(`viewBox="0 0 ${fmt.width} ${fmt.height}"`);
        expect(svg).toContain(`width="${fmt.width}" height="${fmt.height}"`);
        expect(svg).toContain("设计高审美海报");
      }
    }
  });

  test("renders all 8 palettes and applies custom accent override", () => {
    for (const pal of PALETTES) {
      const svg = renderPosterSvg({ ...basePoster, palette: pal.id });
      expect(svg).toContain(pal.accent);
    }
    const customSvg = renderPosterSvg({ ...basePoster, customAccent: "#12AB34" });
    expect(customSvg).toContain("#12AB34");
  });

  test("strictly escapes XML special characters in all fields", () => {
    const svg = renderPosterSvg({
      ...basePoster,
      title: `A & B <script>"quote"'single'`,
      eyebrow: `CAT & <TAG>`,
      headline: `5 > 3 & "Clean" <SVG>`,
      subtitle: `Sub <with> & 'quotes'`,
      badge: `Q&A <1>`,
      meta: `Host & Co <Live>`,
      footer: `© A & B`,
    });
    expect(svg).not.toContain("<script>");
    expect(svg).not.toContain("<TAG>");
    expect(svg).not.toContain("<SVG>");
    expect(svg).toContain("&amp;");
    expect(svg).toContain("&lt;SVG&gt;");
    expect(escapeXml(`<&>"'`)).toBe("&lt;&amp;&gt;&quot;&apos;");
  });

  test("embeds background photo and brand logo with focal alignment", () => {
    const svg = renderPosterSvg(
      {
        ...basePoster,
        template: "magazine",
        bgMedia: "art_123.png",
        logoMedia: "logo_456.png",
        focalX: 15,
        focalY: 85,
      },
      { resolveMedia: (n) => `data:image/png;base64,FAKE_${n}` },
    );
    expect(svg).toContain("data:image/png;base64,FAKE_art_123.png");
    expect(svg).toContain("data:image/png;base64,FAKE_logo_456.png");
    expect(svg).toContain("xMinYMax slice");
  });

  test("wraps mixed CJK and Latin text cleanly without exceeding maxLines", () => {
    const lines = wrapText("用 AI 重构你的日常设计工作流与 editorial workflow automation systems", 420, 48, 3);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.length).toBeLessThanOrEqual(3);
  });

  test("space.yaml parses cleanly as valid spec 2 manifest", () => {
    const raw = readFileSync(path.join(import.meta.dir, "..", "space.yaml"), "utf8");
    const doc = Bun.YAML.parse(raw) as Record<string, unknown>;
    expect(doc.spec).toBe(2);
    expect(doc.name).toBe("poster-studio");
    expect(String(doc.version)).toMatch(/^\d+\.\d+\.\d+$/);
    expect((doc.i18n as Record<string, Record<string, unknown>>)?.zh?.title).toBe("海报工坊");
    expect((doc.launch as Record<string, unknown>)?.idleTimeoutMs).toBe(1800000);
  });
});
