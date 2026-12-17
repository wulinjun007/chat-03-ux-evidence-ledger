/* app.js — 证据账本页面交互。计算全部在 lib/evidence-core.js */
(function () {
  'use strict';
  var E = window.EvidenceCore, BASE = window.CASES.slice();
  var LS = 'ledger03.custom.v1';
  function custom() { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } }
  function all() { return BASE.concat(custom()); }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var th = { bigLift: 0.5, minDays: 7 };
  var picked = {};
  var TIER_CN = { A: 'A 严格对照', B: 'B 公开 A/B', C: 'C 自述', D: 'D 转引' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function filtered() {
    var cat = $('#f-cat').value, tier = $('#f-tier').value, q = $('#f-q').value.trim().toLowerCase(), minC = +$('#f-comp').value;
    return all().filter(function (c) {
      var g = E.gradeCase(c, th);
      if (cat && c.cat !== cat) return false;
      if (tier && g.tier !== tier) return false;
      if (g.completeness < minC) return false;
      if (q && (c.name + c.metric + c.change).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function liftMark(c) {
    if (typeof c.maxLift !== 'number') return '';
    var v = Math.min(c.maxLift, 1.2), w = Math.round(v / 1.2 * 100);
    return '<span class="lift" title="对话中最大的单项提升 ' + Math.round(c.maxLift * 100) + '%"><i style="width:' + w + '%"></i><b>' + (c.maxLift > 1.2 ? '>120%' : Math.round(c.maxLift * 100) + '%') + '</b></span>';
  }
  function render() {
    var list = filtered(), tb = $('#ledger tbody'), counts = { A: 0, B: 0, C: 0, D: 0 };
    tb.innerHTML = list.map(function (c) {
      var g = E.gradeCase(c, th); counts[g.tier]++;
      return '<tr data-id="' + esc(c.id) + '"><td><input type="checkbox" aria-label="选中 ' + esc(c.name) + '" ' + (picked[c.id] ? 'checked' : '') + '></td><td class="mono">' + esc(c.id) + '</td><td><button class="linkish" type="button">' + esc(c.name) + '</button><div class="sub">' + esc(c.cat) + ' · ' + esc(E.CLS_CN[c.cls]) + (c.custom ? ' · 自建' : '') + '</div></td><td><span class="tier t' + g.tier + '">' + g.tier + '</span></td><td>' + g.completeness + '%</td><td>' + liftMark(c) + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="empty">没有符合条件的案例。放宽「最低完整度」或清空关键词。</td></tr>';
    $('#count').textContent = '显示 ' + list.length + ' / ' + all().length + ' 条　A ' + counts.A + ' · B ' + counts.B + ' · C ' + counts.C + ' · D ' + counts.D;
    $('#picked').textContent = '已选 ' + Object.keys(picked).length + ' 条';
  }
  function detail(id) {
    var c = all().filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var g = E.gradeCase(c, th), box = $('#detail');
    box.innerHTML = '<h4>' + esc(c.id + ' ' + c.name) + ' <span class="tier t' + g.tier + '">' + TIER_CN[g.tier] + '</span></h4><dl>' +
      E.FIELDS.map(function (f) { var v = c[f]; var miss = !v || String(v).indexOf('未公开') >= 0; return '<dt>' + E.FIELD_CN[f] + '</dt><dd' + (miss ? ' class="miss"' : '') + '>' + esc(v || '未公开') + '</dd>'; }).join('') +
      '</dl>' + (g.flags.length ? '<ul class="flags">' + g.flags.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="cite" id="cite-line">' + esc(E.citeLine(c, g)) + '</p><button type="button" id="copy-cite">复制引用句</button> <span id="copy-ok" role="status"></span>' +
      (c.custom ? ' <button type="button" id="del-custom" class="ghost">删除这条自建案例</button>' : '');
    $('#copy-cite').onclick = function () { var t = $('#cite-line').textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { $('#copy-ok').textContent = '已复制'; }, function () { $('#copy-ok').textContent = '浏览器不允许复制，请手动选中'; }); };
    var del = $('#del-custom'); if (del) del.onclick = function () { localStorage.setItem(LS, JSON.stringify(custom().filter(function (x) { return x.id !== id; }))); delete picked[id]; render(); detail('E36'); };
  }
  function download(name, text, type) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function chosen() { var ids = Object.keys(picked); var src = all(); return ids.length ? src.filter(function (c) { return picked[c.id]; }) : filtered(); }
  // A/B 复算
  function fmtPct(x, d) { return (x * 100).toFixed(d == null ? 2 : d) + '%'; }
  function runAB() {
    var v = ['ab-na', 'ab-ca', 'ab-nb', 'ab-cb'].map(function (k) { return +$('#' + k).value; });
    var r = E.abTest(v[0], v[1], v[2], v[3], 0.05), out = $('#ab-out');
    if (r.error) { out.innerHTML = '<p class="warn">' + r.error + '</p>'; return; }
    var lo = r.ci[0], hi = r.ci[1], span = Math.max(Math.abs(lo), Math.abs(hi), 0.001) * 1.25;
    var X = function (d) { return 150 + d / span * 140; };
    out.innerHTML = '<table class="mini"><tr><th>对照转化率</th><td>' + fmtPct(r.pA) + '</td><th>实验转化率</th><td>' + fmtPct(r.pB) + '</td></tr><tr><th>相对提升</th><td>' + (r.lift == null ? '—' : fmtPct(r.lift, 1)) + '</td><th>双侧 p 值</th><td>' + (r.p < 0.0001 ? '< 0.0001' : r.p.toFixed(4)) + '</td></tr><tr><th>差值 95% 区间</th><td colspan="3">' + fmtPct(lo) + ' ～ ' + fmtPct(hi) + '</td></tr><tr><th>观测效应下的功效</th><td colspan="3">' + fmtPct(r.power, 0) + '</td></tr></table>' +
      '<svg viewBox="0 0 300 54" class="forest" role="img" aria-label="差值区间图"><line x1="150" y1="6" x2="150" y2="44" stroke="#1c1c1c" stroke-dasharray="3 3"/><line x1="' + X(lo) + '" y1="25" x2="' + X(hi) + '" y2="25" stroke="#8c1c13" stroke-width="2"/><rect x="' + (X(r.pB - r.pA) - 5) + '" y="20" width="10" height="10" fill="#8c1c13"/><text x="150" y="53" font-size="9" text-anchor="middle">0（无差异）</text></svg>' +
      '<p class="verdict">' + (r.significant ? (r.power < 0.5 ? '显著，但功效不足 50%：提升幅度很可能被高估（赢家诅咒）。' : '显著，且功效足够。') : '不显著：区间跨过 0，不能说改版有效。') + '</p>';
  }
  function runN() {
    var base = +$('#n-base').value / 100, lift = +$('#n-lift').value / 100, n = E.sampleSize(base, lift, 0.05, 0.8);
    $('#n-out').textContent = n ? ('每组约 ' + n.toLocaleString('zh-CN') + ' 人（双侧 α=0.05，功效 80%），两组合计 ' + (2 * n).toLocaleString('zh-CN') + ' 人。') : '输入不合法：基线和提升后的转化率都要在 0–100% 之间。';
  }
  function init() {
    ['#f-cat', '#f-tier', '#f-q', '#f-comp'].forEach(function (s) { $(s).addEventListener('input', render); });
    $('#th-big').addEventListener('input', function () { th.bigLift = +this.value / 100; render(); });
    $('#th-days').addEventListener('input', function () { th.minDays = +this.value; render(); });
    $('#ledger').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-id]'); if (!tr) return;
      if (e.target.type === 'checkbox') { if (e.target.checked) picked[tr.dataset.id] = 1; else delete picked[tr.dataset.id]; $('#picked').textContent = '已选 ' + Object.keys(picked).length + ' 条'; return; }
      if (e.target.closest('button')) detail(tr.dataset.id);
    });
    $('#exp-csv').onclick = function () { download('evidence-ledger.csv', E.toCSV(chosen(), th), 'text/csv;charset=utf-8'); };
    $('#exp-md').onclick = function () { download('evidence-ledger.md', E.toMarkdown(chosen(), th), 'text/markdown;charset=utf-8'); };
    $('#ab-run').onclick = runAB; $('#n-run').onclick = runN;
    $$('.preset').forEach(function (b) { b.onclick = function () { var p = b.dataset.p.split(','); ['ab-na', 'ab-ca', 'ab-nb', 'ab-cb'].forEach(function (k, i) { $('#' + k).value = p[i]; }); runAB(); }; });
    $('#add-form').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, c = { id: 'U' + String(custom().length + 1).padStart(2, '0'), custom: true, src: '来源：自建，未核验' };
      ['name', 'cat', 'cls', 'problem', 'change', 'method', 'n', 'metric', 'time', 'confound'].forEach(function (k) { c[k] = f[k].value.trim() || '未公开'; });
      var ml = parseFloat(f.maxLift.value); if (!isNaN(ml)) c.maxLift = ml / 100; c.multi = f.multi.checked;
      if (c.name === '未公开' || c.metric === '未公开') { $('#add-msg').textContent = '案例名和效果指标必填。'; return; }
      var arr = custom(); while (all().some(function (x) { return x.id === c.id; })) c.id = 'U' + String(+c.id.slice(1) + 1).padStart(2, '0');
      arr.push(c); localStorage.setItem(LS, JSON.stringify(arr)); f.reset(); $('#add-msg').textContent = '已加入 ' + c.id + '，只存在这台设备的浏览器里。'; render(); detail(c.id);
    });
    render(); runAB(); runN(); detail('E36');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
