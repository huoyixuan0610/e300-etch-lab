"""第十课。配对比较报警阈值，选好 h 后只用这一档检验新噪声。"""
import argparse
from collections import Counter
from statistics import mean
from typing import NamedTuple

from gas_loop import STEP_TIME
from report import folder, table
from step8 import K, read_run, replay
from step9 import add_noise, assess
from tracking import RECORDS, ROOT


GRID = range(5, 13)
DEV = range(42, 142)          # 对齐第 9 课两次 --noise 2
TEST = range(10042, 10142)    # 仅检验已选阈值
NOISE = 2
ONSET = {"供气不足": STEP_TIME + 1, "阀位卡住": STEP_TIME + 2}
FAILURES = ("正常误报", "双通道报警", "早报", "漏报", "错通道", "反向报警")


class Trial(NamedTuple):
    h: int
    label: str
    seed: int
    flow_time: int | None
    valve_time: int | None
    outcome: str
    delay: int | None


def trial(label, seed, noisy, h):
    flow, valve = replay(noisy, h)
    return score(label, seed, h, flow, valve)


def score(label, seed, h, flow, valve):
    """第 10 至 12 课共用同一套检出时刻与方向判定。"""
    # 使用标签只做事后评分。另一通道多报时，仍保留目标通道的有效响应时间。
    outcome = assess(label, flow, valve)
    delay = None
    if label in ONSET:
        target = flow if label == "供气不足" else valve
        t = target.first
        if t is not None and t >= ONSET[label] and target.history[t][0] > 0:
            delay = t - ONSET[label]
    return Trial(h, label, seed, flow.first, valve.first, outcome, delay)


def sweep(records, seeds, thresholds):
    results = {h: [] for h in thresholds}
    for label, clean in records:
        for seed in seeds:
            noisy = add_noise(clean, seed, NOISE)
            for h, rows in results.items():
                rows.append(trial(label, seed, noisy, h))
    return results


def rank(rows):
    # 每次回放最多计一次失败。完全相同时按较小 h 处理。
    failures = sum(r.outcome in FAILURES for r in rows)
    delays = [r.delay for r in rows if r.delay is not None]
    return failures, mean(delays) if delays else float("inf"), rows[0].h


def report(dest, title, results):
    summary = []
    print(title, "　每种工况 100 次。延迟从供气第 11 秒、阀位第 12 秒起算。")
    print(" h   正常误报   双通道   其他失败   总失败   供气延迟(s)   阀位延迟(s)")
    for h, rows in results.items():
        counts = Counter(r.outcome for r in rows)
        errors = [counts[key] for key in FAILURES]
        delays = [[r.delay for r in rows if r.label == label and r.delay is not None]
                  for label in ONSET]
        times = [f"{mean(values):.2f}" if values else "无" for values in delays]
        print(f"{h:2} {errors[0]:8} {errors[1]:9} {sum(errors[2:]):9} {sum(errors):9}"
              f" {times[0]:>12} {times[1]:>13}")
        summary.append([h, K, NOISE, *errors, sum(errors), *map(len, delays), *times])
    table(dest, title + "汇总.csv",
          ["h", "k", "噪声倍数", *FAILURES, "总失败", "供气有效数", "阀位有效数",
           "供气平均延迟_s", "阀位平均延迟_s"], summary)
    table(dest, title + "逐次.csv",
          ["h", "工况", "种子", "流量首报_s", "阀位首报_s", "回放评价", "目标通道延迟_s"],
          (r for rows in results.values() for r in rows))


def main():
    p = argparse.ArgumentParser(description="固定第 9 课的双倍噪声，比较 CUSUM 阈值")
    p.add_argument("--tune-only", action="store_true", help="只比较开发集，暂不使用新噪声")
    p.add_argument("--demo", action="store_true", help="存入示例输出")
    args = p.parse_args()
    records = []
    for label, dirname in RECORDS:
        path = ROOT / dirname
        try:
            records.append((label, read_run(path)))
        except (OSError, KeyError, ValueError, TypeError) as exc:
            p.error(f"请检查第 7 课输入 {path}。{exc}")

    dev = sweep(records, DEV, GRID)
    best = min(dev, key=lambda h: rank(dev[h]))
    dest = folder("10_气路选参", args.demo)
    print(f"k={K}，噪声倍数={NOISE}。相同工况、相同种子只改变 h。")
    report(dest, "开发集", dev)
    print("正常误报、双通道、早报、漏报、错通道或反向报警，每次回放最多计一次失败。")
    print(f"先比总失败次数，再比有效平均延迟。开发集选中 h={best}。")
    if args.tune_only:
        print("本次未使用留出集。找两行失败次数一样的结果，看看哪一行报警更快。")
        return

    print(f"固定 h={best}。只换噪声种子，三条仿真轨迹不变。")
    report(dest, "留出集", sweep(records, TEST, [best]))
    print("本次仅检验新噪声，不能推算其他工况或真实机台的表现。")


if __name__ == "__main__":
    main()
