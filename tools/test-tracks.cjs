'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function main(){
 const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
 try{
   const p=await browser.newPage({viewport:{width:1280,height:930},hasTouch:true});
   const errors=[];
   p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
   p.setDefaultTimeout(40000);
   const base=process.argv[2]||'http://127.0.0.1:8000/guitar/';
   await p.goto(base+'?lesson=zhiwo&bar=6&beat=2&tracks=slap');
   await p.waitForFunction(()=>kit.samples&&instruments.samples&&song);
   const tracks=()=>p.evaluate(()=>[...selectedTracks]);
   assert.deepEqual(await tracks(),['slap']);
   await p.click('#allTracks');
   // Separate the four attacks in time and measure actual rendered output.
   const levels=await p.evaluate(async()=>{
     const results=[];
     for(let mask=1;mask<8;mask++){
       chooseTracks(trackKeys.filter((k,i)=>mask&(1<<i)),false);
       const rate=44100,c=new OfflineAudioContext(1,rate*1.2,rate);
       const s=new StringPlayer(c,createOutput(c),instruments);
       const k=new PercussionKit();k.samples=kit.samples;
       s.setMix(trackLevels(),true);
       k.group(s,{kick:true,notes:[],at:0},false,.05);
       k.group(s,{action:'拍板',notes:[],at:0},false,.32);
       k.group(s,{notes:[[6,-1,'','','拍弦']],at:0},false,.59);
       s.pluck(1,64,'',.5,0,1,.86);
       const pcm=(await c.startRendering()).getChannelData(0);
       results.push([.05,.32,.59,.86].map(t=>{
         const samples=pcm.subarray(Math.round(rate*t),Math.round(rate*(t+.12)));
         return Math.sqrt(samples.reduce((v,x)=>v+x*x,0)/samples.length);
       }));
     }
     return results;
   });
   levels.forEach((row,i)=>row.forEach((rms,j)=>{
     assert(((i+1)&[1,1,2,4][j])?rms>.005:rms<.00001,JSON.stringify({mask:i+1,j,rms}));
   }));
   console.log('All 7 rendered track combinations passed');
   await p.click('#quick5');
   await p.click('#play');
   const live=await p.evaluate(async()=>{
     const ref=strings,at=t,start=A,end=B;
     const mixes=[];
     for(const id of ['solo-drums','track-slap','solo-guitar','solo-guitar','allTracks']){
       $(id).click();
       await new Promise(r=>setTimeout(r,100));
       mixes.push(trackKeys.map(k=>Math.round(strings.tracks[k].gain.value*100)));
     }
     return {mixes,ok:playing&&ref===strings&&t>at&&loop&&A===start&&B===end};
   });
   assert(live.ok);
   assert.deepEqual(live.mixes,[[100,0,0],[100,100,0],[0,0,100],[100,100,0],[100,100,100]]);
   await p.waitForFunction(()=>idx===18);
   await p.tap('#solo-slap');
   await p.waitForFunction(()=>idx===17&&playing);
   await p.tap('#firstHit');
   assert(await p.evaluate(()=>playing&&!loop&&beat().bar===6&&beat().no===2));
   await p.click('#play');
   await p.tap('#track-slap');
   assert.deepEqual(await tracks(),['slap']);
   await p.tap('#solo-slap');
   assert.deepEqual(await tracks(),['drums','slap','guitar']);
   await p.tap('#solo-slap');
   await p.tap('#track-guitar');
   await p.click('#mixToggle');
   await p.locator('#level-guitar').press('End');
   await p.reload();
   await p.waitForFunction(()=>song&&instruments.samples);
   assert.deepEqual(await tracks(),['slap','guitar']);
   assert.equal(await p.evaluate(()=>guitarLevel),1.5);
   await p.click('#mixToggle');
   await p.click('#mixReset');
   await p.click('#mixToggle');
   await p.click('#allTracks');
   assert.equal(await p.evaluate(()=>guitarLevel),1);
   console.log('Live mix, solo restore, loop, first onset and settings passed');
   for(const [width,height] of [[1280,930],[820,870],[375,850],[320,700]]){
     await p.setViewportSize({width,height});
     await p.evaluate(()=>{studyAt(5,2);window.scrollTo(0,0)});
     if(process.env.TRACK_SHOTS)await p.screenshot({path:process.env.TRACK_SHOTS+'/tracks'+width+'.png',fullPage:true});
     const report=await p.evaluate(()=>{
       const nodes=['#neck','.coach','.sheet','#tab'].map(s=>document.querySelector(s));
       const box=$('coachScroll');
       let first,changed=null,n=0,scrollable=0,overflow=0;
       for(idx=0;idx<beats.length;idx++){
         for(sub=0;sub<beat().hits.length;sub++){
           paint();
           n++;
           const positions=nodes.flatMap(node=>{
             const r=node.getBoundingClientRect();return [r.top,r.height];
           });
           positions.push(scrollY,document.documentElement.scrollHeight);
           if(!first)first=positions;
           if(!changed&&positions.some((v,i)=>Math.abs(first[i]-v)>1))changed={idx,sub,first,positions};
           if(box.scrollHeight>box.clientHeight)scrollable++;
           overflow=Math.max(overflow,document.documentElement.scrollWidth-innerWidth);
         }
       }
       idx=sub=0;
       const b=beat(),old=b.memo;
       b.memo='长讲解。'.repeat(150);paint();
       box.scrollTop=box.scrollHeight;
       const scroll=box.scrollTop;
       b.memo=old;idx++;paint();
       return {n,changed,scrollable,overflow,reset:scroll>0&&box.scrollTop===0};
     });
     console.log(width,report);
     assert(report.n>1100&&report.reset);
     assert.equal(report.overflow,0);
     assert.equal(report.changed,null);
   }
   const partial=await p.evaluate(()=>{
     init(Score.text('吉他练习',60,0,'6-0 1-0'));
     const guitarOnly=$('track-slap').disabled&&$('track-drums').disabled&&selectedTracks.has('guitar');
     beats[0].hits[0].kick=true;
     inspectTracks(true);
     const editable=!$('track-drums').disabled&&$('track-slap').disabled;
     $('solo-drums').click();
     beats[0].hits[0].kick=false;
     inspectTracks(true);
     const fallback=selectedTracks.size===1&&selectedTracks.has('guitar');
     for(const b of beats)for(const h of b.hits)h.notes=[];
     inspectTracks(true);
     return [guitarOnly,editable,fallback,$('trackMixer').hidden];
   });
   assert.deepEqual(partial,[true,true,true,true]);
   assert.deepEqual(errors,[]);
   console.log('PASS');
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
