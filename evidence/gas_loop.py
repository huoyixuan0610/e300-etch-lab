"""薄膜与干法刻蚀设备的简化气路。独立的通气阶段，不执行前五课的隔离动作。"""
import math
from typing import NamedTuple

from model import Q0, S0, next_pressure


# 1 sccm = 标准状态下每分钟 0.001 L。这里取 0 °C、101325 Pa，腔内恒温 25 °C。
SCCM_TO_LOAD = 101325 * 0.001 / 60 * (298.15 / 273.15)
BASE_FLOW = 10.0
STEP_TIME = 10
END_TIME = 80
BASE_OPEN = 0.25
MFC_TAU = 2.0
VALVE_TAU = 1.5


def gas_load(flow_sccm):
    """背景气体负荷加上 MFC 主动送入的气体负荷，单位 Pa·L/s。"""
    return Q0 + flow_sccm * SCCM_TO_LOAD


P_SET = gas_load(BASE_FLOW) / S0


class Sample(NamedTuple):
    time_s: int
    set_sccm: float
    flow_sccm: float
    pressure_Pa: float
    command_pct: float
    open_pct: float
    speed_L_s: float


def speed_at(opening):
    """简化串联气路。泵抽速 20 L/s，阀流导假设为 20 × 开度比例 L/s。"""
    conductance = 20 * opening
    return 20 * conductance / (20 + conductance)


def follow(value, goal, tau):
    """一阶响应，每次走 1 s。"""
    return goal + (value - goal) * math.exp(-1 / tau)


def run(flow=20.0, delivery=1.0, mode="fixed"):
    """固定开度、压力反馈或阀位卡住。相同进气历史便于逐秒比较。"""
    if not 0 <= flow <= 30 or not 0 <= delivery <= 1:
        raise ValueError("本练习中流量范围为 0 到 30 sccm，供给比例为 0 到 1。")
    if mode not in ("fixed", "apc", "stuck"):
        raise ValueError("可用模式为 fixed、apc、stuck。")
    pressure = P_SET
    actual = BASE_FLOW
    opening = BASE_OPEN
    integral = 0.0
    rows = []
    for t in range(END_TIME + 1):
        # 记录当前读数与刚发出的指令。第 10 秒改设定，下一行才出现响应。
        setting = BASE_FLOW if t < STEP_TIME else flow
        goal = BASE_FLOW if t < STEP_TIME else setting * delivery
        command = BASE_OPEN
        if mode != "fixed":
            # 腔压偏高时开大排气阀。PI 只使用压力读数，不读取故障设定。
            error = pressure - P_SET
            raw = BASE_OPEN + 0.15 * error + integral
            command = min(1.0, max(0.0, raw))
            if 0 < raw < 1 or (raw >= 1 and error < 0) or (raw <= 0 and error > 0):
                integral += 0.03 * error
        rows.append(Sample(t, setting, actual, pressure, 100 * command,
                           100 * opening, speed_at(opening)))

        # 近似用下一秒末的流量、阀位代表该秒，复用前几课的压力更新函数。
        actual = follow(actual, goal, MFC_TAU)
        if mode == "apc":
            opening = follow(opening, command, VALVE_TAU)
        pressure = next_pressure(pressure, speed_at(opening), gas_load(actual))
    return rows
