# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("tools/local_preview.py")
s = p.read_text(encoding="utf-8")
old = """        if u.path == '/api/prts-archive':"""
new = """        if u.path == '/api/bulletin':
            q = urllib.parse.parse_qs(u.query)
            game = 'arknights' if (q.get('game') or [''])[0] == 'arknights' else 'endfield_web'
            host = 'https://ak.hypergryph.com/news/' if game == 'arknights' else 'https://endfield.hypergryph.com/news/'
            items = []
            for page in (1, 2):
                try:
                    api = 'https://web-news.hypergryph.com/api/bulletin?lang=zh-cn&code=' + game + '&page=' + str(page) + '&pageSize=50'
                    req = urllib.request.Request(api, headers={'User-Agent': 'Mozilla/5.0', 'Referer': host})
                    j = json.loads(urllib.request.urlopen(req, timeout=20).read().decode('utf-8'))
                    for x in (j.get('data') or {}).get('list') or []:
                        cid = str(x.get('cid') or '')
                        if not cid: continue
                        ts = int(x.get('displayTime') or 0) * 1000
                        import datetime
                        d = datetime.datetime.fromtimestamp(ts / 1000) if ts else None
                        date = d.strftime('%Y-%m-%d') if d else ''
                        items.append({'id': cid, 'title': x.get('title') or '', 'date': date, 'ts': ts, 'tab': str(x.get('tab') or ''), 'url': host + cid, 'brief': (x.get('brief') or '')[:200]})
                except Exception:
                    pass
            seen = set(); uniq = []
            for it in sorted(items, key=lambda z: z['ts'], reverse=True):
                if it['id'] in seen: continue
                seen.add(it['id']); uniq.append(it)
            return self._json(200, {'ok': len(uniq) > 0, 'items': uniq})
        if u.path == '/api/prts-archive':"""
assert old in s
s = s.replace(old, new, 1)
p.write_text(s, encoding="utf-8")
print("local bulletin route added")

p = pathlib.Path("index.html")
s = p.read_text(encoding="utf-8")
css = '''
  /* 游戏动态：垂直时间轴公告 + 全部动态 */
  .fz-news-section{min-height:0}
  .fz-news-list{position:relative;padding-left:16px;border-left:1px solid var(--line);max-height:470px}
  .fz-news-item{position:relative;display:block;border-bottom:1px solid var(--line);padding:9px 0 9px 4px}
  .fz-news-item::before{content:"";position:absolute;left:-21px;top:14px;width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px var(--panel)}
  .fz-news-item span.fz-news-date{display:block;font:10px var(--mono);color:var(--dim);margin-bottom:2px}
  .fz-news-item b{display:block;font-size:13px;line-height:1.5;color:var(--text2);font-weight:600}
  .fz-news-badge{display:inline-block;font-size:9px;font-family:var(--mono);padding:1px 5px;border-radius:3px;margin-left:6px;vertical-align:1px;border:1px solid var(--line)}
  .fz-news-badge.is-news{color:#4da3ff;border-color:rgba(77,163,255,.45)}
  .fz-news-badge.is-notice{color:#d8bf00;border-color:rgba(216,191,0,.45)}
  .fz-news-all{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line);background:transparent;color:var(--text2);border-radius:5px;padding:5px 10px;font-size:11px;cursor:pointer}
  .fz-news-all span{font-size:9px;color:var(--dim)}
  .fz-news-all:hover{border-color:var(--accent);color:var(--accent)}
  .fz-news-feature-slot .fz-ark-pv-pic{height:380px!important;aspect-ratio:auto!important}
  .home-ann-modal .modal-box{max-width:720px}
  .home-ann-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:10px}
  .home-ann-head h3{margin:0}
  .home-ann-tabs{display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap}
  .home-ann-list{display:flex;flex-direction:column;max-height:62vh;overflow:auto;border-top:1px solid var(--line)}
  .home-ann-row{display:flex;align-items:baseline;gap:8px;padding:10px 4px;border-bottom:1px solid var(--line);text-decoration:none;color:var(--text);flex-wrap:wrap}
  .home-ann-row:hover b{color:var(--accent)}
  .home-ann-date{flex:0 0 76px;font:10px var(--mono);color:var(--dim)}
  .home-ann-badge{flex:0 0 auto;font-size:9px;padding:1px 5px;border-radius:3px;border:1px solid var(--line)}
  .home-ann-badge.is-news{color:#4da3ff;border-color:rgba(77,163,255,.45)}
  .home-ann-badge.is-notice{color:#d8bf00;border-color:rgba(216,191,0,.45)}
  .home-ann-row b{flex:1;min-width:200px;font-size:13px;font-weight:600;color:var(--text2);line-height:1.5}
  @media (max-width:679px){.fz-news-feature-slot .fz-ark-pv-pic{height:220px!important}.fz-news-list{max-height:none}.home-ann-row b{min-width:0;flex-basis:100%}}
'''
if '.home-ann-modal .modal-box{' not in s:
    idx = s.rfind('</style>', 0, s.find('<body'))
    s = s[:idx] + css + '\n' + s[idx:]
p.write_text(s, encoding="utf-8")
print("timeline/modal css added")
