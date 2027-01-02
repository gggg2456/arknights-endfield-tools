#!/usr/bin/env node
// 计算所有实时数据文件的版本指纹，数据变化时写入 data-version.json 供前端检测自动刷新
import fs from "node:fs";
import crypto from "node:crypto";
const files = [
  "arknights-data.js", "arknights-skill-data.js", "arknights-stage-data.js", "arknights-skin-data.js",
  "arknights-enemy-data.js", "arknights-fun-data.js", "arknights-gallery-data.js", "arknights-acquire-data.js",
  "arknights-story-data.js", "arknights-packs-data.js", "ark-items-data.js", "ark-new-ops-data.js",
  "endfield-news-data.js", "endfield-story-data.js", "endfield-gacha-data.js", "endfield-medals-data.js",
  "endfield-archive-data.js", "ark-medals-data.js", "pv-data.js", "blueprints.json", "guides.json",
  "ark-birthdays-data.js", "ark-gacha-data.js", "endfield-videos-data.js", "endfield-cutscenes-data.js",
  "ark-comic-data.js", "endfield-comic-data.js", "hero-models-data.js", "ark-rhodes-dynamic-data.js", "ark-skin-posts-data.js", "ark-is-posts-data.js", "endfield-archive-posts-data.js", "endfield-skin-posts-data.js", "endfield-skin-videos-data.js", "operator-demo-videos.js", "ark-video-data.js", "home-banner-data.js", "home-announcements-data.js", "live-events.js"
];
const h = crypto.createHash("sha256");
for (const f of files) { try { h.update(f); h.update(fs.readFileSync(f)); } catch (e) {} }
let out = { updated: new Date().toISOString(), version: h.digest("hex").slice(0, 16), files: files.filter(f => fs.existsSync(f)).length };
let prev = null; try { prev = JSON.parse(fs.readFileSync("data-version.json", "utf8")); } catch (e) {}
if (prev && prev.version === out.version) { console.log("data version unchanged", out.version); process.exit(0); }
fs.writeFileSync("data-version.json", JSON.stringify(out, null, 2) + "\n", "utf8");
try { const ip = "index.html"; let h = fs.readFileSync(ip, "utf8"); h = h.replace(/window\.__EF_ASSET_VER__\s*=\s*"[^"]*"/, 'window.__EF_ASSET_VER__ = "' + out.version + '"'); fs.writeFileSync(ip, h, "utf8"); } catch (e) {}
console.log("data version updated", out.version);
