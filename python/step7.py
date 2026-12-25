"""第七课。重放第六课的进气过程，比较固定排气和 APC 闭环调压。"""
from gas_loop import P_SET, run
from gas_report import flow_plot, options, plot, save


def main():
    args = options("对照同一进气条件下的腔压和排气阀位", apc=True)
    mode = "stuck" if args.stuck else "apc"
    name = "APC 阀位卡住" if args.stuck else "APC 正常调节"
    baseline = run(args.flow, args.delivery)
    rows = run(args.flow, args.delivery, mode)
    print(f"{name}　目标压力 {P_SET:.3f} Pa。两组进气相同。")
    print("时间(s)   实流量(sccm)  固定阀(Pa)   APC(Pa)   指令(%)   开度(%)")
    for t in (0, 10, 11, 15, 20, 40, 60, 80):
        a, b = baseline[t], rows[t]
        print(f"{t:5d}      {b.flow_sccm:8.3f}   {a.pressure_Pa:8.3f}  {b.pressure_Pa:8.3f}"
              f"  {b.command_pct:8.2f}  {b.open_pct:8.2f}")
    print("压力偏高时，阀门指令往哪边走？实际开度有没有跟上？")
    pressure = plot("同样的进气，两种排气方式", "Pa",
                    [(name, [r.pressure_Pa for r in rows], False),
                     ("固定开度", [r.pressure_Pa for r in baseline], False),
                     ("目标压力", [P_SET] * len(rows), False)],
                    f"第 80 秒，固定阀 {baseline[-1].pressure_Pa:.3f} Pa，"
                    f"反馈调节组 {rows[-1].pressure_Pa:.3f} Pa。读数相同时曲线重合。")
    valve = plot("排气阀有没有跟随控制指令", "%",
                 [("模拟开度", [r.open_pct for r in rows], False),
                  ("阀位指令", [r.command_pct for r in rows], True)],
                 "这套模型里，开度越大，有效抽速越高。指令持续顶到上限时，还要看实际开度和进气流量。")
    save("07_APC_" + mode, args, {"固定阀": baseline, "压力反馈": rows},
         "07　" + name, [pressure, valve, flow_plot(rows)])


if __name__ == "__main__":
    main()
