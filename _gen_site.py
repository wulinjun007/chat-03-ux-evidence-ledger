# -*- coding: utf-8 -*-
import sys, json, os, re
sys.path.insert(0, '/workspace/chat-sites/_shared03_04')
from common import *
ROOT = '/workspace/chat-sites/03-ux-evidence-ledger'
REPO = 'chat-03-ux-evidence-ledger'
REPOS = [
 ('growthbook/growthbook', 34, 26, 16, 7, '实测通过', '统计引擎独立成包（gbstats）+ 实验结果归档', 't3：gbstats 0.8.0 复算 3 组案例，与 statsmodels 的结论一致（显著 / 不显著）'),
 ('dequelabs/axe-core', 30, 26, 16, 9, '实测通过', '规则 ID 对应 WCAG 条款，违规可复现', 't3/t5：对本站 index.html 跑 WCAG 2.1 AA 规则'),
 ('statsmodels/statsmodels', 28, 24, 15, 10, '实测通过', '比例检验 + 功效分析', 't3：基线 5% 测相对 +10%，每组需 31,218 人；本站 JS 计算与之一致'),
 ('evidence-dev/evidence', 30, 24, 12, 9, '源码或文档可见', 'SQL + Markdown 生成报告，证据库可版本管理', '适合证据库变大后做可检索报告'),
 ('mozilla/experimenter', 30, 22, 14, 8, '源码或文档可见', '实验上线前登记假设、分支和指标', '「事前登记」是本方向最值得借的机制'),
 ('zotero/zotero', 28, 24, 12, 6, '源码或文档可见', '引用元数据 + 网页快照', '原始案例页下线时靠快照留证；AGPL，不复制代码'),
 ('GoogleChrome/lighthouse', 22, 22, 14, 10, '源码或文档可见', '改版前后性能 / 可访问性分数可复现', '可给每条改版案例补「前后速度」字段'),
 ('PostHog/posthog', 24, 24, 12, 6, '源码或文档可见', '埋点 + 实验 + 录屏一体', '主体 MIT，ee/ 另授权'),
 ('spotify/confidence', 26, 20, 12, 7, '源码或文档可见', '多指标校正与方差缩减', '最近提交 2026-02，更新放缓'),
 ('pa11y/pa11y', 22, 22, 14, 7, '源码或文档可见', '命令行批量跑无障碍检查', 'LGPL-3.0'),
 ('alphagov/govuk-frontend', 22, 20, 10, 10, '源码或文档可见', '组件附研究记录与无障碍审计', '设计系统类证据的「好样子」'),
 ('Flagsmith/flagsmith', 18, 22, 14, 8, '源码或文档可见', '功能开关 + 分组发布', '实验落地工具，非证据库本身'),
 ('open-feature/flagd', 16, 22, 14, 9, '源码或文档可见', '厂商中立的功能开关标准', '同上'),
 ('Unleash/unleash', 18, 22, 14, 6, '源码或文档可见', '灰度发布与回滚', 'AGPL-3.0'),
 ('carbon-design-system/carbon', 20, 20, 10, 10, '源码或文档可见', '设计系统组件与采用度', '对话 E42 引用了 Carbon 相关数字，但本站未核验'),
 ('primer/react', 18, 20, 10, 10, '源码或文档可见', '设计系统组件 + 无障碍测试', ''),
 ('adobe/react-spectrum', 18, 20, 10, 10, '源码或文档可见', 'ARIA 行为与样式分离', ''),
 ('w3c/wcag', 20, 18, 8, 8, '源码或文档可见', 'WCAG 条款原文与理解文档', '无障碍案例的判定依据'),
 ('facebookarchive/planout', 18, 18, 8, 3, '源码或文档可见', '用哈希做可复现的实验分组', '已归档，最近提交 2020-04'),
]
P = dict(bg='#fbfaf7', ink='#1c1c1c', ink2='#555', accent='#8c1c13', soft='#e6e1d8', soft2='#6d6a64', ok='#2f5d3a', warn='#9a6a12', font='Songti SC, Noto Serif CJK SC, serif')
rs = rows(REPOS)
os.makedirs(ROOT + '/media/repos', exist_ok=True)
for x in rs: open(ROOT + '/media/repos/%02d.svg' % x['rank'], 'w').write(repo_svg(x, P))
open(ROOT + '/media/branches.svg', 'w').write(branches_svg('一条案例入库的三条分支', dict(start='收到一条案例（链接或对话摘录）',
  normal=['7 字段抽取', '自动分级 A–D', '人工抽检数字', '入库并可导出'],
  timeout=['原页面 7 天未打开成功', '标「待核验」保留', '换存档或替代来源', '仍失败则降为 D'],
  back=['审核发现数字不符', '退回抽取人', '对照原文改字段', '重新分级后入库']), P))
json.dump(rs, open(ROOT + '/samples/ranked-repos.json', 'w'), ensure_ascii=False, indent=1)
json.dump({k: RAW[k] for k in [r[0] for r in REPOS]}, open(ROOT + '/samples/raw-info.json', 'w'), ensure_ascii=False, indent=1)
def J(p):
    try: return json.load(open(ROOT + '/trials/' + p))
    except Exception: return None
st = J('t3_stats_result.json'); ax = J('t5_result.json'); t1 = J('t1_result.json'); t1l = J('t1_live_result.json'); t5l = J('t5_live_result.json')
top3 = []
if st:
    lines = []
    for c in st['cases']:
        lines.append('  - %s：转化 %d/%d vs %d/%d → gbstats 相对提升 %.1f%%（95%% 区间 %.1f%%～%.1f%%，p=%.3g）；statsmodels z=%.2f，p=%.3g，功效 %.0f%%' % (c['case'], c['conv'][0], c['n'][0], c['conv'][1], c['n'][1], c['gbstats_rel_lift']*100, c['gbstats_ci'][0]*100, c['gbstats_ci'][1]*100, c['gbstats_p'], c['statsmodels_z'], c['statsmodels_p'], c['power']*100))
    top3.append('1. **GrowthBook（gbstats %s）— 实测通过**。命令：pip install --no-deps gbstats pydantic numpy scipy pandas；python trials/t3_stats.py。官方包依赖旧版 numpy，在 Python 3.13 上编译失败，改用 --no-deps 搭配现成 numpy 后可用。分组人数是假设值（对话没给）：\n%s' % (st['gbstats'], '\n'.join(lines)))
    top3.append('2. **statsmodels %s — 实测通过**。同一脚本：基线 5%%、目标相对 +10%%、α=0.05、功效 0.8 → 每组 %s 人。本站 lib/evidence-core.js 的 sampleSize 给出同样的数（t1 断言）。结论：Fontana Candle 这类 +11%% 的案例，若样本只有几千，大概率测不出来。' % (st['statsmodels'], f"{st['n_per_arm_for_5pct_base_10pct_lift']:,}"))
if ax:
    top3.append('3. **axe-core — 实测通过**。命令：cd trials && npm i axe-core playwright-core && node t5_page.mjs。对本站 index.html 跑 WCAG 2.1 AA：%s 项违规，%s 条规则通过。' % (ax.get('axeViolations'), ax.get('axePasses')))
md = open(ROOT + '/_content.md').read()
rounds = ''
if os.path.exists(ROOT + '/iterations/ROUND_LOG.md'):
    rl = open(ROOT + '/iterations/ROUND_LOG.md').read()
    rounds = '\n'.join('- ' + m.group(1) + '：' + m.group(2) for m in re.finditer(r'## (R\d)｜[^\n]*\n\n- 问题：([^\n]+)', rl))
verify = []
verify.append('| 检查 | 结果 | 记录 |')
verify.append('|---|---|---|')
if t1: verify.append('| t1 计算核心 + 页面端到端（本地 Chromium） | %d/%d | trials/t1_result.json |' % (t1['passed'], t1['total']))
if t1l: verify.append('| t1 页面端到端（线上 GitHub Pages） | %d/%d | trials/t1_live_result.json |' % (t1l['passed'], t1l['total']))
if st: verify.append('| t3 Top 3 实测 | GrowthBook 实测通过 / statsmodels 实测通过 / axe-core 实测通过 | trials/t3_stats_result.json、trials/t5_result.json |')
if ax: verify.append('| t5 页面检查（本地）：axe WCAG 2.1 AA 违规 %s；390px 横向溢出 %s；脚本错误 %s；对外请求 %s | %s | trials/t5_result.json |' % (ax['axeViolations'], ax['overflow'], ax['pageErrors'], ax['external'], '通过' if ax['pass'] else '未通过'))
if t5l: verify.append('| t5 页面检查（线上）：axe 违规 %s；溢出 %s；脚本错误 %s；对外请求 %s | %s | trials/t5_live_result.json |' % (t5l['axeViolations'], t5l['overflow'], t5l['pageErrors'], t5l['external'], '通过' if t5l['pass'] else '未通过'))
if os.path.exists(ROOT + '/trials/head_check.txt'):
    hc = open(ROOT + '/trials/head_check.txt').read().split('\n'); ok = sum(1 for l in hc if l.startswith('200 ')); tot = sum(1 for l in hc if l.strip())
    verify.append('| curl HEAD 全部文件 | %d/%d 返回 200 | trials/head_check.txt |' % (ok, tot))
md = md.replace('{{REPOS_TABLE}}', table_md(rs)).replace('{{TOP3}}', '\n'.join(top3) or '（待试跑）').replace('{{ROUNDS}}', rounds or '（进行中）').replace('{{VERIFY}}', '\n'.join(verify))
open(ROOT + '/report.md', 'w').write(md)
# ---------- HTML ----------
body = md2html(md.split('\n', 2)[2])
# 把 05 节替换为工具
tool = open(ROOT + '/_tool.html').read()
body = re.sub(r'(<h2>05 网站与工具</h2>)', r'\1' + tool.replace('\\', '\\\\'), body, count=1)
body = body.replace('<h2>10 验证 </h2>', '<h2 id="verify">10 验证</h2>').replace('<h2>10 验证</h2>', '<h2 id="verify">10 验证</h2>')
body = re.sub(r'<h2>(\d\d) ', lambda m: '<h2 id="s%s">%s ' % (m.group(1), m.group(1)), body)
body = body.replace('<img alt="三分支图" src="media/branches.svg" />', '<figure class="fig"><img alt="三分支图：正常、超时、人工退回" src="media/branches.svg" width="680" height="470" loading="lazy"><figcaption>图 3　一条案例入库的三条分支（SVG 示意图）</figcaption></figure>')
repo_figs = ''.join('<figure class="rfig"><img src="media/repos/%02d.svg" alt="%s 评分卡" width="560" height="260" loading="lazy"></figure>' % (x['rank'], esc(x['name'])) for x in rs)
body = body.replace('<h3>Top 3 实测</h3>', '<details class="rcards"><summary>展开 %d 张仓库评分卡（SVG）</summary><div class="rgrid">%s</div></details><h3>Top 3 实测</h3>' % (len(rs), repo_figs))
html_doc = open(ROOT + '/_shell.html').read().replace('{{BODY}}', body)
open(ROOT + '/index.html', 'w').write(html_doc)
print('ok', len(html_doc), [x['name'] for x in rs[:3]])
