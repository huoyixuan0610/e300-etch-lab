"""通气实验的离线报告。所有图和表与 CSV 共用数据。"""
import argparse
from html import escape
import math

from gas_loop import END_TIME, STEP_TIME, Sample
from report import folder, page, table


def options(title, apc=False):
    parser = argparse.ArgumentParser(description=title)
    parser.add_argument("--flow", type=float, default=20, help="第 10 秒起的设定流量，0 到 30 sccm")
    parser.add_argument("--delivery", type=float, default=1, help="第 10 秒起能送达的比例，0 到 1")
    if apc:
        parser.add_argument("--stuck", action="store_true", help="模拟排气阀卡在初始位置")
    parser.add_argument("--demo", action="store_true", help="保存到 output/demo")
    args = parser.parse_args()
    if not 0 <= args.flow <= 30 or not 0 <= args.delivery <= 1:
        parser.error("请检查 --flow（0 到 30）和 --delivery（0 到 1）。")
    return args


def save(name, args, records, title, blocks):
    dest = folder(name, args.demo)
    for filename, rows in records.items():
        table(dest, filename + ".csv", Sample._fields,
              ([round(v, 6) for v in row] for row in rows))
    parameters = (f"第 {STEP_TIME} 秒启动实验　流量设定 {args.flow:g} sccm　"
                  f"供给比例 {args.delivery:.0%}　每秒记录一次")
    page(dest, title, ["<div>" + parameters + "</div>"] + blocks)
    print("查看本次目录里的 曲线.html 和 CSV。")


def plot(title, unit, series, note):
    """线性坐标。series 依次含图例、数值与是否为阶跃指令。"""
    colors = ["#00766e", "#bd510e", "#555491"]
    top = max(1, math.ceil(max(max(values) for _, values, _ in series) * 1.08))
    def x(t):
        return 66 + 800 * t / END_TIME
    def y(v):
        return 234 - 208 * v / top
    key = []
    svg = [f'<svg viewBox="0 0 900 272" role="img" aria-label="{escape(title)}">',
           f'<rect x="66" y="26" width="{x(STEP_TIME)-66}" height="208" fill="#eef5f6"/>',
           f'<text x="66" y="16">{unit}</text>',
           f'<text x="{x(STEP_TIME)+6}" y="16">第 {STEP_TIME} 秒下发指令</text>',
           f'<path d="M{x(STEP_TIME)} 22V234" stroke="#748897" stroke-dasharray="3 3"/>']
    for tick in range(5):
        value = tick * top / 4
        svg += [f'<path d="M66 {y(value)}H866" stroke="#d5e3e5"/>',
                f'<text x="57" y="{y(value)+5}" text-anchor="end">{value:g}</text>']
    for t in range(0, END_TIME + 1, 10):
        svg.append(f'<text x="{x(t)}" y="259" text-anchor="middle">{t}</text>')
    svg.append('<text x="885" y="259">s</text>')
    for i, (label, values, step) in enumerate(series):
        color = colors[i]
        dash = ('', 'stroke-dasharray="8 5"', 'stroke-dasharray="2 4"')[i]
        points = []
        for t, v in enumerate(values):
            if step and t and v != values[t-1]:
                points.append(f"{x(t):g},{y(values[t-1]):.2f}")
            points.append(f"{x(t):g},{y(v):.2f}")
        path = " ".join(points)
        svg.append(f'<polyline points="{path}" stroke="{color}" stroke-width="2.8" fill="none" {dash}/>')
        key.append(f'<b style="color:{color}">'+("━ ", "┄ ", "··· ")[i]+escape(label)+"</b>")
    return ("<article><h2>"+escape(title)+"</h2>"+"　".join(key)+"".join(svg)+
            "</svg><p>"+escape(note)+"</p></article>")


def flow_plot(rows):
    return plot("进气量怎样跟随指令", "sccm",
                [("模拟实流量", [r.flow_sccm for r in rows], False),
                 ("MFC 设定", [r.set_sccm for r in rows], True)],
                "第 10 秒刚改指令，实流量从下一行开始响应。读第 20 秒，再看第 80 秒还差多少。")
