"""复盘第 12 课已保存的验证记录，按种子配对，不重新选参。"""
import argparse
import csv
from statistics import mean

from detector import cusum
from gas_loop import run
from gas_report import plot
from report import ROOT, folder, page, table
from step8 import K, replay
from step9 import add_noise
from step10 import NOISE
from step11 import FLOW, H, LOSSES
from step12 import HOLDOUT, compare


SOURCE = ROOT.parent / "evidence" / "replays.csv"
VALUES = (K, 0.30)


def load_pairs(path):
    """核对原始记录。逐秒值从模型复算，首次报警、评价和延迟必须与记录一致。"""
    saved = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for r in csv.DictReader(stream):
            key = int(r["少供百分比"]), int(r["种子"]), float(r["流量k"])
            if key in saved:
                raise ValueError(f"记录重复 {key}")
            saved[key] = [r[c] for c in ("流量首报_s", "阀位首报_s", "回放评价", "有效流量延迟_s")]
    pairs = {}
    for loss in (0, *LOSSES):
        by_k = compare(loss, HOLDOUT, VALUES)
        pairs[loss] = []
        for seed, a, b in zip(HOLDOUT, by_k[VALUES[0]], by_k[VALUES[1]], strict=True):
            for k, r in zip(VALUES, (a, b)):
                key = loss, seed, k
                actual = ["" if x is None else str(x) for x in
                          (r.flow_time, r.valve_time, r.outcome, r.delay)]
                if r.seed != seed or saved.pop(key, None) != actual:
                    raise ValueError(f"记录缺失或与复算不符 {key}")
            pairs[loss].append((a, b))
    if saved:
        raise ValueError("发现本次验证以外的记录，请核对输入文件。")
    return pairs


def paired_stats(rows):
    """提前时间只比较两组参数都有效检出的相同种子。"""
    both = [a.delay - b.delay for a, b in rows if a.delay is not None and b.delay is not None]
    gained = sum(a.delay is None and b.delay is not None for a, b in rows)
    lost = sum(a.delay is not None and b.delay is None for a, b in rows)
    neither = len(rows) - len(both) - gained - lost
    return [len(both), gained, lost, neither, round(mean(both), 2) if both else None]


def examples(pairs):
    # 第 12 课的种子按升序排列，每类只取第一例作讲解。
    groups = [
        ("新增检出", 2, lambda a, b: a.outcome == "漏报" and b.outcome == "仅目标方向报警"),
        ("正常误报", 0, lambda a, b: a.outcome == "未误报" and b.flow_time is not None),
        ("仍然漏报", 2, lambda a, b: a.outcome == b.outcome == "漏报"),
    ]
    for title, loss, match in groups:
        for a, b in pairs[loss]:
            if match(a, b):
                yield title, loss, a.seed
                break


def review(title, loss, seed, details):
    clean = run(flow=FLOW, delivery=1 - loss / 100, mode="apc")
    noisy = add_noise(clean, seed, NOISE)
    base, _ = replay(noisy, H)
    tracks = [cusum(base.scaled, k, H) for k in VALUES]
    # 这三例流量通道只在正侧越线。两侧累积都输出到 CSV。
    lines = []
    for k, (first, hist) in zip(VALUES, tracks):
        if first is not None and hist[first][0] <= H:
            raise ValueError("本例流量首次报警来自负侧，请核对记录。")
        time = "未报警" if first is None else f"第 {first} 秒报警"
        lines.append((f"k={k:.2f} · {time}", [p for p, _ in hist], False))
    lines.append((f"报警线 h={H}", [H] * len(clean), False))
    for t, point in enumerate(noisy):
        values = [base.expected[t], clean[t].flow_sccm, point.flow_sccm, base.scaled[t],
                  *tracks[0][1][t], *tracks[1][1][t]]
        details.append([title, loss, seed, t, *(round(x, 6) for x in values)])
    first, hist = tracks[1]
    t = first if first is not None else max(range(len(hist)), key=lambda i: hist[i][0])
    caption = (f"第 {t} 秒，k=0.50 的正侧累积为 {tracks[0][1][t][0]:.2f}，"
               f"k=0.30 时为 {hist[t][0]:.2f}。")
    if first is None:
        caption += "这已经是后者的最高值，观察结束时仍未越线。"
    elif loss == 0:
        caption += "这轮供气正常。多次偏低的读数使流量通道误报。"
    else:
        caption += "这一轮确实少供。降低 k 后，较小的正偏差也能持续累积。"
    heading = f"{title} · 少供 {loss}% · 种子 {seed}"
    print(heading, caption)
    return plot(heading, "正侧累积值", lines, caption)


def main():
    p = argparse.ArgumentParser(description="复盘第 12 课的配对检出与误报")
    p.add_argument("--demo", action="store_true", help="存入示例输出")
    args = p.parse_args()
    try:
        pairs = load_pairs(SOURCE)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        p.error(f"请检查第 12 课验证记录 {SOURCE}。{exc}")
    print("已核对第 12 课验证记录。以下是同一批仿真的逐秒复算。")
    stats = [[loss, *paired_stats(pairs[loss])] for loss in sorted(LOSSES)]
    for loss, both, gained, lost, neither, earlier in stats[:2]:
        print(f"少供 {loss}%　共同检出 {both}，新增 {gained}，失去 {lost}，均未检出 {neither}。"
              f"共同检出样本平均提前 {earlier} 秒。")
    panels = ["<p>第 12 课验证复盘 · 每类取首个符合条件的种子。"
              "先看两条曲线何时超过 10，再核对该轮是否真的少供。每幅图的纵轴刻度可能不同。</p>"]
    details = []
    for title, loss, seed in examples(pairs):
        panels.append(review(title, loss, seed, details))
    dest = folder("13_报警复盘", args.demo)
    table(dest, "配对.csv", ["少供百分比", "共同有效检出", "仅0.30有效", "仅0.50有效",
                            "均无有效检出", "共同检出平均提前_s"], stats)
    table(dest, "三例逐秒.csv", ["案例", "少供百分比", "种子", "秒", "预期_sccm", "仿真实流量_sccm",
          "加噪读数_sccm", "折算偏差", "正累积_0.50", "负累积_0.50", "正累积_0.30", "负累积_0.30"], details)
    page(dest, "13　降低 k 后，为什么有时检出、有时误报？", panels)
    print("打开 曲线.html，先比较新增检出与正常误报。仿真实流量只用于事后解释。")


if __name__ == "__main__":
    main()
