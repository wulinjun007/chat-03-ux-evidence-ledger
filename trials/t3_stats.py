# t3 Top3 试跑：GrowthBook gbstats + statsmodels（来源数据：用户 Grok 对话，未独立核验；分组人数为假设）
import json, importlib.metadata as m
from gbstats.models.statistics import ProportionStatistic
from gbstats.frequentist.tests import TwoSidedTTest, FrequentistConfig
from statsmodels.stats.proportion import proportions_ztest
from statsmodels.stats.power import NormalIndPower
from statsmodels.stats.proportion import proportion_effectsize
res = {"gbstats": m.version("gbstats"), "statsmodels": m.version("statsmodels"), "cases": []}
cases = [
 ("TheHOTH 极简首页（对话称约3000访客/30天，假设均分 1500/1500）", 1500, 0.0139, 1500, 0.1313),
 ("BetterWorld 移除首屏邮箱字段（对话未给样本量，假设 800/800）", 800, 0.051, 800, 0.102),
 ("Fontana Candle 改版（对话未给样本量，假设 5000/5000）", 5000, 0.0488, 5000, 0.0543),
]
for name, na, pa, nb, pb in cases:
    ca, cb = round(na*pa), round(nb*pb)
    t = TwoSidedTTest(ProportionStatistic(sum=ca, n=na), ProportionStatistic(sum=cb, n=nb), FrequentistConfig(alpha=0.05)).compute_result()
    z, p = proportions_ztest([cb, ca], [nb, na])
    es = proportion_effectsize(pb, pa)
    power = NormalIndPower().solve_power(effect_size=abs(es), nobs1=na, alpha=0.05, ratio=nb/na)
    res["cases"].append({"case": name, "conv": [ca, cb], "n": [na, nb],
        "gbstats_rel_lift": round(t.expected, 4), "gbstats_ci": [round(x,4) if x is not None else None for x in t.ci],
        "gbstats_p": t.p_value, "statsmodels_z": round(float(z),3), "statsmodels_p": float(p), "power": round(float(power),3)})
# 样本量：基线 5%，想检测相对 +10%（5.5%），双侧 0.05，功效 0.8
es = proportion_effectsize(0.055, 0.05)
res["n_per_arm_for_5pct_base_10pct_lift"] = int(NormalIndPower().solve_power(effect_size=es, alpha=0.05, power=0.8) + 1)
json.dump(res, open("t3_stats_result.json","w"), ensure_ascii=False, indent=1)
print(json.dumps(res, ensure_ascii=False)[:1500])
