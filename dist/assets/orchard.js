"use strict";

const totalWaves=24;
const stageNames=["First snow","Crosswinds","Midnight rush"];
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const fallProgress=t=>t*(.73+.27*t);
const damaged=kind=>kind==='bomb'||kind==='miss';
const jumpSeconds=.48;

// Each half uses its own normalized horizontal coordinates. Arrival times
// are independent of render FPS, with a short break at the two gust changes.
class AppleRun {
  constructor(mode="solo",random=Math.random) {
    this.mode=mode;
    this.time=0;
    this.completed=0;
    this.status="playing";
    const duo=mode==="duo", hands=mode==='hands';
    this.shared=hands;
    this.shieldActive=false;
    const count=hands?3:duo?4:5;
    this.lanes=Array.from({length:count},(_,i)=>(i+.5)/count);
    this.players=Array.from({length:duo||hands?2:1},(_,i)=>({
      x:this.lanes[hands?1:duo?1+i:2], hearts:3,score:0,streak:0,bestStreak:0,results:[],
      jumpElapsed:jumpSeconds, shieldStage:-1
    }));
    this.waves=[];
    this.radius=.445/count;
    const pick=items=>items[Math.floor(random()*items.length)];
    const previous=this.players.map(p=>p.x);
    let at=0;
    for(let i=0;i<totalWaves;i++){
      const stage=Math.floor(i/8), slot=i%8, gold=i===7||i===15;
      const travel=[1.67,1.36,1.12][stage]-.027*slot+(hands ? .22 : duo ? .06 : 0);
      const interval=[1.38,1.07,.87][stage]-.024*slot+(hands ? .21 : duo ? .055 : 0);
      at+=slot?interval:travel+(stage ? .84 : 0);
      const spawn=at-travel;
      const drops=this.players.map((_,side)=>{
        const last=previous[side];
        // Warm up with mirrored movements before the two hands diverge.
        const x=hands && side===1 && i<4 ? this.lanes[count-1-this.lanes.indexOf(previous[0])] :
          pick(this.lanes.filter(l=>l!==last && (stage>0 || (hands && i>=4) || Math.abs(l-last)<.65)));
        previous[side]=x;
        const windy=stage>0 && !gold && (stage===2 || slot%2===0);
        // Do not place a bomb on the path the apple travels across.
        const start=windy?pick(this.lanes.filter(l=>Math.abs(Math.abs(l-x)-1/count)<.001)):x;
        const fruit={kind:gold?'gold':'apple',x,start,at,spawn};
        const row=[fruit];
        let choices=this.lanes.filter(l=>l!==x && l!==start);
        const n=Math.min(choices.length, i===0?0:stage===0?(i<5?1:2):stage===1?2:3);
        for(let b=0;b<n;b++){
          // A faster fuse at the old position rewards moving as soon as the
          // previous apple lands. A direct route is always safe at full speed.
          const early=b===0 && stage>0 && !gold;
          const lane=early && choices.includes(last)?last:pick(choices);
          choices=choices.filter(l=>l!==lane);
          const ahead=early?(stage===1 ? .29 : .235):0;
          row.push({kind:'bomb',x:lane,start:lane,at:at-ahead,spawn:spawn+(b===1 ? .095 : 0)});
        }
        return row;
      });
      this.waves.push({at,spawn,drops,stage,gold});
    }
  }
  jump(side) {
    const p=this.players[side];
    if(this.status!=='playing' || !p?.hearts || p.jumpElapsed<jumpSeconds) return false;
    p.jumpElapsed=0;
    return true;
  }
  lift(p) {
    const t=p.jumpElapsed/jumpSeconds;
    return t>=0 && t<1 ? .18*4*t*(1-t) : 0;
  }
  shieldReady(side) {
    const p=this.players[side], wave=this.waves[this.completed];
    return this.status==='playing' && !!p?.hearts && !!wave && p.shieldStage!==wave.stage
      && !this.shieldActive;
  }
  shield(side) {
    if(!this.shieldReady(side)) return false;
    this.players[side].shieldStage=this.waves[this.completed].stage;
    this.shieldActive=true;
    return true;
  }
  move(dt,targets) {
    if(this.status!=="playing") return;
    this.players.forEach((p,i)=>{
      // Players can practice moving and jumping during the count-in.
      p.jumpElapsed=Math.min(jumpSeconds,p.jumpElapsed+dt);
      if(!p.hearts || !Number.isFinite(targets[i])) return;
      const dest=clamp(targets[i],this.lanes[0],this.lanes.at(-1));
      p.x+=clamp(dest-p.x,-2.65*dt,2.65*dt);
    });
  }
  tick(dt,targets=[]) {
    if(this.status!=="playing" || dt<=0) return [];
    const events=[];
    // Substeps ensure an early fuse and the fruit are never treated as one
    // collision, including during a long frame on a phone.
    for(let left=dt;left>1e-8 && this.status==='playing';){
      const step=Math.min(.0125,left);
      left-=step;
      this.move(step,targets);
      const before=this.time;
      this.time+=step;
      const index=this.completed;
      const wave=this.waves[index];
      const ready=this.time>=wave.at;
      this.players.forEach((p,side)=>{
        if(p.results[index]) return;
        if(!p.hearts){ if(ready) p.results[index]='out'; return; }
        const drops=wave.drops[side];
        // A raised basket can scoop the fruit before the regular collision.
        // Bombs still hit at their fuse time, so jumping alone isn't cover.
        const fruit=drops[0];
        const rising=this.lift(p);
        const scoop=rising>0 && this.time>=fruit.spawn && this.time<fruit.at && Math.abs(fruit.x-p.x)<=this.radius &&
          fallProgress((this.time-fruit.spawn)/(fruit.at-fruit.spawn))>=1-rising;
        const hit=scoop?fruit:drops.find(d=>before<d.at && this.time>=d.at && Math.abs(d.x-p.x)<=this.radius);
        if(!hit && !ready) return;
        let kind=hit?.kind || 'miss';
        if(this.shieldActive && damaged(kind)) kind='saved';
        p.results[index]=kind;
        if(damaged(kind)){
          if(!this.shared) p.hearts--;
          p.streak=0;
        } else if(kind!=='saved'){
          p.score++; p.streak++;
          p.bestStreak=Math.max(p.streak,p.bestStreak);
        }
        events.push({kind,side,index,streak:p.streak,scoop});
      });
      if(ready){
        this.resolveHearts(index,events);
        this.completed++;
      }
      if(this.players.every(p=>!p.hearts)) this.status='lost';
      else if(this.completed===totalWaves) this.status='won';
    }
    return events;
  }
  resolveHearts(index,events) {
    const results=this.players.map(p=>p.results[index]);
    // A clean catch keeps the bubble. Settle both sides before popping it,
    // even if a fast bomb reached the first basket before the second drop.
    if(results.includes('saved')) this.shieldActive=false;
    // One pair of hands has just one life meter. Net the two outcomes
    // together, including when a jump caught a gold before the other side.
    if(this.shared){
      const hp=this.players[0].hearts;
      const golden=results.indexOf('gold');
      const next=clamp(hp+Number(golden>=0)-Number(results.some(damaged)),0,3);
      for(const p of this.players) p.hearts=next;
      if(next>hp) events.push({kind:'heal',side:golden,index,source:golden});
      return;
    }
    // Resolve the entire team before any heals. A revived partner rejoins
    // on the next wave without being charged for the one they sat out.
    for(let side=0;side<results.length;side++){
      if(results[side]!=='gold') continue;
      let recipient=side;
      this.players.forEach((p,i)=>{
        if(p.hearts<this.players[recipient].hearts) recipient=i;
      });
      const player=this.players[recipient];
      if(player.hearts<3) {
        const kind=player.hearts===0?'revive':'heal';
        player.hearts++;
        events.push({kind,side:recipient,index,source:side});
      }
    }
  }
  result() {
    return {mode:this.mode,score:this.players.reduce((n,p)=>n+p.score,0),
      hearts:this.shared?this.players[0].hearts:this.players.reduce((n,p)=>n+p.hearts,0), waves:this.completed,
      players:this.players.map(({score,hearts,bestStreak})=>({score,hearts,bestStreak}))};
  }
}
if(typeof module!=='undefined') module.exports=AppleRun;

// Short, locally synthesized bell tones follow the Christmas music setting.
let chimes;
function playChime(kind, streak=0) {
  if (document.getElementById("christmas-music").paused) return;
  try {
    chimes ||= new AudioContext();
    if (chimes.state === "suspended") chimes.resume().catch(()=>{});
    const notes = {
      start: [523,659], gold: [659,988,1318], won: [523,659,784,1047], lost: [392,330,262],
      apple: [[523,659,784,988,1047][Math.min(4,streak-1)]],
      miss: [330,247], bomb: [156,98], shield:[784,1175], saved:[988,784]
    }[kind];
    notes.forEach((pitch,i)=>{
      const osc = chimes.createOscillator(), gain = chimes.createGain();
      const at = chimes.currentTime + .11*i;
      osc.type = kind === 'bomb' ? 'triangle' : 'sine';
      osc.frequency.value = pitch;
      gain.gain.setValueAtTime(.0001,at);
      gain.gain.exponentialRampToValueAtTime(.062,at+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,at+.52);
      osc.connect(gain).connect(chimes.destination);
      osc.start(at); osc.stop(at+.55);
    });
  } catch { /* Game play works without Web Audio. */ }
}

const getNode=id=>document.getElementById(id);
const capitalize=s=>s[0].toUpperCase()+s.slice(1);
let selectedMode='solo', recipient='mori', partner='lumen';
function currentMode(){return selectedMode;}
function updatePartner(who){
  recipient=who;
  if(partner===who) partner=who==='lumen'?'elio':'lumen';
  const tags=selectedMode==='hands'?['Left','Right']:['P1','P2'];
  getNode('pair').textContent=tags[0]+' · '+capitalize(who)+'     '+tags[1]+' · '+capitalize(partner);
}
function selectMode(mode){
  const duo=mode==='duo', hands=mode==='hands';
  selectedMode=duo||hands?mode:'solo';
  updatePartner(recipient);
  document.querySelectorAll('.mode-switch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===selectedMode)));
  getNode('choose-title').textContent=duo?'Who will you write to together?':'Who will you write to?';
  getNode('partner-choice').hidden=!(duo||hands);
  getNode('swap').textContent=hands?'Change helper':'Change partner';
  const touch=matchMedia('(pointer: coarse)').matches;
  const controls=touch?'Drag on each side.':'WASD on the left, arrows on the right.';
  const shield=touch?'Tap Shield':'Press S or ↓';
  getNode('rules').textContent=duo?
    controls+' Three hearts each. '+shield+' to protect both players. Gold can revive a partner. One survivor wins the letter for both.':
    hands?'One player, two baskets, three shared hearts. '+controls+' '+shield+' to protect both baskets. Survive all 24 waves.':
    (touch?'Drag the basket. ':'Use WASD or the arrow keys. ')+shield+' to block the next bomb or missed apple. Keep one heart through 24 waves to get a reply.';
  try{ sessionStorage.setItem('project-king.mode',selectedMode); }catch{}
}
if(typeof document!=='undefined'){
  document.querySelectorAll('[data-mode]').forEach(btn=>btn.addEventListener('click',()=>selectMode(btn.dataset.mode)));
  getNode('swap').addEventListener('click',()=>{
    partner=['mori','lumen','elio'].find(id=>id!==recipient && id!==partner);
    updatePartner(recipient);
  });
  try{ selectMode(sessionStorage.getItem('project-king.mode')); }catch{ selectMode('solo'); }
}

const bindings=[
  {KeyA:'left',KeyD:'right',KeyW:'jump',KeyS:'shield'},
  {ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'shield'}
];
const keyCode=e=>e.code || (/^[adwsp]$/i.test(e.key)?'Key'+e.key.toUpperCase():e.key);
const finger=e=>e.pointerType==='touch';

function openOrchard({who,name,mode,onWin,onLeave}) {
  const id=getNode, duo=mode==='duo', hands=mode==='hands', split=duo||hands;
  const dialog=id('orchard'), grove=id('grove'), pause=id('pause');
  const counter=id('count-in'), menu=id('break'), resume=id('continue'), change=id('chapter-change');
  const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('quiet');
  const touch=matchMedia('(pointer: coarse)').matches;
  const abort=new AbortController();
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:abort.signal});
  let run, state, frame, before, countdown, stage, rim, size, sideLength, width, height, returnTimer;
  const players=split?[who,partner]:[who];
  const held=new Set(), contacts=new Map(), repeat=[0,0], targets=[];
  const keys=split?bindings:[{...bindings[0],...bindings[1]}];
  const release=()=>{
    held.clear(); contacts.clear(); repeat.fill(0);
    dialog.querySelectorAll('kbd.pressed').forEach(k=>k.classList.remove('pressed'));
  };
  const labels=hands?['Left','Right']:['P1','P2'];
  function makeControls(i){
    const bar=id(i?'controls-b':'controls-a');
    const add=(tag,text,cls='')=>{
      const el=document.createElement(tag);
      el.textContent=text;el.className=cls;bar.appendChild(el);
      return el;
    };
    bar.replaceChildren();
    if(split) add('b',labels[i]);
    if(touch){
      if(!split) add('span','Drag to move');
      const jump=add('button','Jump','jump');
      jump.type='button';
      jump.setAttribute('aria-label',(split?labels[i]+' ':'')+'jump');
      listen(jump,'pointerdown',e=>{
        if(!finger(e)) return;
        e.preventDefault();act(i,'jump');
      });
      listen(jump,'click',e=>{if(e.detail===0) act(i,'jump');});
    }else{
      for(const group of ['move','jump']){
        const label=add('span','',group);
        for(const [code,action] of Object.entries(keys[i])){
          if((action==='left'||action==='right'?'move':action)!==group) continue;
          const k=document.createElement('kbd');
          k.dataset.code=code;
          k.textContent=({ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓'})[code]||code.slice(-1);
          label.appendChild(k);
        }
        if(!split || group!=='move') label.append(capitalize(group));
      }
    }
    const button=add('button','','shield');
    button.type='button';
    button.innerHTML='<svg class="icon" aria-hidden="true"><use href="#i-shield"/></svg><span class="shield-label">Shield<small aria-live="polite"></small></span>';
    const shortcuts=Object.keys(keys[i]).filter(code=>keys[i][code]==='shield');
    button.setAttribute('aria-keyshortcuts',shortcuts.map(k=>k==='KeyS'?'S':k).join(' '));
    if(!touch) for(const code of shortcuts){
      const k=document.createElement('kbd');
      k.dataset.code=code;
      k.textContent=code==='KeyS'?'S':'↓';
      button.appendChild(k);
    }
    listen(button,'pointerdown',e=>{
      e.preventDefault();
      if(finger(e)) act(i,'shield');
    });
    listen(button,'click',e=>{
      if(!finger(e)) act(i,'shield');
    });
    return button;
  }
  const sides=players.map((character,i)=>{
    const field=id(i?'right-field':'left-field'), stats=id(i?'stats-b':'stats-a');
    const el=sel=>field.querySelector(sel);
    field.replaceChildren(id('court').content.cloneNode(true));
    el('.helper img').src='assets/'+character+'.webp';
    stats.querySelector('.who').textContent=capitalize(character);
    stats.querySelector('.player-id').textContent=labels[i];
    stats.querySelector('.hearts').hidden=hands;
    const nodes=Array.from({length:8},()=>{
      const el=document.createElement('div');
      el.className='falling'; el.hidden=true;
      el.innerHTML='<svg aria-hidden="true"><use href="#apple"/></svg>';
      field.appendChild(el);
      return {el,use:el.querySelector('use')};
    });
    return {field,stats,nodes,catcher:el('.catcher'),track:el('.track'),out:el('.out'),points:stats.querySelector('.points'),
      life:hands?id('shared-hearts'):stats.querySelector('.hearts'),shield:makeControls(i),
      impact:el('.impact'),burst:el('.burst'),timer:null};
  });
  dialog.dataset.mode=mode;
  dialog.classList.toggle('split',split);
  id('solo-combo').hidden=split;
  id('shared-hearts').hidden=!hands;
  id('stitches').hidden=hands;
  for(const key of ['stats-b','right-field','controls-b']) id(key).hidden=!split;
  if(!split) id('controls-b').replaceChildren();
  const keycaps=new Map([...dialog.querySelectorAll('kbd')].map(el=>[el.dataset.code,el]));
  const shieldKey=touch?'Tap Shield':'Press S or ↓';
  const skillNote=shieldKey+' to block the next bomb or miss. '+(split?'Each side gets one shield per stage. It protects both baskets.':'You get one shield per stage.');
  if(!id('lights').childElementCount){
    for(let i=0;i<totalWaves;i++) id('stitches').appendChild(document.createElement('i'));
    for(let i=0;i<=48;i++){
      const bulb=document.createElement('i');
      bulb.style.left=i*100/48+'%';
      bulb.style.top=(2+Math.sin(i*Math.PI/12)**2*14)+'px';
      id('lights').appendChild(bulb);
    }
    for(let i=0;i<58;i++){
      const flake=document.createElement('i');
      flake.className='snowflake';
      flake.style.cssText='--x:'+Math.random()*100+'%;--size:'+(Math.random()*2+1.6)+'px;--drift:'+(Math.random()-.5)*85+'px;--duration:'+(7+Math.random()*9)+'s;--delay:-'+Math.random()*17+'s;--opacity:.7';
      id('flakes').appendChild(flake);
    }
  }
  id('flakes').hidden=!motion || id('home').classList.contains('snow-off');
  function measure(){
    width=sides[0].field.getBoundingClientRect().width;
    height=grove.clientHeight;
    size=Math.min(width*(hands ? .29 : duo ? .232 : .183),Math.max(70,Math.min(161,height*.244)));
    sideLength=Math.min(size*(split ? .74 : .62), height*.141,split?73:82);
    rim=height-size*.445-Math.min(36,height*.052);
    grove.style.setProperty('--basket',size+'px');
    grove.style.setProperty('--drop',sideLength+'px');
    if(run) draw();
  }
  function hud(){
    const index=Math.min(totalWaves-1,run.completed);
    id('round').textContent=index+1;
    const now=run.waves[index].stage;
    if(now!==stage){
      stage=now; dialog.dataset.stage=stage;
      id('stage-name').textContent=stageNames[stage];
      if(stage>0){
        change.textContent=stage===1?'Crosswinds · Watch the drift!':'Midnight rush · Faster drops!';
        change.hidden=false;
      }
    }
    id('combo').textContent=run.players[0].streak;
    const covered=run.shieldActive && run.status==='playing';
    grove.classList.toggle('covered',covered);
    Array.from(id('stitches').children).forEach((el,j)=>{
      el.className=j<run.completed?(run.players.some(p=>['apple','gold'].includes(p.results[j]))?
        (run.waves[j].gold?'golden':'apple'):'miss'):j===index?'current':'';
    });
    sides.forEach((s,i)=>{
      const p=run.players[i];
      s.points.textContent=p.score;
      s.life.setAttribute('aria-label',p.hearts+(hands?' shared':'')+(p.hearts===1?' heart left':' hearts left'));
      const ready=run.shieldReady(i), active=covered && p.hearts>0;
      const status=!p.hearts?'Out':active?'Active':ready?'Ready':stage<2?'Wave '+(stage*8+9):'Used';
      if(s.shield.dataset.status!==status){
        s.shield.dataset.status=status;
        s.shield.querySelector('small').textContent=status;
        s.shield.setAttribute('aria-label',(split?labels[i]+' ':'')+'Shield · '+status);
        s.shield.classList.toggle('spent',!ready && !active);
        s.shield.classList.toggle('active',active);
        s.shield.disabled=!ready;
      }
      Array.from(s.life.children).forEach((el,j)=>el.classList.toggle('spent',j>=p.hearts));
      s.out.hidden=p.hearts>0 || !duo || run.status!=='playing';
      s.field.classList.toggle('asleep',!p.hearts);
      if(!p.hearts && duo){
        s.out.querySelector('p').textContent=run.completed<16?'P'+(2-i)+' can bring you back with gold.':'Cheer on P'+(2-i)+' for the last stretch!';
        s.out.querySelector('svg').hidden=run.completed>=16;
      }
    });
  }
  function draw(){
    if(!change.hidden && run.time>=run.waves[stage*8].spawn+.05) change.hidden=true;
    sides.forEach((view,i)=>{
      const player=run.players[i];
      view.catcher.style.left=(player.x*100)+'%';
      view.catcher.style.transform='translate(-50%,'+(-run.lift(player)*(rim+sideLength*.13))+'px)';
      let used=0;
      let destination=-1;
      if(player.hearts) for(let w=run.completed; w<run.waves.length;w++){
        const wave=run.waves[w];
        if(wave.spawn>run.time) break;
        if(player.results[w]) continue;
        for(const drop of wave.drops[i]){
          if(drop.spawn>run.time || run.time>=drop.at) continue;
          const {el,use}=view.nodes[used++];
          if(el.dataset.kind!==drop.kind) {
            el.dataset.kind=drop.kind;
            el.className='falling '+(drop.kind==='bomb'?'hazard':'fruit-'+drop.kind);
            use.setAttribute('href',drop.kind==='gold'?'#golden':'#'+drop.kind);
          }
          const t=(run.time-drop.spawn)/(drop.at-drop.spawn);
          const drift=motion ? Math.pow(Math.max(0,1-t/.74),1.6) : 0;
          const x=drop.x+(drop.start-drop.x)*drift;
          const centerY=-sideLength/2+(rim+sideLength*.13)*fallProgress(t);
          const tilt=motion?Math.sin(5*t+i+w)*10:0;
          el.hidden=false;
          el.style.transform='translate3d('+(x*width-sideLength/2)+'px,'+(centerY-sideLength/2)+'px,0) rotate('+tilt+'deg)';
          if(drop.kind!=='bomb' && w===run.completed && t>.43) destination=run.lanes.indexOf(drop.x);
        }
      }
      for(let k=used;k<view.nodes.length;k++) view.nodes[k].el.hidden=true;
      if(destination!==view.lit){
        view.lit=destination;
        Array.from(view.track.children).forEach((el,j)=>el.classList.toggle('target',j===destination));
      }
    });
  }
  function feedback(event) {
    const {kind,side:i,streak}=event;
    const p=run.players[i],view=sides[i];
    const damage=damaged(kind), healing=kind==='heal'||kind==='revive'||kind==='saved';
    if(!healing || kind==='saved') playChime(kind,streak);
    const text=kind==='gold'?'Golden apple!':kind==='heal'?'+1 heart':kind==='revive'?'Back in!':
      kind==='saved'?'Shielded!':kind==='bomb'?(hands?'Bomb!':'Bomb! −1'):kind==='miss'?(hands?'Missed!':'Missed! −1'):
      event.scoop?'Jump catch!':streak>=3?streak+' in a row!':'+1';
    view.impact.textContent=text;
    const inset=Math.min(.5,75/width);
    view.impact.style.left=(clamp(p.x,inset,1-inset)*100)+'%';
    view.impact.style.bottom=Math.min(height*.7,height-rim+size*.88)+'px';
    view.impact.className='impact '+(damage?'ouch':healing?'healing':'spark');
    view.field.dataset.hit=kind;
    clearTimeout(view.timer);
    view.timer=setTimeout(()=>{
      view.impact.textContent='';view.impact.className='impact';view.field.dataset.hit='';
    },530);
    if(motion && kind!=='miss'){
      const root=view.burst;
      root.replaceChildren();
      root.style.left=(p.x*100)+'%'; root.style.top=(rim-run.lift(p)*(rim+sideLength*.13))+'px';
      for(let j=0;j<12;j++){
        const dot=document.createElement('i');
        const angle=j*Math.PI/6,r=sideLength*(j%2===0?1.58:1.1);
        dot.style.setProperty('--dx',Math.cos(angle)*r+'px');
        dot.style.setProperty('--dy',(Math.sin(angle)*r*.75-r*.35)+'px');
        root.appendChild(dot);
      }
    }
  }
  const steer=(i,direction)=>{
    if(!run.players[i].hearts) return;
    const lanes=run.lanes;
    const x=targets[i]??run.players[i].x;
    targets[i]=direction>0?lanes.find(l=>l>x+.025)??lanes.at(-1):
      [...lanes].reverse().find(l=>l<x-.025)??lanes[0];
  };
  function act(i,action){
    if(state!=='playing') return;
    if(action==='left'||action==='right'){
      steer(i,action==='right'?1:-1);
      repeat[i]=.21;
    } else if(action==='jump'){
      run.jump(i);
    } else if(action==='shield' && run.shield(i)){
      playChime('shield');
      hud();
      if(countdown>0) id('prompt').textContent=shieldMessage();
    }
  }
  function end(){
    state='finish';
    pause.disabled=true;
    const won=run.status==='won';
    const result=run.result();
    const recordKey='project-king.best.'+mode;
    let best=result.score;
    try{
      best=Math.max(best,Number(localStorage.getItem(recordKey))||0);
      localStorage.setItem(recordKey,String(best));
    }catch{}
    id('run-record').textContent=result.score+' caught · Best '+best+' / '+(split?48:24);
    playChime(won?'won':'lost');
    returnTimer=setTimeout(()=>{
      if(won) close(result);
      else stop(true);
    },won?530:420);
  }
  function tick(now){
    if(state!=='playing') return;
    const dt=clamp((now-before)/1000,0,.07);before=now;
    keys.forEach((controls,i)=>{
      let left=false,right=false;
      for(const code of held){
        if(controls[code]==='left') left=true;
        if(controls[code]==='right') right=true;
      }
      const dir=Number(right)-Number(left);
      if(dir && (repeat[i]-=dt)<=0){steer(i,dir);repeat[i]=.10;}
    });
    if(countdown>0){
      countdown-=dt;
      const number=Math.ceil(countdown);
      if(+id('count').textContent!==number) id('count').textContent=number;
      if(countdown<=0) counter.hidden=true;
      run.move(dt,targets);
    }else{
      const prev=run.completed;
      const events=run.tick(dt,targets);
      if(events.length || prev!==run.completed){
        hud(); events.forEach(feedback);
      }
    }
    draw();
    if(run.status!=='playing'){end();return;}
    frame=requestAnimationFrame(tick);
  }
  function shieldMessage(){
    if(run.shieldActive) return split?'Shield active · Both baskets protected':'Shield active · Your next hit is covered';
    if(run.players.some((p,i)=>run.shieldReady(i))) return shieldKey+(split?' to shield both baskets.':' to shield your basket.');
    return stage<2?'Shields refill at wave '+(stage*8+9)+'.':'No shields left. Watch the bombs!';
  }
  function play(fresh){
    state='playing'; release();
    if(fresh){
      targets.length=0;
      stage=-1; run=new AppleRun(mode);
      change.hidden=true;
      sides.forEach(s=>{
        clearTimeout(s.timer);
        s.impact.className='impact';
        s.track.replaceChildren();s.burst.replaceChildren();s.lit=-1;
        s.field.dataset.hit=''; s.impact.textContent='';
        for(const x of run.lanes){
          const spot=document.createElement('i');spot.className='lane';spot.style.left=(x*100)+'%';
          s.track.appendChild(spot);
        }
      });
      hud();
      playChime('start');
    }
    countdown=fresh?3:2;
    menu.hidden=true; pause.disabled=false;
    id('get-ready').textContent=fresh?(duo?'Two players, one letter':hands?'Two hands, three shared hearts':'Catch the apples for '+name):'Get ready';
    id('prompt').textContent=shieldMessage();
    id('count').textContent=countdown;
    counter.hidden=false;
    grove.focus({preventScroll:true});
    draw();before=performance.now();
    frame=requestAnimationFrame(tick);
  }
  function stop(lost=false){
    if(state!=='playing' && !(lost && state==='finish')) return;
    state=lost?'lost':'paused';
    cancelAnimationFrame(frame);release();
    pause.disabled=true; counter.hidden=true;
    id('break-title').textContent=lost?'Out of hearts':'Game paused';
    id('break-message').textContent=lost?
      'No reply from '+name+' this time. Your letter is safe. Try again with fresh hearts.':
      'Wave '+(run.completed+1)+' of 24. '+(hands?
        'Catch both apples. A miss on either side costs one shared heart.'+(run.completed<16?' Gold restores one.':' No more gold.'):duo?
        (run.completed<16?'Keep one player alive. Gold can bring your partner back.':'No more gold. Either player can finish the game for both of you.'):
        (run.completed<16?'Gold restores a heart. Miss an apple or hit a bomb and you lose one.':'No more gold. Keep one heart and the letter is yours.'));
    id('run-record').hidden=!lost;
    id('skills-note').textContent=skillNote;
    resume.textContent=lost?'Try again':'Resume';
    menu.hidden=false;resume.focus({preventScroll:true});
  }
  function close(result){
    abort.abort();state='closed';cancelAnimationFrame(frame);clearTimeout(returnTimer);
    sides.forEach(s=>clearTimeout(s.timer));dialog.close();
    if(result) onWin(result);
    else onLeave();
  }
  function point(e){
    if(!finger(e) || state!=='playing') return;
    const i=contacts.get(e.pointerId);
    if(i===undefined) return;
    const x=(e.clientX-sides[i].field.getBoundingClientRect().left)/width;
    const lanes=run.lanes;
    targets[i]=lanes[clamp(Math.floor(x*lanes.length),0,lanes.length-1)];
  }
  sides.forEach((s,i)=>{
    listen(s.field,'pointerdown',e=>{
      // Mouse and trackpad input must never steer or interrupt a held key.
      if(!finger(e)){e.preventDefault();return;}
      if(state!=='playing' || [...contacts.values()].includes(i)) return;
      s.field.setPointerCapture(e.pointerId);contacts.set(e.pointerId,i);point(e);
    });
  });
  listen(grove,'pointermove',point);
  for(const action of ['pointerup','pointercancel','lostpointercapture']) listen(grove,action,e=>contacts.delete(e.pointerId));
  listen(dialog,'keydown',e=>{
    const k=keyCode(e);
    if(e.altKey||e.metaKey||e.ctrlKey) return;
    if(k==='KeyP' && !e.repeat){
      if(state==='playing') stop();
      else if(state==='paused') play(false);
    }
    if(state!=='playing') return;
    keys.forEach((controls,i)=>{
      if(!Object.hasOwn(controls,k)) return;
      e.preventDefault();
      if(!e.repeat && !held.has(k)){
        held.add(k);keycaps.get(k)?.classList.add('pressed');
        act(i,controls[k]);
      }
    });
  });
  listen(window,'keyup',e=>{
    const code=keyCode(e);
    held.delete(code);keycaps.get(code)?.classList.remove('pressed');
  });
  listen(dialog,'cancel',e=>{
    e.preventDefault();
    if(state==='playing') stop();
    else if(state==='paused') play(false);
    else if(state==='lost') close();
  });
  listen(pause,'click',()=>stop());
  listen(resume,'click',()=>play(state==='lost'));
  listen(id('edit'),'click',()=>close());
  listen(window,'resize',measure);
  listen(window,'blur',()=>stop());
  listen(window,'pagehide',()=>stop());
  listen(document,'visibilitychange',()=>{if(document.hidden) stop();});
  listen(window,'hashchange',()=>stop());
  dialog.showModal();measure();play(true);
}
