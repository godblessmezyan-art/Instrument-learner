'use strict';
// Run on the local preview or pass a complete /guitar/ URL.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
async function main(){
 const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
 try {
   const p=await browser.newPage({viewport:{width:1360,height:920},hasTouch:true});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const base=process.argv[2]||'http://127.0.0.1:8000/guitar/';
   p.setDefaultTimeout(40000);
   await p.goto(base+'?lesson=zhiwo&bar=5&beat=2&through=3');
   await p.waitForFunction(()=>kit.samples&&instruments.samples&&song);
   const results=await p.evaluate(async()=>{
     const rate=44100;
     const metrics=async (kind,level=1,fallback=false)=>{
       const c=new OfflineAudioContext(1,rate*.28,rate);
       const target=fallback?new PercussionKit():kit;
       target.play(c.destination,kind,1,0,level);
       const y=(await c.startRendering()).getChannelData(0);
       let energy=0,diff=0,tail=0,peak=0,first=-1;
       for(let i=1;i<y.length;i++){
         energy+=y[i]**2;diff+=(y[i]-y[i-1])**2;
         peak=Math.max(peak,Math.abs(y[i]));
         if(i>rate*.2)tail+=y[i]**2;
         if(first<0&&Math.abs(y[i])>.02)first=i/rate;
       }
       return {peak,rms:Math.sqrt(energy/y.length),brightness:Math.sqrt(diff/energy),first,tail};
     };
     const voices={};
     for(const kind of Object.keys(PercussionKit.voices)){
       const takes=[];
       for(let i=0;i<4;i++)takes.push(await metrics(kind));
       voices[kind]={takes,half:await metrics(kind,.5),muted:await metrics(kind,0),fallback:await metrics(kind,1,true)};
     }
     const c=new OfflineAudioContext(1,rate*2,rate);
     const master=createOutput(c);
     const strings=new StringPlayer(c,master,instruments);
     const test=new PercussionKit();test.samples=kit.samples;
     test.levels={kick:1.5,board:1.5,slap:1.5};
     for(let s=1;s<=6;s++)strings.pluck(s,64-s*4,'',3.4,0,.82);
     const kick=beats[17].hits[2],board=beats[18].hits[0];
     test.group(strings,kick,false,.03);
     test.group(strings,board,false,.21);
     const ringing=strings.strings.size;
     const slap={at:0,notes:[[6,-1,'','','拍弦'],[5,-1,'','','拍弦']]};
     test.group(strings,slap,false,.38);
     const keep=[...strings.strings.keys()];
     const next={...test.next};
     // Two different techniques on a shared onset must each be triggered once.
     const both=beats.flatMap(b=>b.hits).find(h=>h.kick&&Moves.board(h));
     test.group(strings,both,false,.6);
     // Force an over-range input to check the output stage even on quiet takes.
     const pulse=c.createConstantSource();
     pulse.offset.value=2; pulse.connect(master);pulse.start(1.5);pulse.stop(1.55);
     const mix=(await c.startRendering()).getChannelData(0);
     const peak=mix.reduce((m,s)=>Math.max(m,Math.abs(s)),0);
     const total={kick:0,slap:0,board:0};
     const tap=new PercussionKit();
     tap.play=(bus,k)=>total[k]++;
     const fake={tracks:{slap:null,drums:null},damp(){}};
     beats.forEach(b=>b.hits.forEach(h=>tap.group(fake,h,false,0)));
     return {voices,ringing,keep,next,after:test.next,peak,total};
   });
   const {voices,ringing,keep,next,after,peak,total}=results;
   for(const [key,v] of Object.entries(voices)){
     const [a,b,c,d]=v.takes;
     console.log(key,'rms',a.rms,'first ms',a.first*1000,'brightness',a.brightness);
     assert.deepEqual(a,d);
     assert(Math.abs(v.half.rms/b.rms-.5)<.001);
     assert.equal(v.muted.rms,0);
     assert.equal(new Set([a.peak,b.peak,c.peak]).size,3);
     for(const h of [a,b,c,v.fallback]){
       assert(h.rms>.018&&h.first>=0&&h.first<.009&&h.peak<.88&&h.tail<.00001);
     }
   }
   assert(voices.kick.takes[0].brightness<voices.board.takes[0].brightness);
   assert(voices.board.takes[0].brightness<voices.slap.takes[0].brightness);
   assert.equal(ringing,6);
   assert.deepEqual(keep,[1,2,3,4]);
   assert.deepEqual(next,{kick:1,board:1,slap:1});
   assert.deepEqual(after,{kick:2,board:2,slap:1});
   assert(peak<.95&&peak>.90);
   assert.deepEqual(total,{kick:317,slap:135,board:30});
   console.log('score',total,'maximum-level mix peak',peak);
   await p.click('#mixToggle');
   for(const width of [320,375,768,1200]){
     await p.setViewportSize({width,height:840});
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await p.evaluate(()=>{kit.next={kick:0,board:0,slap:0}});
   for(const key of Object.keys(voices))await p.tap('#listen-'+key);
   assert.deepEqual(await p.evaluate(()=>kit.next),{kick:1,board:1,slap:1});
   await p.locator('#level-kick').press('Home');
   assert(await p.isDisabled('#listen-kick'));
   await p.locator('#level-slap').press('End');
   await p.reload();
   await p.waitForFunction(()=>kit.samples&&song);
   assert.deepEqual(await p.evaluate(()=>kit.levels),{kick:0,board:1,slap:1.5});
   await p.click('#moveLegend [data-move="kick"]');
   await p.tap('#moveListen');
   assert(await p.evaluate(()=>$('moves').open&&!playing&&kit.next.kick===1));
   await p.click('#moveClose');
   await p.click('#mixToggle');
   await p.click('#mixReset');
   assert.deepEqual(await p.evaluate(()=>kit.levels),{kick:1,board:1,slap:1});
   await p.click('#quick5');
   await p.click('#play');
   await p.waitForFunction(()=>playing&&idx===18);
   assert.deepEqual(await p.evaluate(()=>kit.next),{kick:2,board:1,slap:0});
   await p.click('#play');
   await p.route('**/percussion.wav',r=>r.abort());
   await p.reload();
   await p.click('#mixToggle');
   await p.waitForSelector('#retryPercussion');
   await p.click('#listen-board');
   assert(await p.evaluate(()=>!kit.samples&&!!kit.backup.board));
   await p.unroute('**/percussion.wav');
   await p.click('#retryPercussion');
   await p.waitForFunction(()=>kit.samples&&$('retryPercussion').hidden);
   assert.deepEqual(errors,[]);
   console.log('PASS');
 } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
