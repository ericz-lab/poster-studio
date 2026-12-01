# Poster Studio

An [ai-space](https://github.com/ericz-lab/ai-space) app for designing posters, social covers, and visual cards with AI copywriting, AI background artwork, curated editorial templates, and crisp full-resolution PNG/SVG export.

## Features

- **5 true-ratio formats**: Xiaohongshu cover (`3:4`, 1080×1440), WeChat article header (`2.35:1`, 1410×600), video cover (`16:9`, 1280×720), vertical event poster (`9:16`, 1080×1920), and square card (`1:1`, 1080×1080).
- **6 curated templates & 8 designer palettes**: Swiss Editorial, Magazine Cover, Modern Glass, Bold Split, Event Ticket, and Minimal Quote, plus procedural backdrops and custom accent overrides.
- **Two-engine AI studio**: Turn a short brief into structured copy, template/palette picks, and an art prompt, then generate matching background artwork (with optional reference photo) through your Space's picture model.
- **Live canvas & crisp export**: Upload local photos and logos, tune scrim opacity and focal position, and export full-resolution PNG or standalone SVG.

## Install

Install from the ai-space App Store or via CLI:

```sh
space app install poster-studio
```

## Privacy & Online Requirements

Designing posters, uploading local assets, managing the gallery, and exporting PNG/SVG work completely offline on your machine. AI copywriting and AI artwork generation send your brief (and optional reference image) to the models configured on your Space.

## Development

```sh
bun test
space app build poster-studio
```

## License

MIT
