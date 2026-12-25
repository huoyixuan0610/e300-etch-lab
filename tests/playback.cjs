// Replay the packed model on uneven frames; compare with unpaced ticks.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8').replace(/\r\n/g,'\n').trim();
const html=read('docs/etch.html');
const code=['engine','fleet','playback'].map(name=>{
  const part=read('src/'+name+'.js');assert(html.includes(part));return part;
});
const {Station,Fleet,dt,sequence,playbackRate,advancePlayback}=vm.runInNewContext(
  code.join('\n')+'\n;({Station,Fleet,dt,sequence,playbackRate,advancePlayback})');

const m=new Station(),control=new Station();
assert(m.action('auto')&&control.action('auto'));
assert.equal(playbackRate(m,null,'32×'),2); // legacy self-test cap
const seen=new Set(),duration={},expected={vac:8,ll:8,vent:4,gas:4,bt:4,main:4,over:2,purge:2};
let carry=0,wall=0,elapsed=0;
const deltas=[.016,.32,.004,.231,.055];
for(let frame=0;frame<4000&&!m.justDone;frame++){
  const seconds=deltas[frame%deltas.length];
  carry=advancePlayback(seconds,carry,m,null,'auto');
  assert(carry>=0&&carry<dt);
  wall+=seconds;
  while(control.n<m.n){
    const k=control.busy;
    const rate=k==='gauges'&&control.elapsed>=2&&control.warm<900?8:expected[k]||1;
    assert.equal(playbackRate(control,null,'auto'),rate,k);
    seen.add(k);
    if(!k)assert(control.justDone);
    duration[k]=(duration[k]||0)+dt/rate;
    elapsed+=dt/rate;
    control.tick();
  }
  assert(Math.abs(wall-elapsed-carry/playbackRate(m,null,'auto'))<1e-8,'lost time at '+m.busy);
}
assert(m.justDone&&m.cycles===1);
assert.deepEqual([...seen].filter(Boolean),Array.from(sequence));
assert.deepEqual(m.rows,control.rows);
for(const k of ['load','send','back'])assert.equal(Math.round(duration[k]*100)/100,14);
console.log('PASS 30 steps, same samples, pickup/transfer/return 14s each, LL pump-down',duration.ll.toFixed(3),'s');

const fleet=new Fleet();
assert(fleet.begin());
let concurrent=false;
for(let i=0;i<7000&&!fleet.finished;i++){
  const phases=fleet.mods.map(x=>x.busy);
  if(phases.includes('ll')&&phases.includes('load')){
    concurrent=true;
    for(const pm of fleet.mods)assert.equal(playbackRate(pm,fleet,'auto'),1);
    assert.equal(playbackRate(fleet.mods[0],fleet,'12×'),12);
  }
  fleet.tick();
}
assert(concurrent&&fleet.finished);
console.log('PASS shared clock respects mechanical motion in another chamber');
