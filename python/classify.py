"""练习 D。读取练习 C 的三组记录，根据流量和阀位跟踪误差判断异常方向。"""
from math import isfinite
from statistics import mean
from gas_loop import P_SET
from tracking import RECORDS, ROOT, read_window, tracking_error


def classify(flow_error, valve_error, pressure):
    # 三个输入依次是流量误差(sccm)、阀位误差(百分点)、平均腔压(Pa)。
    # 以下数值仅用于这三组稳态仿真。等于界限时不触发。
    if flow_error > 1:          # D1  实际流量比设定值低超过 1 sccm
        return "供气不足"
    elif abs(valve_error) > 5:  # D2  实际开度偏大或偏小超过 5 个百分点
        return "阀位异常"
    elif abs(pressure - P_SET) > 0.1:
        return "待复核"
    else:
        return "正常"


# 下方为输入检查、测试和读表部分，不需要修改。
def diagnose(flow, valve, pressure):
    if not all(isfinite(x) for x in (flow, valve, pressure)) or pressure <= 0:
        return "待复核"
    # 供气过量及两项同时越界超出本题的单故障假设。
    if flow < -1 or (flow > 1 and abs(valve) > 5):
        return "待复核"
    return classify(flow, valve, pressure)


def check_rules():
    cases = [
        ("D1", 6, 0, P_SET, "供气不足"),
        ("D1", 1.1, 0, P_SET, "供气不足"),
        ("D1", 1, 0, P_SET, "正常"),
        ("D2", 0, 75, 9.3, "阀位异常"),
        ("D2", 0, -6, P_SET, "阀位异常"),
        ("D2", 0, 5, P_SET, "正常"),
        ("复核", 0, 0, P_SET + 1, "待复核"),
        ("复核", 6, 75, P_SET, "待复核"),
    ]
    for step, flow, valve, pressure, expected in cases:
        result = diagnose(flow, valve, pressure)
        if result != expected:
            print(f"{step} 待检查。流量误差 {flow} sccm，阀位误差 {valve} 个百分点，腔压 {pressure:.3f} Pa。")
            print(f"应判断为「{expected}」，现在得到「{result}」。")
            if step == "D2":
                print("D1 已通过。检查 elif 中的绝对值和大于号。")
            return False
    return True


def summarize(rows):
    flow = mean(tracking_error(float(r["set_sccm"]), float(r["flow_sccm"])) for r in rows)
    valve = mean(tracking_error(float(r["command_pct"]), float(r["open_pct"])) for r in rows)
    pressure = mean(float(r["pressure_Pa"]) for r in rows)
    return flow, valve, pressure


def main():
    if tracking_error(20, 14) != 6:
        print("请先检查练习 C 的 tracking_error。")
        return
    if not check_rules():
        return
    print("第 60 至 80 秒的均值。分类只读取三个数值。")
    print("编号   流量误差(sccm)   阀位误差(百分点)   腔压(Pa)   判断")
    labels = {"正常调压": "正常", "供气不足": "供气不足", "阀位卡住": "阀位异常"}
    correct = 0
    for i, (name, folder) in enumerate(RECORDS, 1):
        path = ROOT / folder
        try:
            flow, valve, pressure = summarize(read_window(path))
        except (OSError, KeyError, ValueError) as exc:
            print(f"对照未完成，请检查 {path}。{exc}")
            return
        predicted = diagnose(flow, valve, pressure)
        print(f"{i:>3}    {flow:11.3f}      {valve:12.3f}   {pressure:9.3f}   {predicted}")
        correct += predicted == labels[name]
    if correct == len(RECORDS):
        print(f"D 通过。三组已知仿真记录符合预期 {correct}/{len(RECORDS)}。")
    else:
        print(f"记录复核。当前符合预期 {correct}/{len(RECORDS)}，请检查判断条件。")


if __name__ == "__main__":
    main()
