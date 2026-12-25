"""第五步。先保存盲测题，再输入四个字母复测。"""
import argparse
from random import Random
from model import simulate, rise_rate, target_time
from report import folder, readings, chart, page, table
from step2 import SCENARIOS


def make_cases(number):
    rng = Random(50000+number)
    keys = list(SCENARIOS)
    rng.shuffle(keys)
    cases = []
    for i,key in enumerate(keys):
        options = SCENARIOS[key][1]
        seed = 60000+4*number+i
        cases.append((key,simulate(**options,onset=15,seed=seed),seed))
    return cases


def retest(key,choice,seed):
    # 恢复所选参数，用相同的随机噪声序列做配对对照。
    new = {} if key==choice else SCENARIOS[key][1]
    return simulate(**new,onset=15,seed=seed)


def main():
    p = argparse.ArgumentParser(description="第五步  盲测与配对复测")
    p.add_argument("--set",type=int,default=1,help="题组号，相同题号可复现")
    p.add_argument("--answers",type=str,help="按 1 至 4 的顺序提供四个字母")
    p.add_argument("--demo",action="store_true")
    args = p.parse_args()
    answer = (args.answers or "").strip().upper()
    if args.answers is not None and (len(answer)!=4 or any(c not in "NSQB" for c in answer)):
        p.error("请按顺序填四个字母，每个字母从 N、S、Q、B 中选择。")
    if not 1<=args.set<=9999:
        p.error("题号须在 1 到 9999 之间")
    dest = folder("05_复测" if answer else "05_盲测",args.demo)
    print(f"题组 {args.set}。N 正常，S 有效抽速下降，Q 总气体负荷增加，B 主表固定偏差。")
    print("编号    25s参考表      60s主表      60s参考表    隔离压升率")
    panels,results = [],[]
    for i,(key,data,seed) in enumerate(make_cases(args.set),1):
        readings(dest,"记录"+str(i),data)
        slope = rise_rate(data)
        print(f"  {i}       {data[25].ref:6.3f}      {data[60].main:6.3f}       {data[60].ref:6.3f}       {slope:.4f}")
        note = f"隔离压升率 {slope:.4f} Pa/s。"
        curves = [("主表",[v.main for v in data]),("参考表",[v.ref for v in data])]
        if answer:
            choice = answer[i-1]
            new = retest(key,choice,seed)
            readings(dest,"复测"+str(i),new)
            curves.append(("复测主表",[v.main for v in new]))
            hit = target_time(new)
            note += f"你的初判为 {choice}，模拟设定为 {key}。复测"+("仍超时。" if hit is None else f"第 {hit} 秒达标。")
            results.append([i,choice,key,int(choice==key),hit if hit is not None else "超时",round(rise_rate(new),5)])
        else:
            note += "记录两条依据和一个仍需确认的条件，再提交初判。"
        panels.append(chart("记录 "+str(i),curves,note))
    if answer:
        print(f"初判符合设定 {sum(row[3] for row in results)}/4。见 复测.csv 和 曲线.html。")
        print("正常周期选错方向也可能复测达标，达标本身不能证明判断正确。")
        table(dest,"复测.csv",["序号","初判","模拟设定","一致","复测达标_s","复测压升率_Pa_s"],results)
    else:
        print("将下行的四个问号换成你的判断，保留相同题组号。")
        print(f"python python/step5.py --set {args.set} --answers ????"+(" --demo" if args.demo else ""))
    page(dest,f"05　题组 {args.set} · "+("复测" if answer else "盲测"),panels)


if __name__=="__main__":
    main()
