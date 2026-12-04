/* VR и AR для презентации-таймлайна.
   VR (Quest): потолок висит над головой в натуральную величину. Левая рука держит меню —
   тот же экран, что внизу страницы: глава, текст, параметры главы, кнопки и большой таймлайн.
   Правая рука — мышь: луч, курок = клик, удержание курка на таймлайне = перетаскивание.
   Стик левой руки листает таймлайн, стик правой поворачивает и поднимает модель.
   AR на Android: та же сцена поверх комнаты, нижняя панель страницы остаётся на экране.
   AR на iPhone: модель текущего кадра выгружается в USDZ и открывается в Quick Look. */
(function(){
const SC=window.SC,TL=window.TL,THREE=SC.THREE,R=SC.renderer;
const $=id=>document.getElementById(id);
const btnVR=$('btnVR'),btnAR=$('btnAR');
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const CEIL=3.0;           /* высота плиты перекрытия в VR, м */
let session=null,mode=null;

/* ---------- кнопки входа ---------- */
async function sup(m){try{return !!(navigator.xr&&await navigator.xr.isSessionSupported(m))}catch(e){return false}}
(async()=>{
 if(await sup('immersive-vr')){btnVR.hidden=false}
 if(await sup('immersive-ar')){btnAR.hidden=false;btnAR.textContent='AR в комнате'}
 else if(isIOS){btnAR.hidden=false;btnAR.textContent='AR на iPhone'}
})();
btnVR.onclick=()=>start('immersive-vr');
btnAR.onclick=async()=>{if(await sup('immersive-ar'))start('immersive-ar');else if(isIOS)quickLook()};

async function start(m){
 if(session){session.end();return}
 const opt=m==='immersive-ar'
  ?{optionalFeatures:['local-floor','dom-overlay'],domOverlay:{root:$('tlBar')}}
  :{optionalFeatures:['local-floor','bounded-floor']};
 try{session=await navigator.xr.requestSession(m,opt)}catch(e){alert('Шлем или телефон не открыл сессию: '+e.message);return}
 mode=m;R.xr.setReferenceSpaceType('local-floor');await R.xr.setSession(session);
 session.addEventListener('end',onEnd);onStart();
}

/* ---------- мир: потолок над головой ---------- */
const root=new THREE.Group();root.name='xrRoot';
let saved=null;
function onStart(){
 saved={parent:SC.gC.parent,tc:SC.tc.visible};
 SC.scene.add(root);[SC.gC,SC.gN,SC.gF].forEach(g=>root.add(g));SC.tc.visible=false;
 root.rotation.set(0,0,0);lift=0;yaw=0;
 if(mode==='immersive-vr'){SC.scene.add(floor);setupControllers()}
 btnVR.textContent='Выйти из VR';
 TL.stop();
}
function onEnd(){
 [SC.gC,SC.gN,SC.gF].forEach(g=>saved.parent.add(g));SC.scene.remove(root);SC.scene.remove(floor);
 [SC.gC,SC.gN,SC.gF].forEach(g=>{g.position.set(0,0,0);g.scale.set(1,1,1);g.rotation.set(0,0,0)});
 SC.tc.visible=saved.tc;session=null;mode=null;btnVR.textContent='VR-шлем';
 TL.go(TL.t);SC.setView(SC.view,true);
}
/* лёгкий пол-сетка, чтобы было где стоять */
const floor=new THREE.GridHelper(8,16,0x6a4cc4,0x3a3550);floor.material.transparent=true;floor.material.opacity=.35;

let lift=0,yaw=0;
function place(){
 const M=SC.M;if(!M)return;
 root.rotation.y=yaw;
 if(SC.view==='node'){
  /* узел крупно перед глазами */
  SC.gC.visible=false;SC.gN.visible=true;
  const b=new THREE.Box3().setFromObject(SC.gN.children.length?SC.gN:SC.gC);const sz=b.getSize(new THREE.Vector3()).length()||1;
  const k=0.55/sz;SC.gN.scale.setScalar(k);
  const c=b.getCenter(new THREE.Vector3()).multiplyScalar(k);
  SC.gN.position.set(-c.x,1.35+lift-c.y,-0.75-c.z);
 }else{
  SC.gC.visible=true;SC.gN.visible=false;
  const top=M.st.slabY;
  SC.gC.position.set(0,CEIL+lift-top,-0.6);SC.gF.position.copy(SC.gC.position);
  SC.gC.scale.setScalar(1);
 }
}

/* ---------- контроллеры ---------- */
const ctr={left:null,right:null};let ctrReady=false;
const ray=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-1)]),new THREE.LineBasicMaterial({color:0xa98cff}));
ray.scale.z=3;
const dot=new THREE.Mesh(new THREE.SphereGeometry(0.006,12,8),new THREE.MeshBasicMaterial({color:0xffffff}));
function gripModel(col){const g=new THREE.Group();
 const m=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.022,0.11,16),new THREE.MeshStandardMaterial({color:col,roughness:.5}));m.rotation.x=Math.PI/2.6;g.add(m);return g}
function setupControllers(){
 if(ctrReady)return;ctrReady=true;
 for(let i=0;i<2;i++){
  const c=R.xr.getController(i),g=R.xr.getControllerGrip(i);
  SC.scene.add(c,g);
  c.addEventListener('connected',e=>{const h=e.data.handedness;c.userData.h=h;c.userData.src=e.data;g.userData.h=h;
   g.clear();g.add(gripModel(h==='left'?0x6a4cc4:0xcc5894));
   if(h==='left'){ctr.left={c,g};g.add(panel)}else{ctr.right={c,g};c.add(ray);SC.scene.add(dot)}});
  c.addEventListener('disconnected',()=>{if(c.userData.h==='left')ctr.left=null;else ctr.right=null});
  c.addEventListener('selectstart',()=>{if(c.userData.h!=='left')press(true)});
  c.addEventListener('selectend',()=>{if(c.userData.h!=='left')press(false)});
 }
}

/* ---------- меню на левой руке: тот же экран, что внизу страницы ---------- */
const CW=1280,CH_=900;
const cv=document.createElement('canvas');cv.width=CW;cv.height=CH_;const g2=cv.getContext('2d');
const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
const panel=new THREE.Mesh(new THREE.PlaneGeometry(0.30,0.30*CH_/CW),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide,depthTest:true}));
panel.position.set(0.02,0.11,-0.06);panel.rotation.set(-0.55,0.25,0.05);
let hot=null,regions=[],lastKey='';
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function rr(x,y,w,h,r){g2.beginPath();g2.moveTo(x+r,y);g2.arcTo(x+w,y,x+w,y+h,r);g2.arcTo(x+w,y+h,x,y+h,r);g2.arcTo(x,y+h,x,y,r);g2.arcTo(x,y,x+w,y,r);g2.closePath()}
function wrap(t,x,y,w,lh,max){const ws=t.split(' ');let l='',n=0;for(const wd of ws){const s=l?l+' '+wd:wd;if(g2.measureText(s).width>w&&l){g2.fillText(l,x,y+n*lh);n++;l=wd;if(n>=max-1&&g2.measureText(ws.slice(ws.indexOf(wd)).join(' ')).width>w){/* последняя строка с многоточием */}}else l=s}if(n<max)g2.fillText(l,x,y+n*lh)}
function liveRows(){
 /* строки параметров главы — берём прямо из панели страницы (подписи и значения) */
 const rows=[];document.querySelectorAll('#rail .f.live').forEach(f=>{
  const lab=f.querySelector('label'),out=f.querySelector('output'),inp=f.querySelector('input[type=range]'),sel=f.querySelector('select'),ck=f.querySelector('input[type=checkbox]');
  let v='',p=null;
  if(out)v=out.textContent;if(sel)v=sel.options[sel.selectedIndex].text;if(ck)v=ck.checked?'включено':'выключено';
  if(inp)p=(inp.value-inp.min)/(inp.max-inp.min);
  rows.push({l:lab?lab.textContent:'',v,p})});
 return rows}
function draw(){
 const {i,c,u}=TL.at(TL.t),acc=css('--acc')||'#6a4cc4',rose=css('--rose')||'#cc5894';
 const rows=liveRows(),hudT=SC.hudText();
 const key=[i,Math.round(TL.t*2000),TL.playing,hot&&hot.id,rows.map(r=>r.v).join('|'),hudT].join('~');
 if(key===lastKey)return;lastKey=key;
 regions=[];
 g2.clearRect(0,0,CW,CH_);
 rr(4,4,CW-8,CH_-8,36);g2.fillStyle='rgba(22,20,32,.94)';g2.fill();g2.lineWidth=3;g2.strokeStyle='rgba(169,140,255,.55)';g2.stroke();
 g2.fillStyle=acc;g2.font='600 30px "JetBrains Mono",monospace';g2.fillText(String(i+1).padStart(2,'0')+' / '+String(TL.CH.length).padStart(2,'0'),44,70);
 g2.fillStyle='#ebe8f5';g2.font='600 54px "Familjen Grotesk","Inter",sans-serif';g2.fillText(c.t,180,74);
 g2.fillStyle='#bdb8d0';g2.font='28px "Instrument Sans","Inter",sans-serif';wrap(c.d,44,124,CW-88,38,3);
 /* параметры главы */
 let y=250;
 g2.font='500 24px "Instrument Sans","Inter",sans-serif';
 if(rows.length){rows.slice(0,4).forEach(r=>{g2.fillStyle='#9995ad';g2.fillText(r.l,44,y);g2.fillStyle='#ebe8f5';g2.textAlign='right';g2.fillText(r.v,CW-44,y);g2.textAlign='left';
  if(r.p!=null){rr(44,y+12,CW-88,10,5);g2.fillStyle='#2f2c3f';g2.fill();rr(44,y+12,Math.max(10,(CW-88)*r.p),10,5);g2.fillStyle=acc;g2.fill()}y+=62})}
 else{g2.fillStyle='#9995ad';g2.fillText(c.v==='node'?'Узел крупно перед вами. Стик правой руки поворачивает и поднимает его.':'Потолок над головой в натуральную величину. Посмотрите вверх.',44,y)}
 g2.fillStyle='#7d7892';g2.font='22px "JetBrains Mono",monospace';wrap(hudT,44,528,CW-88,30,2);
 /* кнопки */
 const B=[['prev','‹ Глава'],['play',TL.playing?'❚❚ Пауза':'▶ Смотреть'],['next','Глава ›'],['exit','Выйти']];
 const bw=(CW-88-3*20)/4;B.forEach((b,k)=>{const x=44+k*(bw+20),yy=600,h=84;
  rr(x,yy,bw,h,18);g2.fillStyle=b[0]==='play'?acc:(hot&&hot.id===b[0]?'#3a3550':'#262434');g2.fill();
  if(hot&&hot.id===b[0]){g2.lineWidth=4;g2.strokeStyle='#fff';g2.stroke()}
  g2.fillStyle=b[0]==='play'?'#15111f':'#ebe8f5';g2.font='600 32px "Instrument Sans","Inter",sans-serif';g2.textAlign='center';g2.fillText(b[1],x+bw/2,yy+54);g2.textAlign='left';
  regions.push({id:b[0],x,y:yy,w:bw,h})});
 /* большой таймлайн */
 const tx=44,tw=CW-88,ty=720;
 TL.CH.forEach((ch,k)=>{const x=tx+ch.a*tw,w=(ch.b-ch.a)*tw;
  g2.fillStyle=k===i?'#ebe8f5':'#7d7892';g2.font=(k===i?'600 ':'500 ')+'22px "JetBrains Mono",monospace';g2.fillText(String(k+1),x+6,ty+2);
  g2.fillStyle='#3a3550';g2.fillRect(x,ty-22,2,74)});
 rr(tx,ty+22,tw,26,13);g2.fillStyle='#2f2c3f';g2.fill();
 const gr=g2.createLinearGradient(tx,0,tx+tw,0);gr.addColorStop(0,acc);gr.addColorStop(1,rose);
 rr(tx,ty+22,Math.max(26,tw*TL.t),26,13);g2.fillStyle=gr;g2.fill();
 const kx=tx+tw*TL.t;g2.beginPath();g2.arc(kx,ty+35,26,0,7);g2.fillStyle='#fbfafe';g2.fill();g2.lineWidth=6;g2.strokeStyle=acc;g2.stroke();
 if(hot&&hot.id==='tl'){g2.fillStyle='#fff';g2.font='600 24px "Instrument Sans","Inter",sans-serif';const hc=TL.at(hot.t).c;g2.fillText(hc.t,Math.min(CW-260,Math.max(44,tx+tw*hot.t-60)),ty+100)}
 else{g2.fillStyle='#7d7892';g2.font='22px "Instrument Sans","Inter",sans-serif';g2.fillText('Правая рука: луч и курок. Левый стик: таймлайн. Правый стик: поворот и высота. X / A: пауза.',44,ty+100)}
 regions.push({id:'tl',x:tx,y:ty-30,w:tw,h:130});
 tex.needsUpdate=true;
}

/* ---------- правая рука = мышь ---------- */
const rc=new THREE.Raycaster(),m4=new THREE.Matrix4();
let dragging=false;
function hit(){
 if(!ctr.right||!ctr.left){hot=null;return null}
 const c=ctr.right.c;m4.identity().extractRotation(c.matrixWorld);
 rc.ray.origin.setFromMatrixPosition(c.matrixWorld);rc.ray.direction.set(0,0,-1).applyMatrix4(m4);
 const h=rc.intersectObject(panel,false)[0];
 if(!h){dot.visible=false;ray.scale.z=3;return null}
 dot.visible=true;dot.position.copy(h.point);ray.scale.z=h.distance;
 const px=h.uv.x*CW,py=(1-h.uv.y)*CH_;
 const r=regions.find(r=>px>=r.x&&px<=r.x+r.w&&py>=r.y&&py<=r.y+r.h);
 if(!r)return{id:null};
 return r.id==='tl'?{id:'tl',t:Math.min(.9999,Math.max(0,(px-r.x)/r.w))}:{id:r.id};
}
function press(down){
 if(!down){dragging=false;return}
 const h=hot;if(!h||!h.id)return;
 if(h.id==='tl'){dragging=true;TL.stop();TL.go(h.t)}
 else if(h.id==='play')TL.playing?TL.stop():TL.play();
 else if(h.id==='next')TL.next();
 else if(h.id==='prev')TL.prev();
 else if(h.id==='exit'&&session)session.end();
}

/* ---------- стики и кнопки ---------- */
let lastNow=0,btnPrev={};
function sticks(now){
 const dt=lastNow?Math.min(.1,(now-lastNow)/1000):0;lastNow=now;
 if(!session)return;
 for(const src of session.inputSources){
  const gp=src.gamepad;if(!gp)continue;const h=src.handedness;
  const ax=gp.axes[2]||0,ay=gp.axes[3]||0;
  if(h==='left'&&Math.abs(ax)>.15){TL.stop();TL.go(TL.t+ax*dt*0.06)}
  if(h==='right'){if(Math.abs(ax)>.2)yaw-=ax*dt*1.2;if(Math.abs(ay)>.2)lift=Math.max(-2,Math.min(1.5,lift-ay*dt*0.8))}
  /* X на левой и A на правой — пауза/пуск */
  const b=gp.buttons[4]&&gp.buttons[4].pressed,k=h+'4';
  if(b&&!btnPrev[k])TL.playing?TL.stop():TL.play();btnPrev[k]=b;
 }
}

/* ---------- кадр XR ---------- */
(window.__frame=window.__frame||[]).push(now=>{
 if(!R.xr.isPresenting)return;
 sticks(now);place();
 if(mode==='immersive-vr'){
  const h=hit();hot=h&&h.id?h:null;
  if(dragging&&h&&h.id==='tl'){TL.go(h.t)}
  draw();
 }
});

/* ---------- iPhone: AR через Quick Look ---------- */
function bake(){
 /* модель текущего кадра в обычные меши: инстансы раскладываются, материалы упрощаются */
 const out=new THREE.Scene(),src=SC.view==='node'?SC.gN:SC.gC;src.updateMatrixWorld(true);
 const mi=new THREE.Matrix4(),mw=new THREE.Matrix4();
 src.traverse(o=>{
  if(!o.isMesh||!o.visible)return;
  const m0=Array.isArray(o.material)?o.material[0]:o.material;
  const mat=new THREE.MeshStandardMaterial({color:m0.color?m0.color.clone():new THREE.Color(0x8a7fb8),metalness:m0.metalness??.2,roughness:m0.roughness??.5,transparent:m0.opacity<1,opacity:m0.opacity??1,side:THREE.DoubleSide});
  /* лёгкая геометрия для телефона: шары и трубки с меньшим числом граней, индексы сохраняем */
  let base=o.geometry;const pr=base.parameters||{};
  if(base.type==='SphereGeometry')base=new THREE.SphereGeometry(pr.radius,8,6);
  else if(base.type==='CylinderGeometry')base=new THREE.CylinderGeometry(pr.radiusTop,pr.radiusBottom,pr.height,6,1,pr.openEnded);
  const n=o.isInstancedMesh?o.count:1;if(!n)return;
  const pos=base.attributes.position,nor=base.attributes.normal,vc=pos.count,idx=base.index;
  const P=new Float32Array(vc*n*3),N=nor?new Float32Array(vc*n*3):null,I=idx?new Uint32Array(idx.count*n):null;const v=new THREE.Vector3(),nm=new THREE.Matrix3();
  for(let k=0;k<n;k++){
   if(o.isInstancedMesh){o.getMatrixAt(k,mi);mw.multiplyMatrices(o.matrixWorld,mi)}else mw.copy(o.matrixWorld);
   nm.getNormalMatrix(mw);
   for(let j=0;j<vc;j++){v.fromBufferAttribute(pos,j).applyMatrix4(mw);P[(k*vc+j)*3]=v.x;P[(k*vc+j)*3+1]=v.y;P[(k*vc+j)*3+2]=v.z;
    if(N){v.fromBufferAttribute(nor,j).applyMatrix3(nm).normalize();N[(k*vc+j)*3]=v.x;N[(k*vc+j)*3+1]=v.y;N[(k*vc+j)*3+2]=v.z}}
   if(I)for(let j=0;j<idx.count;j++)I[k*idx.count+j]=idx.getX(j)+k*vc;
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(P,3));if(N)geo.setAttribute('normal',new THREE.BufferAttribute(N,3));if(I)geo.setIndex(new THREE.BufferAttribute(I,1));if(!N)geo.computeVertexNormals();
  out.add(new THREE.Mesh(geo,mat));
 });
 /* на пол: нижняя точка в ноль, центр в начало координат */
 const b=new THREE.Box3().setFromObject(out),c=b.getCenter(new THREE.Vector3());
 if(SC.view==='node')out.scale.setScalar(0.4/(b.getSize(new THREE.Vector3()).length()||1));
 out.children.forEach(m=>m.geometry.translate(-c.x,-b.min.y,-c.z));
 return out;
}
async function quickLook(){
 btnAR.textContent='Готовлю модель…';
 try{
  const sc=bake();const data=await new THREE_ADDONS.USDZExporter().parse(sc);
  const url=URL.createObjectURL(new Blob([data],{type:'model/vnd.usdz+zip'}));
  const a=document.createElement('a');a.rel='ar';a.href=url;a.download='potolok-1.usdz';a.appendChild(document.createElement('img'));document.body.appendChild(a);a.click();
  setTimeout(()=>{a.remove()},2000);
 }catch(e){alert('Не получилось собрать модель для AR: '+e.message)}
 btnAR.textContent='AR на iPhone';
}
window.XRP={bake,draw:()=>{lastKey='';draw();return cv}};
})();
