// Each link replays a fresh synthetic batch. Never restore or grade someone else's session.
let replayFleet = null;
function openExercise(key) {
  if (!['#four', '#measure', '#compare', '#fault'].includes(key)) return;
  const normal = key === '#four';
  const rehearse = key === '#measure' || key === '#compare';
  setMode(true);
  teamMenu();
  $('pchoice').value = '1';
  $('fchoice').value = key === '#compare' ? 'zero' : 'supply';
  handlePro({pro: normal ? 'normal' : 'start'});
  if (!fleet) return;
  function reach(ready, limit = 18000) {
    for (let n = 0; n < limit && !ready() && !fleet.trip; ++n) fleet.tick();
    return !fleet.trip && ready();
  }
  if (normal) {
    if (!reach(() => fleet.mods.every(m => m.occupied))) return;
    focusPM(0, 'operate');
    fleet.note(null,'演示起点 · 已模拟开批至四腔同时有片');
    $('speed').value = '1×';
    $('fourIntro').hidden = false;
  } else {
    const m = fleet.mods[1];
    if (!reach(() => m.activeAlarm && !m.hold)) return;
    focusPM(1, 'workorder');
    $('speed').value = rehearse ? '16×' : '4×';
    fleet.note(m,'演示起点 · 冷机至首报由程序重放');
    if (rehearse) {
      // Same hypothesis for both branches. Only the physical simulation changes.
      if (!m.action('ack') || !m.propose('supply') || !m.action('safe') ||
          !reach(() => m.maintenance) || !m.test(0)) return;
      fleet.note(m,'续练起点 · 确认、初判供气不足、隔离退片和启动测量由程序模拟');
      replayFleet = fleet;
      focusPM(1,'repair');
      curve('vac',false);
    }
  }
  last = performance.now();
}
function paintExercise() {
  if (pendingDebrief && fleet === pendingDebrief.owner && !fleet.trip &&
      pendingDebrief.m.reserved && !pendingDebrief.m.retired && !$('dialog').open) {
    const {m, flow, n, pv, v} = pendingDebrief;
    pendingDebrief = null;
    fleet.note(m,'续练完成 · 放行后已接收生产任务 W'+String(m.slot+1).padStart(2,'0'));
    modal('PM02　/　已恢复派片', '<p>模拟工单已结束。放行后接到新任务 <b>'+m.wid+'</b>。</p>'+
      '<div class="proBox">稳气回读 '+pv+' sccm　·　APC '+v+'%<br>F-01 压升反算 '+flow+' sccm<br>验证窗口 '+n+' / 3 合格　·　终点确认　·　验证片已回槽</div>'+
      '<p>记录含自动生成的前半程。保存 CSV 后可关闭此窗口，观察正常生产。</p>'+
      '<button class="primary" data-pro="export" id="savePractice">导出本次 CSV</button>');
  }
  const info = $('exerciseNote');
  info.hidden = !fleet || fleet !== replayFleet || r.pm !== 1 || r.trip;
  if(info.hidden) return;
  let message;
  if (r.fixed && r.pass) message = '04 / 04　验证通过。核对三段记录与回槽状态，点「人工放行」后在腔间对比栏导出 CSV。';
  else if (r.mode === 'check') message = '03 / 04　验证片运行中。等三个窗口合格、终点确认并回槽。可将倍率调至 32×。';
  else if (r.choice) message = '02 / 04　已选择检修。点「运行验证片」复查，未通过时需重新排查。';
  else if (r.inTest) message = '01 / 04　新建练习已自动完成隔离退片，正在测量 F-01。先对照设定 180 和回读 126 sccm。';
  else if (r.maintenance && r.evidence === 1) message = '01 / 04　压升反算更接近 126 还是 180 sccm？前者检查供气，后者检查回读。选择对应的模拟检修。';
  else if (r.maintenance) message = '01 / 04　选择 F-01，点「开始测量」复核本次故障。';
  else {info.hidden = true; return}
  write('exerciseNote',message);
}
let pendingDebrief = null;
function prepareDebrief(owner, m) {
  if (owner !== replayFleet || m.pm !== 1 || !m.captured.gas) return null;
  const q=m.reports.find(x=>x.ch===0);
  if (!q) return null;
  return {owner,m,flow:q.flow.toFixed(2), n:m.windows.filter(w=>w.ok).length,
          pv:m.captured.gas.flow.toFixed(1), v:m.captured.gas.v.toFixed(2)};
}

// Kept inline so the first steps work even in a standalone copy of etch.html.
function operatorSteps() {
  const parallel = fleet ? ' open' : '';
  const single = fleet ? '' : ' open';
  return `<div id="helpSteps">
    <button data-course>新手教学 · 跟着做一遍</button>
    <p class="helpStatus">${r.on ? (paused ? '当前已暂停。关闭指南后，点顶部「继续」再运行。' : '阅读时仿真暂时停止，关闭指南后继续运行。') : '当前未上电。关闭指南后，可从下方的「自动单片」开始。'}</p>
    <details${parallel}><summary>四腔演示怎么操作？</summary>
      <ol>
        <li>关闭指南后，点腔室列表里的 <b>PM02</b>，再看顶部「腔室」和「工步」。PM02 是 2 号工艺腔，点腔号只切换观察对象。</li>
        <li>「未派 21 / 25」表示一盒 25 片，还有 21 片等待分配。「有片腔室 4/4」表示四个腔里都有晶圆。</li>
        <li>点顶部「暂停」停住画面，点「继续」恢复。只点「停止派片」时，已派出的晶圆会继续加工。</li>
      </ol>
    </details>
    <details${single}><summary>如何从上电开始？</summary>
      <p>若正在演示，先关闭指南，点「从头操作」或页面最下方右侧的「重新开始」，再确认「清空并重新开始」。需要保留记录时请先导出。</p>
      <ol>
        <li>看到「未上电」后，点「自动单片」可以看完整过程。</li>
        <li>想自己操作，切到「教学模式」，点「控制上电」，再跟着屏幕上的下一步提示走。手机上向下滑动可找到操作区。</li>
        <li>想看一整盒，冷机时点顶部「四腔并行」，再点「正常批次」。</li>
      </ol>
    </details>
    <details${r.activeAlarm || r.maintenance || r.mode==='check' ? ' open' : ''}><summary>遇到流量报警怎么办？</summary>
      <ol>
        <li>点报警腔号，在「腔间对比」选「稳气」，比较流量、阀位和腔压。进入「故障」，确认报警、提交初判，点「隔离与退片」。</li>
        <li>等异常片退回，进入「维修」，选 F-01 并点「开始测量」。已经在测量时，直接等反算结果，再选择检修项。</li>
        <li>点「运行验证片」。提示缺片时，等在途晶圆回槽，点「换入下一盒」，再点一次「运行验证片」。</li>
        <li>确认三个窗口合格、终点确认、晶圆回槽，再点「人工放行」。等新片派入后导出记录。</li>
      </ol>
    </details>
    <div class="helpReading"><a href="start.html" target="_blank" rel="noopener">图文操作指南 ↗</a><a href="guide.pdf" target="_blank" rel="noopener">新版教学指导书 PDF ↗</a></div>
  </div>`;
}
