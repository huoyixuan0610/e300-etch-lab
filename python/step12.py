"""第 12 课。对完全相同的传感器读数，单独改变流量 CUSUM 的参考值 k。"""
import argparse
from collections import Counter
from statistics import mean

from detector import cusum
from gas_loop import END_TIME, run
from gas_report import plot
from report import folder, page, table
from step8 import K, replay
from step9 import add_noise
from step10 import NOISE, score
from step11 import FLOW, H, LOSSES, OUTCOMES, SEEDS, detected_by_time


GRID = (K, 0.40, 0.35, 0.30, 0.25, 0.20, 0.10)
HOLDOUT = range(30042, 30142)


def compare(loss, seeds, values):
    """同一轮只加一次噪声。预期流量、折算偏差和整个阀位通道全部复用。"""
    if not 0 <= loss <= 100:
        raise ValueError("少供比例应在 0 到 100 之间。")
    label = "供气不足" if loss else "正常调压"
    clean = run(flow=FLOW, delivery=1 - loss / 100, mode="apc")
    result = {k: [] for k in values}
    for seed in seeds:
        base, valve = replay(add_noise(clean, seed, NOISE), H)
        for k, rows in result.items():
            first, history = cusum(base.scaled, k, H)
            flow = base._replace(first=first, history=history)
            rows.append(score(label, seed, H, flow, valve))
    return result


def save(dest, batch, title, setup):
    summary, details = [], []
    values = list(batch[0])
    print(setup)
    print("流量 k    正常误报   少供2%检出   少供3%检出   少供4%检出   少供5%检出")
    for k in values:
        valid = {}
        for loss, by_k in batch.items():
            rows = by_k[k]
            counts = Counter(r.outcome for r in rows)
            delays = [r.delay for r in rows if r.delay is not None]
            if loss == 0:
                false = counts["正常误报"]
            valid[loss] = len(delays)
            avg = f"{mean(delays):.2f}" if delays else ""
            summary.append([k, K, H, NOISE, loss, len(rows), len(delays) if loss else "",
                            avg, *(counts[key] for key in OUTCOMES)])
            details.extend([k, loss, r.seed, r.flow_time, r.valve_time, r.outcome, r.delay]
                           for r in rows)
        print(f" {k:.2f} {false:10}" + "".join(f"{valid[x]:13}" for x in (2, 3, 4, 5)))

    table(dest, "汇总.csv", ["流量k", "阀位k", "h", "噪声倍数", "少供百分比", "回放数",
          "流量有效检出数", "有效平均延迟_s", *OUTCOMES], summary)
    table(dest, "逐次.csv", ["流量k", "少供百分比", "种子", "流量首报_s", "阀位首报_s",
          "回放评价", "有效流量延迟_s"], details)

    # 一张图最多三条线。验证时只画原参数和事先指定的候选参数。
    shown = values if len(values) <= 3 else [K, 0.30, 0.10]
    panels = [f"<p>{setup}</p>"]
    for loss in (2, 3):
        series = []
        for k in shown:
            curve = detected_by_time(batch[loss][k])
            false = sum(r.outcome == "正常误报" for r in batch[0][k])
            legend = f"k={k:.2f} · 检出 {curve[-1]} · 正常误报 {false}"
            series.append((legend, curve, True))
        panels.append(plot(f"少供 {loss}% 时的流量检出情况", "累计检出次数", series,
                           "曲线越早升高，发现越快。图例里的误报来自同一批种子的正常对照。"))
    page(dest, title, panels)
    print(f"每格均为 100 次中的次数，观察到第 {END_TIME} 秒。正常误报越少越好，故障有效检出越多越好。")
    print("平均延迟只统计有效检出，详见 汇总.csv。按种子复查 逐次.csv，趋势见 曲线.html。")


def main():
    p = argparse.ArgumentParser(description="少量供气偏差与正常误报的配对实验")
    p.add_argument("--demo", action="store_true", help="保存到 output/demo")
    p.add_argument("--verify-k", type=float, choices=GRID[1:], help="只在新噪声上对比选好的流量 k 与原值")
    args = p.parse_args()
    if args.verify_k is None:
        seeds, values, title = SEEDS, GRID, "12_流量参数对照"
    else:
        seeds, values, title = HOLDOUT, (K, args.verify_k), "12_流量参数验证"
    setup = (f"{title}　设定 {FLOW:g} sccm，h={H}，阀位 k={K}，噪声倍数={NOISE}。"
             f"每档 {len(seeds)} 次，种子 {seeds.start} 到 {seeds.stop - 1}。")
    batch = {loss: compare(loss, seeds, values) for loss in (0, *LOSSES)}
    save(folder(title, args.demo), batch, title, setup)
    if args.verify_k is None:
        print("这是第 11 课同一批噪声。先比较 k=0.50 和 0.30，再看 0.10 多了多少误报。")
    else:
        print("只更换噪声，未更换设备模型。新噪声的结果用于验证，避免反复据此选参。")


if __name__ == "__main__":
    main()
