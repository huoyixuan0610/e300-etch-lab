"""只读自检，不生成个人实验记录。运行 python python/check.py。"""
import math
import unittest
from model import simulate, target_time, rise_rate
from detector import calibrate, standardize, cusum, dataset, select, evaluate, decide
from step2 import SCENARIOS
from step5 import make_cases, retest


class Checks(unittest.TestCase):
    def test_ideal(self):
        data = simulate()
        self.assertEqual(len(data),81)
        self.assertEqual(target_time(data),40)
        self.assertAlmostEqual(data[60].main,.1+99.9*math.exp(-6))
        self.assertAlmostEqual(rise_rate(data),.01)
        self.assertIsNone(target_time(simulate(speed=2.5)))
        self.assertAlmostEqual(rise_rate(simulate(speed=2.5)),.01)

    def test_input(self):
        for value in (0,-1,math.inf,math.nan):
            with self.assertRaises(ValueError):
                simulate(speed=value)

    def test_onset_and_faults(self):
        for key,(_,kw) in SCENARIOS.items():
            seq = simulate(**kw,onset=15)
            self.assertEqual(seq[:15],simulate()[:15])
            self.assertEqual(target_time(seq) is None,key!="N")
            self.assertEqual(rise_rate(seq)>.025,key=="Q")
            self.assertEqual(seq[60].main!=seq[60].ref,key=="B")

    def test_course_recurrence(self):
        self.assertEqual(cusum([99]*5+[1.5,1.5,1.5],.5,2)[0],7)
        self.assertEqual(cusum([0]*5+[-1.5,-1.5,-1.5],.5,2)[0],7)
        self.assertIsNone(cusum([0]*12,.5,2)[0])

    def test_examples(self):
        cal = calibrate()
        for key,(_,kw) in SCENARIOS.items():
            data = simulate(**kw,onset=15,seed=4001)
            self.assertEqual(decide(standardize(data,cal),rise_rate(data),.5,8)[1],key)
        for bias in (.12,-.12):
            z=standardize(simulate(bias=bias,onset=20,seed=4001),cal)
            t,hist = cusum(z[1],.5,8)
            self.assertGreaterEqual(t,20)
            self.assertGreater(hist[t][0] if bias>0 else -hist[t][1],8)

    def test_split(self):
        c=calibrate()
        grid=select(dataset(2000,30,c))
        self.assertEqual(len(grid),20)
        self.assertEqual(grid[0][0:2],[.25,12])
        m,rows=evaluate(dataset(3000,50,c),*grid[0][:2])
        self.assertEqual(len(rows),200)
        self.assertEqual(m[3]+m[4]+m[5],150)
        self.assertEqual(sum(row[-1] for row in rows),m[7])
        self.assertEqual(m[2:6],[1,0,5,145])

    def test_blind(self):
        for key,before,seed in make_cases(101):
            self.assertEqual(retest(key,key,seed),simulate(seed=seed))
            for choice in SCENARIOS:
                if key!=choice:
                    self.assertEqual(retest(key,choice,seed),before)


if __name__ == "__main__":
    unittest.main(verbosity=2)
