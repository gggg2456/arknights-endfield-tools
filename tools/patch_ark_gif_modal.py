# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("arknights.js")
s = p.read_text(encoding="utf-8")

# 1) mapping: skill N of M -> last M gifs in official order
old = """  function arkSkillGifsFor(opName, skillIdx, skillCount) {
    var d = window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.arknights && window.__OPERATOR_DEMOS__.arknights[opName];
    var gifs = (d && d.skillGifs) || [];
    gifs = gifs.filter(function (g) { return !!g; });
    if (!gifs.length) return [];
    var n = Math.max(1, Number(skillCount) || 1);
    if (gifs.length <= n) return gifs[skillIdx] ? [gifs[skillIdx]] : [];
    var base = Math.floor(gifs.length / n), extra = gifs.length % n;
    var start = 0;
    for (var i = 0; i < skillIdx; i++) start += base + (i < extra ? 1 : 0);
    var take = base + (skillIdx < extra ? 1 : 0);
    return gifs.slice(start, start + Math.max(1, take));
  }"""
new = """  function arkSkillGifsFor(opName, skillIdx, skillCount) {
    var d = window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.arknights && window.__OPERATOR_DEMOS__.arknights[opName];
    var gifs = ((d && d.skillGifs) || []).filter(function (g) { return !!g; });
    if (!gifs.length) return [];
    var n = Math.max(1, Number(skillCount) || 1);
    // 官方公告顺序：前若干张为立绘/天赋展示，最后 n 张才是技能演示
    var skills = gifs.length >= n ? gifs.slice(gifs.length - n) : gifs;
    var g = skills[Number(skillIdx) === undefined ? 0 : Number(skillIdx)];
    return g ? [g] : [];
  }"""
assert old in s, "arkSkillGifsFor anchor missing"
s = s.replace(old, new, 1)

# 2) restore GIF rendering inside skill modal
anchor = """      '<p class="ark-note">技能说明与图标来自 PRTS / ArknightsGameResource。</p></div>';"""
newblock = """      (sgList.length ? '<div class="skill-demo-gif"><b>官方技能演示动图</b>' + sgList.map(function (g, gi) { return '<figure class="skill-demo-fig"><img src="' + esc(g) + '" alt="' + esc(sk.name) + ' 技能演示动图" loading="lazy" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)"><figcaption>官方演示 · 点击放大</figcaption></figure>'; }).join("") + '</div>' : '<p class="ark-note skill-demo-empty">暂无官方技能演示动图</p>') +
      '<p class="ark-note">技能说明与图标来自 PRTS / ArknightsGameResource。</p></div>';"""
assert anchor in s, "modal tail anchor missing"
s = s.replace(anchor, newblock, 1)

# 3) add sgList computation back before innerHTML
anchor2 = """    var spTxt = sk.sp ? (sk.sp.spCost != null ? "消耗 " + sk.sp.spCost + " SP" : "")"""
assert anchor2 in s, "spTxt anchor missing"
s = s.replace(anchor2, """    var sgList = arkSkillGifsFor(opName, Number(idx), (x.skills || []).length);\n""" + anchor2, 1)

# 4) drop the operator-card gallery (user wants GIFs only in the skill modal)
old4 = """'</button></div>' + sks + arkOpDemoGallery(x.name) + '</article>';"""
if old4 in s:
    s = s.replace(old4, """'</button></div>' + sks + '</article>';""", 1)

p.write_text(s, encoding="utf-8")
print("arknights.js patched: modal-only GIFs with last-N mapping")
