"""练习 E。逐秒回放第 7 课的原始记录，用双侧 CUSUM 提示异常，再与 D 对照。"""
import argparse
import csv
import math
from typing import NamedTuple

from detector import START, cusum
from gas_loop import BASE_FLOW, BASE_OPEN, END_TIME, MFC_TAU, VALVE_TAU, Sample, follow
from gas_report import plot
from report import folder, page, table
from tracking import RECORDS, ROOT, tracking_error
from classify import diagnose, summarize


# 第 7 课没有随机测量噪声，不能用接近零的样本标准差作分母。
# 以练习 D 的两个教学界限为单位。k 和 h 仅用于本次演示。
FLOW_SCALE = 1.0   # sccm
VALVE_SCALE = 5.0  # 百分点
K = 0.5
H = 5.0


class Channel(NamedTuple):
    expected: list
    residual: list
    scaled: list
    first: int | None
    history: list


def monitor(commands, measurements, initial, tau, scale, h):
    """第 t 秒的预期值只取决于初值和截至 t-1 秒已下发的指令。"""
    if not commands or len(commands) != len(measurements):
        raise ValueError("指令和测量值必须等长且非空。")
    expected = [initial]
    for command in commands[:-1]:
        expected.append(follow(expected[-1], command, tau))
    residual = [tracking_error(a, b) for a, b in zip(expected, measurements)]
    scaled = [value / scale for value in residual]
    first, history = cusum(scaled, K, h)
    return Channel(expected, residual, scaled, first, history)


def replay(rows, h=H):
    if not math.isfinite(h) or h <= 0:
        raise ValueError("阈值 h 必须是有限正数。")
    if not rows or any(r.time_s != t or not all(map(math.isfinite, r))
                       for t, r in enumerate(rows)):
        raise ValueError("记录应从 0 秒起每秒一行，所有值必须是有限数字。")
    flow = monitor([r.set_sccm for r in rows], [r.flow_sccm for r in rows],
                   BASE_FLOW, MFC_TAU, FLOW_SCALE, h)
    # 使用本组 APC 的真实指令，避免把供气变化引起的正常调阀当成阀位故障。
    valve = monitor([r.command_pct for r in rows], [r.open_pct for r in rows],
                    BASE_OPEN * 100, VALVE_TAU, VALVE_SCALE, h)
    return flow, valve


def read_run(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = [Sample(int(row["time_s"]), *(float(row[k]) for k in Sample._fields[1:]))
                for row in csv.DictReader(f)]
    if len(rows) != END_TIME + 1:
        raise ValueError(f"需要 0 至 {END_TIME} 秒的完整记录。")
    return rows


def verdict(flow, valve):
    if flow.first is not None and valve.first is not None:
        return "两路均报警，待复核"
    if flow.first is not None:
        return "供气偏低" if flow.history[flow.first][0] > 0 else "供气偏高"
    if valve.first is not None:
        return "阀位跟踪异常"
    return "两路未报警"


def when(channel):
    return "未报警" if channel.first is None else f"第 {channel.first} 秒"


def detail(rows, flow, valve):
    for t, row in enumerate(rows):
        values = [row.time_s, row.pressure_Pa]
        for c, command, reading in ((flow, row.set_sccm, row.flow_sccm),
                                     (valve, row.command_pct, row.open_pct)):
            values.extend([command, reading, c.expected[t], c.residual[t], c.scaled[t],
                           *c.history[t], int(c.first == t)])
        yield [round(x, 6) for x in values]


def main():
    p = argparse.ArgumentParser(description="逐秒回放气路记录，比较两路 CUSUM 与练习 D。")
    p.add_argument("--h", type=float, default=H, help="双侧报警阈值，默认 5")
    p.add_argument("--demo", action="store_true", help="仅写入示例输出")
    args = p.parse_args()
    h = args.h
    if not 0.1 <= h <= 100:
        p.error("本练习请把 --h 设在 0.1 到 100 之间。")

    results = []
    for label, dirname in RECORDS:
        path = ROOT / dirname
        try:
            rows = read_run(path)
            flow, valve = replay(rows, h)
            # D 使用末段平均值。只能用于回放后的复核，不参与任何逐秒报警。
            check = diagnose(*summarize([r._asdict() for r in rows[60:81]]))
        except (OSError, KeyError, TypeError, ValueError) as exc:
            p.error(f"无法读取 {path}。请检查第 7 课记录和练习 C。{exc}")
        results.append((label, dirname, rows, flow, valve, check))

    dest = folder("08_气路CUSUM", args.demo)
    print(f"两路 CUSUM　k={K:g}，h={h:g}，第 {START} 秒开始累计，第 10 秒改流量设定。")
    header = ["秒", "腔压_Pa"]
    for name, unit in (("流量", "sccm"), ("阀位", "百分点")):
        header.extend([f"{name}指令", f"{name}实测", f"{name}预期", f"{name}偏差_{unit}",
                       name+"折算值", name+"正累积", name+"负累积", name+"首次报警"])
    panels = [f"<p>逐秒回放　k = {K:g}，h = {h:g}。曲线显示正负两侧中较大的绝对值，"
              "超过阈值才报警。为看清首次越线，图上限为 1.5 倍阈值。逐秒 CSV 保留完整累积值。</p>"]
    summary = []
    for i, (label, dirname, rows, flow, valve, check) in enumerate(results, 1):
        result = verdict(flow, valve)
        note = f"流量 {when(flow)}，阀位 {when(valve)}。第 80 秒用 D 复核为{check}。"
        print(f"{i}  {label}　{note}")
        summary.append([i, label, when(flow), when(valve), result, check, K, h, dirname])
        table(dest, f"{i}_逐秒.csv", header, detail(rows, flow, valve))
        series = [(name, [min(1.5*h, max(up, -down)) for up, down in c.history], False)
                  for name, c in (("流量", flow), ("阀位", valve))]
        series.append(("阈值", [h]*len(rows), False))
        panels.append(plot(f"{i}　{label}　·　{result}", "累积量", series, note))
    table(dest, "汇总.csv", ["编号", "原工况", "流量首报", "阀位首报", "两路综合提示",
                          "D末段判断", "k", "h", "原目录"], summary)
    page(dest, "08　流量与阀位的逐秒检测", panels)
    print("查看 曲线.html 和 汇总.csv。看 2_逐秒.csv 的第 10 至 12 秒，预期流量如何跟随指令？")
    print("三组均为已知无噪声仿真。首次报警提示排查方向，不能证明实际零件损坏。")


if __name__ == "__main__":
    main()
