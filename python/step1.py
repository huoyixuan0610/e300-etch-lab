"""第一步。先看正常曲线，再只改变一个参数。"""
import argparse
from model import S0, Q0, V, rise_rate, simulate, target_time
from report import chart, folder, page, readings


def main():
    options = argparse.ArgumentParser(description="第一步  建立正常抽气曲线")
    options.add_argument("--speed", type=float, default=S0, help="腔口有效抽速，单位 L/s")
    options.add_argument("--demo", action="store_true", help="结果放在示例输出")
    args = options.parse_args()
    if not 1 <= args.speed <= 8:
        options.error("本练习的抽速范围是 1 到 8 L/s")
    normal = simulate()
    trial = simulate(speed=args.speed)
    hit = target_time(trial)
    verdict = "60 秒内未达标" if hit is None else f"第 {hit} 秒"
    print(f"第 1 步  |  V = {V:g} L   S = {args.speed:g} L/s   Q = {Q0:g} Pa·L/s")
    print("时间 (s)    主表压力 (Pa)")
    for t in [0,10,20,30,40,50,60,80]:
        print(f"{t:>6}       {trial[t].main:>8.3f}")
    print("首次降至 2 Pa 或以下", verdict)
    print(f"隔离压升率 {rise_rate(trial):.3f} Pa/s")
    dest = folder("01_抽气", args.demo)
    readings(dest, "抽气记录", trial)
    curves = [(f"本次 {args.speed:g} L/s", [p.main for p in trial])]
    if args.speed != S0:
        curves.append(("基准 4 L/s", [p.main for p in normal]))
    note = f"首次达标为{verdict}。60 秒后模拟隔离。观察曲线为什么改变方向，哪一个参数决定这段压升率？"
    page(dest,"01　正常抽气与隔离", [chart("40 L 真空腔的压力变化",curves,note)])
    (dest/"本次条件.txt").write_text(f"V={V} L, S={args.speed} L/s, Q={Q0} Pa·L/s\n"+note,encoding="utf-8")
    print("打开结果目录中的 曲线.html，比较第 60 秒与第 80 秒。")


if __name__ == "__main__":
    main()
