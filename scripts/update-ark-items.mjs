#!/usr/bin/env node
// 从官方公开拆包数据自动更新明日方舟道具/家具数据
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
const BASE = "https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main/gamedata/excel/";
import fs from "node:fs";
async function getJson(name) {
  const r = await fetch(BASE + name, { headers: { "User-Agent": UA, "Cache-Control": "no-cache" } });
  if (!r.ok) throw new Error(name + " HTTP " + r.status);
  return await r.json();
}
let itemTable, building;
try {
  itemTable = await getJson("item_table.json");
  building = await getJson("building_data.json");
} catch (e) {
  console.error("fetch failed:", String(e && e.message || e));
  process.exit(1);
}
const items = Object.entries(itemTable.items || {}).map(([id, v]) => ({
  id, name: v.name || "", rarity: v.rarity || 0, icon: v.iconId || "", type: v.itemType || v.classifyType || "",
  desc: String(v.description || "").slice(0, 120), usage: String(v.usage || "").slice(0, 120), obtain: String(v.obtainApproach || "").slice(0, 80)
}));
const custom = building.customData || {};
const themes = custom.themes || {};
const furnitures = Object.entries(custom.furnitures || {}).map(([id, v]) => ({ id, name: v.name || "", icon: v.iconId || "", theme: v.themeId || "", type: v.type, interact: v.interactType || "" }));
const themeList = Object.entries(themes).map(([id, v]) => ({ id, name: v.name || "", desc: String(v.desc || "").slice(0, 100) }));
const out = { source: "ArknightsGameResource item_table / building_data", generated: new Date().toISOString(), items, furnitures, themes: themeList };
fs.writeFileSync("ark-items-data.js", "window.__ARK_ITEMS__ = " + JSON.stringify(out) + ";\n", "utf8");
console.log("items", items.length, "furnitures", furnitures.length, "themes", themeList.length);
