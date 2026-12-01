import { describe, expect, test } from "bun:test";
import {
  buildArtPrompt,
  buildCopyPrompt,
  extractJsonObject,
  fallbackCopyFromBrief,
  parseCopyResponse,
} from "../src/ai.ts";

describe("AI Copy JSON Parsing & Fallback", () => {
  test("extracts raw JSON, markdown-fenced JSON, and prose-wrapped JSON", () => {
    const raw = `{"headline":"Hello","template":"swiss"}`;
    expect(extractJsonObject(raw)?.headline).toBe("Hello");

    const fenced = "Here is your poster:\n```json\n{\"headline\":\"Fenced\",\"palette\":\"midnight-cyan\"}\n```";
    expect(extractJsonObject(fenced)?.headline).toBe("Fenced");

    const wrapped = "Sure! {\"headline\":\"Wrapped\",\"badge\":\"LIVE\"} Hope you like it.";
    expect(extractJsonObject(wrapped)?.badge).toBe("LIVE");

    expect(extractJsonObject("not json at all")).toBeNull();
  });

  test("parses valid AI response and normalizes unknown template/palette", () => {
    const modelOutput = JSON.stringify({
      title: "AI 工作流分享会",
      eyebrow: "AI WORKFLOW · VOL.03",
      headline: "用 AI 重塑设计效率",
      subtitle: "周五晚 8 点实战拆解高效工作流",
      badge: "扫码预约",
      meta: "主讲人 林夏 · 线上直播",
      footer: "POSTER STUDIO",
      template: "ticket",
      palette: "nonexistent-palette",
      artPrompt: "Warm architectural studio light, editorial shadows, no text",
    });

    const parsed = parseCopyResponse(modelOutput, "周五晚 8 点 AI 工作流实战分享会，主讲人林夏", "xhs");
    expect(parsed.usedFallback).toBe(false);
    expect(parsed.headline).toBe("用 AI 重塑设计效率");
    expect(parsed.template).toBe("ticket");
    // Unknown palette falls back cleanly to a valid palette ID
    expect(parsed.palette).toBe("midnight-cyan");
    expect(parsed.artPrompt).toContain("no text");
  });

  test("falls back cleanly on malformed output while preserving input language", () => {
    const zhRes = parseCopyResponse("Sorry, I cannot output JSON right now.", "周五晚 8 点 AI 工作流实战分享会，主讲人林夏，扫码预约", "poster");
    expect(zhRes.usedFallback).toBe(true);
    expect(/[\u4e00-\u9fff]/.test(zhRes.headline)).toBe(true);
    expect(zhRes.template).toBe("ticket");
    expect(zhRes.palette).toBe("midnight-cyan");

    const enRes = fallbackCopyFromBrief("Minimalist Coffee Tasting Manifesto for Sunday morning", "quote" as never);
    expect(enRes.usedFallback).toBe(true);
    expect(enRes.headline).toContain("Minimalist Coffee");
    expect(enRes.template).toBe("quote");
  });

  test("builds format-aware copy and art prompts", () => {
    const copyPrompt = buildCopyPrompt("Product launch teaser", "wechat");
    expect(copyPrompt).toContain("1410x600");
    expect(copyPrompt).toContain("2.35:1");

    const artPromptWide = buildArtPrompt("Warm sunset ceramic sculpture", "video");
    expect(artPromptWide).toContain("wide horizontal composition");
    expect(artPromptWide).toContain("no text");

    const artPromptTall = buildArtPrompt("Abstract botanical shadows, no text", "poster");
    expect(artPromptTall).toContain("tall vertical composition");
  });
});
