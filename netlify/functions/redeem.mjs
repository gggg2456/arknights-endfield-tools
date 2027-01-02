import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

export const config = { path: ["/api/redeem"] };
const store = getStore({ name: "redeem-codes", consistency: "strong" });

function allowOrigin(origin) {
  const allowed = ["https://gggg2456.github.io", "https://gilded-vacherin-d51c84.netlify.app", "https://endfield-comps-17.netlify.app", "https://arknights-endfield-tools-9wlz.netlify.app", "https://resilient-kangaroo-7e467d.netlify.app", "https://arknights-endfield-tools-i26e.netlify.app", "https://arknights-endfield-tools-epos.netlify.app", "https://arknights-endfield-tools-n1kb.netlify.app", "https://arknights-endfield-tools-gb7r.netlify.app", "https://arknights-endfield-tools-8cqd.netlify.app"];
  return (allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "")) ? origin : "";
}
function json(status, obj, origin) {
  const h = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "600" };
  const o = allowOrigin(origin); if (o) h["Access-Control-Allow-Origin"] = o;
  return new Response(JSON.stringify(obj), { status, headers: h });
}
function b64urlDecode(s) { return Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4), "base64"); }

export default async (request) => {
  const origin = request.headers.get("origin") || "";
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": allowOrigin(origin), "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" } });
  if (request.method !== "POST") return json(405, { error: "仅支持 POST" }, origin);
  let body = null;
  try { const t = await request.text(); body = t ? JSON.parse(t) : {}; } catch { return json(400, { error: "请求体格式错误" }, origin); }
  const code = String(body.code || "").trim();
  if (!/^EFAI-[A-Za-z0-9_-]{8,24}-[A-Za-z0-9_-]{6,12}$/.test(code)) return json(400, { error: "兑换码格式不正确" }, origin);
  const secret = process.env.REDEEM_SECRET || "";
  if (!secret) return json(503, { error: "兑换码服务未配置（需在 Netlify 设置 REDEEM_SECRET）" }, origin);
  const m = code.match(/^EFAI-([A-Za-z0-9_-]+)-([A-Za-z0-9_-]+)$/);
  if (!m) return json(400, { error: "兑换码格式不正确" }, origin);
  const payload = m[1], sig = m[2];
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url").slice(0, 8);
  try {
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return json(400, { error: "兑换码无效" }, origin);
    const buf = b64urlDecode(payload); if (buf.length < 9) return json(400, { error: "兑换码无效" }, origin);
    const tier = buf[0], points = tier === 0 ? 50 : tier === 1 ? 110 : tier === 2 ? 300 : 0;
    if (!points) return json(400, { error: "兑换码无效" }, origin);
    const key = "used:" + code;
    const old = await store.get(key, { type: "json" });
    if (old) return json(409, { error: "该兑换码已被使用" }, origin);
    await store.setJSON(key, { at: Date.now(), points });
    return json(200, { ok: true, points }, origin);
  } catch (e) { return json(500, { error: "兑换校验失败，请稍后重试" }, origin); }
};
