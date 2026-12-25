"""对应课程 Task 4 的标准化与双侧 CUSUM，以及任务 5 的候选复核。"""
from dataclasses import dataclass
import random
from statistics import mean, stdev
from model import simulate, rise_rate

NORMAL = simulate()
START = 5   # 和课程一样跳过前几秒。本模型无 EKF，保留该值仅作统一观察窗。
GATE = 0.025  # Pa/s。预先设定的教学分界，不能从真实机台照搬。


def residuals(data):
    # 通道一用可信参考表看气体压力相对于正常模型的变化。
    # 通道二用两表差看主表是否与参考表不一致。
    return ([b - NORMAL[t].ref for t, a, b in data],
            [a - b for t, a, b in data])


def calibrate():
    # 只有正常模拟数据。固定方差白噪声使这里可以合并各秒的残差。
    values = [[], []]
    for seed in range(1000,1040):
        for dst, seq in zip(values, residuals(simulate(seed=seed))):
            dst.extend(seq[START:])
    return [(mean(v), max(stdev(v),1e-8)) for v in values]


def standardize(data, calibration):
    return [[(x-mu)/sd for x in seq]
            for seq,(mu,sd) in zip(residuals(data), calibration)]


def cusum(z, k, h):
    """正、负两侧分别累计。仅记录首次越界，后续轨迹继续输出便于解释。"""
    pos = neg = 0.0
    first = None
    history = []
    for t,value in enumerate(z):
        if t >= START:
            pos = max(0.0, pos + value - k)
            neg = min(0.0, neg + value + k)
            if first is None and (pos > h or neg < -h):
                first = t
        history.append((pos,neg))
    return first, history


def decide(features, slope, k, h):
    t_process, _ = cusum(features[0], k, h)
    t_meter, _ = cusum(features[1], k, h)
    first = min((t for t in (t_process,t_meter) if t is not None), default=None)
    if first is None:
        direction = "N"
    elif t_process is not None and t_meter is not None:
        direction = "?"  # 不强行给两个异常通道指定唯一原因
    elif t_meter is not None:
        direction = "B"
    elif slope > GATE:
        direction = "Q"
    else:
        direction = "S"
    return first,direction


@dataclass
class Run:
    kind: str
    onset: int
    values: list
    features: list
    slope: float


def dataset(start_seed, per_class, calibration):
    """每类生成多种起点和幅度。标签只用于生成和事后评估。"""
    cases = []
    for index,kind in enumerate("NSQB"):
        for i in range(per_class):
            seed = start_seed+index*100+i
            rng = random.Random(seed+900000)
            onset = rng.randint(12,30)
            args = {}
            if kind=="S":
                args["speed"] = 4 - rng.uniform(.015, .50)
            if kind=="Q":
                args["load"] = .4 + rng.uniform(.12, 1.60)
            if kind=="B":
                args["bias"] = rng.choice([-1,1])*rng.uniform(.02,.20)
            data = simulate(**args,onset=onset,seed=seed)
            cases.append(Run(kind,onset,data,standardize(data,calibration),rise_rate(data)))
    return cases


def evaluate(cases,k,h):
    false_alarm = early = missed = correct = 0
    delays, rows = [], []
    for i,case in enumerate(cases):
        t,pred = decide(case.features,case.slope,k,h)
        delay = ""
        if case.kind=="N":
            outcome = "正常" if t is None else "正常误报"
            false_alarm += t is not None
        elif t is None:
            missed += 1
            outcome = "漏检"
        elif t < case.onset:
            early += 1
            outcome = "早报"
        else:
            delay = t - case.onset
            delays.append(delay)
            outcome = "有效检出"
        # 早报即使最后分对了也记错。分型必须等到第80秒的压升数据可用。
        ok = pred == case.kind and outcome in ("正常","有效检出")
        correct += ok
        rows.append([i+1,case.kind,case.onset if case.kind!="N" else "",
                     t if t is not None else "",outcome,delay,round(case.slope,6),pred,int(ok)])
    metrics = [k,h,false_alarm,early,missed,len(delays),round(mean(delays),4) if delays else None,correct]
    return metrics,rows


def select(training):
    results = []
    for k in (0.25,0.5,0.75,1.0):
        for h in (3,5,8,12,16):
            results.append(evaluate(training,k,h)[0])
    # 先对比三种失败的总次数，再比较有效检出的平均延迟，最后按 k、h 固定破同分。
    return sorted(results,key=lambda r:(sum(r[2:5]), r[6] if r[6] is not None else float("inf"),r[0],r[1]))
