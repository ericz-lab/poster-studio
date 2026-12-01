import { describe, expect, test, afterEach } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PosterStore } from "../src/store.ts";
import { createApiHandler, type AiDeps } from "../src/app.ts";

const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

const tempDirs: string[] = [];

function setup(aiOverrides: Partial<AiDeps> = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "poster-studio-http-"));
  tempDirs.push(dir);
  const store = new PosterStore(dir);
  const ai: AiDeps = {
    ask: async () =>
      JSON.stringify({
        title: "AI 实战营",
        eyebrow: "WORKSHOP · 09",
        headline: "一小时掌握\n高审美海报设计",
        subtitle: "从简报到高清 PNG 导出全流程演示",
        badge: "周六 20:00",
        meta: "主讲人 林夏 · 线上直播",
        footer: "POSTER STUDIO",
        template: "magazine",
        palette: "obsidian-gold",
        artPrompt: "Dark obsidian architectural lighting with subtle golden rim light, no text",
      }),
    generateImage: async () => ({
      images: [{ type: "image/png", data: Buffer.from(VALID_PNG).toString("base64") }],
      text: "Generated studio artwork",
    }),
    ...aiOverrides,
  };
  const handle = createApiHandler(store, ai);
  return { store, handle };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("Poster Studio HTTP API", () => {
  test("GET /healthz, /api/meta, and /api/widget", async () => {
    const { store, handle } = setup();

    const health = await handle(new Request("http://127.0.0.1/healthz"));
    expect(health?.status).toBe(200);
    expect(await health?.text()).toBe("ok");

    const metaRes = await handle(new Request("http://127.0.0.1/api/meta"));
    expect(metaRes?.status).toBe(200);
    const meta = (await metaRes!.json()) as { ok: boolean; formats: unknown[]; templates: unknown[]; palettes: unknown[] };
    expect(meta.ok).toBe(true);
    expect(meta.formats.length).toBe(5);
    expect(meta.templates.length).toBe(6);
    expect(meta.palettes.length).toBe(8);

    const widgetRes = await handle(new Request("http://127.0.0.1/api/widget"));
    expect(widgetRes?.status).toBe(200);
    const widget = (await widgetRes!.json()) as { ok: boolean; items: unknown[]; blocks: unknown[] };
    expect(widget.ok).toBe(true);
    expect(widget.items.length).toBe(2);
    expect(widget.blocks.length).toBeGreaterThanOrEqual(2);

    store.close();
  });

  test("POST/GET/PATCH/DELETE /api/posters and GET /api/posters/:id/svg", async () => {
    const { store, handle } = setup();

    const listRes = await handle(new Request("http://127.0.0.1/api/posters"));
    const listData = (await listRes!.json()) as { ok: boolean; posters: { id: string }[] };
    expect(listData.ok).toBe(true);
    expect(listData.posters.length).toBe(2);

    const createRes = await handle(
      new Request("http://127.0.0.1/api/posters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Spring Exhibition",
          format: "square",
          template: "quote",
          palette: "matcha-forest",
          headline: "Form follows clarity.",
        }),
      }),
    );
    expect(createRes?.status).toBe(201);
    const created = ((await createRes!.json()) as { poster: { id: string; format: string } }).poster;
    expect(created.format).toBe("square");

    const svgRes = await handle(new Request(`http://127.0.0.1/api/posters/${created.id}/svg`));
    expect(svgRes?.status).toBe(200);
    expect(svgRes?.headers.get("content-type")).toContain("image/svg+xml");
    const svgText = await svgRes!.text();
    expect(svgText).toContain(`viewBox="0 0 1080 1080"`);
    expect(svgText).toContain("Form follows");
    expect(svgText).toContain("clarity.");

    const patchRes = await handle(
      new Request(`http://127.0.0.1/api/posters/${created.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ headline: "Clarity creates calm." }),
      }),
    );
    expect(patchRes?.status).toBe(200);
    const patched = ((await patchRes!.json()) as { poster: { headline: string } }).poster;
    expect(patched.headline).toBe("Clarity creates calm.");

    const dupRes = await handle(new Request(`http://127.0.0.1/api/posters/${created.id}/duplicate`, { method: "POST" }));
    expect(dupRes?.status).toBe(201);

    const delRes = await handle(new Request(`http://127.0.0.1/api/posters/${created.id}`, { method: "DELETE" }));
    expect(delRes?.status).toBe(200);

    const missing = await handle(new Request(`http://127.0.0.1/api/posters/${created.id}/svg`));
    expect(missing?.status).toBe(404);

    store.close();
  });

  test("POST /api/media upload and GET /api/media/:name serving + inline SVG", async () => {
    const { store, handle } = setup();

    const form = new FormData();
    form.append("file", new File([VALID_PNG], "bg.png", { type: "image/png" }));
    form.append("kind", "bg");

    const upRes = await handle(new Request("http://127.0.0.1/api/media", { method: "POST", body: form }));
    expect(upRes?.status).toBe(201);
    const upData = (await upRes!.json()) as { ok: boolean; media: { name: string; url: string } };
    expect(upData.ok).toBe(true);
    expect(upData.media.name.endsWith(".png")).toBe(true);

    const getRes = await handle(new Request(`http://127.0.0.1/api/media/${upData.media.name}`));
    expect(getRes?.status).toBe(200);
    expect(getRes?.headers.get("content-type")).toBe("image/png");
    const bytes = new Uint8Array(await getRes!.arrayBuffer());
    expect(bytes.length).toBe(VALID_PNG.length);

    // Inline SVG embeds data URI for uploaded media
    const poster = store.createPoster({ title: "With Art", bgMedia: upData.media.name });
    const inlineSvgRes = await handle(new Request(`http://127.0.0.1/api/posters/${poster.id}/svg?inline=1`));
    const inlineSvg = await inlineSvgRes!.text();
    expect(inlineSvg).toContain("data:image/png;base64,");

    store.close();
  });

  test("POST /api/ai/copy and POST /api/ai/art (success and graceful error)", async () => {
    const { store, handle } = setup();

    const copyRes = await handle(
      new Request("http://127.0.0.1/api/ai/copy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ brief: "周六晚 8 点海报设计实战营", format: "xhs" }),
      }),
    );
    expect(copyRes?.status).toBe(200);
    const copyData = (await copyRes!.json()) as { ok: boolean; copy: { headline: string; template: string } };
    expect(copyData.ok).toBe(true);
    expect(copyData.copy.template).toBe("magazine");

    const artRes = await handle(
      new Request("http://127.0.0.1/api/ai/art", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt: "Minimalist gold geometry on obsidian matte paper",
          format: "xhs",
          referenceData: `data:image/png;base64,${Buffer.from(VALID_PNG).toString("base64")}`,
        }),
      }),
    );
    expect(artRes?.status).toBe(200);
    const artData = (await artRes!.json()) as { ok: boolean; media: { name: string; url: string } };
    expect(artData.ok).toBe(true);
    expect(artData.media.name.startsWith("art_")).toBe(true);
    expect(store.getMediaPath(artData.media.name)).not.toBeNull();
    store.close();

    // Graceful failure when no image model is configured
    const failing = setup({
      generateImage: async () => {
        throw new Error("no image model configured (400)");
      },
    });
    const errRes = await failing.handle(
      new Request("http://127.0.0.1/api/ai/art", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: "Abstract waves", format: "video" }),
      }),
    );
    expect(errRes?.status).toBe(502);
    const errData = (await errRes!.json()) as { ok: boolean; error: string };
    expect(errData.ok).toBe(false);
    expect(errData.error).toContain("Image generation unavailable");
    failing.store.close();
  });
});
