"""在内存检查第 6 至 14 课。不会生成个人实验文件。"""
import math
import unittest

from gas_loop import P_SET, STEP_TIME, gas_load, run, speed_at
from model import Q0, S0
from step8 import replay, verdict
from step9 import add_noise, assess
from step10 import DEV, TEST, rank, sweep, trial
from step11 import SEEDS, detected_by_time, experiment
from step12 import HOLDOUT, compare
from step13 import paired_stats, examples
import step14 as repair


class GasTests(unittest.TestCase):
    def test_standard_flow_conversion(self):
        self.assertEqual(gas_load(0), Q0)
        self.assertAlmostEqual((gas_load(1) - Q0) * 273.15 / 298.15, 1.68875)
        self.assertEqual(speed_at(0.25), S0)

    def test_constant_flow(self):
        for mode in ("fixed", "apc", "stuck"):
            for r in run(10, mode=mode):
                self.assertAlmostEqual(r.pressure_Pa, P_SET)
                self.assertAlmostEqual(r.open_pct, 25)

    def test_causal_step_and_equilibrium(self):
        records = run()
        self.assertEqual([r.time_s for r in records], list(range(81)))
        before = records[STEP_TIME]
        self.assertEqual((before.set_sccm, before.flow_sccm), (20, 10))
        self.assertAlmostEqual(before.pressure_Pa, P_SET)
        self.assertAlmostEqual(records[11].flow_sccm, 20 - 10 * math.exp(-.5))
        self.assertTrue(all(r.speed_L_s == 4 for r in records))
        self.assertAlmostEqual(records[-1].pressure_Pa, gas_load(20) / 4, delta=0.01)

    def test_short_supply(self):
        records = run(20, .7)
        self.assertEqual(records[:11], run()[:11])
        self.assertAlmostEqual(records[-1].flow_sccm, 14)
        self.assertLess(records[-1].pressure_Pa, run()[-1].pressure_Pa)

    def test_feedback_only_changes_exhaust(self):
        for fraction in (1.0, .7):
            fixed, apc = run(20, fraction), run(20, fraction, "apc")
            self.assertEqual([r.flow_sccm for r in fixed], [r.flow_sccm for r in apc])
            self.assertGreater(apc[11].command_pct, apc[11].open_pct)
            self.assertAlmostEqual(apc[-1].pressure_Pa, P_SET, delta=.01)
            self.assertAlmostEqual(apc[-1].speed_L_s, gas_load(20 * fraction) / P_SET, delta=.01)
        self.assertLess(run(20, .7, "apc")[-1].open_pct, run(mode="apc")[-1].open_pct)

    def test_stuck(self):
        stuck = run(mode="stuck")
        self.assertEqual([r.pressure_Pa for r in stuck], [r.pressure_Pa for r in run()])
        self.assertEqual(stuck[-1].open_pct, 25)
        self.assertEqual(stuck[-1].command_pct, 100)

    def test_saturation_and_limits(self):
        for flow in (0, 30):
            rows = run(flow, mode="apc")
            self.assertTrue(all(0 <= r.open_pct <= 100 and 0 <= r.command_pct <= 100
                                and 0 < r.pressure_Pa < math.inf for r in rows))
        self.assertGreater(run(30, mode="apc")[-1].pressure_Pa, P_SET)
        for bad in (-1, 31, math.inf, math.nan):
            with self.assertRaises(ValueError):
                run(bad)
            with self.assertRaises(ValueError):
                run(delivery=bad)
        with self.assertRaises(ValueError):
            run(mode="invalid")


class GasCusumTests(unittest.TestCase):
    def test_healthy_changes_no_false_alarm(self):
        for setting in (0, 10, 15, 20, 30):
            flow, valve = replay(run(setting, mode="apc"))
            self.assertIsNone(flow.first)
            self.assertIsNone(valve.first)
            self.assertEqual(flow.expected[10], 10)

    def test_different_channels(self):
        for mode, supply, expected in (("apc", .7, (12, None)), ("stuck", 1, (None, 16))):
            rows = run(20, supply, mode)
            a, b = replay(rows)
            self.assertEqual((a.first, b.first), expected)
            # 任意截短到首报之前，不能看到未来才发生的报警。
            t = a.first if a.first is not None else b.first
            self.assertTrue(all(c.first is None for c in replay(rows[:t])))
            self.assertEqual(tuple(c.first for c in replay(rows[:t+1])), expected)
        self.assertEqual(replay(run(20, .7, "apc"), h=10)[0].first, 14)

    def test_negative_and_mixed(self):
        rows = run(mode="apc")
        high = [r._replace(flow_sccm=r.flow_sccm+2) if r.time_s >= 40 else r for r in rows]
        self.assertEqual(verdict(*replay(high)), "供气偏高")
        self.assertEqual(verdict(*replay(run(20, .7, "stuck"))), "两路均报警，待复核")

    def test_bad_samples(self):
        samples = run(mode="apc")
        for bad in ([], samples[1:], samples[:20]+samples[21:],
                    [samples[0]._replace(flow_sccm=math.nan)]):
            with self.assertRaises(ValueError):
                replay(bad)
        for h in (0, -1, math.nan):
            with self.assertRaises(ValueError):
                replay(samples, h=h)


class ReadoutNoiseTests(unittest.TestCase):
    def test_repeatable_and_paired(self):
        rows = run(20, .7, "apc")
        sample = add_noise(rows, 42, 1)
        self.assertEqual(sample, add_noise(rows, 42, 1))
        self.assertNotEqual(sample, add_noise(rows, 43, 1))
        self.assertEqual(add_noise(rows, 42, 0), rows)
        for clean, once, twice in zip(rows, sample, add_noise(rows, 42, 2)):
            for field in ("flow_sccm", "open_pct", "pressure_Pa"):
                x, y, z = (getattr(r, field) for r in (clean, once, twice))
                self.assertAlmostEqual(z - x, 2 * (y - x))
            for field in ("time_s", "set_sccm", "command_pct", "speed_L_s"):
                self.assertEqual(getattr(clean, field), getattr(once, field))

    def test_no_feedback_from_pressure(self):
        rows = run(mode="apc")
        pressure_only = [r._replace(pressure_Pa=r.pressure_Pa + .5) for r in rows]
        self.assertEqual(replay(rows), replay(pressure_only))
        for value in (-1, math.inf, math.nan):
            with self.assertRaises(ValueError):
                add_noise(rows, 42, value)

    def test_scoring(self):
        healthy = replay(run(mode="apc"))
        low = replay(run(20, .7, "apc"))
        stuck = replay(run(mode="stuck"))
        self.assertEqual(assess("正常调压", *healthy), "未误报")
        self.assertEqual(assess("正常调压", *low), "正常误报")
        self.assertEqual(assess("供气不足", *low), "仅目标方向报警")
        self.assertEqual(assess("阀位卡住", *stuck), "仅目标方向报警")
        self.assertEqual(assess("供气不足", *healthy), "漏报")
        self.assertEqual(assess("供气不足", *stuck), "错通道")
        self.assertEqual(assess("供气不足", low[0], stuck[1]), "双通道报警")
        self.assertEqual(assess("供气不足", low[0]._replace(first=10), low[1]), "早报")


class ThresholdTests(unittest.TestCase):
    def test_paired_and_disjoint(self):
        self.assertTrue(set(DEV).isdisjoint(TEST))
        cases = [("供气不足", run(20, .7, "apc"))]
        result = sweep(cases, [42, 64], [5, 8])
        self.assertEqual([r.seed for r in result[5]], [r.seed for r in result[8]])
        self.assertEqual([r.flow_time for r in result[5]], [12, 13])
        # 种子 64 的流量正累积在第 13 秒为 7.869，第 14 秒才超过 8。
        self.assertEqual([r.delay for r in result[8]], [2, 3])
        self.assertEqual(result[5][1].outcome, "双通道报警")
        self.assertEqual(result[5][1].delay, 2)

    def test_miss_and_valve_onset(self):
        miss = trial("供气不足", 0, run(mode="apc"), 5)
        self.assertEqual(miss.outcome, "漏报")
        self.assertIsNone(miss.delay)
        self.assertEqual(rank([miss])[:2], (1, math.inf))
        stuck = trial("阀位卡住", 0, run(mode="stuck"), 5)
        self.assertEqual(stuck.delay, 16 - 12)

    def test_rank_prefers_fewer_failures_then_lower_delay(self):
        fast = trial("供气不足", 0, run(20, .7, "apc"), 5)
        slow = trial("供气不足", 0, run(20, .7, "apc"), 8)
        extra = fast._replace(outcome="双通道报警", valve_time=35)
        self.assertLess(rank([slow]), rank([extra]))
        self.assertLess(rank([fast]), rank([slow]))


class SeverityTests(unittest.TestCase):
    def test_new_seeds_and_same_severe_case(self):
        self.assertTrue(set(SEEDS).isdisjoint(set(DEV) | set(TEST)))
        seeds = range(42, 46)
        original = sweep([("供气不足", run(20, .7, "apc"))], seeds, [10])[10]
        self.assertEqual(experiment(30, seeds), original)
        self.assertEqual(experiment(0, seeds)[0].label, "正常调压")
        for loss in (-1, 101, math.nan):
            with self.assertRaises(ValueError):
                experiment(loss, seeds)

    def test_counts_include_missed_trials_in_denominator(self):
        rows = experiment(3)
        curve = detected_by_time(rows)
        self.assertEqual(len(rows), 100)
        self.assertEqual(curve[:11], [0] * 11)
        self.assertEqual(curve, sorted(curve))
        self.assertEqual(curve[-1], sum(r.delay is not None for r in rows))
        self.assertGreater(curve[-1], 0)
        self.assertLess(curve[-1], len(rows))
        self.assertEqual(detected_by_time(experiment(0))[-1], 0)

    def test_paired_flow_response(self):
        severe, mild = experiment(30), experiment(3)
        for a, b in zip(severe, mild):
            self.assertEqual(a.seed, b.seed)
            if b.delay is not None:
                self.assertLessEqual(a.delay, b.delay)


class FlowReferenceTests(unittest.TestCase):
    def test_reproduce_previous_baseline(self):
        for loss in (0, 2, 3, 5):
            seeds = range(20042, 20047)
            pair = compare(loss, seeds, (0.5, 0.3))
            self.assertEqual(pair[0.5], experiment(loss, seeds))
            self.assertEqual([r.seed for r in pair[0.5]], [r.seed for r in pair[0.3]])

    def test_holdout_and_valve(self):
        self.assertTrue(set(HOLDOUT).isdisjoint(set(DEV) | set(TEST) | set(SEEDS)))
        rows = compare(0, [10062, 81], (0.5, 0.1))
        self.assertEqual([r.valve_time for r in rows[0.5]], [r.valve_time for r in rows[0.1]])
        self.assertEqual(rows[0.5][0].flow_time, 55)
        with self.assertRaises(ValueError):
            compare(-1, SEEDS, (0.5,))

    def test_more_detections_and_more_false_alarms(self):
        values = (0.5, 0.3, 0.1)
        normal = compare(0, SEEDS, values)
        mild = compare(2, SEEDS, values)
        self.assertEqual([sum(r.outcome == "正常误报" for r in normal[k]) for k in values],
                         [1, 2, 29])
        self.assertEqual([sum(r.delay is not None for r in mild[k]) for k in values],
                         [8, 67, 98])


class PairedReviewTests(unittest.TestCase):
    def test_matched_denominator(self):
        hit = trial("供气不足", 1, run(20, .7, "apc"), 10)
        miss = trial("供气不足", 1, run(mode="apc"), 10)
        earlier = hit._replace(delay=hit.delay - 1)
        self.assertEqual(paired_stats([(hit, earlier), (miss, hit), (hit, miss), (miss, miss)]),
                         [1, 1, 1, 1, 1])
        self.assertEqual(paired_stats([(miss, hit)]), [0, 1, 0, 0, None])

    def test_three_cases(self):
        cases = {}
        for loss in (0, 2):
            result = compare(loss, [30042, 30045, 30104], (0.50, 0.30))
            cases[loss] = list(zip(result[0.50], result[0.30]))
        self.assertEqual(list(examples(cases)), [("新增检出", 2, 30042),
                                               ("正常误报", 0, 30104),
                                               ("仍然漏报", 2, 30045)])


class RecoveryTests(unittest.TestCase):
    def test_pressure_alone_and_reset_are_insufficient(self):
        base, fault, reset, *after = repair.run_case()
        for cycle in (fault, reset):
            self.assertTrue(repair.checks(cycle, base.avg)["腔压达标"])
            self.assertEqual(cycle.flow.first, 13)
            self.assertEqual(repair.diagnose(cycle, base.avg), repair.SHORTAGE)
        self.assertTrue(repair.passed((base, fault, reset, *after)))

    def test_alternative_explanations(self):
        base, fault, *_ = repair.run_case()
        offset = repair.simulate("同读数", fault.seed, bias=-6)
        stuck = repair.simulate("阀位", fault.seed, mode="stuck")
        self.assertAlmostEqual(fault.avg.measured, offset.avg.measured)
        self.assertEqual(repair.diagnose(offset, base.avg), repair.READOUT)
        self.assertEqual(repair.diagnose(stuck, base.avg), repair.STUCK)
        mixed = repair.simulate("叠加", fault.seed, .70, "stuck")
        self.assertEqual(repair.diagnose(mixed, base.avg), repair.REVIEW)

    def test_requires_three_distinct_successes(self):
        cycles = repair.run_case()
        self.assertFalse(repair.passed(cycles[:-1]))
        self.assertFalse(repair.passed((*cycles[:-1], cycles[-2])))
        self.assertFalse(repair.passed((*cycles[:-1], repair.simulate("未恢复", 40047, .7))))
        # 即使末段均值合格，早先出现报警也不能算作完整通过。
        cycles[-1].flow = cycles[-1].flow._replace(first=19)
        self.assertFalse(repair.passed(cycles))


if __name__ == "__main__":
    unittest.main(verbosity=2)
