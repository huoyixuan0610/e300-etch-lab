"""离线输出。每次新建文件夹，避免覆盖笔记。"""
from datetime import datetime
from html import escape
from pathlib import Path
import math
import csv

ROOT = Path(__file__).resolve().parent


def folder(step, demo=False):
    root = ROOT / "output" / ("demo" if demo else "runs")
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    dest = root / f"{step}_{stamp}"
    if root.is_symlink() or (hasattr(root, "is_junction") and root.is_junction()):
        raise ValueError("请使用项目目录内的常规输出文件夹")
    dest.mkdir(parents=True, exist_ok=False)
    print("保存位置", dest.relative_to(ROOT))
    return dest


def table(dest, name, header, data):
    with (dest / name).open("x", newline="", encoding="utf-8-sig") as f:
        out = csv.writer(f)
        out.writerow(header)
        out.writerows(data)


def readings(dest, name, data):
    table(dest, name + ".csv", ["time_s", "phase", "main_Pa", "ref_Pa"],
          ((t, "pump" if t <= 60 else "isolate", round(a, 6), round(b, 6)) for t,a,b in data))


def chart(title, series, note, pressure=True, limit=None, onset=None):
    """曲线由 CSV 同源数组绘制。压力用对数纵轴，残差与累积量用线性轴。"""
    colors = ["#066b6a", "#c05c27", "#2b609e", "#794c93"]
    raw = [v for _, values in series for v in values]
    left, width = 64, 800
    if pressure:
        if min(raw) <= 0:
            raise ValueError("对数图要求压力读数大于零")
        low, high = min(-1.1, math.log10(min(raw))-.06), max(2.1,math.log10(max(raw))+.06)
        scale = math.log10
        ticks = [v for v in (.01,.03,.1,.3,1,2,5,10,30,100,300) if low<=scale(v)<=high]
    else:
        bound = max(1, math.ceil(max([abs(v) for v in raw]+[limit or 0])*1.05))
        low, high = -bound, bound
        scale = float
        ticks = [-bound,-bound/2,0,bound/2,bound]
    def x(t): return left + width * t / 80
    def y(p): return 264 - 235 * (scale(p)-low)/(high-low)
    paths = ['<svg viewBox="0 0 890 305" role="img" aria-label="'+escape(title)+'">',
             '<rect x="664" y="28" width="200" height="237" fill="#edf4ea"/>',
             '<text x="65" y="17">抽气</text><text x="675" y="17">隔离</text>']
    for value in ticks:
        h = y(value)
        paths += [f'<path d="M64 {h}H864" stroke="#d4e1e5"/>',
                  f'<text x="55" y="{h+5}" text-anchor="end">{value:g}</text>']
    for t in range(0,81,10):
        paths.append(f'<text x="{x(t)}" y="287" text-anchor="middle">{t}</text>')
    paths.append('<text x="877" y="287">s</text>')
    if onset:
        paths.append(f'<path d="M{x(onset)} 28V264" stroke="#91785c" stroke-dasharray="4 4"/><text x="{x(onset)+4}" y="17">变化开始</text>')
    for v in ([2] if pressure else ([limit,-limit] if limit else [])):
        paths.append(f'<path d="M64 {y(v)}H864" stroke="#b33733" stroke-dasharray="7 4"/>')
    legends = []
    for i,(name, values) in enumerate(series):
        pts = ' '.join(f"{x(t):.1f},{y(p):.2f}" for t,p in enumerate(values))
        dash = 'stroke-dasharray="7 4"' if i%2 else ''
        paths.append(f'<polyline points="{pts}" fill="none" stroke="{colors[i]}" {dash} stroke-width="2.6"/>')
        legends.append(f'<b style="color:{colors[i]}">'+('┄ ' if i%2 else '━ ')+escape(name)+'</b>')
    caption = "压力 Pa · 对数轴　红线为 2 Pa" if pressure else "标准化累积量 · 无量纲　红线为正负报警阈值"
    return ('<article><h2>'+escape(title)+'</h2><div>'+'　'.join(legends)+'</div>'+
            ''.join(paths)+'</svg><small>'+caption+'</small><p>'+escape(note)+'</p></article>')


def page(dest, title, items):
    style = """<style>*{box-sizing:border-box}body{max-width:990px;margin:auto;padding:26px 4%;background:#f1f6f6;color:#17364c;font:16px/1.65 'Microsoft YaHei',sans-serif}header{border-top:5px solid #1f9a89;padding-top:18px}h1{font-size:27px;margin:4px 0 18px}h2{font-size:20px;margin:0 0 8px}article{margin:14px 0;background:white;border:1px solid #d8e5e6;border-radius:12px;padding:20px}svg{display:block;width:100%;margin-top:12px;font-size:14px;fill:#466374}p{background:#e9f6f3;padding:12px;margin:10px 0 0}small{color:#4b6475}@media print{article{break-inside:avoid}}</style>"""
    html = ('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+'</title>'+style+
            '<header>真空系统异常诊断　/　Python 教学仿真</header><h1>'+escape(title)+'</h1>'+''.join(items)+
            '<small>每秒采样一次 · 所有曲线来自简化模型 · 不适用于真实机台的操作或放行</small></html>')
    (dest / "曲线.html").write_text(html,encoding="utf-8")
