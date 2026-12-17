# 改版证据账本（对话 03）

线上：https://wulinjun007.github.io/chat-03-ux-evidence-ledger/

49 条公开改版 / 转化 / 注册 / 设计系统 / 无障碍案例，按 7 字段（原问题、设计改变、实验方法、样本量、效果指标、时间范围、干扰因素）结构化，A–D 分级；附 A/B 复算器、样本量计算器、CSV / Markdown 导出。

- 数据：data/cases.js（来源：用户 Grok 对话，未独立核验）
- 计算：lib/evidence-core.js（零依赖，结果与 statsmodels 对过数）
- 报告：report.md；去 AI 味记录：iterations/ROUND_LOG.md
- 测试：trials/run_local.sh（t1 端到端、t5 axe / 390px / 对外请求），trials/t3_stats.py（GrowthBook gbstats + statsmodels）

部署：只用 gh-pages 分支提供 Pages，不用 Actions。
