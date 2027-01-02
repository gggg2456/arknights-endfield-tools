# -*- coding: utf-8 -*-
import pathlib

# --- Netlify function: add detail endpoint ---
p = pathlib.Path("netlify/functions/bulletin.mjs")
s = p.read_text(encoding="utf-8")
old = '''  const game = u0.searchParams.get("game") === "arknights" ? "arknights" : "endfield_web";
  const host = game === "arknights" ? "https://ak.hypergryph.com/news/" : "https://endfield.hypergryph.com/news/";'''
new = '''  const game = u0.searchParams.get("game") === "arknights" ? "arknights" : "endfield_web";
  const host = game === "arknights" ? "https://ak.hypergryph.com/news/" : "https://endfield.hypergryph.com/news/";
  const detailId = u0.searchParams.get("id");
  if (detailId) {
    try {
      const r = await fetch("https://web-news.hypergryph.com/api/bulletin/" + encodeURIComponent(detailId) + "?lang=zh-cn&code=" + encodeURIComponent(game), { headers: { "User-Agent": UA, "Referer": host } });
      const j = await r.json(); const d = (j && j.data) || {};
      let html = String(d.data || "");
      html = html.replace(/<br\\s*\\/?>/gi, "\\n").replace(/<\\/p>/gi, "\\n").replace(/<[^>]+>/g, " ");
      html = html.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      html = html.replace(/[ \\t]+/g, " ").replace(/\\n[ \\t]*/g, "\\n").replace(/\\n{3,}/g, "\\n\\n").trim();
      const ts = Number(d.displayTime || 0) * 1000; const dt = ts ? new Date(ts) : null;
      const date = dt ? dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0") : "";
      return new Response(JSON.stringify({ ok: true, item: { id: detailId, title: d.title || "", date, plain: html, url: host + detailId } }), { status: 200, headers });
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 200, headers });
    }
  }'''
assert old in s
s = s.replace(old, new, 1)
p.write_text(s, encoding="utf-8")

# --- local preview route detail support ---
p = pathlib.Path("tools/local_preview.py")
s = p.read_text(encoding="utf-8")
old = """        if u.path == '/api/bulletin':
            q = urllib.parse.parse_qs(u.query)
            game = 'arknights' if (q.get('game') or [''])[0] == 'arknights' else 'endfield_web'"""
new = """        if u.path == '/api/bulletin':
            q = urllib.parse.parse_qs(u.query)
            game = 'arknights' if (q.get('game') or [''])[0] == 'arknights' else 'endfield_web'
            detail_id = (q.get('id') or [''])[0]
            host0 = 'https://ak.hypergryph.com/news/' if game == 'arknights' else 'https://endfield.hypergryph.com/news/'
            if detail_id:
                try:
                    api = 'https://web-news.hypergryph.com/api/bulletin/' + urllib.parse.quote(detail_id) + '?lang=zh-cn&code=' + game
                    req = urllib.request.Request(api, headers={'User-Agent': 'Mozilla/5.0', 'Referer': host0})
                    j = json.loads(urllib.request.urlopen(req, timeout=20).read().decode('utf-8'))
                    d = (j.get('data') or {})
                    import re, datetime, html as _html
                    h = str(d.get('data') or '')
                    h = re.sub(r'<br\\s*/?>', '\\n', h, flags=re.I)
                    h = re.sub(r'</p>', '\\n', h, flags=re.I)
                    h = re.sub(r'<[^>]+>', ' ', h)
                    h = _html.unescape(h).replace('\\xa0', ' ')
                    h = re.sub(r'[ \\t]+', ' ', h).replace('\\n[ \\t]*', '\\n')
                    h = re.sub(r'\\n{3,}', '\\n\\n', h).strip()
                    ts = int(d.get('displayTime') or 0) * 1000
                    dt = datetime.datetime.fromtimestamp(ts / 1000) if ts else None
                    date = dt.strftime('%Y-%m-%d') if dt else ''
                    return self._json(200, {'ok': True, 'item': {'id': detail_id, 'title': d.get('title') or '', 'date': date, 'plain': h, 'url': host0 + detail_id}})
                except Exception as e:
                    return self._json(200, {'ok': False, 'error': '公告详情读取失败'})"""
assert old in s
s = s.replace(old, new, 1)
p.write_text(s, encoding="utf-8")
print("bulletin detail endpoints added")
