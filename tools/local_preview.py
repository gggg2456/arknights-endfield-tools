#!/usr/bin/env python3
"""Local preview server for D:\小游戏\endfield-comps with /api/comic proxy (review only)."""
import json, os, sys, urllib.request, urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
class H(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path.startswith('/api/skland/'):
            try:
                headers = {'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0', 'X-Session-Id': self.headers.get('X-Session-Id') or ''}
                req = urllib.request.Request('https://arknights-endfield-tools-8cqd.netlify.app' + self.path, headers=headers, method='GET')
                r = urllib.request.urlopen(req, timeout=40); data = r.read()
                self.send_response(r.status)
                self.send_header('Content-Type', r.headers.get('Content-Type', 'application/json; charset=utf-8'))
                self.send_header('Content-Length', str(len(data)))
                self.end_headers(); self.wfile.write(data)
            except Exception:
                self._json(502, {'error': '后端服务暂时不可用'})
            return
        if u.path == '/api/comic':
            q = urllib.parse.parse_qs(u.query)
            cid = ''.join(ch for ch in (q.get('id') or [''])[0] if ch.isdigit())[:8]
            ep = ''.join(ch for ch in (q.get('episode') or [''])[0] if ch.isdigit())[:8]
            pg = ''.join(ch for ch in (q.get('page') or [''])[0] if ch.isdigit())[:4]
            if not cid:
                return self._json(400, {'code': -1, 'msg': '缺少漫画 ID'})
            target = 'https://comic.hypergryph.com/api/comic/' + cid
            if ep: target += '/episode/' + ep
            if ep and pg: target += '/page?pageNum=' + pg
            try:
                req = urllib.request.Request(target, headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://comic.hypergryph.com/'})
                data = urllib.request.urlopen(req, timeout=25).read()
                self.send_response(200); self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Access-Control-Allow-Origin', '*'); self.end_headers(); self.wfile.write(data)
            except Exception as e:
                self._json(502, {'code': -1, 'msg': '官方漫画接口暂时不可用'})
            return
        if u.path == '/api/douyin-video':
            q = urllib.parse.parse_qs(u.query)
            vid = ''.join(ch for ch in (q.get('vid') or [''])[0] if ch.isalnum() or ch in '_-')[:80]
            if not vid:
                return self._json(400, {'ok': False, 'error': 'missing vid'})
            try:
                target = 'https://www.iesdouyin.com/aweme/v1/play/?video_id=' + urllib.parse.quote(vid) + '&ratio=540p'
                req = urllib.request.Request(target, headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.douyin.com/'})
                r = urllib.request.urlopen(req, timeout=40)
                data = r.read()
                self.send_response(200)
                self.send_header('Content-Type', r.headers.get('Content-Type', 'video/mp4'))
                self.send_header('Content-Length', str(len(data)))
                self.send_header('Cache-Control', 'public, max-age=86400')
                self.send_header('Accept-Ranges', 'bytes')
                self.end_headers()
                self.wfile.write(data)
            except Exception:
                self._json(502, {'ok': False, 'error': 'video proxy failed'})
            return
        if u.path == '/api/bulletin':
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
                    raw_html = str(d.get('data') or '')
                    def _clean_text(t):
                        t = re.sub(r'<br\s*/?>', '\n', t, flags=re.I)
                        t = re.sub(r'</p>', '\n', t, flags=re.I)
                        t = re.sub(r'<[^>]+>', ' ', t)
                        t = _html.unescape(t).replace('\xa0', ' ')
                        t = re.sub(r'[ \t]+', ' ', t).replace('\n[ \t]*', '\n')
                        return re.sub(r'\n{3,}', '\n\n', t).strip()
                    blocks = []
                    last = 0
                    for m in re.finditer(r'<img[^>]*src=["\']([^"\']+)["\'][^>]*>', raw_html, flags=re.I):
                        tx = _clean_text(raw_html[last:m.start()])
                        if tx: blocks.append({'t': 'p', 'x': tx})
                        src = m.group(1).strip()
                        if src.startswith('//'): src = 'https:' + src
                        elif src.startswith('/'): src = 'https://web.hycdn.cn' + src
                        blocks.append({'t': 'img', 'src': src})
                        last = m.end()
                    tail = _clean_text(raw_html[last:])
                    if tail: blocks.append({'t': 'p', 'x': tail})
                    h = '\n\n'.join(b['x'] for b in blocks if b['t'] == 'p').strip()
                    ts = int(d.get('displayTime') or 0) * 1000
                    dt = datetime.datetime.fromtimestamp(ts / 1000) if ts else None
                    date = dt.strftime('%Y-%m-%d') if dt else ''
                    return self._json(200, {'ok': True, 'item': {'id': detail_id, 'title': d.get('title') or '', 'date': date, 'plain': h, 'blocks': blocks, 'url': host0 + detail_id}})
                except Exception as e:
                    return self._json(200, {'ok': False, 'error': '公告详情读取失败'})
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
        if u.path == '/api/prts-archive':
            q = urllib.parse.parse_qs(u.query)
            nm = (q.get('name') or [''])[0]
            if not nm:
                return self._json(400, {'ok': False, 'error': 'missing name'})
            cache_dir = os.path.join(ROOT, 'reference', 'prts-cache')
            os.makedirs(cache_dir, exist_ok=True)
            cache_file = os.path.join(cache_dir, ''.join(ch for ch in nm if ch not in '\\/:*?"<>|') + '.json')
            if os.path.exists(cache_file):
                try:
                    with open(cache_file, 'rb') as fh:
                        return self._json(200, json.loads(fh.read().decode('utf-8')))
                except Exception:
                    pass
            try:
                target = 'https://arknights-endfield-tools-8cqd.netlify.app/api/prts-archive?name=' + urllib.parse.quote(nm)
                req = urllib.request.Request(target, headers={'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'})
                text = urllib.request.urlopen(req, timeout=30).read()
                if not isinstance(text, str): text = text.decode('utf-8')
                j = json.loads(text)
                if j.get('ok'):
                    try:
                        with open(cache_file, 'wb') as fh:
                            fh.write(json.dumps(j, ensure_ascii=False).encode('utf-8'))
                    except Exception:
                        pass
                return self._json(200, j)
            except Exception as e:
                return self._json(200, {'ok': False, 'error': 'PRTS 未返回'})
        return super().do_GET()
    def do_POST(self):
        return self._proxy_post()
    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Accept, X-Session-Id')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        self.end_headers()
    def _proxy_post(self):
        u = urllib.parse.urlparse(self.path)
        if not (u.path.startswith('/api/auth/') or u.path.startswith('/api/skland/')):
            return self._json(404, {'error': '接口不存在'})
        ln = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(ln) if ln else b''
        hosts = ['https://arknights-endfield-tools-8cqd.netlify.app', 'https://arknights-endfield-tools-gb7r.netlify.app']
        allow_fallback = (u.path.startswith('/api/skland/') or any(u.path.endswith(x) for x in ('/login', '/me', '/profile', '/reset/request', '/reset/verify', '/logout')))
        last_err = None
        for idx, base in enumerate(hosts):
            try:
                headers = {'Content-Type': self.headers.get('Content-Type') or 'text/plain', 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0'}
                sid = self.headers.get('X-Session-Id')
                if sid: headers['X-Session-Id'] = sid
                req = urllib.request.Request(base + self.path, data=body, headers=headers, method='POST')
                r = urllib.request.urlopen(req, timeout=40)
                data = r.read()
                self.send_response(r.status)
                self.send_header('Content-Type', r.headers.get('Content-Type', 'application/json; charset=utf-8'))
                self.send_header('Content-Length', str(len(data)))
                self.send_header('Cache-Control', 'no-store')
                self.end_headers(); self.wfile.write(data)
                return
            except urllib.error.HTTPError as e:
                data = e.read()
                last_err = (e.code, e.headers.get('Content-Type', 'application/json; charset=utf-8'), data)
                # 账号不存在/未登录等错误时尝试旧站点，保留老用户账号
                if allow_fallback and idx == 0 and e.code in (400, 401, 404):
                    continue
                self.send_response(e.code)
                self.send_header('Content-Type', last_err[1])
                self.send_header('Content-Length', str(len(data)))
                self.end_headers(); self.wfile.write(data)
                return
            except Exception:
                last_err = (502, 'application/json; charset=utf-8', b'{"error":"\u540e\u7aef\u670d\u52a1\u6682\u65f6\u4e0d\u53ef\u7528"}')
                if allow_fallback and idx == 0:
                    continue
                self._json(502, {'error': '后端服务暂时不可用'})
                return
        if last_err:
            self.send_response(last_err[0])
            self.send_header('Content-Type', last_err[1])
            self.send_header('Content-Length', str(len(last_err[2])))
            self.end_headers(); self.wfile.write(last_err[2])
        else:
            self._json(502, {'error': '后端服务暂时不可用'})
    def _json(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Access-Control-Allow-Origin', '*'); self.end_headers(); self.wfile.write(b)
if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8770
    ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
