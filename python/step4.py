"""第四步。用开发批次选参，锁定后在另一批仿真周期上评估。"""
import argparse
from collections import Counter
from detector import calibrate, dataset, select, evaluate
from report import folder,table

HEAD = ["k","h","正常误报周期","故障早报周期","漏检周期","有效检出周期","有效平均延迟_s","完整判断正确周期"]


def main():
    p = argparse.ArgumentParser(description="第四步  选参与独立评估")
    p.add_argument("--demo",action="store_true")
    p.add_argument("--tune-only",action="store_true",help="只看开发集，不看留出集")
    a = p.parse_args()
    dest = folder("04_评估",a.demo)
    cal = calibrate()
    grid = select(dataset(2000,30,cal))
    table(dest, "开发集20组.csv",HEAD,grid)
    k,h = grid[0][:2]
    print("开发集 120 个周期。先最小化正常误报、早报、漏检之和，再比较有效平均延迟。")
    print("选中",dict(zip(HEAD,grid[0])))
    if a.tune_only:
        print("暂不评估留出集。解释为什么平均延迟最短的方案没有排在第一。")
        return
    print("已锁定 k、h，以下数据未参与选参。")
    testing = dataset(3000,50,cal)
    metrics,rows = evaluate(testing,k,h)
    table(dest,"留出集汇总.csv",HEAD,[metrics])
    table(dest,"留出集逐条.csv",["序号","设定","起点_s","首次报警_s","检出结果","有效延迟_s",
         "隔离压升率_Pa_s","80秒后分型","完整判断正确"], rows)
    print(f"正常误报 {metrics[2]}/50，故障早报 {metrics[3]}/150，漏检 {metrics[4]}/150")
    print(f"按时或稍后检出 {metrics[5]}/150，仅这些周期的平均延迟 {metrics[6]} 秒")
    print(f"完整判断正确 {metrics[7]}/200（含正常，早报判错）。")
    codes = list("NSQB")
    matrix = []
    for code in codes:
        group = Counter(r[7] for r in rows if r[1]==code)
        matrix.append([code]+[group[j] for j in codes+["?"]])
    table(dest,"仅分型混淆矩阵.csv",["设定与预测"]+codes+["?"],matrix)
    # 输出一个报警成功但方向判断错误的样本供复盘。
    for sample,r in zip(testing,rows):
        if r[4]=="有效检出" and r[7]!=r[1]:
            table(dest, "复盘样本.csv",["time_s","主表_Pa","参考表_Pa","过程z","表差z"],
                  ((pt.t,pt.main,pt.ref,sample.features[0][pt.t],sample.features[1][pt.t])
                   for pt in sample.values))
            print(f"去看第 {r[0]} 号样本。设定 {r[1]}，判断 {r[7]}，压升率 {r[6]} Pa/s。为何报警成功仍会判错？")
            break
    print("仅为同一简化模型中的合成结果。早报不计入正常误报或漏检。")


if __name__=="__main__":
    main()
