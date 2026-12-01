import { describe, expect, test, afterEach } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PosterStore, sniffImageBytes } from "../src/store.ts";

// Minimal valid 1x1 PNG bytes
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

function createTempStore(): PosterStore {
  const dir = mkdtempSync(path.join(os.tmpdir(), "poster-studio-store-"));
  tempDirs.push(dir);
  return new PosterStore(dir);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("PosterStore SQLite CRUD & Seeding", () => {
  test("seeds two starter posters (1 zh, 1 en) on first boot", () => {
    const store = createTempStore();
    const list = store.listPosters();
    expect(list.length).toBe(2);
    expect(list.some((p) => /[\u4e00-\u9fff]/.test(p.headline))).toBe(true);
    expect(list.some((p) => /[A-Za-z]{4,}/.test(p.headline) && !/[\u4e00-\u9fff]/.test(p.headline))).toBe(true);
    store.close();
  });

  test("creates, reads, updates, duplicates, and deletes posters", () => {
    const store = createTempStore();
    const created = store.createPoster({
      title: "Launch Keynote",
      format: "poster",
      template: "ticket",
      palette: "obsidian-gold",
      customAccent: "#ff5500",
      eyebrow: "KEYNOTE 2026",
      headline: "Design at Speed",
      subtitle: "Live showcase in Shanghai",
      badge: "FREE RSVP",
      meta: "Fri 20:00 · West Bund",
      footer: "POSTER STUDIO",
      textScale: 1.15,
      scrimOpacity: 0.55,
      focalX: 30,
      focalY: 70,
    });

    expect(created.id.startsWith("pst_")).toBe(true);
    expect(created.format).toBe("poster");
    expect(created.template).toBe("ticket");
    expect(created.customAccent).toBe("#FF5500");

    const fetched = store.getPoster(created.id);
    expect(fetched).not.toBeNull();
    expect(fetched?.headline).toBe("Design at Speed");

    const updated = store.updatePoster(created.id, {
      headline: "Design at Studio Speed",
      palette: "cobalt-pop",
      customAccent: "",
    });
    expect(updated?.headline).toBe("Design at Studio Speed");
    expect(updated?.palette).toBe("cobalt-pop");
    expect(updated?.customAccent).toBe("");
    expect(updated?.format).toBe("poster"); // unchanged fields preserved

    const dup = store.duplicatePoster(created.id);
    expect(dup).not.toBeNull();
    expect(dup?.id).not.toBe(created.id);
    expect(dup?.title).toContain("(Copy)");
    expect(store.countPosters()).toBe(4);

    expect(store.deletePoster(created.id)).toBe(true);
    expect(store.getPoster(created.id)).toBeNull();
    expect(store.deletePoster("non-existent")).toBe(false);
    store.close();
  });

  test("returns valid ai-space widget payload", () => {
    const store = createTempStore();
    const widget = store.getWidgetPayload();
    expect(widget.ok).toBe(true);
    expect(typeof widget.asOf).toBe("string");
    expect(Array.isArray(widget.items)).toBe(true);
    expect(widget.items.length).toBe(2);
    expect(Array.isArray(widget.blocks)).toBe(true);
    expect(widget.blocks[0]).toMatchObject({
      type: "metric",
      value: 2,
    });
    expect(widget.blocks[1]).toMatchObject({
      type: "status",
      tone: "positive",
    });
    store.close();
  });
});

describe("Media Storage & Sniffing", () => {
  test("saves and retrieves valid PNG and SVG media, rejects unsafe files & traversal", () => {
    const store = createTempStore();

    const savedPng = store.saveMedia(VALID_PNG, "bg");
    expect(savedPng.ext || savedPng.name.endsWith(".png")).toBeTruthy();
    expect(savedPng.mime).toBe("image/png");
    expect(store.getMediaPath(savedPng.name)).not.toBeNull();

    const b64 = store.readMediaBase64(savedPng.name);
    expect(b64?.dataUri.startsWith("data:image/png;base64,")).toBe(true);

    const safeSvg = new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>`);
    const savedSvg = store.saveMedia(safeSvg, "logo");
    expect(savedSvg.mime).toBe("image/svg+xml");

    // Reject script inside SVG
    const badSvg = new TextEncoder().encode(`<svg><script>alert(1)</script></svg>`);
    expect(sniffImageBytes(badSvg)).toBeNull();
    expect(() => store.saveMedia(badSvg, "logo")).toThrow();

    // Reject arbitrary text
    expect(() => store.saveMedia(new TextEncoder().encode("not an image"), "bg")).toThrow();

    // Reject path traversal
    expect(store.getMediaPath("../poster-studio.db")).toBeNull();
    expect(store.getMediaPath("subdir/file.png")).toBeNull();

    expect(store.deleteMedia(savedPng.name)).toBe(true);
    expect(store.getMediaPath(savedPng.name)).toBeNull();
    store.close();
  });
});
