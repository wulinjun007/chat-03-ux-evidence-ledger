/* evidence-core.js — 改版证据账本核心计算（零依赖，浏览器与 Node 通用）
 * 所有阈值均为「建议值」，可在页面上改。 */
(function (root) {
  'use strict';
  // 标准正态 CDF（Abramowitz-Stegun 7.1.26，误差 < 1.5e-7）
  function phi(x) {
    var s = x < 0 ? -1 : 1; x = Math.abs(x) / Math.SQRT2;
    var t = 1 / (1 + 0.3275911 * x);
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return 0.5 * (1 + s * y);
  }
  // 反函数（Acklam 近似）
  function phiInv(p) {
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    var b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    var c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    var d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    var q, r;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  /** 两组比例检验：nA,cA 对照；nB,cB 实验。返回相对提升、z、双侧 p、差值 95% CI、观测效应下的功效 */
  function abTest(nA, cA, nB, cB, alpha) {
    alpha = alpha || 0.05;
    if (!(nA > 0 && nB > 0) || cA < 0 || cB < 0 || cA > nA || cB > nB) return { error: '人数或转化数不合法' };
    var pA = cA / nA, pB = cB / nB, pool = (cA + cB) / (nA + nB);
    var se0 = Math.sqrt(pool * (1 - pool) * (1 / nA + 1 / nB));
    var z = se0 > 0 ? (pB - pA) / se0 : 0;
    var p = 2 * (1 - phi(Math.abs(z)));
    var se = Math.sqrt(pA * (1 - pA) / nA + pB * (1 - pB) / nB);
    var zc = phiInv(1 - alpha / 2);
    var h = 2 * Math.asin(Math.sqrt(pB)) - 2 * Math.asin(Math.sqrt(pA)); // Cohen's h，与 statsmodels 一致
    var power = 1 - phi(zc - Math.abs(h) * Math.sqrt(nA * nB / (nA + nB))) + phi(-zc - Math.abs(h) * Math.sqrt(nA * nB / (nA + nB)));
    return { pA: pA, pB: pB, lift: pA > 0 ? (pB - pA) / pA : null, z: z, p: p,
      ci: [pB - pA - zc * se, pB - pA + zc * se], power: power, significant: p < alpha };
  }
  /** 每组所需样本量：基线 base，目标相对提升 lift，双侧 alpha，功效 power（Cohen's h 近似，与 statsmodels NormalIndPower 一致） */
  function sampleSize(base, lift, alpha, power) {
    alpha = alpha || 0.05; power = power || 0.8;
    var p2 = base * (1 + lift); if (!(base > 0 && base < 1 && p2 > 0 && p2 < 1)) return null;
    var h = Math.abs(2 * Math.asin(Math.sqrt(p2)) - 2 * Math.asin(Math.sqrt(base)));
    var n = 2 * Math.pow((phiInv(1 - alpha / 2) + phiInv(power)) / h, 2); // 两组差值方差 = 2/n
    return Math.ceil(n);
  }
  var FIELDS = ['problem', 'change', 'method', 'n', 'metric', 'time', 'confound'];
  var FIELD_CN = { problem: '原问题', change: '设计改变', method: '实验方法', n: '样本量', metric: '效果指标', time: '时间范围', confound: '干扰因素' };
  function known(v) { return v != null && String(v).trim() !== '' && String(v).indexOf('未公开') < 0; }
  /** 证据分级：A 严格对照 / B 厂商或代理发布的 A/B / C 企业自述前后对比 / D 汇总转引 */
  function gradeCase(c, th) {
    th = th || { bigLift: 0.5, minDays: 7 };
    var filled = FIELDS.filter(function (f) { return known(c[f]); });
    var missing = FIELDS.filter(function (f) { return !known(c[f]); }).map(function (f) { return FIELD_CN[f]; });
    var flags = [];
    var tier = c.cls === 'RCT' ? 'A' : c.cls === 'AB' ? 'B' : c.cls === 'SELF' ? 'C' : 'D';
    var order = 'ABCD';
    function down(reason) { flags.push(reason); var i = order.indexOf(tier); if (i < 3) tier = order[i + 1]; }
    if (!known(c.n) && (tier === 'A' || tier === 'B')) down('没有公开样本量，降一档');
    if (typeof c.maxLift === 'number' && c.maxLift >= th.bigLift) flags.push('提升 ≥' + Math.round(th.bigLift * 100) + '%：多出现在高摩擦起点，换到成熟产品要打折（推断）');
    if (typeof c.days === 'number' && c.days < th.minDays) down('测试不足 ' + th.minDays + ' 天，可能没覆盖完整周周期');
    if (c.multi) flags.push('同期有多项改动或多测试累计，单项归因不成立');
    if (c.tradeoff) flags.push('有指标此消彼长：' + c.tradeoff);
    var score = Math.round(filled.length / FIELDS.length * 100);
    return { tier: tier, completeness: score, missing: missing, flags: flags };
  }
  var CLS_CN = { RCT: '严格对照', AB: '厂商/代理发布的 A/B', SELF: '企业自述', AGG: '汇总转引' };
  /** 给咨询材料用的一句话引用 */
  function citeLine(c, g) {
    var bits = [c.name + '：' + c.metric];
    if (known(c.n)) bits.push('样本 ' + c.n);
    if (known(c.time)) bits.push(c.time);
    return bits.join('，') + '。来源类型：' + CLS_CN[c.cls] + '（' + (c.src || '来源：用户 Grok 对话，未独立核验') + '）；证据等级 ' + g.tier + '，字段完整度 ' + g.completeness + '%。';
  }
  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(cases, th) {
    var head = ['编号', '案例', '类别', '来源类型', '原问题', '设计改变', '实验方法', '样本量', '效果指标', '时间范围', '干扰因素', '证据等级', '完整度', '缺失字段', '提示'];
    var rows = cases.map(function (c) { var g = gradeCase(c, th); return [c.id, c.name, c.cat, CLS_CN[c.cls], c.problem, c.change, c.method, c.n, c.metric, c.time, c.confound, g.tier, g.completeness + '%', g.missing.join('；'), g.flags.join('；')].map(csvCell).join(','); });
    return '\ufeff' + head.join(',') + '\n' + rows.join('\n') + '\n';
  }
  function toMarkdown(cases, th) {
    var out = ['# 证据摘录（' + cases.length + ' 条）', '', '> 数据来自用户 Grok 对话的整理，未逐条打开原始页面核验。引用前请附原始链接。', ''];
    cases.forEach(function (c) { var g = gradeCase(c, th); out.push('- **' + c.id + ' ' + c.name + '**（' + g.tier + ' 级）— ' + citeLine(c, g)); if (g.flags.length) out.push('  - 注意：' + g.flags.join('；')); });
    return out.join('\n') + '\n';
  }
  var api = { phi: phi, phiInv: phiInv, abTest: abTest, sampleSize: sampleSize, gradeCase: gradeCase, citeLine: citeLine, toCSV: toCSV, toMarkdown: toMarkdown, FIELDS: FIELDS, FIELD_CN: FIELD_CN, CLS_CN: CLS_CN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EvidenceCore = api;
})(this);
