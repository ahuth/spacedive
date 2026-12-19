const $=s=>document.querySelector(s);
export function controls(state,sound,waypoint){
  const keys=new Set();
  const input={x:0,y:0,dive:false,paused:false,lookYaw:0,lookPitch:0,classic:false};
  let drag,lastTap=-Infinity;
  function center(){
    input.lookYaw=input.lookPitch=0;
    drag=null;
  }
  function pilot(){
    input.classic=!input.classic;
    $('#pilot').textContent=input.classic?'Pilot · Classic   ⇄':'Pilot · Nova   ⇄';
  }
  $('#pilot').textContent='Pilot · Nova   ⇄';
  $('#pilot').onclick=pilot;
  const flightKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space'];
  let touchX=0,touchY=0,stickId,diveId;
  const pad=$('#stick div');
  function read(){
    const dir=['KeyW','KeyA','KeyS','KeyD'].map((key,i)=>{
      const pressed=keys.has(key)||keys.has('Arrow'+['Up','Left','Down','Right'][i]);
      $('#move').querySelectorAll('kbd')[i].classList.toggle('active',pressed);
      return Number(pressed);
    });
    input.x=dir[3]-dir[1]+touchX;
    input.y=dir[0]-dir[2]+touchY;
    input.dive=keys.has('ShiftLeft')||keys.has('ShiftRight')||diveId!==undefined;
    $('#dive').classList.toggle('active',input.dive);
    $('#deploy').classList.toggle('active',state.deployed);
    $('#deploy span').textContent=state.deployed?'Repack':'Parachute';
  }
  function clear(){
    drag=null;
    keys.clear();
    stickId=diveId=undefined;
    touchX=touchY=0;
    pad.style.transform='';
    read();
  }
  function begin(){
    if(input.paused||state.mode==='landed')return;
    sound.unlock();
    state.start();
  }
  function parachute(){
    if(input.paused||state.mode==='landed')return;
    begin();
    state.deployed=!state.deployed;
    if(!state.deployed)drag=null;
    read();
  }
  function mute(){
    sound.muted=!sound.muted;
    sound.unlock();
    $('#music').classList.toggle('muted',sound.muted);
    $('#music').setAttribute('aria-label',sound.muted?'Unmute audio':'Mute audio');
  }
  function overlay(){
    const landed=state.mode==='landed';
    $('#modal').classList.toggle('arrived',landed);
    $('#modal').hidden=!input.paused&&!landed;
    $('#pause').hidden=!$('#modal').hidden;
    $('nav').inert=!$('#modal').hidden;
    if($('#modal').hidden)return;
    clear();
    $('#pilot').hidden=landed;
    $('#modal').classList.toggle('crash',state.lunar);
    $('#summary').textContent=state.lunar?'Flight ended':landed?'Descent complete':'Spacedive';
    $('#modal h2').textContent=state.lunar?'Moon impact':landed?(state.water?'Splashdown':state.speed>15?'Hard landing':'Touchdown'):'Paused';
    const sec=Math.floor(state.elapsed);
    $('#detail').textContent=state.lunar?
      'You hit the Moon after '+state.elapsed.toFixed(1)+'s.\nTurn or dive to pass beneath it.':landed?
      Math.floor(sec/60)+'m '+String(sec%60).padStart(2,'0')+'s in flight   ·   '+Math.round(state.speed)+' m/s at landing\n'+state.rangeKm.toFixed(1)+' km from your starting point\n'+$('#coords').textContent:
      'A / D turn. W extends your glide. S flies backward.\nHold Shift to dive. Steer with WASD. Click Earth to mark a spot.\nHold W to follow the marker. X clears it.\nDrag under canopy to look around. C centers the camera.\nSpace opens or repacks the parachute. M toggles audio.';
    if(!landed&&matchMedia('(pointer:coarse)').matches)$('#detail').textContent='Move left or right to turn. Push up to glide.\nTap Earth to mark a spot. Push up to track it.\nDrag to look around under canopy.\nTap Parachute to deploy or repack.';
    $('#primary').textContent=landed?'Dive again':'Resume';
    $('#restart').style.display=landed?'none':'flex';
  }
  function pause(){
    if(state.mode==='landed')return;
    input.paused=!input.paused;
    overlay();
  }
  function reset(){
    center();
    state.reset();
    input.paused=false;
    clear();
    overlay();
    begin();
  }
  $('#music').onclick=mute;
  $('#pause').onclick=pause;
  $('#primary').onclick=()=>state.mode==='landed'?reset():pause();
  $('#restart').onclick=reset;
  const view=$('#view');
  view.onpointerdown=e=>{
    begin();
    if(state.open>.15){
      if(e.pointerType==='touch'&&e.timeStamp-lastTap<310){
        lastTap=-Infinity;
        center();
        return;
      }
      lastTap=e.timeStamp;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      view.setPointerCapture(e.pointerId);
    }else waypoint.mark(e);
  };
  view.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    lastTap=-Infinity;
    input.lookYaw-=(e.clientX-drag.x)*Math.PI*2/Math.max(400,innerWidth);
    input.lookPitch=Math.max(-.94,Math.min(1.12,input.lookPitch-(e.clientY-drag.y)*3/innerHeight));
    drag.x=e.clientX;
    drag.y=e.clientY;
  };
  view.onlostpointercapture=()=>{drag=null};
  view.ondblclick=()=>{if(state.open>.15)center()};
  input.center=center;
  $('#deploy').onclick=parachute;
  $('#dive').onpointerdown=e=>{
    begin();
    diveId=e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    read();
  };
  $('#dive').onlostpointercapture=()=>{diveId=undefined;read()};
  $('#stick').onpointerdown=e=>{
    begin();
    stickId=e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    steer(e);
  };
  function steer(e){
    if(e.pointerId!==stickId)return;
    const r=$('#stick').getBoundingClientRect();
    const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    const len=Math.max(r.width*.32,Math.hypot(x,y));
    touchX=x/len;
    touchY=-y/len;
    pad.style.transform='translate('+touchX*30+'px,'+(-touchY*30)+'px)';
    read();
  }
  $('#stick').onpointermove=steer;
  $('#stick').onlostpointercapture=()=>{
    stickId=undefined;
    touchX=touchY=0;
    pad.style.transform='';
    read();
  };
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(flightKeys.includes(e.code))e.preventDefault();
    if(e.repeat)return;
    if(e.code==='KeyC')return center();
    if(e.code==='KeyX'){state.target=null;return}
    if(e.code==='KeyH')return pilot();
    if(e.code==='KeyM')return mute();
    if(e.code==='KeyR')return reset();
    if(state.mode==='landed'){
      if(['Enter','Space'].includes(e.code)){e.preventDefault();reset()}
      return;
    }
    if(e.code==='Escape'||e.code==='KeyP')return pause();
    if(input.paused){if(e.code==='Enter'&&e.target===document.body)pause();return;}
    if(e.code==='Space')return parachute();
    if(flightKeys.includes(e.code)||e.code==='Enter'){
      begin();
      keys.add(e.code);
      read();
    }
  });
  window.addEventListener('keyup',e=>{keys.delete(e.code);read()});
  window.addEventListener('blur',()=>{
    clear();
    if(!input.paused&&state.mode==='flight')pause();
  });
  input.finish=overlay;
  return input;
}
