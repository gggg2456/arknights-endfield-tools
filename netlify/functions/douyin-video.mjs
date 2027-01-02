// 抖音官方展示视频代理：按 video_id 转发抖音公开播放地址（带正确 Referer）
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
export default async function handler(request) {
  const u = new URL(request.url);
  const vid = String(u.searchParams.get("vid") || "").replace(/[^A-Za-z0-9_-]/g, "");
  if (!vid) return new Response("missing vid", { status: 400 });
  const range = request.headers.get("range") || "";
  const upstream = "https://www.iesdouyin.com/aweme/v1/play/?video_id=" + encodeURIComponent(vid) + "&ratio=540p";
  try {
    const headers = { "User-Agent": UA, "Referer": "https://www.douyin.com/" };
    if (range) headers.Range = range;
    const r = await fetch(upstream, { headers, redirect: "follow" });
    if (!r.ok) return new Response("upstream " + r.status, { status: 502 });
    const h = { "Content-Type": r.headers.get("content-type") || "video/mp4", "Cache-Control": "public, max-age=86400", "Accept-Ranges": "bytes" };
    for (const k of ["content-length", "content-range"]) { const v = r.headers.get(k); if (v) h[k === "content-length" ? "Content-Length" : "Content-Range"] = v; }
    return new Response(r.body, { status: r.status, headers: h });
  } catch (e) {
    return new Response("proxy error", { status: 502 });
  }
}
export const config = { path: ["/api/douyin-video"] };
