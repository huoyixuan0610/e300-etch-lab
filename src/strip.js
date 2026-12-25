// Display only. Never feed UI values back into the simulation.
function paintStrip(){
 const area=waferArea(r), pm='PM0'+(r.pm+1);
 const online=r.on&&!r.trip;
 const phase=r.busy, mods=fleet?fleet.mods.filter(Boolean):[r];
 const fault=mods.find(m=>m.trip)||mods.find(m=>m.activeAlarm);
 write('hpm',pm);
 write('hwafer',online&&r.wid?r.wid:'—');
 write('hloc',r.trip?'待核':!online?'—':area==='PM'?pm:area==='LL'?'LL-'+(r.lock?'B':'A'):area|| (r.atPort?'LP01':'—'));
 write('hseq',r.trip?'急停':!online?'未上电':r.activeAlarm?'报警联锁':paused?'暂停':phase?phaseNames[phase]:r.justDone?'完成':'待命');
 write('hsec',phase&&online?r.elapsed.toFixed(1)+' s':'—');
 write('hrfw',online&&r.rf?Math.round(r.forward)+' W':'OFF');
 $('hrf').classList.toggle('lit',!!(online&&r.rf));
 $('halarm').classList.toggle('fault',!!fault);
 write('halarm',fault?'PM0'+(fault.pm+1)+' '+(fault.trip?'急停':String(fault.alarm).split(/[ ·]/)[0]):online?'无报警  /  记录':'离线  /  记录');
}
