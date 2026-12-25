"""练习 C。只读取evidence 中第 7 步的三份模拟 CSV，不修改原记录。"""


def tracking_error(target, actual):
    # 只改下一行。误差有方向，正值表示实际值比目标值低。
    return target - actual


# 下面是自检和读表代码，不用改。
import csv
from math import isclose
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[1] / "evidence"
RECORDS = [
    ("正常调压", "normal.csv"),
    ("供气不足", "underfeed.csv"),
    ("阀位卡住", "stuck.csv"),
]


def read_window(file):
    with file.open(encoding="utf-8-sig", newline="") as stream:
        rows = [r for r in csv.DictReader(stream) if 60 <= int(r["time_s"]) <= 80]
    if [int(r["time_s"]) for r in rows] != list(range(60, 81)):
        raise ValueError("第 60 至 80 秒应包含连续的 21 行数据。")
    return rows


def main():
    for target, actual, expected in [(20, 14, 6), (25, 25, 0), (10, 11.5, -1.5)]:
        answer = tracking_error(target, actual)
        if answer is None:
            print("C 待完成。把函数里的 return None 改为返回目标值减去实际值。")
            return
        if not isinstance(answer, (int, float)) or not isclose(answer, expected, abs_tol=1e-8):
            print(f"再检查方向。目标 {target}，实际 {actual}，应得 {expected}，得到 {answer}。")
            return
    print("C 通过。接着看第 60 至 80 秒的平均值。")
    print("工况        流量误差(sccm)    阀位误差(百分点)    腔压(Pa)")
    for name, folder in RECORDS:
        file = ROOT / folder
        try:
            rows = read_window(file)
            flow = mean(tracking_error(float(r["set_sccm"]), float(r["flow_sccm"])) for r in rows)
            valve = mean(tracking_error(float(r["command_pct"]), float(r["open_pct"])) for r in rows)
            pressure = mean(float(r["pressure_Pa"]) for r in rows)
        except (OSError, KeyError, ValueError) as exc:
            print(f"对照未完成，请检查 {file}。{exc}")
            return
        print(f"{name}      {flow:10.3f}          {valve:10.3f}       {pressure:7.3f}")
    print("三组已读完。哪两组腔压几乎一样？看哪列能分辨它们？")


if __name__ == "__main__":
    main()
