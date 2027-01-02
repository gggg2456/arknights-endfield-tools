#!/usr/bin/env node
// 实时抓取终末地 Wiki 卡池页（wikiIndexTable）并更新 endfield-gacha-data.js
import fs from "node:fs";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
const url = "https://api.fz.wiki/api/v1/articles/by-title?ns=0&title=" + encodeURIComponent("卡池") + "&withRevision=1";
const r = await fetch(url, { headers: { "User-Agent": UA, "Referer": "https://www.fz.wiki/" } });
if (!r.ok) { console.error("fetch failed", r.status); process.exit(1); }
const j = await r.json();
const entries = [];
(function walk(x) {
  if (Array.isArray(x)) { x.forEach(walk); return; }
  if (!x || typeof x !== "object") return;
  if (x.type === "wikiIndexTable" && x.attrs && Array.isArray(x.attrs.entries)) entries.push(...x.attrs.entries);
  Object.values(x).forEach(walk);
})(j.revision && j.revision.contentJson);
if (!entries.length) { console.error("no gacha entries"); process.exit(1); }
const keys = ["poolId", "title", "name", "kindLabel", "typeLabel", "typeGroup", "upNames", "iconUrl", "rarity", "backgroundUrl", "backgroundDarkUrl", "schedule", "permanent", "art", "featuredItems"];
const clean = entries.map(e => { const o = {}; for (const k of keys) if (e[k] !== undefined) o[k] = e[k]; return o; });
const out = { source: "fz.wiki 卡池", generated: new Date().toISOString(), total: clean.length, entries: clean };
fs.writeFileSync("endfield-gacha-data.js", "window.__ENDFIELD_GACHA_POOLS__ = " + JSON.stringify(out) + ";\n", "utf8");
console.log("gacha pools", clean.length);
