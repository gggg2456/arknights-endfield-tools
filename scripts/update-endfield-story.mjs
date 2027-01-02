#!/usr/bin/env node
// 从终末地 Wiki 任务门户抓取剧情/任务数据并生成本地 endfield-story-data.js
import fs from "node:fs";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
const url = "https://api.fz.wiki/api/v1/articles/by-title?ns=0&title=" + encodeURIComponent("任务") + "&withRevision=1";
const r = await fetch(url, { headers: { "User-Agent": UA, "Referer": "https://www.fz.wiki/" } });
if (!r.ok) { console.error("fetch failed", r.status); process.exit(1); }
const j = await r.json();
const nodes = [];
(function walk(x) {
  if (Array.isArray(x)) { x.forEach(walk); return; }
  if (!x || typeof x !== "object") return;
  if (x.type === "wikiCardItem" && x.attrs) nodes.push(x.attrs);
  Object.values(x).forEach(walk);
})(j.revision && j.revision.contentJson);
const out = { chapters: [], chronicles: [], groups: [] };
for (const a of nodes) {
  const d = a.data || {}; const k = d.kind;
  if (k === "chapters") out.chapters = d.chapters || [];
  else if (k === "chronicles") out.chronicles = d.chronicles || [];
  else if (k === "flat") out.groups.push({ label: d.label || "", subgroups: d.subgroups || [] });
}
const total = out.chapters.reduce((n, c) => n + (c.processes || []).reduce((m, p) => m + (p.quests || []).length, 0), 0) + out.chronicles.reduce((n, c) => n + (c.quests || []).length, 0) + out.groups.reduce((n, g) => n + (g.subgroups || []).reduce((m, s) => m + (s.quests || []).length, 0), 0);
if (!total) { console.error("no quest data"); process.exit(1); }
fs.writeFileSync("endfield-story-data.js", "window.__ENDFIELD_STORY__ = " + JSON.stringify(out) + ";\n", "utf8");
console.log("story quests", total);
