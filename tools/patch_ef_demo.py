# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

old = '    var sg = ((window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.endfield && window.__OPERATOR_DEMOS__.endfield[op] && window.__OPERATOR_DEMOS__.endfield[op].skillGifs) || [])[Number(idx)] || "";'
new = ('    var _demo = (window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.endfield && window.__OPERATOR_DEMOS__.endfield[op]) || {};\n'
       '    var sgList = (((_demo.skillByType || {})[sk.type]) || []).slice(0, 2);')
assert old in s, "modal sg anchor missing"
s = s.replace(old, new, 1)

old2 = """      (sg ? '<div class="skill-demo-gif"><b>官方技能演示动图（取自官方演示视频）</b><img src="' + esc(sg) + '" alt="' + esc(sk.name) + ' 技能演示动图" loading="lazy"></div>' : '<p class="ark-note skill-demo-empty">暂无官方技能演示动图</p>') +"""
new2 = """      (sgList.length ? '<div class="skill-demo-gif"><b>官方「' + esc(sk.type || "技能") + '」演示动图</b>' + sgList.map(function (g, gi) { return '<figure class="skill-demo-fig"><img src="' + esc(g) + '" alt="' + esc(sk.name) + ' 官方演示" loading="lazy" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)"><figcaption>官方「' + esc(sk.type || "技能") + '」演示 ' + (gi + 1) + '/' + sgList.length + ' · 点击放大</figcaption></figure>'; }).join("") + '</div>' : '<p class="ark-note skill-demo-empty">暂无与该技能类型对应的官方演示动图</p>') +"""
assert old2 in s, "modal gif anchor missing"
s = s.replace(old2, new2, 1)

old3 = "        operatorDemoHTML(\"endfield\", n) +"
if old3 in s:
    s = s.replace(old3, "", 1)

old5 = """'<div class="ef-skill-grid">' + skills + '</div></article>'"""
new5 = """'<div class="ef-skill-grid">' + skills + '</div>' + efOpShowcase(n) + '</article>'"""
assert old5 in s, "ef card anchor missing"
s = s.replace(old5, new5, 1)

helper = '''  function efOpShowcase(op) {
    var d = (window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.endfield && window.__OPERATOR_DEMOS__.endfield[op]) || {};
    var list = (d.showcase || []).filter(function (x) { return !!x; });
    if (!list.length) return '';
    return '<div class="op-skill-gifs"><div class="op-skill-gifs-head"><b>官方角色演示</b><span>共 ' + list.length + ' 段 · 取自官方演示视频</span></div><div class="op-skill-gifs-row is-landscape">' + list.map(function (g, i) {
      return '<figure class="skill-demo-fig is-landscape"><img loading="lazy" src="' + esc(g) + '" alt="' + esc(op) + ' 官方演示 ' + (i + 1) + '" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)"><figcaption>演示 ' + (i + 1) + '/' + list.length + '</figcaption></figure>';
    }).join('') + '</div></div>';
  }
'''
marker = "  function openEfSkillModal("
i = s.index(marker)
s = s[:i] + helper + s[i:]

p.write_text(s, encoding="utf-8")
print("patched app.js")
