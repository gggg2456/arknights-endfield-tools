#!/usr/bin/env node
// 抓取 Bilibili Wiki「罗德岛动态频道」全部干员动态，生成 ark-rhodes-dynamic-data.js
import fs from "node:fs";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
const page = "罗德岛动态频道";
const url = "https://wiki.biligame.com/arknights/api.php?action=parse&page=" + encodeURIComponent(page) + "&prop=text&format=json&formatversion=2";
const r = await fetch(url, { headers: { "User-Agent": UA, "Referer": "https://wiki.biligame.com/arknights/" } });
if (!r.ok) { console.error("wiki request failed", r.status); process.exit(1); }
const j = await r.json();
const html = (j && j.parse && j.parse.text) || "";
const decode = s => String(s).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const strip = s => decode(s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").trim();
const parts = html.split(/(?=<div class="ridc-post[^"]*" id="ridc-\d+")/).slice(1);
const items = [];
for (const b of parts) {
  const pm = /^<div class="ridc-post[^"]*" id="ridc-(\d+)"[^>]*data-ridc-type="([^"]*)"/.exec(b);
  if (!pm) continue;
  const names = [...b.matchAll(/class="ridc-author-name"><a[^>]*>([^<]+)<\/a>/g)].map(m => decode(m[1]).trim());
  const av = /class="ridc-avatar-link"><a[^>]*><img[^>]+src="([^"]+)"/.exec(b);
  const bm = /<div class="ridc-body[^"]*">([\s\S]*?)<\/div>/.exec(b);
  const imgs = [];
  for (const tag of b.match(/<img[^>]+>/g) || []) {
    const alt = /alt="([^"]*)"/.exec(tag); const src = /src="([^"]+)"/.exec(tag);
    if (!alt || !src || !/动态配图/.test(alt[1]) || /\/thumb\//.test(src[1])) continue;
    if (!imgs.includes(src[1])) imgs.push(src[1]);
  }
  items.push({ id: pm[1], type: pm[2], author: names[0] || "", avatar: av ? av[1] : "", text: bm ? strip(bm[1]) : "", images: imgs });
}
if (!items.length) { console.error("no posts found"); process.exit(1); }
const out = { source: "Bilibili Wiki · 罗德岛动态频道", sourceUrl: "https://wiki.biligame.com/arknights/" + encodeURIComponent(page), total: items.length, items };
fs.writeFileSync("ark-rhodes-dynamic-data.js", "window.__ARK_RHODES_DYNAMIC__ = " + JSON.stringify(out) + ";\n", "utf8");
console.log("rhodes dynamic", items.length);
