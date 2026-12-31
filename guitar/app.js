"use strict";
const $=id=>document.getElementById(id), media=$('media'), html=(id,v)=>$(id).innerHTML=v, txt=(id,v)=>$(id).textContent=v;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const icons={books:'M4 4v16M9 4v16M14 5l5 14',plus:'M12 5v14M5 12h14',pen:'M4 16L16 4l4 4L8 20H4zM13 7l4 4',video:'M3 5h12v14H3zM15 10l6-4v12l-6-4',save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',play:'M7 4l13 8-13 8z',pause:'M7 5h3v14H7zM14 5h3v14h-3z',next:'M6 5l10 7-10 7zM19 5v14',prev:'M18 5L8 12l10 7zM5 5v14',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',repeat:'M3 11V9a3 3 0 0 1 3-3h14m-4-4 4 4-4 4M21 13v2a3 3 0 0 1-3 3H4m4-4-4 4 4 4',tick:'M4 20L9 4h5l5 16zM12 16l8-12M6 16h11',x:'M6 6l12 12M6 18L18 6',check:'M4 12l5 5L20 6',score:'M5 6h14M5 10h14M5 14h14M5 18h14M9 4v16M15 4v16'};
const ico=k=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause','next','prev'].includes(k)?'currentColor':'none')+'"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',ico(b.dataset.icon)));
function on(id,v){$(id).classList.toggle('on',!!v);$(id).setAttribute('aria-pressed',String(!!v))}
let toastTimer;
function say(v){txt('toast',v);$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function dialog(name,body){pause();txt('modalTitle',name);html('body',body+'<div id="error" role="alert"></div>');if(!$('modal').open)$('modal').showModal()}
function closeDialog(){$('modal').close()}
$('close').onclick=closeDialog;
function problem(e){const s=e?.message||String(e);if($('modal').open)txt('error',s);else say(s)}
const memory=new Map();
let db;
const ready=new Promise(resolve=>{
 try{
  const r=indexedDB.open('xianxu-v1',1);
  r.onupgradeneeded=()=>{for(const n of ['scores','files'])r.result.createObjectStore(n)};
  r.onsuccess=()=>{db=r.result;resolve()};r.onerror=()=>resolve();
 }catch(e){resolve()}
});
async function record(store,op,key,value){
 await ready;
 const k=store+key;
 if(!db){
   if(op==='put')memory.set(k,value);
   if(op==='delete')memory.delete(k);
   if(op==='getAll')return [...memory].filter(([k])=>k.startsWith(store)).map(x=>x[1]);
   return memory.get(k);
 }
 return new Promise((res,rej)=>{
   const tx=db.transaction(store,op==='get'||op==='getAll'?'readonly':'readwrite');
   const o=tx.objectStore(store),r=op==='put'?o.put(value,key):op==='getAll'?o.getAll():o[op](key);
   tx.oncomplete=()=>res(r.result);tx.onabort=()=>rej(tx.error);tx.onerror=()=>rej(tx.error);
 });
}
function pref(k,v){try{if(v!==undefined)localStorage.setItem('xx.'+k,v);else return localStorage.getItem('xx.'+k)}catch{}}
let song,beats,bars=[],idx=0,sub=0,total=0,t=0,A=null,B=null,loop=false,one=false,click=false,playing=false,origin=0,last=0,limit=0,raf=0,url='',ctx,voice,hitAt='',lastBar=-1,session=0;
const beat=()=>beats[idx],hit=()=>beat().hits[sub],endOf=i=>beats[i].start+beats[i].dur,rate=()=>+$('speed').value;
function store(){pref('last',song.id);record('scores','put',song.id,song).catch(()=>say('未能保存，请导出课件备份'))}
function pos(){pref('beat.'+song.id,idx)}
const time=v=>Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0');
const noteName=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][Math.round(n)%12];
const ln={'1':'食指','2':'中指','3':'无名指','4':'小指',T:'拇指'},rn={P:'拇指',i:'食指',m:'中指',a:'无名指',e:'小指'};
const right=s=>['','a','m','i','P','P','P'][s];
const zhiwo=()=>song.title.includes('知我')&&bars.length===98;
const hitLabel=h=>(h.action||'').split('、').filter(Boolean).map(v=>({底鼓:'＋',打板:'＊',拍板:'＊',下扫:'↓',回扫:'↑',击弦:'H',勾弦:'P',滑入:'sl',拍弦:'X',点弦:'Ⓣ',琶音:'≈',泛音:'◇'}[v]||'')).join('');
function studyAt(bar,no=1,through=0){
 if(!bars[bar-1])return;
 const span=bars[bar-1];A=B=null;one=loop=false;
 const target=clamp(span.first+no-1,span.first,span.last);
 if(through){A=target;B=clamp(span.first+through-1,A,span.last);loop=true;$('speed').value='.5'}
 goto(target);paint();track();buttonState();
}
$('quick5').onclick=()=>studyAt(5,2,3);
$('quick13').onclick=()=>studyAt(13);
$('quick83').onclick=()=>studyAt(83,3,4);
$('quick92').onclick=()=>studyAt(92);
function fingers(){
 const group=bars[beat().bar-1], frets=beats.slice(group.first,group.last+1).flatMap(b=>b.hits.flatMap(h=>h.notes.map(n=>n[1]))).filter(f=>f>0);
 const current=hit().notes.filter(n=>n[1]>0).map(n=>n[1]);
 const base=frets.length&&Math.max(...frets)-Math.min(...frets)<4?Math.min(...frets):Math.min(1e3,...current);
 const used=new Set(hit().notes.map(q=>q[2]).filter(Boolean));
 const chosen=new Set(hit().notes.map(q=>q[3]).filter(Boolean));
 return hit().notes.slice().sort((a,b)=>b[0]-a[0]).map(([s,f,l,r,x])=>{
   let L=l,R=r;
   if(!L&&f>0){const wanted=clamp(f-base+1,1,4);L=String([wanted,wanted+1,wanted-1,4,3,2,1].find(p=>p>0&&p<=4&&!used.has(String(p)))||wanted);used.add(L)}
   if(!R){R=[right(s),'i','m','a','P'].find(p=>!chosen.has(p))||right(s);chosen.add(R)}
   return {s,f,L,R,x,guess:!r||(!l&&f>0)};
 });
}
function coach(){
 $('coachScroll').scrollTop=0;
 const b=beat(), ns=fingers(),n=ns.length;
 txt('where','第 '+b.bar+' 小节　·　第 '+b.no+' 拍');
 const silent=song.kind==='视频'||song.kind==='音频';
 const fx=[...new Set(ns.map(n=>n.x).filter(Boolean))];
 const action=hit().action||'';
 const heading=action?(''+action.replace('底鼓','打底鼓').replace('打板','拍板').replaceAll('、',' · ')):hit().kick?(n?'打底鼓 · 同时拨弦':'打底鼓'):n?(fx.join(' · ')||(n>1?'同时拨 '+n+' 根弦':ns[0].f<0?'哑音':ns[0].f===0?'拨空弦':'单音')):silent?'对照原片练习':'休止或保持前音';
 const sec=b.start+hit().at*b.dur;
 const stamp=Math.floor(sec/60)+':'+(sec%60).toFixed(2).padStart(5,'0');
 const hand=o=>o.x==='扫弦'?(action.includes('回扫')?'回扫':'下扫'):o.x==='点弦'?'左手发音':o.x==='拍弦'?'拇指拍弦':['击弦','勾弦','滑入','延音'].includes(o.x)?'不重拨':o.R+' '+rn[o.R];
 const timeLabel='<span class="beatTime">'+stamp+'　'+esc(b.chords||'')+'</span>';
 html('gesture','<div class="gestureHead"><h2>'+esc(heading)+'</h2>'+timeLabel+'</div>'+ns.map(o=>'<div class="note"><strong>'+o.s+' 弦 '+(o.f<0?'×':o.f===0?'空弦':o.f+' 品')+'</strong><span>'+(o.f===0?'空弦':o.f<0?'低弦制音':o.x==='泛音'?'指尖虚触':'左手'+(ln[o.L]||'按弦'))+'</span><em>'+hand(o)+'</em></div>').join(''));
 const tips={'击弦':'先拨起始音，再用左手指尖迅速落到目标品。','勾弦':'预先按住目标音，前一指略向掌心勾离琴弦。','滑入':'保持按弦的力度滑到目标品，听清落点。','滑出':'拨响后沿弦滑动，换把时指尖贴住琴弦。','延音':'保持原来的按弦位置，让前一音持续。','闷音':'左手轻搭在弦上，拨出短促的哑音。','泛音':'对照原谱确认泛音类型和触弦位置。','保持':'保留这个音，下一拍换指时避免提前碰停它。'};
 const extra={'轻触':'右手掌侧贴近琴桥，稍微抑制弦的振动。','推弦':'按稳后横向推弦，先对照目标音高再练回落。','扫弦':'放松手腕，连续带过标出的弦。','点弦':'用指尖快速敲在目标品内，让琴弦发声。','拍弦':'手指或拇指轻拍琴弦后回弹，留意制音。','颤音':'保持按弦，指尖小幅、均匀地摇动。'};
 const kick=hit().kick;
 const technique=b.technique||[kick?'＋ 打底鼓':'',...fx].filter(Boolean).join(' · ');
 $('special').hidden=!technique;txt('special',technique);
 const warning=b.warning||(kick?'掌根轻触即离，别让手掌压住正在延音的琴弦。':'');
 $('caution').hidden=!warning;txt('caution','注意　'+warning);
 const tip=kick?'右手掌根轻敲琴桥后方的面板，落下后立即回弹。':fx.map(x=>tips[x]||extra[x]).find(Boolean)||(n>1?'先摆好左手，再让右手各指同时离弦。放轻低音，听清最高音。':n?'指尖靠近品丝，拨完听音是否干净。':silent?'用「编辑本拍」补入弦位、指法或换把提示。':'保持节奏，留意前音的时值。');
 txt('advice',(b.memo||tip)+(ns.some(n=>n.guess)&&!zhiwo()?'\n未标指法由程序建议，可编辑。':''));
 const guides=Moves.kinds(hit());
 $('moveShortcuts').hidden=!guides.length;
 html('moveShortcuts',guides.length?Moves.chips(guides,idx,sub)+'<span>图解</span>':'');
 html('subs',b.hits.length<2?'':b.hits.map((h,j)=>'<button data-sub="'+j+'" class="'+(j===sub?'on':'')+'">'+(j+1)+' 组 '+esc(hitLabel(h))+'</button>').join(''));
 const strip=$('subs'),active=strip.querySelector('.on');
 if(active&&strip.scrollWidth>strip.clientWidth){
   strip.scrollLeft=active.offsetLeft-strip.offsetLeft-(strip.clientWidth-active.offsetWidth)/2;
 }
}
function neck(){
 const el=$('neck'), w=el.clientWidth,h=el.clientHeight;if(!w)return;
 const ns=fingers(),frets=ns.filter(n=>n.f>0).map(n=>n.f),max=Math.max(0,...frets),min=Math.min(max,...frets);
 const count=Math.max(w<420?6:9,max-min+1),start=Math.max(0,max-count),x0=52,y0=15,gap=(h-52)/5;
 const x=f=>x0+(w-x0-6)*(1-Math.pow(2,-f/12))/(1-Math.pow(2,-count/12));
 let a='<defs><linearGradient id="wood" x2="0%" y2="100%"><stop stop-color="#3d5449"/><stop offset=".42" stop-color="#273f36"/><stop offset="1" stop-color="#33483a"/></linearGradient></defs><rect x="'+x0+'" y="4" width="'+(w-x0-6)+'" height="'+(5*gap+22)+'" rx="3" fill="url(#wood)"/>';
 const label=(xx,yy,v,color='#c7d9cc',sz=12,weight=450)=>'<text x="'+xx+'" y="'+yy+'" fill="'+color+'" font-size="'+sz+'" font-weight="'+weight+'" text-anchor="middle" dominant-baseline="central">'+v+'</text>';
 for(let f=0;f<=count;f++){
  const xx=x(f);
  a+='<path d="M'+xx+' 4v'+(gap*5+22)+'" stroke="'+(f||start?'#a2aa93':'#eee6cd')+'" stroke-width="'+(f||start?1.7:5)+'"/>';
  if(f){const cx=(x(f-1)+xx)/2,n=start+f;
    a+=label(cx,h-12,n);
    if([0,3,5,7,9].includes(n%12))for(const k of (n%12?[2.5]:[1.5,3.5]))a+='<circle cx="'+cx+'" cy="'+(y0+gap*k)+'" r="3.5" fill="#a6b19e" opacity=".55"/>';
  }
 }
 for(let s=1;s<=6;s++){
  const y=y0+(s-1)*gap,o=ns.find(a=>a.s===s);
  a+=label(10,y,s,o?'#ffcb82':'#bdd1c7',13,600);
  a+='<path d="M'+x0+' '+y+'H'+(w-6)+'" stroke="'+(o?'#ffd083':'#b6bfaf')+'" stroke-width="'+(.55+.26*s)+'"/>';
  if(o){const cx=o.f<=0?33:(x(o.f-start)+x(o.f-start-1))/2,r=Math.min(gap*.44,12);a+='<circle cx="'+cx+'" cy="'+y+'" r="'+r+'" fill="#f7c479"/>'+label(cx,y,o.f<0?'×':o.f===0?'0':o.L,'#26332c',13,700)}
 }
 el.setAttribute('viewBox','0 0 '+w+' '+h);el.innerHTML=a;el.setAttribute('aria-label',ns.map(n=>n.s+'弦'+n.f+'品').join('、')||'当前没有按弦');
 txt('neckInfo',(song.capo?'变调夹 '+song.capo+' 品　':'')+'第 '+(start+1)+'–'+(start+count)+' 品');
}

let fullScore=pref('view')==='full',sheetLayout,printing=false;
function barSvg(group,w,height){
  const len=group.last-group.first+1,left=29,d=(w-left-4)/len;
  const markers=[];
  const bar=beats[group.first].bar;
  let a='<svg viewBox="0 0 '+w+' '+height+'" style="height:'+height+'px" role="group" aria-label="第 '+bar+' 小节">';
  if(!fullScore)a+='<text x="1" y="16" fill="#527268" font-size="12">'+bar+'</text>';
  for(let s=1;s<=6;s++){
   const y=38+(s-1)*19;
   a+='<text x="7" y="'+(y+4)+'" font-size="12" fill="#637971">'+s+'</text><path d="M'+left+' '+y+'H'+(w-3)+'" stroke="#98aba2" stroke-width="'+(.56+.14*s)+'"/>';
  }
  a+='<path d="M'+left+' 38v95M'+(w-3)+' 38v95" stroke="#546a63" stroke-width="1.5"/>';
  for(let i=group.first;i<=group.last;i++){
   const b=beats[i],x=left+(i-group.first)*d;
   a+='<g class="beat" role="button" tabindex="0" aria-label="第 '+b.bar+' 小节第 '+b.no+' 拍" data-index="'+i+'"><rect class="target" x="'+(x+1)+'" y="1" width="'+(d-2)+'" height="'+(height-3)+'" rx="7" fill="transparent" fill-opacity=".72"/>';
   if(i!==group.first)a+='<path d="M'+x+' 27v115" stroke="#b9c9c2" stroke-dasharray="2 5"/>';
   a+='<text class="beatNo" x="'+(x+d/2)+'" y="17" text-anchor="middle" fill="#64746e" font-weight="600" font-size="12">'+b.no+'</text>';
   b.hits.forEach((h,j)=>{
    const gap=d/b.hits.length;
    const minRoom=Math.min(10,gap*.48);
    const cx=x+(b.hits.length===1?d*.5:Math.min(d-minRoom-(b.hits.length-1-j)*2*minRoom,Math.max(minRoom+j*2*minRoom,d*h.at+minRoom)));
    a+='<g class="hit"><rect class="cursor" x="'+(cx-1)+'" width="2" y="24" height="118" fill="#157962" opacity=".35"/>';
    for(const note of h.notes){
     const [s,f]=note;
     if(Moves.slap(note,h)){
       markers.push({kind:'slap',i,j,x:cx,y:38+19*(s-1)});
       continue;
     }
     const y=38+19*(s-1),r=Math.min(9,gap/2);
     a+='<rect class="fretBg" x="'+(cx-r)+'" y="'+(y-9)+'" width="'+r*2+'" height="18" rx="6" fill="#fff"/><text class="fret" x="'+cx+'" y="'+(y+4.8)+'" font-size="'+Math.min(14,r*1.6)+'" font-weight="650" text-anchor="middle" fill="#223a33">'+(f<0?'×':f)+'</text>';
    }
    const board=Moves.board(h);
    if(h.kick)markers.push({kind:'kick',i,j,x:cx,y:155});
    if(board)markers.push({kind:'board',i,j,x:cx,y:h.kick?182:155});
    const tag=hitLabel(h).replace(/[＋＊X]/g,'');
    if(tag)a+='<text x="'+cx+'" y="29" text-anchor="middle" class="symbolTag">'+esc(tag)+'</text>';
    if(!h.notes.length&&!h.kick&&!board)a+='<text x="'+cx+'" y="91" text-anchor="middle" font-size="13" fill="#899d95">–</text>';
    if(!h.kick&&!board)a+='<path d="M'+cx+' 144v7" stroke="#81948c" stroke-width="1.5"/>';
    a+='</g>';
   });
   a+='</g>';
  }
  for(const m of markers){
    let room=32;
    for(const other of markers){
      if(m!==other&&Math.abs(m.y-other.y)<18)room=Math.min(room,Math.abs(m.x-other.x));
    }
    a+=Moves.mark(m.kind,m.i,m.j,m.x,m.y,room);
  }
  return a+'</svg>';
}
function barHeading(group){
 const b=beats[group.first],start=b.section!==beats[group.first-1]?.section;
 return '<div class="barHeading"><strong>'+b.bar+'</strong>'+
   (b.section?'<span class="'+(start?'sectionStart':'')+'">'+esc(b.section)+'</span>':'')+
   '<span class="meter">'+esc(b.meter)+'</span><b>'+esc(b.chords)+'</b></div>';
}
function markLoop(node){
 const i=+node.dataset.index;
 node.classList.toggle('inLoop',A!==null&&B!==null&&i>=A&&i<=B);
 node.querySelector('.beatNo').textContent=(A===i?'A ':'')+beats[i].no+(B===i?' B':'');
}
function layoutSheet(width,first,columns){
 sheetLayout?.observer?.disconnect();
 const page=fullScore?bars:bars.slice(first,first+columns);
 const tab=$('tab'),w=(width-14*(columns-1))/columns;
 tab.style.setProperty('--columns',columns);
 const layout={width,first,columns,fullScore,bars,A,B,printing};
 const heightOf=group=>fullScore&&!group.doubleMark?172:sheetHeight;
 // Reserve the staff height so even very long imported scores can scroll and jump immediately.
 tab.innerHTML=page.map(group=>{
   const height=heightOf(group);
   return '<div class="measure" data-bar="'+beats[group.first].bar+'" style="--staff:'+height+'px">'+
     (fullScore?barHeading(group):'')+'<div class="staff"></div></div>';
 }).join('');
 layout.mount=measure=>{
   const staff=measure.lastElementChild;
   if(staff.firstChild)return;
   const group=bars[measure.dataset.bar-1];
   staff.innerHTML=barSvg(group,w,heightOf(group));
   if(!printing&&A!==null)staff.querySelectorAll('.beat').forEach(markLoop);
 };
 if(page.length>250&&!printing&&'IntersectionObserver' in window){
   layout.observer=new IntersectionObserver(entries=>{
     for(const {target,isIntersecting} of entries){
       if(!target.isConnected)continue;
       if(isIntersecting)layout.mount(target);
       else if(+target.dataset.bar!==beat().bar&&!target.contains(document.activeElement))target.lastElementChild.replaceChildren();
     }
   },{rootMargin:'1000px'});
   for(const m of tab.children)layout.observer.observe(m);
 }else{
   for(const m of tab.children)layout.mount(m);
 }
 return layout;
}
function sheet(){
 const tab=$('tab'),width=printing?760:tab.clientWidth;
 if(!width)return;
 const columns=width>=660&&bars.length>1?2:1;
 const first=fullScore?0:Math.floor((beat().bar-1)/columns)*columns;
 const count=fullScore?columns:Math.min(columns,bars.length-first);
 let layout=sheetLayout;
 if(!layout||layout.width!==width||layout.first!==first||layout.columns!==count||layout.fullScore!==fullScore||layout.bars!==bars||layout.printing!==printing){
   layout=sheetLayout=layoutSheet(width,first,count);
 }
 if(!printing&&(layout.A!==A||layout.B!==B)){
   tab.querySelectorAll('.beat').forEach(markLoop);
   layout.A=A;layout.B=B;
 }
 // Keep focus, scroll position and the rest of the score intact during playback.
 if(layout.idx!==idx){
   const measure=tab.children[beat().bar-1-first];
   layout.mount(measure);
   layout.current?.classList.remove('current');
   layout.current?.removeAttribute('aria-current');
   layout.current=measure.querySelector('[data-index="'+idx+'"]');
   layout.current.classList.add('current');
   layout.current.setAttribute('aria-current','true');
   layout.idx=idx;
 }
 layout.active?.classList.remove('sounding');
 layout.active=layout.current.querySelectorAll('.hit')[sub];
 layout.active.classList.add('sounding');
}
function revealBar(force=false){
 if(!fullScore||printing||!sheetLayout)return;
 const box=sheetLayout.current.closest('.measure').getBoundingClientRect();
 const toolbar=$('sheetToolbar'),sticky=getComputedStyle(toolbar).position==='sticky';
 const top=sticky?toolbar.offsetHeight+8:0,bottom=$('dock').getBoundingClientRect().top-6;
 if(force||box.top<top-1||box.bottom>bottom+1){
   const panel=$('scorePanel').getBoundingClientRect();
   const showTitle=beat().bar<=sheetLayout.columns&&box.bottom-panel.top<=bottom;
   window.scrollBy(0,showTitle?panel.top:box.top-top);
 }
}
function scoreView(full,save=true){
 fullScore=full;
 if(save)pref('view',full?'full':'line');
 on('lineView',!full);on('fullView',full);
 $('scorePanel').classList.toggle('fullScore',full);
 $('printScore').hidden=$('followBox').hidden=!full;
 if(!song)return;
 sheet();
 if(full)revealBar(true);
 else $('scorePanel').scrollIntoView({block:'center'});
}
$('fullView').onclick=()=>scoreView(true);
$('openScore').onclick=()=>{scoreView(true);$('fullView').focus({preventScroll:true})};
$('lineView').onclick=()=>scoreView(false);
$('followScore').onchange=()=>{if($('followScore').checked)revealBar(true)};
$('printScore').onclick=()=>{pause();window.print()};
window.addEventListener('beforeprint',()=>{
 if(!fullScore||!song)return;
 printing=true;
 sheet();
});
window.addEventListener('afterprint',()=>{if(printing){printing=false;sheet()}});
function map(){
 txt('stats','已掌握 '+song.learned.length+' / '+bars.length+' 小节');
 if(!$('plan').open)return;
 html('barMap',bars.map((b,i)=>'<button data-jump="'+i+'" class="'+(song.learned.includes(i+1)?'on ':'')+(i+1===beat().bar?'here':'')+'">'+(song.learned.includes(i+1)?'✓ ':'')+(i+1)+'</button>').join(''));
 txt('learn',song.learned.includes(beat().bar)?'取消掌握标记':'本小节已掌握');
}
function paint(){
 const b=beat();
 if(lastBar!==b.bar){
  lastBar=b.bar;txt('barLabel',(b.section?b.section+' · ':'')+'共 '+bars.length+' 小节');$('jump').value=b.bar-1;
  txt('source',song.kind==='示范练习'?'指法练习　/　C 和弦':song.kind+'　/　'+(b.section||'逐拍跟练'));
  $('backBar').disabled=b.bar===1;$('nextBar').disabled=b.bar===bars.length;
  const bpm=zhiwo()?song.bpm:Math.round(60/b.dur*4/parseInt(b.meter.split('/')[1]));
  html('meta',[song.tuning.slice().reverse().map(noteName).join(' '),song.capo?'变调夹 '+song.capo+' 品':'不夹变调夹',b.meter,(song.kind==='视频'||song.kind==='音频'?song.bpm:bpm)+' BPM',bars.length+' 小节'].map(x=>'<span>'+x+'</span>').join(''));map();
 }
 $('prev').disabled=!idx;$('next').disabled=idx===beats.length-1;
 coach();neck();sheet();
}
function track(){
 txt('clock',time(t));$('seek').value=t;
 const p=100*t/total,a=A===null?0:beats[A].start/total*100,b=B===null?0:endOf(B)/total*100;
 $('seek').style.setProperty('--rail',A!==null&&B!==null?'linear-gradient(90deg,#d1e4da '+a+'%,#eab467 '+a+'% '+b+'%,#dce6df '+b+'%)':'linear-gradient(90deg,#106755 '+p+'%,#dce6df '+p+'%)');
}
function buttonState(){
 html('play',ico(playing?'pause':'play'));on('repeat',loop);on('single',one);on('tick',click);
 on('aPoint',A!==null);on('bPoint',B!==null);
 $('clear').hidden=A===null&&B===null;
}
function init(s,index=0){
 song=s;beats=s.beats;bars=[];lastBar=-1;A=B=null;loop=false;sub=0;
 beats.forEach((b,i)=>{if(!bars[b.bar-1])bars.push({first:i});bars.at(-1).last=i});
 $('studyLine').hidden=!zhiwo();
 total=endOf(beats.length-1);idx=clamp(index|0,0,beats.length-1);t=beat().start;
 txt('title',s.title);txt('source',s.kind==='示范练习'?'指法练习　/　C 和弦':s.kind+'　/　逐拍跟练');
 txt('scoreTitle',s.title);
 $('coursePdf').hidden=s.id!=='online-zhiwo-1';
 txt('scoreMeta',[s.tuning.slice().reverse().map(noteName).join(' '),s.capo?'变调夹 '+s.capo+' 品（相对品位）':'不夹变调夹',s.bpm+' BPM',bars.length+' 小节'].join(' · '));
 txt('end',time(total));$('seek').max=total;
 html('jump',bars.map((r,i)=>'<option value="'+i+'">第 '+(i+1)+' 小节 '+esc(beats[r.first].section||'')+'</option>').join(''));
 txt('attach',url?'更换音视频':s.clip?'重新关联':'配音视频');$('attach').insertAdjacentHTML('afterbegin',ico('video'));
 $('relink').hidden=!s.clip||!!url;
 txt('relink','请重新关联本地音视频「'+(s.clip||'')+'」。课件仍保留谱面和节拍标记。');
 $('mediaBox').hidden=!url;
 $('monitorBox').hidden=!url;
 inspectTracks();
 if(url){
   const grid=s.kind==='视频'||s.kind==='音频';
   $('tempoBox').hidden=!grid;$('syncBox').hidden=grid;$('detach').hidden=grid;
   $('meter').value=parseInt(beats[0].meter);$('tempo').value=s.bpm;$('offset').value=s.offset;$('stretch').value=+(s.stretch*100).toFixed(2);
   txt('clip',s.clip);sync();
 }
 paint();track();buttonState();pos();store();
}
const trackLabels={drums:'鼓点',slap:'拍弦',guitar:'吉他'};
const trackKeys=Object.keys(trackLabels);
let selectedTracks=new Set(trackKeys),previousTracks=null,firstOnset={},guitarLevel=1;
let sheetHeight=172;
function trackLevels(){
 return {
   drums:selectedTracks.has('drums')?1:0,
   slap:selectedTracks.has('slap')?1:0,
   guitar:selectedTracks.has('guitar')?guitarLevel:0
 };
}
function onTrack(h,k){
 if(k==='drums')return h.kick||Moves.board(h);
 return h.notes.some(n=>k==='slap'?Moves.slap(n,h):!Moves.slap(n,h)&&n[4]!=='延音');
}
function inspectTracks(keepSelection=false){
 firstOnset={};
 sheetLayout?.observer?.disconnect();sheetLayout=null;
 sheetHeight=172;
 for(const group of bars)group.doubleMark=false;
 beats.forEach((b,i)=>b.hits.forEach((h,j)=>{
   if(h.kick&&Moves.board(h)){sheetHeight=199;bars[b.bar-1].doubleMark=true}
   for(const k of trackKeys)if(!firstOnset[k]&&onTrack(h,k))firstOnset[k]=[i,j];
 }));
 const saved=keepSelection?[...selectedTracks]:(pref('tracks.'+song.id)||'').split(',');
 const chosen=trackKeys.filter(k=>firstOnset[k]&&saved.includes(k));
 selectedTracks=new Set(chosen.length?chosen:trackKeys.filter(k=>firstOnset[k]));
 previousTracks=null;
 renderTracks();
}
function renderTracks(){
 const available=Object.keys(firstOnset).length;
 $('trackMixer').hidden=!available;
 const source=original();
 const solo=!source&&selectedTracks.size===1?[...selectedTracks][0]:null;
 for(const key of trackKeys){
   const missing=!firstOnset[key],label=trackLabels[key];
   const track=$('track-'+key),only=$('solo-'+key);
   const active=!source&&selectedTracks.has(key);
   track.disabled=missing||(available===1&&!source);
   only.disabled=missing||available===1;
   on(track.id,active);
   on(only.id,solo===key&&available>1);
   const verb=source?'只听':solo===key?'已选中':active?'关闭':'加入';
   track.title=missing?'本曲没有'+label:verb+label+(key==='drums'?'（底鼓与拍板）':'');
   only.title=missing?track.title:solo===key?'恢复合奏':'只听'+label;
   only.textContent=missing?'无谱':solo===key&&available>1?'还原':'独奏';
   only.setAttribute('aria-label',solo===key&&available>1?'恢复合奏':'独奏'+label);
 }
 const summary=solo?'只听'+trackLabels[solo]:selectedTracks.size===3?'三轨合奏':[...selectedTracks].map(k=>trackLabels[k]).join('＋');
 txt('stemSummary',source?'文件原声 · 选轨切至谱面':summary+(available>1?' · 点轨名开关':''));
 const first=$('firstHit');
 first.hidden=!solo||available<2;
 if(solo)txt('firstHit','跳到首次'+trackLabels[solo]);
 $('allTracks').disabled=!source&&selectedTracks.size===available;
}
function chooseTracks(keys,save=true){
 const next=trackKeys.filter(k=>firstOnset[k]&&keys.includes(k));
 if(!next.length){say('本曲没有指定的音轨');return}
 selectedTracks=new Set(next);
 if(save)pref('tracks.'+song.id,next.join(','));
 if(original()){
   $('monitor').value='score';
   $('monitor').onchange();
   say('已切至谱面演奏，视频保持同步');
 }else{
   if(!playing)hush();
   else strings?.setMix(trackLevels());
 }
 renderTracks();
 const quiet=next.every(k=>k==='guitar'?!guitarLevel:k==='slap'?!kit.levels.slap:!(kit.levels.kick||kit.levels.board));
 if(quiet)say('选中的音轨音量为 0，可在「调音」中恢复默认');
 else if(loop&&next.length===1){
   const k=next[0];
   const bar=bars[beat().bar-1];
   if(!beats.slice(A??bar.first,(B??bar.last)+1).some(b=>b.hits.some(h=>onTrack(h,k))))
     say('循环区间里没有'+trackLabels[k]+'，可点击「跳到首次'+trackLabels[k]+'」');
 }
}
function setupTracks(){
 html('stemButtons',trackKeys.map(k=>
   '<div class="stem" data-track="'+k+'"><button id="track-'+k+'" aria-label="'+trackLabels[k]+'音轨"><i aria-hidden="true">'+ico('check')+'</i>'+trackLabels[k]+'</button>'+
   '<button class="solo" id="solo-'+k+'">独奏</button></div>').join(''));
 for(const key of trackKeys){
   $('track-'+key).onclick=()=>{
     if(original()){chooseTracks([key]);return}
     if(selectedTracks.size===1&&selectedTracks.has(key)){say('至少保留一条音轨，点另一轨的「独奏」可以直接切换');return}
     previousTracks=null;
     chooseTracks(selectedTracks.has(key)?[...selectedTracks].filter(k=>k!==key):[...selectedTracks,key]);
   };
   $('solo-'+key).onclick=()=>{
     if(!original()&&selectedTracks.size===1&&selectedTracks.has(key)){
       chooseTracks(previousTracks||trackKeys);
       previousTracks=null;
     }else{
       if(selectedTracks.size>1)previousTracks=[...selectedTracks];
       chooseTracks([key]);
     }
   };
 }
 $('allTracks').onclick=()=>{previousTracks=null;chooseTracks(trackKeys)};
 $('firstHit').onclick=()=>{
   if(selectedTracks.size!==1)return;
   const [key]=selectedTracks,[i,j]=firstOnset[key];
   const running=playing;
   A=B=null;loop=one=false;
   goto(i,j);sheet();track();buttonState();
   if(running)play();
 };
}
setupTracks();

const kit = new PercussionKit();
function previewHit(key, reference=false){
 if(!kit.levels[key]&&!reference)return;
 pause();audio();
 if(!strings)return;
 kit.play(strings.bus,key,1,ctx.currentTime,reference?1:kit.levels[key]);
}
async function loadPercussion(){
 $('retryPercussion').hidden=true;
 txt('percussionState','正在加载打击采样，暂用合成声');
 try{
   await kit.load();
   txt('percussionState','点名称试听单声，拖动调节音量 · 打击声已加载');
 }catch{
   txt('percussionState','采样暂不可用，正在使用合成打击声');
   $('retryPercussion').hidden=false;
 }
}
function setupPercussion(){
 const channels=Object.entries({...PercussionKit.voices,guitar:{label:'吉他',sign:'♪'}});
 html('percussionChannels',channels.map(([key,{label,sign}])=>
  '<div class="mixChannel" data-move="'+key+'">'+
  '<button id="listen-'+key+'" aria-label="单听'+label+'" title="单听'+label+'"><span class="moveSign">'+sign+'</span>'+label+ico('play')+'</button>'+
  '<input id="level-'+key+'" type="range" min="0" max="150" step="5" value="100" aria-label="'+label+'音量">'+
  '<output id="levelValue-'+key+'" for="level-'+key+'"></output></div>').join(''));
 for(const [key] of channels){
   const slider=$('level-'+key),listen=$('listen-'+key);
   const update=()=>{
     const level=slider.valueAsNumber/100;
     if(key==='guitar'){
       guitarLevel=level;
       if(playing)strings?.setMix(trackLevels());
     }else kit.levels[key]=level;
     listen.disabled=level===0;
     const label=listen.disabled?'静音':slider.value+'%';
     txt('levelValue-'+key,label);
     slider.setAttribute('aria-valuetext',label);
   };
   const saved=pref('drum.'+key);
   if(saved!==null&&Number.isFinite(+saved))slider.value=saved;
   update();
   slider.oninput=()=>{update();pref('drum.'+key,slider.value)};
   listen.onclick=()=>key==='guitar'?audition(guitarLevel):previewHit(key);
 }
 $('mixReset').onclick=()=>{
   for(const [key] of channels){
     const slider=$('level-'+key);
     slider.value='100';slider.oninput();
   }
 };
 $('mixToggle').onclick=()=>{
   const panel=$('percussionMix');
   panel.hidden=!panel.hidden;
   $('mixToggle').setAttribute('aria-expanded',String(!panel.hidden));
 };
 $('moveListen').onclick=()=>previewHit($('moves').dataset.move,true);
 $('retryPercussion').onclick=loadPercussion;
 loadPercussion();
}
setupPercussion();
const instruments = new InstrumentBank();
let strings, output, loading = 0, auditionId = 0, wasMuted = false;
const original = () => url && $('monitor').value === 'original';
const sustain = () => +$('sustain').value;
async function loadTone() {
 const ticket = ++loading, id = $('tone').value;
 $('retryTone').hidden = true;
 $('audition').disabled = true;
 txt('toneState','正在加载采样，暂用合成音');
 try {
   await instruments.load(id);
   if (ticket !== loading) return;
   txt('toneState',id === 'synth' ? '无需下载' : '实录采样');
 } catch {
   if (ticket !== loading) return;
   txt('toneState','采样不可用，已切换合成音');
   $('retryTone').hidden = false;
 } finally {
   if (ticket === loading) $('audition').disabled = false;
 }
}
function audio(preview=false){
 if(!ctx){
   const C=window.AudioContext||window.webkitAudioContext;
   if(!C){say('此浏览器不支持谱面播放');return}
   ctx=new C();output=createOutput(ctx);
 }
 if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
 if(!voice){
   voice=ctx.createGain();voice.connect(output);
   strings=new StringPlayer(ctx,voice,instruments);
   if(!preview)strings.setMix(trackLevels(),true);
 }
}
function hush(){
 ++auditionId;
 html('audition',ico('play')+'试听');
 if(!voice)return;
 strings.silence();
 voice.gain.setTargetAtTime(0,ctx.currentTime,.008);
 const old=voice;setTimeout(()=>old.disconnect(),100);
 voice=null;strings=null;
}
function audition(level=1){
 if(!song)return;
 if($('audition').textContent==='停止'){hush();return}
 pause();audio(true);
 if(!strings)return;
 strings.setMix({guitar:level},true);
 const id=++auditionId;
 html('audition',ico('pause')+'停止');
 [6,3,1].forEach((s,i)=>strings.pluck(s,song.tuning[s-1]+song.capo,'',sustain(),i*.22,.88));
 setTimeout(()=>{if(id===auditionId)hush()},1000*(sustain()+.5));
}
$('tone').onchange=()=>{pref('tone',$('tone').value);hush();if(playing)audio();loadTone()};
$('retryTone').onclick=loadTone;
$('sustain').onchange=()=>{
 pref('sustain',$('sustain').value);
 if($('audition').textContent==='停止'){hush();audition()}
};
$('audition').onclick=()=>audition();
$('monitor').onchange=()=>{
 renderTracks();
 if(!original()){wasMuted=media.muted;media.muted=true}
 else media.muted=wasMuted;
 hush();hitAt='';
 if(playing)audio();
};
media.onvolumechange=()=>{
 if(url&&!media.muted&&!original()){
   $('monitor').value='original';renderTracks();hush();if(playing)audio();
 }
};
// Respect explicit ties even in short mode. Scan only until the next
// pluck on this string or the playback cap, irrespective of beat subdivision.
function ringTime(s, midi, effect, duration){
 const speed=rate()/(url?song.stretch:1);
 const start=beat().start+hit().at*beat().dur;
 let len=Math.max(sustain(),(duration||0)/speed,effect==='保持'?6:0);
 for(let i=idx;i<beats.length&&beats[i].start-start<24*speed;i++){
   const b=beats[i];
   for(let j=i===idx?sub+1:0;j<b.hits.length;j++){
     const group=b.hits[j],note=group.notes.find(n=>n[0]===s);
     if(!note)continue;
     if(note[4]!=='延音'||(note[5]??song.tuning[s-1]+song.capo+note[1])!==midi)return len;
     const span=note[6]||((b.hits[j+1]?.at??1)-group.at)*b.dur;
     len=Math.max(len,(b.start+b.dur*group.at+span-start)/speed+.2);
   }
 }
 return len;
}
function sound(midi,len,amp,tick,start){
 if(!voice)return;
 const f=440*2**((midi-69)/12);
 const osc=ctx.createOscillator(),g=ctx.createGain();
 osc.type=tick?'sine':'triangle';osc.frequency.value=f;osc.connect(g);g.connect(tick?voice:strings.tracks.guitar);
 g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(amp,start+.006);g.gain.exponentialRampToValueAtTime(.0001,start+len);
 osc.start(start);osc.stop(start+len+.02);
}
function fire(){
 if(!voice||!strings)return;
 const h=hit(),at=ctx.currentTime+.003;
 if(click&&sub===0)sound(beat().no===1?91:84,.07,.14,true,at);
 if(original())return;
 // Percussion and pitched notes use the same clock and compressor. Keep
 // the attack and decay of a strike intact at every practice speed.
 kit.group(strings,h,beat().no===1&&sub===0,at);
 const action=h.action||'',notes=h.notes.filter(n=>!Moves.slap(n,h));
 const spread=action.includes('琶音')?.035:notes.some(n=>n[4]==='扫弦')?.012:0;
 if(spread)notes.sort((a,b)=>action.includes('回扫')?a[0]-b[0]:b[0]-a[0]);
 notes.forEach(([s,f,l,r,x,pitch,dur],i)=>{
   if(f<0||x==='闷音'){
     strings.damp(s,at);
     sound(51,.065,.16,false,at);
     return;
   }
   const midi=pitch??song.tuning[s-1]+song.capo+f;
   strings.pluck(s,midi,x,ringTime(s,midi,x,dur),i*spread,1/Math.pow(notes.length,.22),at);
 });
}
function sync(){if(url&&media.readyState)media.currentTime=clamp(song.offset+t*song.stretch,0,media.duration)}
function pause(letRing=false){
 playing=false;cancelAnimationFrame(raf);if(!media.paused)media.pause();if(!letRing)hush();buttonState();if(song)pos();
}
function locate(x,doSound=false){
 t=clamp(x,0,total);
 let a=0,b=beats.length;
 while(a+1<b){let m=(a+b)>>1;if(beats[m].start<=t+.000001)a=m;else b=m}
 const old=idx+':'+sub,oldBar=beat().bar;idx=a;sub=0;
 while(sub+1<beat().hits.length&&beat().start+beat().hits[sub+1].at*beat().dur<=t+.000001)sub++;
 const key=idx+':'+sub;
 if(doSound&&key!==hitAt){fire();hitAt=key}
 if(key!==old)paint();
 if(playing&&oldBar!==beat().bar&&$('followScore').checked)revealBar();
 track();
}
function goto(i,j=0,preview=false){
 pause();i=clamp(i,0,beats.length-1);locate(beats[i].start+beats[i].dur*beats[i].hits[j].at);
 revealBar();
 sync();pos();if(preview&&!original()){audio();fire()}
}
function bounds(){
 if(one)return [beat().start,endOf(idx)];
 if(loop)return [beats[A??bars[beat().bar-1].first].start,endOf(B??bars[beat().bar-1].last)];
 return [0,total];
}
function frame(){
 if(!playing)return;
 let x=url?(media.currentTime-song.offset)/song.stretch:origin+(performance.now()-last)*rate()/1000;
 if(x>=limit-.0005||(url&&media.ended)){
   if(loop&&!one){strings?.silence();x=origin=cycleStart;last=performance.now();hitAt='';t=x;sync();if(url&&media.paused)media.play().catch(problem)}
   else{const i=idx;pause(!one);if(one)goto(i);else{locate(limit);pos()}return}
 }
 if(x>=0)locate(x,true);
 raf=requestAnimationFrame(frame);
}
let cycleStart=0;
function play(native=false){
 hush();audio();
 if(t>=total-.002)locate(0);
 if(one&&!native)locate(beat().start);
 [cycleStart,limit]=bounds();
 if(!native&&loop&&(t<cycleStart||t>=limit-.001))locate(cycleStart);
 if(url&&!native&&song.offset+t*song.stretch>=media.duration-.002){say('音视频已结束，可调整首拍或时长比例');return}
 origin=t;last=performance.now();hitAt='';playing=true;
 if($('followScore').checked)revealBar();
 if(url){
   media.preservesPitch=true;media.playbackRate=rate();
   if(!native){sync();media.play().catch(e=>{pause();problem(e)})}
 }
 buttonState();cancelAnimationFrame(raf);frame();
}
function toggle(){if(playing)pause();else play()}
$('play').onclick=toggle;
$('prev').onclick=()=>goto(idx-1,0,true);$('next').onclick=()=>goto(idx+1,0,true);
$('jump').onchange=()=>goto(bars[+$('jump').value].first);
$('backBar').onclick=()=>goto(bars[beat().bar-2].first);
$('nextBar').onclick=()=>goto(bars[beat().bar].first);
$('seek').oninput=()=>{pause();locate(+$('seek').value);revealBar();sync();pos()};
$('speed').onchange=()=>{origin=t;last=performance.now();media.playbackRate=rate();pref('rate',$('speed').value)};
$('tick').onclick=()=>{click=!click;buttonState()};
$('single').onclick=()=>{pause();one=!one;if(one)loop=false;buttonState();if(one)say('每次播放当前一拍，按 → 切换下一拍')};
$('aPoint').onclick=()=>{pause();A=idx;B=null;loop=false;buttonState();sheet();track();say('已设起点，选中结束拍后按「设 B」')};
$('bPoint').onclick=()=>{pause();if(A===null)A=bars[beat().bar-1].first;B=idx;if(B<A)[A,B]=[B,A];loop=true;one=false;goto(A);sheet();buttonState();track();say('循环范围　'+beats[A].bar+' 小节 '+beats[A].no+' 拍 至 '+beats[B].bar+' 小节 '+beats[B].no+' 拍')};
$('clear').onclick=()=>{pause();loop=false;A=B=null;sheet();buttonState();track()};
$('repeat').onclick=()=>{pause();loop=!loop;if(loop){one=false;if(A===null||B===null){A=bars[beat().bar-1].first;B=bars[beat().bar-1].last}goto(A)}buttonState();sheet();track()};
$('subs').onclick=e=>{const b=e.target.closest('[data-sub]');if(b)goto(idx,+b.dataset.sub,true)};
Moves.init();
$('tab').onclick=e=>{if(Moves.openFrom(e))return;const b=e.target.closest('[data-index]');if(b)goto(+b.dataset.index,0,true)};
$('tab').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(Moves.openFrom(e))return;const i=e.target.dataset.index;if(i!=null){goto(+i,0,true);$('tab').querySelector('[data-index="'+i+'"]')?.focus()}}};
$('plan').ontoggle=()=>{if(song)map()};
$('barMap').onclick=e=>{if(e.target.dataset.jump)goto(bars[+e.target.dataset.jump].first)};
$('learn').onclick=()=>{const n=beat().bar; song.learned=song.learned.includes(n)?song.learned.filter(p=>p!==n):[...song.learned,n];map();store()};
$('unlearned').onclick=()=>{let k=bars.findIndex((_,j)=>!song.learned.includes(j+1)&&j+1>beat().bar);if(k<0)k=bars.findIndex((_,j)=>!song.learned.includes(j+1));if(k<0)say('所有小节都已掌握');else goto(bars[k].first)};
window.addEventListener('keydown',e=>{
 if(!song||$('modal').open||$('moves').open||/INPUT|SELECT|TEXTAREA|VIDEO/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
 if(e.key===' ')toggle();else if(e.key==='ArrowLeft')goto(idx-1,0,true);else if(e.key==='ArrowRight')goto(idx+1,0,true);else return;
 e.preventDefault();
});
const resize=new ResizeObserver(()=>{
 if(!song||printing)return;
 const reflow=fullScore&&sheetLayout?.width!==$('tab').clientWidth&&$('scorePanel').getBoundingClientRect().top<=0;
 neck();sheet();
 if(reflow&&$('followScore').checked)revealBar(true);
});
resize.observe($('neck'));resize.observe($('tab'));
new ResizeObserver(()=>document.documentElement.style.setProperty('--dock',$('dock').offsetHeight+'px')).observe($('dock'));

function choose(accept,process){
 const p=$('picker');p.value='';p.accept=accept;
 p.onchange=async()=>{const f=p.files[0];if(!f)return;try{await process(f)}catch(e){problem(e)}finally{p.value=''}};
 p.click();
}
function unload(){
 pause();
 if(!original()&&url)media.muted=wasMuted;
 $('monitor').value='original';
 session++;clipDuration=0;media.removeAttribute('src');media.load();
 if(url)URL.revokeObjectURL(url);url='';
 $('mediaBox').classList.remove('fold');txt('fold','收起画面');
}
function probe(file){
 return new Promise((res,rej)=>{
  const v=document.createElement('video'),u=URL.createObjectURL(file);
  const done=d=>{URL.revokeObjectURL(u);v.removeAttribute('src');if(isFinite(d)&&d>0)res(d);else rej(Error('浏览器无法播放该文件，建议使用 H.264 MP4 或 MP3。'))};
  v.preload='metadata';v.onloadedmetadata=()=>done(v.duration);v.onerror=()=>done(0);v.src=u;
 });
}
let clipDuration=0;
function setFile(f,seconds=0){
 clipDuration=seconds;
 url=URL.createObjectURL(f);media.defaultPlaybackRate=rate();media.src=url;media.classList.toggle('audio',f.type.startsWith('audio/'));media.playbackRate=rate();
}
async function openSong(s,restore=true){
 unload();const guard=session;
 const file=s.clip?await record('files','get',s.id):null;
 if(guard!==session)return;
 if(file)setFile(file);init(s,restore?+pref('beat.'+s.id):0);closeDialog();
}
const isGrid=()=>['视频','音频'].includes(song.kind);
function regrid(bpm,num,offset,show=true){
 const d=clipDuration-offset;
 if(!(d>.01)||offset<0)throw Error('首拍必须在音视频范围内');
 const n=Score.grid(song.title,bpm,num,d,song.kind);
 const lastFilled=beats.findLastIndex(b=>b.memo||b.technique||b.warning||b.hits.some(h=>h.kick||h.notes.length));
 if(lastFilled>=n.beats.length)throw Error('新节拍会截去已编辑的内容，请减小首拍偏移或提高速度');
 n.beats.forEach((b,i)=>{if(beats[i])for(const k of ['memo','technique','warning','hits'])b[k]=beats[i][k]});
 song.beats=n.beats;song.offset=offset;song.bpm=bpm;song.learned=[];
 if(show)init(song,idx);
}
async function clipFile(f,create){
 const len=await probe(f),kind=f.type.startsWith('audio/')?'音频':'视频';
 let s=create?Score.grid(f.name.replace(/\.[^.]+$/,''),80,4,len,kind):song;
 if(!create&&isGrid()){
   const temp=Score.grid(s.title,s.bpm,parseInt(beats[0].meter),len-s.offset,kind);
   if(beats.slice(temp.beats.length).some(b=>b.memo||b.technique||b.warning||b.hits.some(h=>h.kick||h.notes.length)))throw Error('音视频太短，会截去已编辑的拍子');
   temp.beats.forEach((b,i)=>{if(beats[i])for(const k of ['memo','technique','warning','hits'])b[k]=beats[i][k]});s.beats=temp.beats;
 }
 if(s.offset>=len)s.offset=0;
 const keep=!create?[idx,sub,A,B,loop,one]:null;
 unload();setFile(f,len);s.clip=f.name;closeDialog();init(s,keep?.[0]||0);
 if(keep&&keep[0]<beats.length){
   if(keep[3]!==null&&keep[3]<beats.length){A=keep[2];B=keep[3];loop=keep[4]}
   one=keep[5];goto(keep[0],Math.min(keep[1],beat().hits.length-1));paint();buttonState();
 }
 try{await record('files','put',s.id,f);if(create)say('先定位第一拍，再填入速度或连续点按测速')}
 catch{await record('files','delete',s.id).catch(()=>{});say('存储空间不足，本次可播放，下次请重新关联音视频')}
}
media.onloadedmetadata=()=>{if(url&&song){clipDuration=media.duration;sync()}};
media.onplay=()=>{if(!playing&&url)play(true)};
media.onpause=()=>{if(playing&&media.paused&&!media.ended)pause()};
media.onseeking=()=>{if(playing&&Math.abs(media.currentTime-song.offset-t*song.stretch)>.12){strings?.silence();hitAt=''}};
media.onseeked=()=>{if(!playing&&url){locate((media.currentTime-song.offset)/song.stretch);pos()}};
media.onratechange=()=>{if([...$('speed').options].some(o=>+o.value===media.playbackRate))for(const o of $('speed').options)if(+o.value===media.playbackRate)$('speed').value=o.value};
$('attach').onclick=()=>{pause();choose('video/*,audio/*',f=>clipFile(f,false))};
$('detach').onclick=()=>{unload();record('files','delete',song.id).catch(problem);song.clip='';song.offset=0;song.stretch=1;init(song,idx)};
$('fold').onclick=()=>{const folded=$('mediaBox').classList.toggle('fold');txt('fold',folded?'展开画面':'收起画面')};
function updateMedia(fromStart=false){
 const running=playing,mt=media.currentTime;
 pause();
 try{
   const v=+$('offset').value;
   if(!clipDuration)throw Error('正在读取音视频时长，请稍候');
   if(v<0||v>=clipDuration)throw Error('首拍时间超出范围');
   if(isGrid())regrid(+$('tempo').value,+$('meter').value,v,false);
   else{song.offset=v;song.stretch=clamp(+$('stretch').value,25,400)/100}
   init(song,fromStart?0:idx);
   if(!fromStart){locate((mt-v)/song.stretch);sync()}
   if(running)play();
 }catch(e){init(song,idx);problem(e)}
}
for(const id of ['offset','stretch','tempo','meter'])$(id).onchange=()=>updateMedia(id==='offset');
$('align').onclick=()=>{$('offset').value=media.currentTime.toFixed(3);updateMedia(true)};
$('fit').onclick=()=>{$('stretch').value=((clipDuration-song.offset)/total*100).toFixed(2);updateMedia()};
let taps=[];
$('tap').onclick=()=>{
 const now=performance.now();
 if(taps.length&&now-taps.at(-1)>4000)taps=[];
 taps.push(now);taps=taps.slice(-9);
 if(taps.length>2){
 const bpm=60000*(taps.length-1)/(now-taps[0])/(playing?rate():1);
 if(bpm>=30&&bpm<=300){$('tempo').value=bpm.toFixed(1);updateMedia();say('测得原速 '+bpm.toFixed(1)+' BPM')}
 else say('请均匀点按，速度范围为 30–300 BPM');
 }else say('继续跟着拍子点按');
};
function importDialog(){
 const item=(id,icon,label,hint)=>'<button class="choice" id="'+id+'">'+ico(icon)+'<span><b>'+label+'</b><span class="hint">'+hint+'</span></span></button>';
 dialog('导入乐曲',item('gp','score','导入整曲谱','Guitar Pro 3–8、带六线谱的 MusicXML、弦序课件')+
 item('film','video','跟着本地视频或音频练','选取录屏或音频，设好首拍和速度，逐拍补谱。')+
 item('manual','pen','手录六线谱','照着谱图录入弦位，每行一小节，支持分拍和双音。')+
 '<p class="hint">只读取你选择的本地文件。使用视频时需要自行标记指法，不会自动扒谱。请使用自己有权使用的材料。</p>');
 $('gp').onclick=()=>choose('.gp,.gp3,.gp4,.gp5,.gpx,.gp7,.gp8,.musicxml,.xml,.mxl,.json',importScore);
 $('film').onclick=()=>choose('video/*,audio/*',f=>clipFile(f,true));
 $('manual').onclick=manual;
}
$('add').onclick=importDialog;
function libraryScript(){
 if(window.alphaTab)return Promise.resolve();
 return new Promise((r,j)=>{const s=document.createElement('script');s.src='alphaTab.min.js';s.onload=r;s.onerror=()=>j(Error('谱面组件未加载，请重新打开练习页'));document.head.append(s)});
}
async function importScore(file){
 if(file.size>24*1024*1024)throw Error('谱文件超过 24 MB，请拆分');
 if(/\.json$/i.test(file.name)){
   const o=JSON.parse(await file.text());
   await openSong(Score.lesson(o),false);return;
 }
 txt('error','正在读取乐谱…');
 await libraryScript();
 let parsed;
 try{parsed=Score.load(new Uint8Array(await file.arrayBuffer()))}catch(e){throw Error(e.message?.includes('六弦')?e.message:'无法读取乐谱。请选择有效的 Guitar Pro 文件或含 TAB 的 MusicXML。')}
 const go=async i=>{const s=Score.convert(parsed,i,file.name);await openSong(s,false)};
 if(parsed.tracks.length===1){await go(0);return}
 dialog('选择六弦吉他轨道',parsed.tracks.map((o,i)=>'<button data-part="'+i+'">'+(i+1)+' · '+esc(o.name)+'</button>').join(''));
 $('body').querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{try{go(+b.dataset.part).catch(problem)}catch(e){problem(e)}});
}
const hint='<p class="hint">5-3&amp;2-1 表示双音，3-0/2-1 为一拍两组。单写 - 为空拍，+ 为打底鼓，+&amp;2-1 为敲击同时拨弦。指法与技巧可写成 2-1:1m~击弦。</p>';
function manual(){
 dialog('手录整曲谱','<label>曲名<input id="name" maxlength="130" placeholder="输入曲名"></label><div class="row"><label>速度 BPM<input type="number" id="bpm" value="72" min="30" max="300"></label><label>变调夹品位<input type="number" id="capo" value="0" min="0" max="15"></label></div><label>每行一小节，每拍用空格分隔<textarea id="text" rows="6" placeholder="5-3+2-1 3-0 2-1 1-0"></textarea></label>'+hint+'<button id="submit" class="primary">生成逐拍课件</button>');
 $('submit').onclick=()=>{try{openSong(Score.text($('name').value,+$('bpm').value,+$('capo').value,$('text').value),false).catch(problem)}catch(e){problem(e)}};
}
$('edit').onclick=()=>{
 const b=beat(),raw=Score.notation(b.hits);
 dialog('第 '+b.bar+' 小节 · 第 '+b.no+' 拍','<label>本拍弦位<input id="pattern" value="'+esc(raw)+'"></label>'+hint+'<button id="kickMark">切换当前组的 ＋ 底鼓标记</button><p class="hint">支持技巧　'+Score.effects.join('、')+'。改变组数后将均分时值。</p><label>特殊技巧<input id="tech" maxlength="500" value="'+esc(b.technique)+'"></label><label>本拍讲解<textarea id="memo" rows="3" maxlength="2000" placeholder="例如，无名指先留在五弦，等下一拍再换把。">'+esc(b.memo)+'</textarea></label><label>注意事项<input id="warn" maxlength="500" value="'+esc(b.warning)+'"></label><button class="primary" id="submit">保存本拍</button>');
 $('kickMark').onclick=()=>{try{const hits=Score.parseBeat($('pattern').value),h=hits[Math.min(sub,hits.length-1)];h.kick=!h.kick;$('pattern').value=Score.notation(hits);txt('error','')}catch(e){problem(e)}};
 $('submit').onclick=()=>{
  try{
   if($('pattern').value!==raw){
     const newHits=Score.parseBeat($('pattern').value);
     if(b.hits.length===newHits.length)newHits.forEach((h,i)=>{h.at=b.hits[i].at;
       if(Moves.board(b.hits[i]))h.action='打板';
       if(Score.notation([{notes:h.notes}])===Score.notation([{notes:b.hits[i].notes}])){
         h.notes=b.hits[i].notes;
         h.action=[...(h.kick?['底鼓']:[]),...(b.hits[i].action||'').split('、').filter(x=>x&&x!=='底鼓')].join('、');
       }});
     b.hits=newHits;
   }
   b.technique=$('tech').value.trim();b.warning=$('warn').value.trim();
   b.memo=$('memo').value.trim();inspectTracks(true);store();closeDialog();goto(idx);paint();
  }catch(e){problem(e)}
 };
};
$('save').onclick=()=>{
 pause();
 const u=URL.createObjectURL(new Blob([JSON.stringify({format:'xianxu-1',song})],{type:'application/json'})),link=document.createElement('a');
 link.href=u;link.download=song.title.replace(/[\\/:*?"<>|]/g,'_')+'-弦序.json';link.click();setTimeout(()=>URL.revokeObjectURL(u),3000);
 say('课件含谱面、笔记和掌握进度，音视频请单独保存');
};
const catalogue=async()=>{
 if(location.protocol==='file:')return [];
 const res=await fetch('lessons/index.json',{cache:'no-cache'});
 if(!res.ok)throw Error('课程目录加载失败，可稍后重试');
 const v=await res.json();
 if(v.format!=='xianxu-catalog-1')throw Error('课程目录格式错误');
 return v.courses.filter(c=>/^[a-z0-9-]+$/.test(c.slug)&&Number.isInteger(c.version));
};
async function course(c){
 const id='online-'+c.slug+'-'+c.version;
 const saved=await record('scores','get',id);
 if(saved)return openSong(saved);
 const res=await fetch('lessons/'+c.slug+'.json?v='+c.version,{cache:'no-cache'});
 if(!res.ok)throw Error('课程加载失败，请稍后再试');
 const s=Score.lesson(await res.json());s.id=id;s.clip='';s.learned=[];s.kind='指弹课程';
 await openSong(s,false);
}
function techniqueDialog(){
 const special=beats.map((b,i)=>({i,b,labels:[...new Set([b.technique,...b.hits.flatMap(h=>[h.kick?'＋ 打底鼓':'',Moves.board(h)?'＊ 拍板':'',...h.notes.map(n=>n[4])])].filter(Boolean))]})).filter(o=>o.labels.length||o.b.warning);
 dialog('技巧讲解',(song.intro?'<p>'+esc(song.intro)+'</p>':'')+
 '<b>打击技巧 · 三步图解</b><div class="moveLinks">'+Moves.chips()+'</div><p class="hint">也可以直接点击谱面的彩色符号，查看对应分组的左右手配合。</p>'+
 (zhiwo()?'<div class="techCard"><strong>第 5 小节 · 两次敲击</strong><p>第 2 拍最后一格约 12.49 秒，掌根在弦上方的面板打出底鼓。第 3 拍约 12.67 秒，左手敲到六弦相对 12 品并滑离，同时右手拍板。</p><button id="goKick">半速循环第 2–3 拍</button></div><p class="hint">H 击弦　P 勾弦　sl 滑音　◇ 泛音　Ⓣ 点弦　× 拍弦　≈ 琶音　↓↑ 扫弦方向。星号按视频动作解释为拍板。指序为建议，谱面演奏用于跟练，特殊奏法请对照原片。</p>':'')+
 (location.protocol!=='file:'?'<button id="kickPractice" class="primary">练习底鼓与拨弦</button>':'')+
 (special.length?'<b>本曲技巧与注意事项</b>':'')+special.map(o=>'<button class="choice" data-beat="'+o.i+'"><span><b>'+o.b.bar+' 小节 '+o.b.no+' 拍　'+esc(o.labels.join(' · ')||'注意事项')+'</b><span class="hint">'+esc(o.b.warning||o.b.memo||'跳到这一拍')+'</span></span></button>').join(''));
 $('body').querySelectorAll('[data-beat]').forEach(btn=>btn.onclick=()=>{closeDialog();goto(+btn.dataset.beat)});
 if($('goKick'))$('goKick').onclick=()=>{closeDialog();studyAt(5,2,3)};
 if($('kickPractice'))$('kickPractice').onclick=async()=>{try{const found=(await catalogue()).find(o=>o.slug==='kick');if(found)await course(found);else throw Error('练习暂未发布')}catch(e){problem(e)}};
}
$('tips').onclick=techniqueDialog;
async function library(){
 pause();
 const songs=await record('scores','getAll');
 dialog('本机曲库',songs.map((s,i)=>'<div class="fileRow"><button data-use="'+i+'" class="'+(s.id===song.id?'on':'')+'"><span>'+esc(s.title)+'<br><small class="hint">'+s.kind+' · '+s.beats.at(-1).bar+' 小节 · 已掌握 '+s.learned.length+'</small></span></button><button class="quiet" data-delete="'+i+'">移除</button></div>').join('')+'<button id="more" class="primary">导入乐曲</button><button class="link" id="example">另建一份示范练习</button>');
 txt('modalTitle','课程库');
 $('body').insertAdjacentHTML('afterbegin','<b>已发布课程</b><div id="published">正在读取…</div><b>本机练习</b>');
 const published=$('published');
 catalogue().then(list=>{
  published.innerHTML=list.map((c,i)=>'<div class="publishedRow"><button class="choice" data-course="'+i+'">'+ico('score')+'<span><b>'+esc(c.title)+'</b><span class="hint">'+esc(c.subtitle)+'</span></span></button><button data-full-course="'+i+'" aria-label="查看'+esc(c.title)+'整谱">看整谱</button></div>').join('')+
    (list.some(c=>c.slug==='zhiwo')?'':'<button id="readyNote" class="choice">'+ico('books')+'<span><b>《知我》 · 成风LL 版</b><span class="hint">整曲待补充　查看第 5 小节底鼓技巧</span></span></button>');
  published.querySelectorAll('[data-course]').forEach(b=>b.onclick=()=>course(list[b.dataset.course]).catch(problem));
  published.querySelectorAll('[data-full-course]').forEach(b=>b.onclick=()=>course(list[b.dataset.fullCourse]).then(()=>scoreView(true)).catch(problem));
  if($('readyNote'))$('readyNote').onclick=techniqueDialog;
 }).catch(e=>published.textContent=e.message);
 $('more').onclick=importDialog;
 $('example').onclick=()=>{const s=Score.demo();s.id=Score.uid();openSong(s,false)};
 for(const b of $('body').querySelectorAll('[data-use]'))b.onclick=()=>openSong(songs[b.dataset.use]).catch(problem);
 for(const b of $('body').querySelectorAll('[data-delete]'))b.onclick=async()=>{
   const s=songs[b.dataset.delete];
   if(!confirm('从本机移除「'+s.title+'」及关联文件、笔记和进度？'))return;
   await record('scores','delete',s.id);await record('files','delete',s.id);
   if(s.id===song.id)await openSong(songs.find(x=>x.id!==s.id)||Score.demo());else await library();
 };
}
$('shelf').onclick=()=>library().catch(problem);
$('how').onclick=()=>dialog('跟练方法','<b>查看整谱</b><p>点曲名旁的「看整谱」展开整首六线谱。点任意一拍可定位，取消「跟随播放」可边听边翻谱。选择「逐行」回到当前小节。用「打印整谱」打印当前谱面或另存为 PDF。《知我》的「下载课程 PDF」提供未编辑的课程版。</p><b>整曲逐拍</b><p>导入带弦号的谱后，按 → 切到下一拍，← 返回，空格播放或暂停。选「单拍」后播放到本拍结尾自动停下。点击分组查看一拍里的不同动作。</p><b>原片对照</b><p>已有谱子时点「配音视频」。在播放器找到第一个音，用「取当前时间」设首拍。只有视频时从「导入乐曲」进入，先按原速设 BPM 和拍号。固定节拍对自由速度可能漂移。</p><b>指法标记</b><p>指板最上为 1 弦，圈内数字为左手指序，0 为空弦。谱上的数字才是品位。指法建议可在本拍编辑。</p><b>音色与延音</b><p>「试听」依次弹六、三、一弦。短促方便听清落点，自然保留琴弦余音，绵长适合慢练。不同弦能同时延续，同弦换音或拍弦会收住前音。特殊奏法为近似演示。</p><b>分轨跟练</b><p>鼓点包括底鼓和拍板，拍弦独立成轨，吉他轨播放旋律、和弦与闷音。点「独奏」只听一轨，点其他轨名就能加入或关闭，点「全部开启」恢复合奏。独奏时可跳到该轨首次发声处，跳转会退出当前循环。节拍器单独开关。</p><p>分轨依据谱面标记播放，关联音视频时选轨会切换到「谱面演奏」。只有原片时，请先录入谱面。</p><b>音量</b><p>在音色旁打开「调音」，点名称可暂停并试听单声，拖动滑块调节谱面中各项音量，降至 0 可静音。图解中的「听单声」始终使用示范音量。混音设置保存在本机，不改变文件原声。</p><p>配音视频后默认播放文件原声，切到「谱面演奏」可保留画面，听选定音色。纯视频课需先录入弦位。<a href="audio/SOURCES.txt" target="_blank" rel="noopener">采样来源与许可</a></p><b>循环难点</b><p>设 A 后选中末拍设 B，两端都包含在循环内。直接按「循环」可重复当前小节。曲库仅在此浏览器保存。</p><p class="hint">乐谱读取使用 alphaTab 1.10.0 · <a href="alphaTab-LICENSE.txt" target="_blank" rel="noopener">MPL 2.0</a> · <a href="https://www.npmjs.com/package/@coderline/alphatab/v/1.10.0" target="_blank" rel="noopener noreferrer">源程序</a></p>');
(async()=>{
 for(const id of ['tone','sustain']){
   const value=pref(id);
   if([...$(id).options].some(o=>o.value===value))$(id).value=value;
 }
 loadTone();
 const r=pref('rate');if([...$('speed').options].some(o=>o.value===r))$('speed').value=r;
 await ready;let saved;
 try{saved=await record('scores','get',pref('last')||'study-v1')}catch{}
 const params=new URLSearchParams(location.search);
 const view=params.get('view');
 scoreView(view==='full'||(view!=='line'&&fullScore),false);
 const wanted=params.get('lesson')||(!saved&&location.protocol!=='file:'?'zhiwo':'');
 if(wanted){
   try{
     const item=(await catalogue()).find(c=>c.slug===wanted);
     if(item){
       await course(item);
       if(params.get('bar'))studyAt(+params.get('bar'),+params.get('beat')||1,+params.get('through')||0);
       if(params.has('tracks'))chooseTracks(params.get('tracks').split(','),false);
       if(view==='full')revealBar(true);
       if(params.has('move'))Moves.openAtBeat(params.get('move'));
       history.replaceState(null,'',location.pathname);
       return;
     }
   }catch(e){if(params.get('lesson'))say('暂时无法打开指定课程，请从课程库重试')}
 }
 await openSong(saved||Score.demo(),!!saved);
 if(view==='full')revealBar(true);
 if(!db)say('当前浏览器无法持久存储，关闭前请导出课件');
})().catch(problem);
