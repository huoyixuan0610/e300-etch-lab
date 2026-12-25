"""第六课。固定排气侧，只改变 MFC 的进气量。"""
from gas_loop import BASE_FLOW, STEP_TIME, gas_load, run
from gas_report import flow_plot, options, plot, save
from model import S0


def main():
    title = "06　固定抽速，观察 MFC 进气和腔压"
    args = options(title)
    rows = run(args.flow, args.delivery)
    equilibrium = gas_load(args.flow * args.delivery) / S0
    print(f"MFC 实验　有效抽速保持 {S0:g} L/s，持续通气，不做隔离。")
    print(f"{STEP_TIME} 秒时设定从 {BASE_FLOW:g} 改为 {args.flow:g} sccm。供给比例 {args.delivery:.0%}。")
    print("时间(s)    设定(sccm)    实流量(sccm)    腔压(Pa)")
    for t in (0, 10, 11, 15, 20, 40, 60, 80):
        r = rows[t]
        print(f"{t:5d}       {r.set_sccm:7.2f}       {r.flow_sccm:8.3f}      {r.pressure_Pa:7.3f}")
    print(f"按最终供给量计算的平衡压力为 {equilibrium:.3f} Pa。")
    print("看第 20 秒。流量和压力，哪个更接近自己的最终值？")
    pressure = plot("排气不变时的腔压", "Pa",
                    [("腔压", [r.pressure_Pa for r in rows], False),
                     ("最终平衡压力", [equilibrium] * len(rows), False)],
                    f"起点 {rows[0].pressure_Pa:.3f} Pa，第 20 秒 {rows[20].pressure_Pa:.3f} Pa，"
                    f"第 80 秒 {rows[-1].pressure_Pa:.3f} Pa。此时持续进气，前五课的抽空标准不适用。")
    save("06_MFC", args, {"进气记录": rows}, title, [flow_plot(rows), pressure])


if __name__ == "__main__":
    main()
