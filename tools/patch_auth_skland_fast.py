# -*- coding: utf-8 -*-
import pathlib

# ---------- index: same-origin for Netlify and localhost ----------
p = pathlib.Path("index.html")
s = p.read_text(encoding="utf-8")
old = '''window.__SKLAND_PROXY_BASE__ = (function(){ var h = location.hostname || ""; if (/\\.netlify\\.app$/i.test(h)) return ""; return "https://arknights-endfield-tools-gb7r.netlify.app"; })();'''
new = '''window.__SKLAND_PROXY_BASE__ = (function(){ var h = location.hostname || ""; if (/\\.netlify\\.app$/i.test(h) || /^(127\\.0\\.0\\.1|localhost|::1)$/i.test(h)) return ""; return "https://arknights-endfield-tools-gb7r.netlify.app"; })();'''
assert old in s
s = s.replace(old, new, 1)
p.write_text(s, encoding="utf-8")
print("proxy base same-origin for localhost/netlify")

# ---------- app: configured + warmup ----------
p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")
old = '''  function sklandConfigured() { return !!sklandProxyBase(); }'''
new = '''  function sklandConfigured() { var h = location.hostname || ""; return !!sklandProxyBase() || /\\.netlify\\.app$/i.test(h) || /^(127\\.0\\.0\\.1|localhost|::1)$/i.test(h); }'''
assert old in s
s = s.replace(old, new, 1)

# warm up auth + skland functions after boot
old_boot = '''  setTimeout(function () { try { bootHomeAnnouncements(); } catch (e) {} }, 900);'''
new_boot = '''  setTimeout(function () {
    try {
      if (typeof sklandConfigured === "function" && sklandConfigured()) {
        var _authBase = sklandProxyBase();
        fetch(_authBase + "/api/auth/me", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}", cache: "no-store" }).catch(function () {});
        fetch(sklandApiBase() + "/health", { cache: "no-store" }).catch(function () {});
      }
    } catch (e) {}
  }, 1200);
  setTimeout(function () { try { bootHomeAnnouncements(); } catch (e) {} }, 900);'''
assert old_boot in s
s = s.replace(old_boot, new_boot, 1)
p.write_text(s, encoding="utf-8")
print("sklandConfigured + warmup patched")

# ---------- local preview: same-origin proxy for auth/skland ----------
p = pathlib.Path("tools/local_preview.py")
s = p.read_text(encoding="utf-8")
old = '''    def _json(self, code, obj):'''
new = '''    def do_POST(self):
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
        try:
            ln = int(self.headers.get('Content-Length') or 0)
            body = self.rfile.read(ln) if ln else b''
            base = 'https://arknights-endfield-tools-8cqd.netlify.app'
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
            self.end_headers()
            self.wfile.write(data)
        except urllib.error.HTTPError as e:
            data = e.read()
            self.send_response(e.code)
            self.send_header('Content-Type', e.headers.get('Content-Type', 'application/json; charset=utf-8'))
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except Exception:
            return self._json(502, {'error': '后端服务暂时不可用'})
    def _json(self, code, obj):'''
assert old in s
s = s.replace(old, new, 1)
# need urllib.error import
if 'import urllib.request, urllib.parse' in s and 'urllib.error' not in s.split('\n')[2]:
    s = s.replace('import json, os, sys, urllib.request, urllib.parse', 'import json, os, sys, urllib.request, urllib.parse, urllib.error', 1)
p.write_text(s, encoding="utf-8")
print("local auth/skland proxy added")
