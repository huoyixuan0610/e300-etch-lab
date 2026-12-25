// Evidence map shared by the offline dialog and the reproducible documentation.
const evidenceURLs={
 "e10": "https://store-us.semi.org/products/e01000-semi-e10-specification-for-definition-and-measurement-of-equipment-reliability-availability-and-maintainability-ram-and-utilization",
 "e47": "https://store-us.semi.org/products/e04701-semi-e47-1-mechanical-specification-for-foups-used-to-transport-and-store-300-mm-wafers",
 "e84": "https://store-us.semi.org/products/e08400-semi-e84-specification-for-enhanced-carrier-handoff-parallel-i-o-interface",
 "le": "https://www.leybold.com/en/knowledge/vacuum-fundamentals/fundamental-physics-of-vacuum/flow-rate-and-types-of-flow",
 "mks": "https://api.p1.mks.com/medias/sys_master/mksresources/h87/hd0/9954693808158/HA-MFV-TechNote/HA-MFV-TechNote.pdf#page=4",
 "kim": "https://api.crossref.org/works/10.1088/2058-6272/ac24f4",
 "ill": "https://cpseg.eecs.umich.edu/classes/pub/eecs517/handouts/icp_plasma_properties.pdf#page=2",
 "fo": "https://www.entegris.com/content/dam/product-assets/a300foups/datasheet-a300foups.pdf#page=1",
 "ox": "https://www.nanofab.utah.edu/wp-content/uploads/2022/10/Oxford-100-Manual.pdf#page=48",
 "tel": "https://www.tel.com/product/episode_ul.html",
 "pat": "https://patents.google.com/patent/US9679751B2/en",
 "big": "https://patents.google.com/patent/US20130203259A1/en#p-0007",
 "he": "https://patents.google.com/patent/US20090230636A1/en",
 "doi": "https://doi.org/10.1088/2058-6272/ac24f4",
 "cus": "https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc323.htm",
 "table2": "https://patents.google.com/patent/US20070259285A1/en",
 "tmp": "https://www.shimadzu.com/industry/products/tmp/ittai/tmp1704.html",
 "cm": "https://www.mks.com/docs/UR/627F-DS.pdf#page=2"
};
const evidenceRows=[
["01　片径与调度","E47.1 讨论 300 mm FOUP。A300 有 25 槽和 13 槽两种。TEL 展示多腔平台，不能据此确定本机腔数。","300 mm，LP01 单盒 25 槽。EFEM 和 TM 各一套，双 LL、四个独立 PM、LP02 至 LP04 为停用示意。布局、节拍和调度规则为教学选型。",["e47","SEMI E47.1"],["fo","A300 规格页"],["tel","TEL 产品页"]],
["02　状态与交接","E10 定义设备时间分类。E84 定义载具交接接口。","使用 PRD、SBY、ENG、SDT、UDT、NST 作教学计时。未实施 E84 信号协议，未作 SEMI 符合性测试或产能验证。",["e10","SEMI E10"],["e84","SEMI E84"]],
["03　有效容积","300 mm ICP 专利列出 60–100 L 腔体实例。另有填充件缩容至 40 L 的实例，不能按片径唯一确定容积。","取区间中点 80 L 作为 PM 等效容积。无该实验机实测容积。双 LL 各 8 L、TM 28 L 暂按集总假设。",["big","US20130203259A1 · 第 0006 段"],["pat","缩容对照"]],
["04　压力与仪表","专利列出 20–300 mTorr 压力设定示例。Kim 等表 4 的 10–20 mTorr 标作 Base pressure，不能直接当成主刻设定。MKS 627F 有 1 Torr 量程。","主刻取 20 mTorr（2.666 Pa）作为教学工作点。CM 上限 1 Torr，借用异机型 10 mTorr 高真空规保护。预热 900 s 属于仿真时序。",["big","压力示例"],["doi","Kim 等 · 表 4"],["cm","MKS 627F"],["ox","Oxford · 48"]],
["05　流量与功率","Kim 等在 300 mm Kiyo 2300 硅刻蚀实验中报告 SF₆ 167–188、O₂ 112–133、Ar 10 sccm，O₂/SF₆ 为 0.6–0.8。源 800 W，偏置 50–150 W，卡盘 25 °C。","按表内区间选 SF₆ / O₂ / Ar 为 180 / 120 / 10 sccm，O₂/SF₆ 为 0.667。F-04 预留 CHF₃，默认关闭。主刻 800 / 100 W，连续偏置，双温区设定均为 25 °C。组合点为本项目选择。",["doi","Kim 等 · 表 4"],["kim","Crossref 书目"]],
["06　抽气与 APC","Q = P·S。岛津 TMP-V1704 的 N₂ 标称抽速 1400 L/s，额定 33700 rpm。标称抽速与混气的腔口有效抽速不同。","取 33700 rpm、等效泵端 1000 L/s、前级 65 L/s。阀流导 C = 700v²/(0.36+v²) L/s。串联全开上限 339.8 L/s，配方所需抽速限 280 L/s。粗抽 10 / 30 L/s、前级通量保护及 PI 参数为教学设定。",["le","Leybold · Q 与 S"],["tmp","岛津规格"]],
["07　背氦与温区","公开静电吸盘专利表 1 有 10 Torr 背氦算例，只支撑量级。","卡盘两区均设 25 °C，ESC 800 V，背氦 10 Torr。稳态假定等效进入腔体 5 sccm，背景负荷约 0.008 Pa·L/s。热模型未按实片校准。",["he","US20090230636A1 · 表 1"]],
["08　压升反算","MKS 说明已知容积的压升测流量原理。另一系统在 200–300 sccm 下实测压升率对流量斜率 0.288–0.292 mTorr/s/sccm。","四支路独立测试点 180 / 120 / 10 / 40 sccm，先扣空白斜率，0.25 s 采样，满 1 Torr 截止。80 L 计算系数 0.173，比异机低约 40%–41%。设备和容积不同，无法据此给出真机误差。",["mks","MKS · 图 7"],["table2","异机压升表 2"]],
["09　工艺与终点","Kim 等的硅刻蚀实验包含 30 s 预处理与主刻，使用发射光谱。","预处理 30 s，主刻参考 45 s，过刻 8 s。匹配、热响应与模拟光强随工况变化。终点、吹扫及联锁均为教学规则，无材料速率和良率标定。",["doi","OES 实验"]],
["10　检测与采样","NIST 给出双侧表格型 CUSUM 的递推方法。常数须由具体设备的噪声和目标偏移确定。","步长 0.05 s，检测 1 Hz。四路流量噪声标准差 1 / 0.8 / 0.25 / 0.4 sccm，阀位 2.5 个百分点，可加倍。F-01 残差除以 2 sccm，k 默认 0.50，可切回 0.30。阀位残差除以 5 个百分点，k 为 0.50，h 均为 10。",["cus","NIST · CUSUM"]],
["11　腔间对比","同配方、同阶段才能比较。没有历史健康分布可估计生产控制限。","四腔模式稳气连续达标 5 s 后才起辉。取同阶段最近 5 点，不叠加检测噪声。流量对比设定值（4 sccm），阀位对比模型基线（2.5 个百分点）。其余量至少三腔比中位数，差限为 0.08 Pa、0.5 Torr、源功率 6% 且至少 3 W、温差 5 °C。"],
["12　复测放行","三窗口和以下阈值是本练习的验收规则。未采用工厂放行规范。","主刻 3 组各 10 点。压力容差 0.08 Pa，四路流量差限 4 / 3 / 1.4 / 2 sccm，开度差限按 3.5 倍均值标准误且至少 2.5 个百分点。另查温区、反射比、背氦、光强、终点和退片。并行模式需人工放行。"]
];
function sourceView(r){
 const a=r.config,f=a.open[0]?a.flows[0]:0;
 const q=(r.total+rig300.he)*std+rig300.bg,s=demand(r.total,a.press);
 const pct=x=>(100*positionFor(rig300.pump,x)).toFixed(2);
 const test=rig300.testFlow[0],coef=std*mt/V;
 return `<p><b>300 mm 硅刻蚀 · 四腔教学模型</b>　ETCH 300 是项目名。主刻流量、功率和卡盘温度对照论文表 4。容积和泵阀曲线另作假设。</p>
 <div class="checkmath"><b>当前已写入配方</b>　${a.flows.map((x,i)=>a.open[i]?gasNames[i]+' '+x:'').filter(Boolean).join(' / ')} sccm　·　${a.source} W 源　/　${a.bias} W 偏置　·　${a.duty}% 占空比<br>
 ${r.total.toFixed(1)} sccm 工艺气 + 5 sccm 等效背氦　/　${(a.press*mt).toFixed(2)} mTorr　/　${V} L<br>
 Q ≈ ${q.toFixed(2)} Pa·L/s　→　腔口所需 ${s.toFixed(2)} L/s　→　稳态 APC ${pct(s)}%
 ${f>=rig300.minF01?'，若 F-01 少供 30% 则约 '+pct(demand(r.total-.3*f,a.press))+'%':'，F-01 未达到工单条件'}。<br>
 维修测量独立设定 ${test} sccm，扣底净压升预计 ${(test*coef).toFixed(2)} mTorr/s，少供 30% 时约 ${(.7*test*coef).toFixed(2)} mTorr/s。</div>
 <details class="uncertain"><summary>容积假设会怎样影响诊断？查看 40 / 60 / 80 / 100 L 对照</summary>
 <p>保持抽速、温度和实际流量不变。最后一列是用 80 L 反算的结果。如果实际容积有偏差，反算流量也会变。</p>
 <table><thead><tr><th>假定有效容积</th><th>固定阀位时间常数</th><th>${test} sccm 净压升率</th><th>按 80 L 反算</th></tr></thead><tbody>${[40,60,80,100].map(x=>`<tr><td>${x} L</td><td>${(x/s).toFixed(3)} s</td><td>${(test*std*mt/x).toFixed(2)} mTorr/s</td><td>${(test*V/x).toFixed(2)} sccm</td></tr>`).join("")}</tbody></table></details>
 <p><b>抽速怎么选</b>　等效泵端 ${rig300.pump} L/s，考虑阀路流导后全开约 ${sEff(1,rig300.pump).toFixed(1)} L/s，配方预留调节余量，所需抽速最多 ${rig300.limitS} L/s。当前需求占全开值 ${(100*s/sEff(1,rig300.pump)).toFixed(1)}%。</p>
 <table><thead><tr><th>核对项</th><th>公开资料能支持什么</th><th>本机设定与适用范围</th></tr></thead><tbody>${evidenceRows.map(([n,ref,val,...links])=>`<tr><td>${n}</td><td>${ref}<br>${links.map(([k,t])=>`<a target="_blank" rel="noreferrer noopener" href="${evidenceURLs[k]}">${t} ↗</a>`).join('　')}</td><td>${val}</td></tr>`).join('')}</tbody></table>
 <h3>2.0 进阶实验的假设</h3>
 <p>主刻进度以 800 W 与 100 W 为固定参考，净源功率与等效净偏置功率的指数取 0.45 和 0.35。<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8960894/" target="_blank" rel="noopener noreferrer">不同气体体系的 ICP 研究</a>支持比较功率影响，未给出本模型指数。有效主刻上限为参考时长 × 2.35 + 5 s。写入配方时保守预留三段验收时间。</p>
 <p>仅进阶盲测的隔离量测体积取 60、80 或 100 L。独立标准气 100 sccm 是模拟校核工具。<a href="https://www.mks.com/medias/sys_master/mksresources/h0a/h60/9954691973150/HAMFV-1027599-001-MAN/HAMFV-1027599-001-MAN.pdf#page=31" target="_blank" rel="noopener noreferrer">MKS 测流原理</a>涉及压力、温度和参与容积。双档 90 / 180 sccm、入口与压差指数、容量限制和扣分均为教学设定。原「四腔同时少供」保留四路独立衰减，另在「进阶实验 → 共用气路」加入一条共用母管。</p>
 <h3>独立练习的依据与限制</h3>
 <p><a target="_blank" rel="noreferrer noopener" href="https://www.horiba.com/usa/technology/fluid-control/fluid-measurement-and-control/">HORIBA 流量反馈</a>说明仪表用反馈调节阀门。「少供且回读正常」以相反的增益抵消读数偏差，未计算真实阀芯控制。零点加固定值，比例则乘系数。<a target="_blank" rel="noreferrer noopener" href="https://www.nist.gov/publications/errors-rate-rise-gas-flow-measurements-flow-work">NIST 压升测流</a>支持关注温度与容积。新增三点量测为独立等温分段试验，标准源误差、温差和噪声幅度均为自设。</p>
 <p>共用气路只为 F-01 增设负载相关供给上限，母管指数无物理单位。<a target="_blank" rel="noreferrer noopener" href="https://patents.google.com/patent/US9136138B2/en">维护后的腔体恢复示例</a>讨论清洗后的刻蚀重复性。10 RF 小时、颗粒增量、五点速率、陪片数和验收门槛仅用来构造通过与失败两类练习，不能预测工艺结果。各项练习单独运行，使用内置基准配方，不改变主页批次。</p>
 <p>局部参数的来源不能证明整台机型已标定。资料链接联网打开，仿真可离线使用。仅供学习，不指导真实设备操作。</p>`
}
