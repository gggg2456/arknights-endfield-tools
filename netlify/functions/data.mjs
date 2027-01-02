// 运行时数据代理：从 GitHub raw 读取最新数据文件，数据更新无需触发 Netlify 重新部署
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
const ALLOW = /^(arknights-data\.js|arknights-[a-z0-9-]+\.js|ark-[a-z0-9-]+\.js|endfield-[a-z0-9-]+\.js|hero-models-data\.js|pv-data\.js|outpost-data\.js|home-banner-data\.js|live-events\.js|ark-skill-atlas-data\.js|blueprint-layout-data\.js|blueprints\.json|guides\.json)$/i;
function cors(origin) {
  const allowed = ["https://arknights-endfield-tools-n1kb.netlify.app", "https://arknights-endfield-tools-gb7r.netlify.app", "https://arknights-endfield-tools-8cqd.netlify.app", "https://arknights-endfield-tools-epos.netlify.app", "https://arknights-endfield-tools-i26e.netlify.app", "https://resilient-kangaroo-7e467d.netlify.app", "https://gggg2456.github.io"];
  return (allowed.includes(origin) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin || "")) ? origin : allowed[0];
}
export default async function handler(request) {
  const origin = request.headers.get("origin") || "*";
  if (request.method === "OPTIONS") return new Response("", { status: 204, headers: { "Access-Control-Allow-Origin": cors(origin), "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, OPTIONS" } });
  const u = new URL(request.url);
  const file = String(u.searchParams.get("file") || "").replace(/[^a-zA-Z0-9._-]/g, "");
  if (!file || !ALLOW.test(file)) return new Response(JSON.stringify({ error: "不允许的数据文件" }), { status: 400, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": cors(origin) } });
  const isJson = /\.json$/i.test(file);
  const target = "https://raw.githubusercontent.com/gggg2456/arknights-endfield-tools/main/" + encodeURIComponent(file) + "?t=" + Date.now();
  try {
    const r = await fetch(target, { headers: { "User-Agent": UA, "Accept": "*/*" }, cache: "no-store" });
    if (!r.ok) return new Response(JSON.stringify({ error: "数据文件读取失败", status: r.status }), { status: 502, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": cors(origin) } });
    const body = await r.text();
    return new Response(body, { status: 200, headers: { "Content-Type": isJson ? "application/json; charset=utf-8" : "application/javascript; charset=utf-8", "Access-Control-Allow-Origin": cors(origin), "Cache-Control": "public, max-age=15" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "数据文件请求失败" }), { status: 502, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": cors(origin) } });
  }
}
export const config = { path: ["/api/data"] };
