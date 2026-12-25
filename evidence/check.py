"""Recompute the standalone 40 L examples. Offline, Python 3.10+, no packages."""
import csv
import math
from collections import Counter
from pathlib import Path
from random import Random

from gas_loop import (BASE_FLOW, BASE_OPEN, MFC_TAU, VALVE_TAU,
                      STEP_TIME, END_TIME, follow, run)
from model import simulate, target_time, rise_rate

HERE = Path(__file__).resolve().parent
SEEDS = range(30042, 30142)
LOSSES = (0, 2, 3, 4, 5, 10, 30)
REFERENCE_VALUES = (0.50, 0.30)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(name):
    with (HERE / name).open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def compare_series(name, generated, columns):
    rows = read(name)
    require(len(rows) == len(generated) == END_TIME + 1, f"{name}: length")
    for t, (row, point) in enumerate(zip(rows, generated)):
        for col, value in zip(columns, point, strict=True):
            # CSV values were rounded to six decimal places.
            require(math.isclose(float(row[col]), value, abs_tol=5.1e-7, rel_tol=0),
                    f"{name}: {col} at {t} s")
    return rows


# filename, noise seed, pump speed (L/s), load (Pa L/s), crossing (s), slope (Pa/s)
PUMP_CASES = (
    ("pump-normal.csv",   60005, 4.0, 0.4, 40,   0.00698),
    ("pump-slow.csv",     60004, 2.0, 0.4, None, 0.00932),
    ("pump-timeout.csv",  60006, 4.0, 8.4, None, 0.20830),
    ("pump-restored.csv", 60006, 4.0, 0.4, 40,   0.00830),
)


def pumping():
    for name, seed, speed, load, hit, expected_rate in PUMP_CASES:
        data = simulate(speed=speed, load=load, onset=15, seed=seed)
        rows = compare_series(name, data, ("time_s", "main_Pa", "ref_Pa"))
        require(all(r["phase"] == ("pump" if t <= 60 else "isolate")
                    for t, r in enumerate(rows)), name + ": wrong phase")
        # Cross-check the published five-decimal values directly from the CSV.
        rate = (float(rows[80]["ref_Pa"]) - float(rows[60]["ref_Pa"])) / 20
        require(round(rate, 5) == round(rise_rate(data), 5) == expected_rate,
                f"{name}: unexpected isolation slope {rate}")
        csv_hit = next((t for t in range(61) if float(rows[t]["main_Pa"]) <= 2), None)
        require(csv_hit == target_time(data) == hit, name + ": unexpected first crossing")
        result = "timeout" if hit is None else f"{hit} s"
        print(f"{name:20}  {rate:.5f} Pa/s   target 2 Pa: {result}")


def apc():
    for name, delivery, mode in (
        ("normal.csv", 1.0, "apc"),
        ("underfeed.csv", 0.7, "apc"),
        ("stuck.csv", 1.0, "stuck"),
    ):
        data = run(flow=20, delivery=delivery, mode=mode)
        end = data[-1]
        compare_series(name, data, end._fields)
        print(f"{name:20}  {end.flow_sccm:.1f} sccm   {end.pressure_Pa:.3f} Pa   "
              f"cmd {end.command_pct:.1f}% / actual {end.open_pct:.1f}%")


def residuals(clean, seed):
    """Readout noise only. Predict t from the command at t-1, without labels."""
    rng = Random(seed)
    expected_flow, expected_angle = BASE_FLOW, BASE_OPEN * 100
    flow, valve = [], []
    for r in clean:
        df, dv, _dp = (rng.gauss(0, sigma) * 2 for sigma in (0.5, 2.5, 0.04))
        # Fixed teaching scales, respectively 1 sccm and 5 percentage points.
        flow.append(expected_flow - (r.flow_sccm + df))
        valve.append((expected_angle - (r.open_pct + dv)) / 5)
        expected_flow = follow(expected_flow, r.set_sccm, MFC_TAU)
        expected_angle = follow(expected_angle, r.command_pct, VALVE_TAU)
    return flow, valve


def first_alarm(residual, k, h=10):
    pos = neg = 0.0
    for t in range(5, len(residual)):
        pos = max(0.0, pos + residual[t] - k)
        neg = min(0.0, neg + residual[t] + k)
        if pos > h or neg < -h:
            return t, pos > h
    return None, False


def score(loss, f, v, positive):
    """Labels are used only for scoring. Delay counts a valid flow alarm separately."""
    start = STEP_TIME + 1
    delay = f - start if loss and positive and f is not None and f >= start else None
    if not loss:
        verdict = "正常误报" if f is not None or v is not None else "未误报"
    elif any(t is not None and t < start for t in (f, v)):
        verdict = "早报"
    elif f is None:
        verdict = "漏报" if v is None else "错通道"
    elif v is not None:
        verdict = "双通道报警"
    else:
        verdict = "仅目标方向报警" if positive else "反向报警"
    return verdict, delay


def verify_replays():
    saved = {}
    for row in read("replays.csv"):
        key = (int(row["少供百分比"]), int(row["种子"]), float(row["流量k"]))
        require(key not in saved, f"duplicate {key}")
        saved[key] = tuple(row[name] for name in
                           ("流量首报_s", "阀位首报_s", "回放评价", "有效流量延迟_s"))
    require(len(saved) == 1400, "unexpected number of trials")
    counts = Counter()
    for loss in LOSSES:
        clean = run(flow=20, delivery=1 - loss / 100, mode="apc")
        for seed in SEEDS:
            flow, valve = residuals(clean, seed)
            v, _ = first_alarm(valve, 0.50)
            for k in REFERENCE_VALUES:
                f, positive = first_alarm(flow, k)
                verdict, delay = score(loss, f, v, positive)
                key = (loss, seed, k)
                got = tuple("" if x is None else str(x) for x in (f, v, verdict, delay))
                require(got == saved.pop(key, None), f"replay mismatch {key} {got}")
                counts[loss, k] += int(delay is not None if loss else verdict == "正常误报")
    require(not saved, "unmatched replay rows")
    for k, expected in [(0.50, (14, 66, 0)), (0.30, (67, 95, 1))]:
        hits2, hits3, false = counts[2, k], counts[3, k], counts[0, k]
        require((hits2, hits3, false) == expected, f"unexpected summary for k={k}")
        print(f"k={k:.2f}   2% underfeed {hits2}/100   3% underfeed {hits3}/100   "
              f"normal false alarms {false}/100")


if __name__ == "__main__":
    pumping()
    apc()
    verify_replays()
    print("PASS  7 traces x 81 samples and 1,400 paired replay rows")
