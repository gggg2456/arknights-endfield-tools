# -*- coding: utf-8 -*-
import pathlib

# ---------- Netlify bulletin.mjs ----------
p = pathlib.Path("netlify/functions/bulletin.mjs")
s = p.read_text(encoding="utf-8")
old = '''      let html = String(d.data || "");
      html = html.replace(/<br\\s*\\/?>/gi, "\\n").replace(/<\\/p>/gi, "\\n").replace(/<[^>]+>/g, " ");
      html = html.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      html = html.replace(/[ \\t]+/g, " ").replace(/\\n[ \\t]*/g, "\\n").replace(/\\n{3,}/g, "\\n\\n").trim();'''
new = '''      const rawHtml = String(d.data || "");
      const cleanText = (t) => String(t || "").replace(/<br\\s*\\/?>/gi, "\\n").replace(/<\\/p>/gi, "\\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \\t]+/g, " ").replace(/\\n[ \\t]*/g, "\\n").replace(/\\n{3,}/g, "\\n\\n").trim();
      const blocks = []; let last = 0; const re = /<img[^>]*src=["']([^"']+)["'][^>]*>/gi; let m;
      while ((m = re.exec(rawHtml))) {
        const chunk = rawHtml.slice(last, m.index); const tx = cleanText(chunk); if (tx) blocks.push({ t: "p", x: tx });
        let src = m[1].trim(); if (src.startsWith("//")) src = "https:" + src; else if (src.startsWith("/")) src = "https://web.hycdn.cn" + src;
        blocks.push({ t: "img", src }); last = re.lastIndex;
      }
      const tail = cleanText(rawHtml.slice(last)); if (tail) blocks.push({ t: "p", x: tail });
      let html = blocks.filter((b) => b.t === "p").map((b) => b.x).join("\\n\\n").trim();'''
assert old in s
s = s.replace(old, new, 1)
s = s.replace("item: { id: detailId, title: d.title || \"\", date, plain: html, url: host + detailId }", "item: { id: detailId, title: d.title || \"\", date, plain: html, blocks, url: host + detailId }", 1)
p.write_text(s, encoding="utf-8")

# ---------- local preview ----------
p = pathlib.Path("tools/local_preview.py")
s = p.read_text(encoding="utf-8")
old = """                    h = str(d.get('data') or '')
                    h = re.sub(r'<br\\s*/?>', '\\n', h, flags=re.I)
                    h = re.sub(r'</p>', '\\n', h, flags=re.I)
                    h = re.sub(r'<[^>]+>', ' ', h)
                    h = _html.unescape(h).replace('\\xa0', ' ')
                    h = re.sub(r'[ \\t]+', ' ', h).replace('\\n[ \\t]*', '\\n')
                    h = re.sub(r'\\n{3,}', '\\n\\n', h).strip()
                    ts = int(d.get('displayTime') or 0) * 1000
                    dt = datetime.datetime.fromtimestamp(ts / 1000) if ts else None
                    date = dt.strftime('%Y-%m-%d') if dt else ''
                    return self._json(200, {'ok': True, 'item': {'id': detail_id, 'title': d.get('title') or '', 'date': date, 'plain': h, 'url': host0 + detail_id}})"""
new = """                    raw_html = str(d.get('data') or '')
                    def _clean_text(t):
                        t = re.sub(r'<br\\s*/?>', '\\n', t, flags=re.I)
                        t = re.sub(r'</p>', '\\n', t, flags=re.I)
                        t = re.sub(r'<[^>]+>', ' ', t)
                        t = _html.unescape(t).replace('\\xa0', ' ')
                        t = re.sub(r'[ \\t]+', ' ', t).replace('\\n[ \\t]*', '\\n')
                        return re.sub(r'\\n{3,}', '\\n\\n', t).strip()
                    blocks = []
                    last = 0
                    for m in re.finditer(r'<img[^>]*src=["\\']([^"\\']+)["\\'][^>]*>', raw_html, flags=re.I):
                        tx = _clean_text(raw_html[last:m.start()])
                        if tx: blocks.append({'t': 'p', 'x': tx})
                        src = m.group(1).strip()
                        if src.startswith('//'): src = 'https:' + src
                        elif src.startswith('/'): src = 'https://web.hycdn.cn' + src
                        blocks.append({'t': 'img', 'src': src})
                        last = m.end()
                    tail = _clean_text(raw_html[last:])
                    if tail: blocks.append({'t': 'p', 'x': tail})
                    h = '\\n\\n'.join(b['x'] for b in blocks if b['t'] == 'p').strip()
                    ts = int(d.get('displayTime') or 0) * 1000
                    dt = datetime.datetime.fromtimestamp(ts / 1000) if ts else None
                    date = dt.strftime('%Y-%m-%d') if dt else ''
                    return self._json(200, {'ok': True, 'item': {'id': detail_id, 'title': d.get('title') or '', 'date': date, 'plain': h, 'blocks': blocks, 'url': host0 + detail_id}})"""
assert old in s
s = s.replace(old, new, 1)
p.write_text(s, encoding="utf-8")
print("image blocks added to bulletin detail")
