"""第三步。把硕士课里的双侧 CUSUM 用到两路压力残差上。"""
import argparse
from model import simulate, rise_rate
from detector import calibrate, standardize, cusum, decide
from report import chart, folder, page, readings, table
from step2 import SCENARIOS

# 单独演示较小的变化，比第二步的超时故障更难发现。
EXAMPLES = {"N": {}, "S": {"speed": 3.8}, "Q": {"load": 1.4},
            "B": {"bias": .12}, "B-": {"bias": -.12}}


def main():
    p = argparse.ArgumentParser(description="第三步  两路残差的双侧累积和")
    p.add_argument("--case",choices=EXAMPLES,default="B")
    p.add_argument("--k",type=float,default=.5)
    p.add_argument("--h",type=float,default=8)
    p.add_argument("--demo",action="store_true")
    a = p.parse_args()
    if not (0 < a.k <= 3 and .5 <= a.h <= 100):
        p.error("请使用 0 < k ≤ 3，0.5 ≤ h ≤ 100")
    cal = calibrate()
    data = simulate(**EXAMPLES[a.case], onset=20, seed=4001)
    z = standardize(data,cal)
    dest = folder("03_报警",a.demo)
    readings(dest,"两表记录",data)
    print(f"教学案例 {a.case}  k={a.k:g}  h={a.h:g}  采样间隔 1 s")
    print("正常无注入" if a.case=="N" else f"第 20 秒起变化，设置为 {EXAMPLES[a.case]}")
    panels = []
    for index,name in enumerate(["参考表减正常模型","主表减参考表"]):
        first, history = cusum(z[index],a.k,a.h)
        msg = "未报警" if first is None else f"第 {first} 秒首次报警"
        mu,sd = cal[index]
        print(name, f"正常均值 {mu:.5f} Pa，标准差 {sd:.5f} Pa，{msg}")
        table(dest, "通道"+str(index+1)+".csv",["time_s","z","positive","negative","h","k"],
              ((i,round(val,5),round(up,5),round(down,5),a.h,a.k)
               for i,(val,(up,down)) in enumerate(zip(z[index],history))))
        curves = [("正向累积量",[r[0] for r in history]),("负向累积量",[r[1] for r in history])]
        note = f"k = {a.k:g}，h = {a.h:g}。{msg}。看第 19–25 秒的 CSV，找出首次严格越过阈值的样本。"
        panels.append(chart(name,curves,note,pressure=False,limit=a.h,onset=None if a.case=="N" else 20))
    t,kind = decide(z,rise_rate(data),a.k,a.h)
    if a.case!="N":
        print("首次检出延迟", "漏检" if t is None else "提前报警" if t<20 else f"{t-20} 秒")
    direction = "主表偏差" if kind=="B" else SCENARIOS.get(kind,("多通道报警，需要复核",))[0]
    print(f"完整 80 秒后推定方向  {direction}，压升率 {rise_rate(data):.4f} Pa/s")
    print("下一次只改 --h 或 --case 中的一项。注意分型时间和首次报警时间不同。")
    page(dest,"03　两路残差与报警 · "+a.case,panels)


if __name__ == "__main__":
    main()
