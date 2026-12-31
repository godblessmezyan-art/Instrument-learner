"use strict";

// Three right-hand movements. Coordinates refer to the 320 × 214 hand details.
const Moves=(()=>{
 const guides={
  kick:{
   sign:'＋',name:'打底鼓',part:'掌根轻敲面板',
   steps:[
    ['松腕抬掌','手指自然弯曲，腕部稍抬，掌根对准低音弦外侧的面板。'],
    ['掌根落下','用靠拇指一侧的掌根轻敲面板。手指放松，别压住琴弦。'],
    ['触板即离','借反弹收回掌根，手指留在弦边。听上一音能否继续响。']
   ],
   ring:[137,68,38,25],
   check:'听一声低而圆的「咚」。如果有撞弦声，把掌根往琴弦外侧移一点。避开琴桥和拾音器。'
  },
  board:{
   sign:'＊',name:'拍板',part:'并指轻拍面板',
   steps:[
    ['手指预备','右腕放松，食指、中指、无名指略弯，移到琴弦旁的面板上方。'],
    ['并指轻拍','三指自然并拢，手腕带动指腹一起轻触面板。别用指甲或指关节敲。'],
    ['弹回弦边','指腹碰到就离开，手指回到拨弦位置，给下一音留出空间。']
   ],
   ring:[227,79,45,28],
   check:'听一声短而亮的「啪」。普通木吉他可以先轻拍护板附近，避开音孔边缘。'
  },
  slap:{
   sign:'×',name:'拍弦',part:'拇指侧面拍低音弦',
   steps:[
    ['拇指悬起','拇指放松伸出，悬在目标低音弦上方。其他手指靠近要弹的高音弦。'],
    ['转腕触弦','前臂带动手腕轻转，用拇指靠指尖的侧面拍向低音弦，让弦轻撞品丝。'],
    ['止音回位','短暂贴住被拍的弦，收住低音后抬起拇指，其他手指保持放松。']
   ],
   ring:[205,114,34,16],
   check:'听一声干脆的「嚓」。如果低音还在响，拇指多停一瞬。如果旋律断了，缩小拍弦幅度。'
  }
 };
 const board=h=>/打板|拍板/.test(h.action||'');
 const slap=(note,h)=>note[4]==='拍弦'||(note[1]<0&&h.action?.includes('拍弦'));
 function kinds(h){
   const keys=[];
   if(h.kick)keys.push('kick');
   if(board(h))keys.push('board');
   if(h.notes.some(n=>slap(n,h)))keys.push('slap');
   return keys;
 }
 const icon=key=>'<span class="moveSign" aria-hidden="true">'+guides[key].sign+'</span>';
 const chips=(keys=Object.keys(guides),i,j)=>keys.map(key=>{
   const guide=guides[key];
   return '<button data-move="'+key+'" '+(i!=null?'data-i="'+i+'" data-j="'+j+'" ':'')+
    'aria-haspopup="dialog" title="查看'+guide.name+'动作分解">'+icon(key)+guide.name+'</button>';
 }).join('');
 // Keep these as siblings of beat buttons. A hit opens the targeted subdivision
 // instead of dispatching the beat's normal jump-to-first-note preview.
 function mark(key,i,j,x,y,room){
   const b=beats[i],guide=guides[key],label='第 '+b.bar+' 小节第 '+b.no+' 拍第 '+(j+1)+' 组，'+guide.name+'动作分解';
   const path={kick:'M-4.5 0H4.5M0-4.5V4.5',board:'M0-5V5M-4.33-2.5L4.33 2.5M-4.33 2.5L4.33-2.5',slap:'M-3.6-3.6L3.6 3.6M-3.6 3.6L3.6-3.6'}[key];
   const width=Math.min(32,room),radius=Math.min(9,width*.48);
   return '<g class="moveMark" data-move="'+key+'" data-i="'+i+'" data-j="'+j+'" tabindex="0" role="button" aria-haspopup="dialog" aria-label="'+label+'" transform="translate('+x+' '+y+')">'+
    '<title>'+label+'</title><rect x="'+(-width/2)+'" y="-10" width="'+width+'" height="'+(key==='slap'?20:24)+'" fill="transparent"/>'+
    '<circle r="'+radius+'"/><path d="'+path+'" transform="scale('+radius/9+')" stroke="white" fill="none" stroke-width="2" stroke-linecap="round"/></g>';
 }

 function cue(key,h){
   const pitches=h.notes.filter(n=>n[1]>=0&&n[4]!=='拍弦');
   const notes=pitches.map(([s,f])=>s+' 弦'+(f?' '+f+' 品':'空弦')).join('、');
   if((key==='board'&&h.kick)||(key==='kick'&&board(h)))return '这一组同时标了 ＋ 和 ＊。先分开练，再试着让掌根和指腹同时轻触面板，合成一声。';
   if(key==='slap'){
     const strings=h.notes.filter(n=>slap(n,h)).map(n=>n[0]).join('、');
     return '拇指拍 '+strings+' 弦'+(notes?'，同时带出 '+notes+'。让旋律继续响，只收住被拍的弦。':'，听到短促的撞品声就回位。');
   }
   const motion=key==='kick'?'掌根落下':'并指拍板';
   if(!notes)return key==='kick'?'这一组单独打底鼓，不再拨弦。让前一组的余音延续。':'这一组只拍面板，别碰到还在发声的琴弦。';
   if(pitches.some(n=>n[4]==='点弦'))return motion+'的同时，左手点响 '+notes+'。右手不用再拨这根弦。';
   const left=pitches.find(n=>['击弦','勾弦','滑入','延音'].includes(n[4]));
   if(left)return motion+'时，左手配合'+left[4]+'，注意 '+notes+' 的时值。';
   if(pitches.some(n=>n[4]==='扫弦'))return motion+'时，同步'+(h.action?.includes('回扫')?'回扫':'下扫')+' '+notes+'。扫完立刻抬掌。';
   return motion+'的同时拨响 '+notes+'。先分别练，再把两个起音对齐。';
 }
 function steps(key){
   const guide=guides[key],[cx,cy,rx,ry]=guide.ring;
   return guide.steps.map(([title,detail],n)=>{
     const spot=n===1?'<svg viewBox="0 0 320 214" aria-hidden="true"><ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'"/></svg>':'';
     return '<li><div class="movePhoto"><img width="320" height="214" src="moves/'+key+(n+1)+'.webp" alt="'+guide.name+'右手特写，'+title+'">'+spot+'</div>'+
       '<div><h3><small>0'+(n+1)+'</small>'+title+'</h3><p>'+detail+'</p></div></li>';
   }).join('');
 }

 function show(key,i,j,trigger){
   const guide=guides[key],popup=$('moves');
   if(!guide||popup.open)return;
   const targeted=i!=null;
   if(targeted)goto(i,j);
   else pause();
   const h=targeted?beats[i].hits[j]:null;
   const pair=h&&zhiwo()&&beat().bar===5&&[2,3].includes(beat().no)&&key!=='slap';
   popup.dataset.move=key;
   html('moveTitle',icon(key)+guide.name+'<small>'+guide.part+'</small>');
   html('moveSteps',steps(key));
   txt('moveCheck',guide.check);
   $('moveHere').hidden=!h;
   if(h){
     const b=beat(),seconds=b.start+b.dur*h.at;
     txt('moveTime','第 '+b.bar+' 小节 · 第 '+b.no+' 拍 · 第 '+(j+1)+' 组　'+Math.floor(seconds/60)+':'+(seconds%60).toFixed(2).padStart(5,'0'));
     txt('moveCue',cue(key,h));
   }
   $('movePractice').hidden=!h;
   txt('movePractice',pair?'半速循环第 2–3 拍':'半速循环本拍');
   $('movePractice').onclick=()=>{
     popup.close();
     if($('modal').open)closeDialog();
     studyAt(beat().bar,pair?2:beat().no,pair?3:beat().no);
     play();
   };
   const panel=$('moveContent');
   panel.classList.remove('expanded');
   const zoom=$('moveZoom');
   zoom.setAttribute('aria-pressed','false');
   txt('moveZoom','放大图片');
   zoom.onclick=()=>{
     const big=panel.classList.toggle('expanded');
     zoom.setAttribute('aria-pressed',String(big));
     txt('moveZoom',big?'还原图片':'放大图片');
     panel.scrollTop=0;
   };
   popup.onclose=()=>{
     if(playing||popup.open||document.activeElement!==document.body)return;
     const back=trigger.isConnected?trigger:document.querySelector('#tab [data-move="'+key+'"][data-i="'+i+'"][data-j="'+j+'"]');
     back?.focus({preventScroll:true});
   };
   popup.showModal();
   panel.scrollTop=0;
 }
 function openFrom(e){
   const target=e.target.closest('button[data-move],g[data-move]');
   if(!target)return false;
   const {move,i,j}=target.dataset;
   show(move,i==null?null:+i,j==null?null:+j,target);
   return true;
 }
 function openAtBeat(key){
   const j=beat().hits.findIndex(h=>kinds(h).includes(key));
   if(j<0)return;
   const mark=$('tab').querySelector('[data-move="'+key+'"][data-i="'+idx+'"][data-j="'+j+'"]');
   if(!mark)return;
   show(key,idx,j,mark);
   mark.closest('svg').scrollIntoView({block:'center'});
 }
 function init(){
   html('moveLegend',chips());
   for(const id of ['moveLegend','moveShortcuts','body'])$(id).addEventListener('click',openFrom);
   $('moveDone').onclick=$('moveClose').onclick=()=>$('moves').close();
   $('moves').addEventListener('click',e=>{
     if(e.target!==$('moves'))return;
     const rect=e.target.getBoundingClientRect();
     if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)e.target.close();
   });
 }
 return {init,board,slap,kinds,mark,chips,openFrom,openAtBeat};
})();
