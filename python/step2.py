"""第二步。三个单因素实验，模拟变化从第 15 秒的读数开始。"""
import argparse
from model import simulate, target_time, rise_rate
from report import chart, folder, page, readings, table

SCENARIOS = {
    "N": ("正常对照", {}),
    "S": ("有效抽速下降", {"speed": 2.0}),
    "Q": ("总气体负荷增加", {"load": 8.4}),
    "B": ("主表偏高", {"bias": 2.0}),
}


def main():
    parser = argparse.ArgumentParser(description="第二步  分辨同一种报警的不同原因")
    parser.add_argument("--demo", action="store_true")
    args = parser.parse_args()
    dest = folder("02_单因素", args.demo)
    reference = simulate()
    rows, panels = [], []
    print("编号  变化方向           主表60s   参考表60s   压升率    达标时间")
    for key, (name, config) in SCENARIOS.items():
        data = simulate(**config, onset=15)
        readings(dest, key, data)
        a, b = data[60].main, data[60].ref
        slope = rise_rate(data)
        hit = target_time(data)
        verdict = f"{hit} s" if hit is not None else "超时"
        print(f" {key}    {name}    {a:.3f}       {b:.3f}       {slope:.3f}     {verdict}")
        rows.append([key,name,round(a,4),round(b,4),round(slope,4),verdict])
        curves = [("主表", [p.main for p in data]), ("参考表", [p.ref for p in data])]
        if key != "N":
            curves.append(("正常基线", [p.main for p in reference]))
        note = f"60 秒时主表 {a:.3f} Pa，参考表 {b:.3f} Pa。隔离压升率 {slope:.3f} Pa/s。"
        panels.append(chart(key+"　"+name,curves,note,onset=15 if key!="N" else None))
    table(dest, "对照.csv", ["编号","工况","主表60s_Pa","参考表60s_Pa","压升率_Pa_s","达标时间"], rows)
    page(dest,"02　同一种超时，三种原因",panels)
    print("比较 S 和 Q 的压升率。再找出哪一组只有主表超标。重合的曲线会相互覆盖。")


if __name__ == "__main__":
    main()
