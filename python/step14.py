"""第 14 步。单腔供气异常的报警、交叉排查、模拟修复与重复验证。"""
import argparse
from dataclasses import dataclass
from random import Random
from statistics import mean

from detector import cusum
from gas_loop import P_SET, STEP_TIME, run
from gas_report import plot
from report import folder, table
from step8 import Channel, K, replay, when
from step9 import add_noise
from step11 import FLOW, H, NOISE

FLOW_K = 0.30
WINDOW = 60
REF_SIGMA = 0.25  # 教学假设，独立参考流量计的测量噪声，单位 sccm
FLOW_TOL, VALVE_TOL, P_TOL = 1.0, 5.0, 0.10
SHORTAGE = "供气路径少供"
READOUT = "流量反馈偏低"
STUCK = "阀位跟踪异常"
NORMAL = "正常"
REVIEW = "待复核"


@dataclass(frozen=True)
class Evidence:
    measured: float
    reference: float
    pressure: float
    command: float
    opening: float


@dataclass
class Cycle:
    name: str
    seed: int
    readings: list
    reference: list
    flow: Channel
    valve: Channel
    avg: Evidence


def simulate(name, seed, delivery=1.0, mode="apc", bias=0.0):
    """每次都从同一个初始状态重跑完整周期，噪声不会进入控制器。"""
    clean = run(FLOW, delivery, mode)
    rows = add_noise(clean, seed, NOISE)
    # 反馈偏差只改变传感器显示。供气不足则改变流量、压力和控制器动作。
    if bias:
        rows = [r._replace(flow_sccm=r.flow_sccm + bias) if r.time_s > STEP_TIME else r
                for r in rows]
    rng = Random(1000000 + seed)
    ref = [r.flow_sccm + rng.gauss(0, REF_SIGMA) for r in clean]
    f, v = replay(rows, H)
    first, history = cusum(f.scaled, FLOW_K, H)
    f = f._replace(first=first, history=history)
    tail = rows[WINDOW:]
    obs = Evidence(mean(r.flow_sccm for r in tail), mean(ref[WINDOW:]),
                   mean(r.pressure_Pa for r in tail), mean(r.command_pct for r in tail),
                   mean(r.open_pct for r in tail))
    return Cycle(name, seed, rows, ref, f, v, obs)


def checks(cycle, base):
    a = cycle.avg
    return {
        "主表跟随设定": abs(FLOW - a.measured) <= FLOW_TOL,
        "参考表跟随设定": abs(FLOW - a.reference) <= FLOW_TOL,
        "两表一致": abs(a.measured - a.reference) <= FLOW_TOL,
        "阀位跟随指令": abs(a.command - a.opening) <= VALVE_TOL,
        "开度回到基线": abs(a.opening - base.opening) <= VALVE_TOL,
        "腔压达标": abs(a.pressure - P_SET) <= P_TOL,
        "两路均未报警": cycle.flow.first is None and cycle.valve.first is None,
    }


def diagnose(cycle, base):
    """只用带噪声的观测、指令和健康基线，不使用供给比例、案例名称或种子。"""
    a = cycle.avg
    ok = checks(cycle, base)
    if all(ok.values()):
        return NORMAL
    if not ok["阀位跟随指令"]:
        return STUCK if ok["主表跟随设定"] and ok["参考表跟随设定"] else REVIEW
    if not ok["腔压达标"] or FLOW - a.measured <= FLOW_TOL:
        return REVIEW
    if (FLOW - a.reference > FLOW_TOL and ok["两表一致"]
            and base.opening - a.opening > VALVE_TOL):
        return SHORTAGE
    if ok["参考表跟随设定"] and not ok["两表一致"] and ok["开度回到基线"]:
        return READOUT
    return REVIEW


def run_case():
    base = simulate("正常基线", 40042)
    fault = simulate("异常周期", 40043, .70)
    reset = simulate("仅复位报警", 40044, .70)
    # 仅确认供气不足且重复出现时才执行对应的仿真干预。
    if (not all(checks(base, base.avg).values()) or
            any(diagnose(c, base.avg) != SHORTAGE for c in (fault, reset))):
        raise RuntimeError("基线或复查证据不足，不能按供气不足完成本次练习。")
    restored = [simulate(f"恢复复测 {i}", 40044 + i, 1.0) for i in range(1, 4)]
    return base, fault, reset, *restored


def passed(cycles):
    base, fault, reset, *after = cycles
    return (len(after) == 3 and len({c.seed for c in cycles}) == len(cycles)
            and all(checks(base, base.avg).values())
            and all(diagnose(c, base.avg) == SHORTAGE and c.flow.first is not None
                    for c in (fault, reset))
            and all(all(checks(c, base.avg).values()) for c in after))


def write_csv(dest, cycles):
    base = cycles[0].avg
    summary, details = [], []
    for c in cycles:
        a = c.avg
        summary.append([c.name, c.seed, when(c.flow), when(c.valve), round(a.measured, 4),
                        round(a.reference, 4), round(a.pressure, 4), round(a.command, 4),
                        round(a.opening, 4), diagnose(c, base),
                        *("通过" if val else "未通过" for val in checks(c, base).values())])
        for t, r in enumerate(c.readings):
            data = [r.set_sccm, r.flow_sccm, c.reference[t], r.pressure_Pa, r.command_pct,
                    r.open_pct, c.flow.expected[t], c.valve.expected[t],
                    *c.flow.history[t], *c.valve.history[t]]
            details.append([c.name, c.seed, t, *(round(x, 6) for x in data),
                            int(t == c.flow.first), int(t == c.valve.first)])
    table(dest, "复测判据.csv", ["周期", "噪声种子", "流量首报", "阀位首报", "主表_sccm",
          "参考表_sccm", "腔压_Pa", "阀指令_pct", "开度_pct", "判断", *checks(cycles[0], base)], summary)
    table(dest, "逐秒记录.csv", ["周期", "噪声种子", "秒", "流量设定_sccm", "主表_sccm", "参考表_sccm",
          "腔压_Pa", "阀指令_pct", "开度_pct", "流量预期_sccm", "开度预期_pct", "流量正累积",
          "流量负累积", "阀位正累积", "阀位负累积", "流量首次报警", "阀位首次报警"], details)


def report(dest, cycles, demo):
    b, f, reset, *after = cycles
    # 单独做两个反例，使用相同噪声，查看结论是否会被单个信号误导。
    offset = simulate("主表偏低", f.seed, bias=-6)
    stuck = simulate("阀位卡住", f.seed, mode="stuck")
    n = sum(all(checks(c, b.avg).values()) for c in after)
    result = "恢复验证通过" if passed(cycles) else "验证未通过，需复核"
    rows = ""
    for c in cycles:
        a = c.avg
        rows += (f"<tr><th scope='row'>{c.name}</th><td>{a.measured:.2f}</td>"
                 f"<td>{a.reference:.2f}</td><td>{a.pressure:.3f}</td><td>{a.command:.2f}</td>"
                 f"<td>{a.opening:.2f}</td><td>{when(c.flow)}</td><td>{diagnose(c, b.avg)}</td></tr>")
    def comparison(title, unit, field, target, note):
        lines = [(name, [getattr(r, field) for r in c.readings], False)
                 for name, c in (("恢复复测 1", after[0]), ("异常周期", f))]
        return plot(title, unit, lines + [target], note)

    flow = comparison("进气流量", "sccm", "flow_sccm",
                      ("设定流量", [r.set_sccm for r in b.readings], True),
                      "第 10 秒改变设定。两轮均从相同初始状态开始，曲线显示带噪声的主表读数。")
    valve = comparison("排气节流阀开度", "%", "open_pct",
                       ("健康基线指令", [r.command_pct for r in b.readings], False),
                       "进气减少后，控制器减小排气开度。阀位跟得上自身指令，开度低不等于阀卡住。")
    pressure = comparison("腔体压力", "Pa", "pressure_Pa",
                          ("目标压力", [P_SET]*len(b.readings), False),
                          "两条压力曲线在末段都接近目标。仅凭腔压无法确认进气已经恢复。")
    source = "助手代跑 · 示例记录" if demo else "本地仿真记录"
    html = f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>单腔供气异常 · 第 14 步排障报告</title>
<style>
*{{box-sizing:border-box}}body{{margin:0 auto;padding:30px 4%;max-width:1100px;background:#f0f4f7;color:#142e43;font:16px/1.7 'Microsoft YaHei',sans-serif}}
header,section,article{{padding:22px 26px;background:white;border:1px solid #dbe6eb;border-radius:14px;margin-bottom:16px;break-inside:avoid}}
header{{background:#113545;color:white;border:0}}header small{{color:#90e7d5;letter-spacing:1px}}
h1,h2,p{{margin:0}}h1{{font-size:clamp(23px,4vw,32px)}}h2{{font-size:19px;margin-bottom:8px}}
header p{{color:#cae3e8}}strong{{color:#007563}}section p+p{{margin-top:9px}}.wide{{overflow:auto}}
table{{width:100%;white-space:nowrap;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}}
th,td{{text-align:right;padding:10px;border-bottom:1px solid #dce5e9}}th:first-child{{text-align:left}}
thead{{background:#ebf3f5}}tbody tr:nth-child(2),tbody tr:nth-child(3){{background:#fff5e8}}
small,article p{{color:#486072}}a{{color:#006c71}}svg{{display:block;width:100%;fill:#344f60;font-size:14px}}
article b{{font-size:14px}}@media print{{body{{padding:0;background:white;font-size:11pt}}header,header p,header small{{background:white;color:#113545}}
th,td{{font-size:9pt;padding:4px}}a{{display:none}}}}
</style>
<header><small>薄膜沉积与干法刻蚀 · 共用气路　 /　 {source}</small>
<h1>腔压达标，供气为什么仍然不足？</h1>
<p>{result}　·　恢复复测 {n}/3 轮通过　·　40 L 单腔教学仿真</p></header>
<section><h2>01　报警与排查</h2>
<p><strong>发现异常</strong>　设定由 10 升到 20 sccm，流量通道{when(f.flow)}，阀位通道{when(f.valve)}。
第 60～80 秒主表均值为 {f.avg.measured:.2f} sccm，独立模拟参考表为 {f.avg.reference:.2f} sccm，两表都低于设定。</p>
<p><strong>交叉核对</strong>　APC 指令从健康基线的 {b.avg.command:.2f}% 降至 {f.avg.command:.2f}%，
实际开度均值 {f.avg.opening:.2f}%，相差 {abs(f.avg.command-f.avg.opening):.2f} 个百分点。排气减少使腔压仍能维持在 {f.avg.pressure:.3f} Pa。
现有证据支持供气路径少供，单表偏低和阀位卡滞均不符合这组读数。</p>
<p><strong>两组反例</strong>　沿用异常周期的噪声，仅使主表偏低 6 sccm 时，主表也显示 {offset.avg.measured:.2f}，但参考表仍有 {offset.avg.reference:.2f} sccm。
单独模拟阀门卡住时，阀指令为 {stuck.avg.command:.1f}%，开度仅 {stuck.avg.opening:.2f}%，与本次阀位跟随正常的现象不同。反例不计入复测轮次。</p>
<p><strong>定位范围</strong>　模型只描述总供给比例，无法区分上游气源、管路限流和 MFC 本体原因。</p></section>
<section><h2>02　模拟处理与复测</h2>
<p>先只复位报警，保持原供气条件。下一周期{when(reset.flow)}，参考表仍为 {reset.avg.reference:.2f} sccm。
随后模拟解除供气受限，将供给比例从 70% 恢复到 100%，保持流量设定、噪声强度和报警参数不变。每轮重启相同工况并更换噪声种子。</p>
<div class="wide"><table><thead><tr><th>周期</th><th>主表</th><th>参考表</th><th>腔压</th><th>阀指令</th><th>开度</th><th>流量首报</th><th>观测判断</th></tr></thead>
<tbody>{rows}</tbody></table></div>
<small>均值取第 60～80 秒，共 21 个样本。流量单位 sccm，压力 Pa，阀指令与开度为百分比。报警统计覆盖整个监测窗口。</small></section>
<section><h2>03　恢复判据与边界</h2>
<p>每轮两表分别与设定相差不超过 1 sccm，两表之差不超过 1 sccm。阀位与本轮指令、健康开度均值的偏差均不超过 5 个百分点。
腔压与 {P_SET:.3f} Pa 相差不超过 0.10 Pa，两路 CUSUM 均未报警。三个恢复周期都要通过。</p>
<p>流量 k={FLOW_K}，阀位 k={K}，h={H}。沿用第 9 课双倍测量噪声，另加独立模拟参考表，噪声标准差 {REF_SIGMA} sccm。
参考表只用于事后复核。所有数值均为教学假设。本次没有真实机台、实物维修或工艺放行。</p>
<p><a href="复测判据.csv">逐项判据</a>　<a href="逐秒记录.csv">逐秒记录</a></p></section>
{flow}{valve}{pressure}</html>"""
    (dest / "排障报告.html").write_text(html, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="模拟供气异常、排查、恢复及三轮验证")
    parser.add_argument("--demo", action="store_true", help="保存在示例输出中")
    args = parser.parse_args()
    cycles = run_case()
    dest = folder("14_供气排障", args.demo)
    write_csv(dest, cycles)
    report(dest, cycles, args.demo)
    for c in cycles:
        a = c.avg
        print(f"{c.name}　主表 {a.measured:.2f}　参考表 {a.reference:.2f}　腔压 {a.pressure:.3f}　"
              f"阀位 {a.opening:.2f}%　流量{when(c.flow)}　{diagnose(c, cycles[0].avg)}")
    print("模拟恢复验证通过 3/3" if passed(cycles) else "未通过，需复核")
    print("报告见本次目录中的 排障报告.html。仅作仿真复盘。")


if __name__ == "__main__":
    main()
