// Local-only browser benchmark. Exposes no hooks in the shipped app.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const server = await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'});
await server.listen();
let browser;
try {
 browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
 const page = await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const cdp=await page.context().newCDPSession(page);
 await page.route('**/benchmark',r=>r.fulfill({contentType:'text/html',body:`
  <meta name="viewport" content="width=device-width"><div id="app"></div>
  <script type="module">
   import '/src/style.css';
   import { App } from '/src/ui/app.ts';
   import { Pilot,seededRandom } from '/tests/helpers/playtest.ts';
   import { SAVE_KEY, RECOVERY_KEY } from '/src/game/save-recovery.ts';
   const skills={
    mage:['frost','meteor','runeCross','chain','fire'],
    archer:['windWard','rain','blastArrow','multishot','deadeye'],
    warrior:['shield','quake','lunge','blade','sunder'],
   };
   window.testGame={app:new App(document.querySelector('#app')),Pilot,seededRandom,skills,SAVE_KEY,RECOVERY_KEY};
  </script>`}));
 await page.goto(server.resolvedUrls.local[0]+'benchmark');
 await page.locator('[data-action=embark]').waitFor({timeout:15000});
 const info=await page.evaluate(()=>{
  const {app}=window.testGame;
  app.game.loop.sleep();
  app.scene.audio.unlock();
  window.testGame.start=(hero,seed)=>{
   app.hero=hero;
   Object.assign(app.store.data.upgrades,{attack:20,hp:20,speed:20,gold:20,timeStop:3});
   app.startRun();
   app.sim.random=window.testGame.seededRandom(seed);
   return app.sim;
  };
  return {renderer:app.game.renderer.gl?'webgl':'canvas',size:[app.game.canvas.width,app.game.canvas.height]};
 });
 console.log(JSON.stringify({chrome:browser.version(),...info}));
 if(!process.argv.includes('--soak')){
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  for(const hero of ['mage','archer','warrior']){
   const result=await page.evaluate(async hero=>{
    const {app,start,skills}=window.testGame;
    const sim=start(hero,42),s=sim.state,scene=app.scene;
    Object.assign(s,{act:3,actNode:'caldera_3',actElapsed:298,elapsed:1258,actDuration:360,nextBoss:Infinity,level:36,weaponLevel:5,evolved:true,xpNext:1e8});
    for(const id of skills[hero])s.skills[id]=4;
    // Hold a dense late-game wave for a fixed number of ticks, regardless of device speed.
    for(let i=0;i<60;i++){
     const enemy=sim.spawnEnemy(['slime','goblin','brute','skeleton','bat'][i%5],35+i%10*40,70+Math.floor(i/10)*71);
     enemy.hp=enemy.maxHp=5000;
    }
    const sleepFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const timings=[],intervals=[];
    let paints=0,textFrames=0,previous=0;
    const proto=scene.add.text(0,0,'').setVisible(false);
    const textProto=Object.getPrototypeOf(proto), update=textProto.updateText;
    proto.destroy();
    textProto.updateText=function(...args){paints++;return update.apply(this,args);};
    try{
     for(let i=0;i<210;i++){
      const now=await sleepFrame();
      const before=performance.now();
      app.game.step(now,1000/60);
      const cost=performance.now()-before;
      if(i>=30){
       intervals.push(now-previous);timings.push(cost);
       textFrames+=scene.labels.filter(l=>l.visible).length;
      }else paints=0;
      previous=now;
     }
    }finally{textProto.updateText=update;}
    const pct=(a,q)=>+a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*q)-1].toFixed(2);
    if (s.status!=='running'||Math.abs(s.actElapsed-301.5)>.001)throw Error('Unexpected simulation duration '+s.actElapsed+' '+s.status);
    return {
     hero,stepP50:pct(timings,.5),stepP95:pct(timings,.95),
     fps:+(1000*intervals.length/intervals.reduce((a,b)=>a+b)).toFixed(1),rafP95:pct(intervals,.95),over50:intervals.filter(n=>n>50).length,
     paints,textFrames,foes:s.enemies.length,shots:s.projectiles.length,hp:s.player.hp,
    };
   },hero);
   console.log(JSON.stringify(result));
  }
 } else {
  const routes=[['warrior',271,'swamp_2','citadel_3'],['archer',42,'swamp_2','ruins_3'],['mage',91,'canyon_2','caldera_3']];
  const snapshots=[];
  for(let index=0;index<6;index++){
   const report=await page.evaluate(async ({route,index})=>{
    const {app,Pilot,start,skills,SAVE_KEY,RECOVERY_KEY}=window.testGame;
    const [hero,seed,second,third]=route;
    const random=Math.random;
    let sim;
    try { Math.random=()=>index % 2 ? .85 : .25; sim=start(hero,seed); } finally { Math.random=random; }
    const s=sim.state, scene=app.scene, audio=scene.audio, pilot=new Pilot('reactive');
    const priority=['evolve','weapon','passive:vitality',...skills[hero].map(k=>'skill:'+k),'passive:power','passive:haste','passive:speed','blessing:might','blessing:fervor','blessing:vital','blessing:bulwark'];
    let move={x:0,y:0}, maxObjects=0,peakPCM=0,maxVoices=0;
    scene.controls.direction=()=>move;
    const pcm=()=>Object.values(audio.soundtracks).reduce((n,b)=>n+b.length*b.numberOfChannels*4,0)/1048576;
    // All simulation ticks run at 30 Hz. Render one in fifteen to accelerate long campaigns.
    for(let i=0;i<60000;i++){
     if(s.status==='victory'||s.status==='gameover')break;
     if(s.status==='crossroad'){
      app.onFrame(s);
      if(!sim.chooseCrossroad(s.act===1?second:third))throw Error('branch');
     }
     if(s.status==='relic'){
      app.onFrame(s);
      if(!sim.chooseRelic(s.relicChoices.find(r=>r.id!=='giant_slayer').id))throw Error('relic');
     }
     while(s.status==='upgrade'){
      app.onFrame(s);
      const pick=priority.find(id=>s.choices.some(c=>c.id===id))??s.choices.find(c=>c.id!=='blessing:slayer')?.id;
      if(!sim.chooseUpgrade(pick))throw Error('upgrade');
      app.onFrame(s);
     }
     if(i%3===0)move=pilot.direction(s);
     if(s.player.hp<s.player.maxHp*.35&&!s.player.invincible&&s.projectiles.some(p=>p.kind==='enemy'&&Math.hypot(s.player.x-p.x,s.player.y-p.y)<48))sim.activateTimeStop();
     if(i%15)sim.update(1/30,move);
     else{
      app.game.step(performance.now(),1000/30);
      maxObjects=Math.max(maxObjects,scene.children.length);
      peakPCM=Math.max(peakPCM,pcm());
      maxVoices=Math.max(maxVoices,audio.voices.size);
      if(i%180===0)await new Promise(r=>requestAnimationFrame(r));
     }
    }
    app.onFrame(s,2);
    const saved=app.store.data;
    if(saved.history.at(-1)?.runId!==s.runId||saved.checkpoint||!app.store.persistent||!app.store.recoveryReady)throw Error('settlement');
    const primary=localStorage.getItem(SAVE_KEY);
    if(primary!==JSON.stringify(saved) || primary!==localStorage.getItem(RECOVERY_KEY)){
     throw Error('Primary or recovery save differs after run '+(index+1));
    }
    if(s.status!=='victory'||s.act!==3)throw Error(hero+' '+s.status+' at '+s.elapsed);
    app.scene.setRun(); app.sim=undefined; app.screen='title'; app.render();
    app.game.step(performance.now(),1000/30);
    await new Promise(r=>setTimeout(r,1200));
    return {
     hero,seed,end:s.actNode,seconds:Math.round(s.elapsed),kills:s.kills,history:saved.history.length,
     maxObjects,maxVoices,voices:audio.voices.size,peakPCM:+peakPCM.toFixed(1),retainedPCM:+pcm().toFixed(1),
     textures:scene.textures.getTextureKeys().length,
    };
   },{route:routes[index%routes.length],index});
   await cdp.send('HeapProfiler.collectGarbage');
   const heap=await cdp.send('Runtime.getHeapUsage');
   const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
   const sample={...report,heapMiB:+(heap.usedSize/1048576).toFixed(2),nodes,jsEventListeners};
   console.log(JSON.stringify(sample));
   snapshots.push(sample);
   assert.equal(sample.history,index+1);
   assert.equal(sample.voices,0);
   assert.ok(sample.maxVoices <= 24);
   assert.ok(sample.peakPCM > 0, 'No music decoded during the run');
  }
  for(let i=3;i<snapshots.length;i++){
   for(const field of ['seconds','kills','end'])assert.equal(snapshots[i][field],snapshots[i-3][field]);
  }
 }
 assert.deepEqual(errors,[]);
} finally {
 await browser?.close();
 await server.close();
}
