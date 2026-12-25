"""40 L 教学真空腔。只有合成数据，不连接任何实物。"""
import math
import random
from typing import NamedTuple

V = 40.0       # 腔体容积，L
P0 = 100.0     # 起始绝对压力，Pa
S0 = 4.0       # 正常腔口有效抽速，L/s
Q0 = 0.4       # 正常总气体负荷，Pa·L/s
CUT = 60       # 第 60 秒记录最后一次抽气读数，之后模拟隔离
END = 80
TARGET = 2.0   # 为本实验自定的目标，Pa


class Point(NamedTuple):
    t: int
    main: float
    ref: float


def next_pressure(p, s, q):
    """把压力向前推一秒。假设这一秒内抽速与进气负荷不变。"""
    if s == 0:                   # 隔离后没有抽气，只有气体负荷
        return p + q / V
    floor = q / s                # 继续抽气足够久时的平衡压力
    return floor + (p - floor) * math.exp(-s / V)


def simulate(speed=S0, load=Q0, bias=0.0, onset=1, seed=None):
    """onset 为首个受影响的采样时刻。seed 为空时两表均无噪声。"""
    if speed <= 0 or load < 0 or not all(map(math.isfinite, (speed, load, bias))):
        raise ValueError("抽速应为正值，气体负荷不能为负，各参数须有限")
    rng = random.Random(seed)
    p = P0
    samples = []
    for t in range(END + 1):
        changed = t >= onset
        s = speed if changed else S0
        q = load if changed else Q0
        if t > 0:
            p = next_pressure(p, s if t <= CUT else 0, q)
        # 两表测量同一压力。主表可以存在偏差，两表噪声相互独立。
        noise_a = rng.gauss(0, 0.04) if seed is not None else 0
        noise_b = rng.gauss(0, 0.04) if seed is not None else 0
        a = p + (bias if changed else 0) + noise_a
        b = p + noise_b
        samples.append(Point(t, a, b))
    return samples


def target_time(data):
    return next((v.t for v in data if v.t <= CUT and v.main <= TARGET), None)


def rise_rate(data):
    # 用参考表的隔离段首尾两点计算平均压升率。
    return (data[END].ref - data[CUT].ref) / (END - CUT)
