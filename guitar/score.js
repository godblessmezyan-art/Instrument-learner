"use strict";
const Score=(()=>{
 const tuning=[64,59,55,50,45,40];
 const effects=['击弦','勾弦','滑入','滑出','延音','闷音','泛音','颤音','推弦','拍弦','保持','轻触','扫弦','点弦'];
 const fail=msg=>{throw new Error(msg)};
 const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
 const base=(title,bpm,kind)=>({id:uid(),kind,title:title.trim().slice(0,130)||'新曲',bpm,capo:0,tuning:[...tuning],beats:[],learned:[],offset:0,stretch:1});
 function parseBeat(token){
   const groups=token.trim().split('/');
   if(groups.length>12)fail('一拍最多可分 12 组');
   return groups.map((group,k)=>{
     const notes=[];
     const kick=group==='+'||group.startsWith('+&')||group.endsWith('&+');
     const chord=group==='+'?'-':group.replace(/^\+&|&\+$/g,'');
     if(chord!=='-') for(const n of chord.split(/[&+]/)){
       const match=/^([1-6])-(x|\d{1,2})(?::([0-4T]?)([Pimae]?))?(?:~([\u4e00-\u9fff]+))?$/.exec(n);
       if(!match||+match[2]>30||match[5]&&!effects.includes(match[5])) fail('请检查「'+n.slice(0,30)+'」的弦号、品位或技巧');
       const s=+match[1], f=match[2]==='x'?-1:+match[2];
       if(notes.some(v=>v[0]===s))fail('同一瞬间不能重复拨同一根弦');
       notes.push([s,f,match[3]||'',match[4]||'',match[5]||'']);
     }
     return {at:k/groups.length,notes,kick};
   });
 }
 function notation(hits){return hits.map(h=>[...(h.kick?['+']:[]),...h.notes.map(([s,f,l,r,x])=>s+'-'+(f<0?'x':f)+(l||r?':'+l+r:'')+(x?'~'+x:''))].join('&')||'-').join('/')}
 function grid(title,bpm,num,len,kind='视频'){
   if(!range(bpm,30,300)||!range(num,1,16)||!range(len,0.01,36000)||len*bpm/60>30000)fail('请检查速度、节拍和时长，最多支持 30000 拍');
   const o=base(title,bpm,kind), d=60/bpm;
   for(let i=0;i<Math.ceil(len/d-1e-7);i++)o.beats.push({bar:1+Math.floor(i/num),no:1+i%num,meter:num+'/4',start:i*d,dur:Math.min(d,len-i*d),hits:[{at:0,notes:[]}]});
   return o;
 }
 function text(title,bpm,capo,str){
   if(!range(bpm,30,300)||!Number.isInteger(capo)||!range(capo,0,15))fail('速度应为 30–300，变调夹应为 0–15 品整数');
   const o=base(title,bpm,'手录谱');o.capo=capo;
   let bar=0;
   for(const line of str.split(/[|\n]/)){
     if(!line.trim())continue;
     const parts=line.trim().split(/\s+/);
     if(parts.length>16)fail('每小节至多 16 拍，请用换行分隔小节');
     bar++;
     for(const [j,p] of parts.entries()){
       if(o.beats.length>=30000)fail('最多 30000 拍');
       o.beats.push({bar,no:j+1,meter:parts.length+'/4',start:o.beats.length*60/bpm,dur:60/bpm,hits:parseBeat(p)});
     }
   }
   if(!bar)fail('请先填写谱子');
   return o;
 }
 function demo(){
   const s=text('双音与分解和弦',72,0,[
    '5-3:3P+2-1:1m 3-0:i 2-1:1m 1-0:a',
    '5-3:3P+1-0:a 3-0:i/2-1:1m 4-2:2P+1-0:a 3-0:i/2-1:1m',
    '5-3:3P+1-3:4a 3-0:i/2-1:1m 4-2:2P+1-0:a 2-1:1m/3-0:i',
    '5-3:3P+2-1:1m+1-0:a - 4-2:2P/3-0:i 2-1:1m/1-0:a'
   ].join('|'));s.kind='示范练习';s.id='study-v1';
   ['先按住 C 和弦。拇指和中指同时离弦，让二弦比低音稍响。','保持左手不动，食指向掌心轻拨，别碰响二弦。','检查二弦是否被左手中指蹭到，食指指尖立起来。','无名指突出一弦空弦，手腕放松。','拇指和无名指同时发力，低音轻一点。','一拍分成均匀的两下，先食指，再中指。','','','小指提前落到一弦三品，其余三指继续保持 C 和弦。','','小指垂直抬起，避免带出额外的勾弦声。','','三根弦同时发声，保留最高音的清晰度。','右手轻触琴弦止音，数满这一拍。'].forEach((m,i)=>s.beats[i].memo=m);return s;
 }
 function validate(raw){
   const s=raw;
   if(!s||typeof s.title!=='string'||!Array.isArray(s.beats)||!s.beats.length||s.beats.length>30000||!range(s.bpm,1,999)||!range(s.capo,0,30)||!Array.isArray(s.tuning)||s.tuning.length!==6||s.tuning.some(n=>!range(n,0,127)))fail('课件缺少有效的吉他轨道或节拍');
   let end=0,bar=0,number=0;
   for(const b of s.beats){
     if(!Number.isInteger(b.bar)||!(b.bar===bar+1||bar>0&&b.bar===bar)||!range(b.dur,.0001,600)||!range(b.start,0,86400)||Math.abs(b.start-end)>.02||!Array.isArray(b.hits)||!b.hits.length||b.hits.length>96)fail('课件的节拍或时长异常');
     if(b.bar!==bar)number=0;
     b.no=++number;bar=b.bar;end=b.start+b.dur;
     if(!/^\d{1,3}\/\d{1,3}$/.test(b.meter))b.meter='4/4';
     b.memo=String(b.memo||'').slice(0,2000);
     for(const key of ['warning','technique','section','chords'])b[key]=String(b[key]||'').slice(0,500);
     let prior=-1;
     for(const h of b.hits){
       if(!range(h.at,0,.999999999)||h.at<=prior||!Array.isArray(h.notes)||h.notes.length>6)fail('课件内的分拍无效');
       if(prior===-1&&h.at!==0)fail('首组必须从拍头开始，请在拍头补空拍');
       prior=h.at;h.kick=h.kick===true;h.action=String(h.action||'').slice(0,64);
       for(const n of h.notes){
         if(!Array.isArray(n)||!Number.isInteger(n[0])||!range(n[0],1,6)||!Number.isInteger(n[1])||!range(n[1],-1,36)||!['','T','0','1','2','3','4'].includes(n[2])||!['','P','i','m','a','e'].includes(n[3])||(!effects.includes(n[4])&&n[4]!=='')||(n[5]!=null&&!range(n[5],0,127))||(n[6]!=null&&!range(n[6],0,600)))fail('课件含有无效弦位或指法');
       }
     }
   }
   s.learned=Array.isArray(s.learned)?[...new Set(s.learned.filter(n=>Number.isInteger(n)&&range(n,1,bar)))]:[];
   s.offset=range(s.offset,0,86400)?s.offset:0;s.stretch=range(s.stretch,.25,4)?s.stretch:1;
   s.kind=['视频','音频','手录谱','示范练习','导入谱','指弹课程'].includes(s.kind)?s.kind:'导入谱';
   s.title=s.title.slice(0,130);s.clip=typeof s.clip==='string'?s.clip.slice(0,240):'';
   s.id=uid();return s;
 }
 function lesson(data){
   if(data.format==='xianxu-1')return validate(data.song);
   if(data.format!=='xianxu-lesson-1'||!Array.isArray(data.bars)||!data.bars.length||typeof data.title!=='string')fail('课程格式无效');
   const s=base(data.title,data.bpm,'指弹课程');
   s.capo=data.capo??0;s.tuning=data.tuning||s.tuning;s.intro=String(data.intro||'').slice(0,1000);
   let sec=0,section='',bpm=data.bpm;
   for(const [i,bar] of data.bars.entries()){
     bpm=bar.bpm??bpm;section=bar.section||section;
     if(!Array.isArray(bar.beats)||!bar.beats.length||bar.beats.length>32||!range(bpm,1,480))fail('请核对第 '+(i+1)+' 小节的速度与拍数');
     const meter=bar.meter||bar.beats.length+'/4';
     for(const [j,item] of bar.beats.entries()){
       const b=typeof item==='string'?{tab:item}:item;
       const dur=b.seconds??(60/bpm*4/Number(meter.split('/')[1]));
       const hits=parseBeat(b.tab);
       if(b.actions){
         if(hits.length!==b.actions.length)fail('动作和分组数不匹配');
         hits.forEach((h,k)=>h.action=b.actions[k]);
       }
       if(b.positions){
         if(b.positions.length!==hits.length)fail('每组都需要指定拍内位置');
         hits.forEach((h,k)=>h.at=b.positions[k]);
       }
       s.beats.push({bar:i+1,no:j+1,section,meter,start:sec,dur,hits,memo:b.explain,technique:b.technique,warning:b.warning,chords:bar.chords});
       sec+=dur;
     }
   }
   return validate(s);
 }
 function load(bytes){
    const a=window.alphaTab;
    const score=a.importer.ScoreLoader.loadScoreFromBytes(bytes,new a.Settings());
    const tracks=[];
    for(const t of score.tracks)for(const staff of t.staves)if(staff.tuning?.length===6&&!staff.isPercussion&&staff.bars.some(b=>b.voices.some(v=>v.beats.some(x=>x.notes.some(n=>n.string>0)))))tracks.push({staff,name:t.name||'轨道 '+(t.index+1)});
    if(!tracks.length)fail('没有找到带弦号和品位的六弦吉他轨。请导出 Guitar Pro 或含 TAB 的 MusicXML。');
    return {tracks,score};
 }
 function convert(parsed,index,name){
   const a=window.alphaTab,{score,tracks}=parsed,{staff}=tracks[index];
   const s=base(score.title||name,score.tempo||90,'导入谱');s.capo=staff.capo||0;s.tuning=Array.from(staff.tuning);
   const gen=new a.midi.MidiFileGenerator(score,new a.Settings(),new a.midi.AlphaSynthMidiFileHandler(new a.midi.MidiFile()));
   gen.generate();
   const lookup=gen.tickLookup,seconds=t=>lookup.tickToTime(t)/1000;
   let bar=0,elapsed=0;
   for(const v of lookup.masterBars){
     const master=v.masterBar,source=staff.bars[master.index],step=3840/master.timeSignatureDenominator;
     if(!source||v.end<=v.start||step<=0)continue;
     bar++;
     const points=new Map();
     for(const voice of source.voices)for(const b of voice.beats){
       const tick=Math.max(0,b.playbackStart);
       if(!points.has(tick))points.set(tick,[]);
       const dest=points.get(tick);
       for(const n of b.notes){
         if(n.string<1||n.string>6||dest.some(q=>q[0]===7-n.string))continue;
         const effect=n.isTieDestination?'延音':n.hammerPullOrigin?(n.fret>n.hammerPullOrigin.fret?'击弦':'勾弦'):n.slideOrigin?'滑入':n.slideOutType?'滑出':n.isDead?'闷音':n.harmonicType?'泛音':n.isPalmMute?'轻触':n.vibrato?'颤音':n.bendType?'推弦':n.isLetRing?'保持':n.isLeftHandTapped?'点弦':b.brushType?'扫弦':'';
         dest.push([7-n.string,n.isDead?-1:n.fret,['T','1','2','3','4'][n.leftHandFinger]||'',['P','i','m','a','e'][n.rightHandFinger]||'',effect,n.realValue,Math.max(.02,seconds(Math.min(v.end,v.start+tick+b.playbackDuration))-seconds(v.start+tick))]);
       }
     }
     const list=[...points].sort((p,q)=>p[0]-q[0]);
     let no=0;
     for(let tick=v.start;tick<v.end-.01;tick+=step){
       if(s.beats.length>29999)fail('轨道太长，请分段导入');
       const stop=Math.min(v.end,tick+step),t=seconds(tick),dur=seconds(stop)-t;
       const hits=list.filter(([u])=>v.start+u>=tick&&v.start+u<stop).map(([u,notes])=>({at:Math.max(0,Math.min(.999999,(seconds(v.start+u)-t)/dur)),notes}));
       if(!hits.length||hits[0].at>.00001)hits.unshift({at:0,notes:[]});
       s.beats.push({bar,no:++no,meter:master.timeSignatureNumerator+'/'+master.timeSignatureDenominator,start:elapsed,dur,hits,origin:master.index+1});
       elapsed+=dur;
     }
   }
   return validate(s);
 }
 return {tuning,parseBeat,notation,grid,text,demo,validate,lesson,load,convert,uid,effects};
})();
