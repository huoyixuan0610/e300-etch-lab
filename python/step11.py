"""第 11 课。锁定第 10 课的阈值，比较不同程度的 MFC 供气不足。"""
import argparse
from collections import Counter
from itertools import accumulate
from statistics import mean

from gas_loop import END_TIME, run
from gas_report import plot
from report import folder, page, table
from step10 import K, NOISE, ONSET, sweep


H = 10
FLOW = 20.0  # sccm
SEEDS = range(20042, 20142)  # 每个档位共用这一批新噪声，便于逐次对照
LOSSES = (30, 10, 5, 4, 3, 2)  # 相对设定值少供的百分数
OUTCOMES = ("未误报", "正常误报", "仅目标方向报警", "双通道报警",
            "早报", "漏报", "错通道", "反向报警")


def experiment(loss, seeds=SEEDS):
    """只改供给比例。正常对照仍由 APC 调压，测量噪声在仿真结束后加入。"""
    if not 0 <= loss <= 100:
        raise ValueError("少供比例应在 0 到 100 之间。")
    label = "正常调压" if loss == 0 else "供气不足"
    clean = run(flow=FLOW, delivery=1 - loss / 100, mode="apc")
    return sweep([(label, clean)], seeds, [H])[H]


def detected_by_time(rows):
    """每秒累计已有多少次回放的流量通道正确检出。分母始终是整组回放。"""
    hits = Counter(r.flow_time for r in rows if r.delay is not None)
    return list(accumulate(hits[t] for t in range(END_TIME + 1)))


def main():
    parser = argparse.ArgumentParser(description="降低供气偏差，检查检测速度和漏报")
    parser.add_argument("--demo", action="store_true", help="保存到 output/demo")
    args = parser.parse_args()
    dest = folder("11_轻微供气不足", args.demo)
    count = len(SEEDS)
    setup = (f"设定 {FLOW:g} sccm，APC 正常。k={K}，h={H}，噪声倍数={NOISE}。"
             f"每档 {count} 次，种子 {SEEDS.start} 到 {SEEDS.stop - 1}。")
    print(setup)
    summary, details, curves = [], [], {}
    for loss in (0, *LOSSES):
        rows = experiment(loss)
        stats = Counter(r.outcome for r in rows)
        delays = [r.delay for r in rows if r.delay is not None]
        avg = f"{mean(delays):.2f}" if delays else ""
        gap = round(FLOW * loss / 100, 3)
        actual = round(FLOW - gap, 3)
        summary.append([loss, FLOW, actual, gap, H, K, NOISE, count,
                        len(delays) if loss else "", avg, *(stats[o] for o in OUTCOMES)])
        details.extend([loss, r.seed, r.flow_time, r.valve_time, r.outcome, r.delay] for r in rows)
        if loss == 0:
            baseline = f"正常对照　误报 {stats['正常误报']}/{count}。"
            print(baseline)
            print("少供比例   稳态流量   流量缺口   有效检出   漏报   平均延迟(s)")
        else:
            curves[loss] = detected_by_time(rows)
            print(f"{loss:5}% {actual:10.1f} {gap:10.1f} {len(delays):10} "
                  f"{stats['漏报']:6} {avg or '无':>11}")

    table(dest, "汇总.csv", ["少供百分比", "设定_sccm", "稳态流量_sccm", "缺口_sccm",
          "h", "k", "噪声倍数", "回放数", "流量有效检出数", "有效平均延迟_s", *OUTCOMES], summary)
    table(dest, "逐次.csv", ["少供百分比", "种子", "流量首报_s", "阀位首报_s",
          "回放评价", "有效流量延迟_s"], details)
    table(dest, "累计检出.csv", ["秒", *(f"少供{x}%_累计检出数" for x in LOSSES)],
          ([t, *(curves[x][t] for x in LOSSES)] for t in range(END_TIME + 1)))
    note = (f"流量单位 sccm。观察至第 {END_TIME} 秒。延迟从第 {ONSET['供气不足']} 秒算起，"
            "只统计流量通道有效检出的回放。漏报指两路都没报。")
    panels = [f"<p>{setup}<br>{baseline}{note}</p>"]
    for group in (LOSSES[:3], LOSSES[3:]):
        series = [(f"少供 {x}% · 检出 {curves[x][-1]}/{count}", curves[x], True) for x in group]
        panels.append(plot(f"少供 {group[0]}% 到 {group[-1]}% 时，多久能发现？", "累计检出次数",
                           series, "曲线越早升高，检出越快。看最右端，仍低于总次数的部分没有有效检出。"))
    page(dest, "11　供气缺口变小后，报警还能跟上吗？", panels)
    print(note)
    print("先对照少供 5% 和 3% 两行。打开 曲线.html，比较第 80 秒各组检出了多少次。")


if __name__ == "__main__":
    main()
