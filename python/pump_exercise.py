"""个人小练习。第一次运行会给出提示，两个 return 留给你亲自改。
不影响 step1 至 step5 的参考实现，不会修改以往结果。
"""
from model import simulate


def my_rise(p60, p80):
    # 练习 A：80 秒读数减 60 秒读数，再除以间隔的秒数。
        return (p80 - p60) / 20


def my_first_hit(data, target):
    # 练习 B：按顺序看每秒主表读数。只在 0 到 60 秒找首次达标时间。
    # 每个 point 都有 point.t、point.main、point.ref 三个字段。
    # 若未达到，返回 None。
    for point in data:
        if 0 <= point.t <= 60 and point.main <= target:
            return point.t
    return None


def check():
    for load, expected in [(0.4,0.01),(8.4,0.21)]:
        trace = simulate(load=load)
        result = my_rise(trace[60].ref,trace[80].ref)
        if result is None or abs(result-expected)>1e-7:
            print("A 待完成。看 p60 和 p80 两个参数，写出平均压升率。")
            return
    print("A 通过。两种负荷下的平均压升率都正确。")
    for speed, goal, expected in [(4,2,40),(4,1,48),(2.5,2,None),(4,100,0)]:
        result = my_first_hit(simulate(speed=speed),goal)
        if result!=expected:
            print(f"B 待完成。抽速 {speed} L/s，目标 {goal} Pa，预期 {expected}，得到 {result}")
            return
    print("B 通过。请再想一个边界案例，并说明你的判断。")


if __name__ == "__main__":
    check()
