'use strict';
// Run against the local preview, or pass the deployed /guitar/ URL.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

async function main(){
 const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
 try{
   const p=await browser.newPage({viewport:{width:1280,height:900},hasTouch:true});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())});
   p.setDefaultTimeout(15000);
   const base=process.argv[2]||'http://127.0.0.1:8000/guitar/';
   const snapshot=()=>p.evaluate(()=>[idx,sub,t,A,B,loop,rate(),song.id]);
   const visible=()=>p.evaluate(()=>{
     const r=document.querySelector('#tab .current').closest('.measure').getBoundingClientRect();
     return r.top>=$('sheetToolbar').getBoundingClientRect().bottom-1&&r.bottom<=$('dock').getBoundingClientRect().top+1;
   });
   await p.goto(base+'?lesson=zhiwo&bar=5&beat=2&through=3');
   await p.waitForSelector('#tab .current');
   assert.equal(await p.locator('#tab svg').count(),2);
   await p.click('#subs [data-sub="2"]');
   const initial=await snapshot();
   await p.click('#openScore');
   assert.deepEqual(await snapshot(),initial);
   assert.equal(await p.getAttribute('#fullView','aria-pressed'),'true');
   assert.equal(await p.locator('#tab .inLoop').count(),2);
   assert.equal(await p.locator('#tab .current .sounding').count(),1);
   assert(await visible());
   const stats=await p.evaluate(()=>{
     const all=s=>[...$('tab').querySelectorAll(s)];
     return [all('svg').length,all('.beat').length,all('.hit').length,all('.moveMark').length,
       all('.sectionStart').length,all('.meter').filter(m=>m.textContent==='2/4').map(m=>m.closest('.measure').dataset.bar)];
   });
   assert.deepEqual(stats,[98,388,1153,482,19,['13','65']]);
   await p.locator('#tab [data-move=kick][data-i="17"][data-j="2"]').press('Enter');
   await p.waitForSelector('#moves[open]');
   await p.click('#moveClose');
   assert.deepEqual(await snapshot(),initial);
   await p.click('#lineView');
   assert.deepEqual(await snapshot(),initial);
   assert.equal(await p.locator('#tab svg').count(),2);
   await p.click('#fullView');
   await p.click('#clear');
   const original=await p.locator('#tab [data-index="0"]').elementHandle();
   await p.selectOption('#jump','64');
   assert(await visible());
   assert(await original.evaluate(el=>el.isConnected));
   await p.click('#aPoint');
   await p.selectOption('#jump','66');
   await p.click('#bPoint');
   assert.equal(await p.locator('#tab .inLoop').count(),7);
   assert(await p.evaluate(()=>beat().bar===65&&beat().no===1&&loop));
   await p.click('#clear');
   console.log('Navigation, grouping, practice loop and score data passed');

   for(const [width,height] of [[820,760],[375,760],[320,568],[568,320],[844,390],[1280,760]]){
     await p.setViewportSize({width,height});
     await p.waitForFunction(()=>sheetLayout.width===$('tab').clientWidth);
     assert(await visible(),'Current measure at width '+width);
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     assert.equal(await p.locator('#tab svg').count(),98);
   }
   await p.setViewportSize({width:375,height:760});
   await p.selectOption('#jump','97');
   assert(await visible());
   await p.locator('#tab [data-index="387"]').tap();
   assert(await p.evaluate(()=>idx===387&&$('next').disabled&&$('nextBar').disabled));
   await p.selectOption('#jump','0');
   await p.click('#play');
   const advanceTo=bar=>p.evaluate(n=>{
     origin=beats[bars[n-1].first].start;
     last=performance.now();
     locate(origin);
   },bar);
   await advanceTo(45);
   assert(await visible());
   await p.uncheck('#followScore');
   const y=await p.evaluate(()=>scrollY);
   await advanceTo(83);
   assert.equal(await p.evaluate(()=>scrollY),y);
   await p.click('#play');
   await p.check('#followScore');
   assert(await visible());
   await p.reload();
   await p.waitForSelector('#tab .current');
   assert.equal(await p.locator('#tab svg').count(),98);
   await p.click('#lineView');
   assert.equal(await p.locator('#tab svg').count(),1);
   await p.click('#shelf');
   await p.click('[data-full-course="0"]');
   await p.waitForSelector('.fullScore #tab .measure:nth-child(98) svg');
   assert.equal(await p.locator('#tab svg').count(),98);
   assert(await visible());
   const download=p.waitForEvent('download');
   await p.click('#coursePdf');
   const file=await download;
   const expected=fs.readFileSync(path.join(__dirname,'../guitar/output/pdf/zhiwo-v1.pdf'));
   assert(fs.readFileSync(await file.path()).equals(expected),'PDF differs from course file');
   console.log('Responsive layout, follow mode, course library and PDF passed');

   await p.goto(base+'?lesson=legato&view=full&bar=2');
   await p.waitForSelector('#tab .current');
   assert.equal(await p.locator('#tab svg').count(),2);
   assert(await p.isHidden('#coursePdf'));
   await p.click('#edit');
   await p.fill('#pattern','1-7');
   await p.click('#submit');
   assert.equal(await p.textContent('#tab .current .fret'),'7');
   await p.evaluate(()=>init(Score.grid('长课件',80,4,1200)));
   await p.selectOption('#jump','399');
   assert.equal(await p.locator('#tab .measure').count(),400);
   assert.equal(await p.getAttribute('#tab .current','data-index'),'1596');
   assert(await visible());
   await p.goto(base+'?lesson=zhiwo&view=full&bar=65&beat=2');
   await p.waitForSelector('#tab .current');
   assert(await p.evaluate(()=>fullScore&&beat().bar===65&&beat().no===2));
   assert(await visible());
   assert.deepEqual(errors,[]);
   console.log('Editing, long scores and direct links passed');
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
