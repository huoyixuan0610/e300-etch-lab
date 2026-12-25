"""第九课。只给历史记录中的传感器读数加噪声，保持指令与模拟物理过程不变。"""
import argparse
from collections import Counter
import math
from random import Random

from gas_loop import STEP_TIME
from gas_report import plot
from report import folder, page, table
from step8 import H, K, detail, read_run, replay, verdict, when
from tracking import RECORDS, ROOT
from classify import diagnose, summarize


# 仅为教学设置，单位依次是 sccm、阀位百分点、Pa。各通道独立采样。
SIGMA = (0.5, 2.5, 0.04)


def add_noise(rows, seed, level):
    """不同工况和强度使用相同的标准正态随机数，便于配对观察。"""
    if not math.isfinite(level) or level < 0:
        raise ValueError("噪声强度应为有限非负数。")
    rng = Random(seed)
    output = []
    for row in rows:
        df, dv, dp = (rng.gauss(0, s) * level for s in SIGMA)
        output.append(row._replace(flow_sccm=row.flow_sccm + df,
                                   open_pct=row.open_pct + dv,
                                   pressure_Pa=row.pressure_Pa + dp))
    return output


def assess(label, flow, valve):
    """只在检测结束后用已知工况评估。每次回放归入一个互斥类别。"""
    if label == "正常调压":
        return "正常误报" if any(c.first is not None for c in (flow, valve)) else "未误报"
    # 供气变化最早影响第 11 秒，调阀指令从第 11 秒变化，第 12 秒才反映在开度。
    if label == "供气不足":
        expected, other, onset = flow, valve, STEP_TIME + 1
    elif label == "阀位卡住":
        expected, other, onset = valve, flow, STEP_TIME + 2
    else:
        raise ValueError(f"缺少工况的评估规则：{label}")
    t = expected.first
    if any(c.first is not None and c.first < onset for c in (flow, valve)):
        return "早报"
    if t is None:
        return "漏报" if other.first is None else "错通道"
    if other.first is not None:
        return "双通道报警"
    if expected.history[t][0] <= 0:
        return "反向报警"
    return "仅目标方向报警"


def snapshot(dest, index, name, clean, noisy, flow, valve, base, review):
    """保存首个种子的原始值、读数、偏差和越线过程。"""
    header = ["秒", "加噪腔压_Pa"]
    for chan, unit in (("流量", "sccm"), ("阀位", "百分点")):
        header.extend([chan+"指令", chan+"加噪读数", chan+"预期", chan+"偏差_"+unit,
                       chan+"折算值", chan+"正累积", chan+"负累积", chan+"首次报警"])
    header.extend(["原流量_sccm", "原阀位_百分比", "原腔压_Pa"])
    table(dest, f"{index}_读数对照.csv", header,
          (values + [r.flow_sccm, r.open_pct, r.pressure_Pa]
           for values, r in zip(detail(noisy, flow, valve), clean)))
    text = (f"原记录　流量{when(base[0])}，阀位{when(base[1])}。"
            f"加噪后　流量{when(flow)}，阀位{when(valve)}。D 复核为{review}。")
    print(f"{index} {name}　{text}")
    # 展示每秒的偏离程度，正负累积值保留在 CSV 中。
    series = [(chan, [abs(z) for z in c.scaled], False)
              for chan, c in (("流量", flow), ("阀位", valve))]
    return plot(f"{index}　{name} · {verdict(flow, valve)}", "偏差幅度", series, text)


def main():
    p = argparse.ArgumentParser(description="重放同一批记录，观察测量噪声对报警的影响。")
    p.add_argument("--noise", type=float, default=1, help="噪声标准差的倍数，0 至 3")
    p.add_argument("--seed", type=int, default=42, help="起始随机种子")
    p.add_argument("--trials", type=int, default=100, help="每种工况的回放次数，1 至 1000")
    p.add_argument("--h", type=float, default=H, help="报警阈值，默认 5")
    p.add_argument("--demo", action="store_true", help="保存到 output/demo")
    args = p.parse_args()
    if not (0 <= args.noise <= 3 and 0.1 <= args.h <= 100 and
            1 <= args.trials <= 1000 and 0 <= args.seed <= 2**32):
        p.error("请检查噪声倍数、阈值、次数和起始种子。用 --help 查看参数。")

    inputs = []
    for name, dirname in RECORDS:
        path = ROOT / dirname
        try:
            rows = read_run(path)
            inputs.append((name, rows, replay(rows, args.h)))
        except (OSError, KeyError, ValueError, TypeError) as exc:
            p.error(f"请检查第 7 课输入 {path}。{exc}")

    dest = folder("09_测量噪声", args.demo)
    sf, sv, sp = (args.noise * s for s in SIGMA)
    setup = (f"噪声标准差　流量 {sf:g} sccm，阀位 {sv:g} 个百分点，腔压 {sp:g} Pa。"
             f"k={K:g}，h={args.h:g}。")
    print(setup)
    print(f"先看种子 {args.seed} 的一次回放。")
    panels = [f"<p>{setup} 图中为种子 {args.seed} 的单秒偏差绝对值，按第 8 课尺度折算。"
              "报警取决于带符号的逐秒累积。查看 CSV 中的正累积和负累积列。</p>"]
    trials, summary, first_times = [], [], []
    for index, (name, clean, base) in enumerate(inputs, 1):
        counts, times = Counter(), Counter()
        for seed in range(args.seed, args.seed + args.trials):
            noisy = add_noise(clean, seed, args.noise)
            flow, valve = replay(noisy, args.h)
            review = diagnose(*summarize([row._asdict() for row in noisy[60:81]]))
            outcome = assess(name, flow, valve)
            counts[outcome] += 1
            if outcome == "仅目标方向报警":
                t = flow.first if flow.first is not None else valve.first
                times[t] += 1
            trials.append([name, seed, args.noise, K, args.h, flow.first, valve.first,
                           verdict(flow, valve), outcome, review])
            if seed == args.seed:
                panels.append(snapshot(dest, index, name, clean, noisy, flow, valve, base, review))
        summary.append((name, counts, times))

    categories = ["未误报", "正常误报", "仅目标方向报警", "早报", "漏报",
                  "错通道", "双通道报警", "反向报警"]
    print(f"每种工况回放 {args.trials} 次，同一条轨迹只改变测量噪声。")
    for name, counts, times in summary:
        result = "，".join(f"{key} {counts[key]}" for key in categories if counts[key])
        print(f"{name}　{result}")
        if times:
            first_times.extend([name, t, times[t]] for t in sorted(times))
            line = "，".join(f"第 {t} 秒 {times[t]} 次" for t in sorted(times))
            print("  仅目标方向报警的首报分布　" + (line if len(times) <= 6 else "详见首报分布.csv"))
            result += "。首报分布　" + line
        panels.append(f"<p><b>{name}</b>　{result}</p>")
    table(dest, "首报分布.csv", ["工况", "首报秒", "仅目标方向报警次数"], first_times)
    table(dest, "逐次结果.csv", ["原工况", "种子", "噪声倍数", "k", "h", "流量首报_s",
          "阀位首报_s", "两路提示", "回放评价", "D末段复核"], trials)
    table(dest, "汇总.csv", ["工况", "次数", "起始种子", "噪声倍数", "k", "h"] + categories,
          ([name, args.trials, args.seed, args.noise, K, args.h] +
           [counts[key] for key in categories] for name, counts, _ in summary))
    page(dest, "09　测量噪声对气路报警的影响", panels)
    print("读数加噪后用于离线检测，不反馈给控制器。逐次结果中首报秒数为空表示未报警。")


if __name__ == "__main__":
    main()
