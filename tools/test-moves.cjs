'use strict';
// Run with Playwright against a local preview, or supply a /guitar/ URL.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function main(){
 const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
 const errors=[];
 try{
   const p=await browser.newPage({viewport:{width:1320,height:970},hasTouch:true});
   p.setDefaultTimeout(18000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())});
   const base=process.argv[2]||'http://127.0.0.1:8000/guitar/';
   await p.goto(base+'?lesson=zhiwo&bar=5&beat=2&through=3',{timeout:45000});
   await p.waitForSelector('#tab g.moveMark');
   const snap=async name=>{if(process.env.MOVE_SHOTS)await p.screenshot({path:process.env.MOVE_SHOTS+'/'+name+'.png'})};
   const symbol=(key,i,j)=>p.locator('#tab [data-move="'+key+'"][data-i="'+i+'"][data-j="'+j+'"]').first();
   async function check(key,bar,no,group){
     await p.waitForSelector('#moves[open]');
     await p.waitForFunction(()=>[...document.querySelectorAll('#moveSteps img')].every(img=>img.complete&&img.naturalWidth===320));
     const state=await p.evaluate(()=>[$('moves').dataset.move,beat().bar,beat().no,sub+1,playing,$('moveSteps').children.length,
       $('moveContent').scrollWidth<=$('moveContent').clientWidth,$('moves').getBoundingClientRect().height<=innerHeight]);
     assert.deepEqual(state,[key,bar,no,group,false,3,true,true]);
     console.log(key,await p.textContent('#moveTime'),await p.textContent('#moveCue'));
   }
   await p.locator('#tab').evaluate(el=>el.scrollIntoView({block:'center'}));
   await snap('marks');
   await symbol('kick',17,2).click();
   await check('kick',5,2,3);
   assert.match(await p.textContent('#moveTime'),/12.49/);
   await snap('kick-guide');
   await p.click('#moveZoom');
   assert.equal(await p.getAttribute('#moveZoom','aria-pressed'),'true');
   await p.keyboard.press('Escape');
   await p.waitForSelector('#moves',{state:'hidden'});
   await symbol('board',18,0).press('Enter');
   await check('board',5,3,1);
   assert.match(await p.textContent('#moveCue'),/点响 6 弦 12 品/);
   await snap('board-guide');
   await p.click('#movePractice');
   assert(await p.evaluate(()=>playing&&loop&&rate()===.5&&A===17&&B===18));
   await p.click('#play');
   await p.click('#clear');
   await p.selectOption('#jump','5');
   await p.setViewportSize({width:375,height:812});
   await symbol('slap',21,0).tap();
   await check('slap',6,2,1);
   assert.match(await p.textContent('#moveCue'),/2 弦 7 品/);
   await snap('slap-mobile');
   await p.click('#movePractice');
   assert(await p.evaluate(()=>playing&&loop&&A===21&&B===21));
   await p.click('#play');
   await p.click('#clear');
   await p.selectOption('#jump','4');
   await p.setViewportSize({width:320,height:640});
   await symbol('board',18,0).tap();
   await check('board',5,3,1);
   await snap('board-320');
   await p.click('#moveDone');
   await p.locator('#moveShortcuts [data-move=board]').tap();
   await check('board',5,3,1);
   await p.click('#moveClose');
   await p.locator('#moveLegend [data-move=slap]').tap();
   assert(await p.isHidden('#moveHere')&&await p.isHidden('#movePractice'));
   await p.click('#moveClose');
   await p.click('#tips');
   await p.click('#body [data-move=kick]');
   await p.click('#moveClose');
   assert(await p.isVisible('#modal'));
   await p.click('#close');
   const combined=await p.evaluate(()=>{
     const i=beats.findIndex(b=>b.hits.some(h=>h.kick&&h.action.includes('打板')));
     const j=beats[i].hits.findIndex(h=>h.kick&&h.action.includes('打板'));
     goto(i,j);
     return [i,j,beat().bar,beat().no];
   });
   const [i,j,b,n]=combined;
   for(const key of ['kick','board']){
     await symbol(key,i,j).tap();
     await check(key,b,n,j+1);
     await p.click('#moveClose');
   }
   for(const width of [320,390,1280]){
     await p.setViewportSize({width,height:900});
     const stats=await p.evaluate(()=>{
       const found={kick:0,board:0,slap:0};
       for(const g of bars){
         idx=g.first;sub=0;sheet();
         const svg=[...$('tab').querySelectorAll('svg')].find(el=>el.getAttribute('aria-label')==='第 '+beat().bar+' 小节');
         svg.scrollIntoView({block:'center'});
         for(const mark of svg.querySelectorAll('.moveMark')){
           const {i,j,move}=mark.dataset;
           if(!Moves.kinds(beats[i].hits[j]).includes(move))throw Error('Wrong hit');
           const r=mark.querySelector('circle').getBoundingClientRect(),box=svg.getBoundingClientRect();
           if(!r.width||r.left<box.left-.5||r.right>box.right+.5||r.bottom>box.bottom)throw Error('Clipped symbol '+i+'/'+j);
           const center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
           if(center?.closest('.moveMark')!==mark)throw Error('Obstructed '+move+' '+i+'/'+j);
           found[move]++;
         }
       }
       return {...found,overflow:document.documentElement.scrollWidth>innerWidth};
     });
     console.log(width,stats);
     assert.deepEqual(stats,{kick:317,board:30,slap:135,overflow:false});
   }
   await p.evaluate(()=>init(Score.text('test',80,0,'+&1-0 6-x~拍弦 6-x~闷音 1-0')));
   assert.equal(await p.locator('#tab .moveMark').count(),2);
   await symbol('kick',0,0).click();
   await check('kick',1,1,1);
   await p.click('#moveDone');
   await p.locator('#tab [data-index="3"]').click();
   assert(await p.evaluate(()=>idx===3&&!$('moves').open));
   for(const [key,bar,no,group] of [['board',5,3,1],['kick',5,2,3],['slap',6,2,1]]){
     await p.goto(base+'?lesson=zhiwo&bar='+bar+'&beat='+no+'&move='+key,{timeout:45000});
     await check(key,bar,no,group);
     await p.click('#moveDone');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS');
 } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
