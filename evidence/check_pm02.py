"""Check the published PM02 summaries, not the unexported sensor traces."""
import csv
from math import isclose, sqrt
from pathlib import Path

HERE = Path(__file__).resolve().parent
MTORR_PER_PA = 1000 / 133.322368


def read(name):
    with (HERE / name).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def require(condition, label):
    if not condition:
        raise ValueError(label)


def main():
    jobs = read("pm02.csv")
    windows = read("pm02-windows.csv")
    require([r["case"] for r in jobs] == ["1", "2"], "expected two work orders")
    require(len(windows) == 6, "expected six windows")
    for job, action, task in zip(jobs, ["恢复供气支路", "检修回读通道"], ["L02-W17", "L02-W14"]):
        key = job["case"]
        group = [r for r in windows if r["case"] == key]
        require([r["window"] for r in group] == ["1", "2", "3"], "window order")
        require(job["alarm"] == "F101" and job["wafer"] == "L01-W01", "incident")
        require(float(job["alarm_s"]) == 159 and float(job["sample_s"]) == 206, "sampling")
        target = float(job["set_sccm"])
        pv = float(job["indicated_sccm"])
        base = float(job["baseline_pct"])
        change = float(job["apc_pct"]) - base
        rise = float(job["rise_sccm"])
        require((target, pv) == (180, 126), "flow observation")
        require(abs(float(job["pressure_Pa"]) * MTORR_PER_PA - 20) < .01, "pressure")
        require(isclose(base, 48.754311, abs_tol=.000001), "valve baseline")
        # These tolerances check this example only. They are not maintenance criteria.
        if key == "1":
            require(abs(rise - pv) < .01 and abs(change + 8.11) < .01, "supply")
            require(abs(float(job["repeat_sccm"]) - rise) < .001, "repeat")
        else:
            require(abs(rise - target) < .01 and abs(change) < .01, "readback")
            require(not job["repeat_sccm"], "unexpected repeat")
        require(job["action"] == action and job["check_wafer"] == "L02-W04", "action")
        require((job["check_return"], job["release"], job["next_task"]) ==
                ("pass", "released", task), "return and dispatch")
        print(f'{key}  {100 * (pv / target - 1):.1f}%  APC {(0 if abs(change) < .005 else change):+.2f} pp  '
              f'{rise:.2f} sccm  {action}  {task}')
        for w in group:
            flow, pressure, apc = (float(w[k]) for k in ("f01_sccm", "pressure_Pa", "apc_pct"))
            require(abs(flow - target) < 4, "F-01 outside band")
            require(abs(pressure - 20 / MTORR_PER_PA) < .08, "pressure outside band")
            require(abs(apc - base) < max(2.5, 3.5 * 2.5 / sqrt(10)), "APC outside band")
            require(w["result"] == "pass", "exported verdict")
            print(f'  {w["window"]}  {flow:.1f} sccm  {pressure * MTORR_PER_PA:.2f} mTorr  {apc:.1f}%')
    print("PASS 2 PM02 summaries / 6 windows / 2 dispatches")


if __name__ == "__main__":
    main()
