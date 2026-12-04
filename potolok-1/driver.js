/* Таймлайн-презентация потолка: один большой ползунок ведёт рассказ по главам.
   Каждое положение ползунка однозначно задаёт параметры модели, вид и камеру, поэтому назад листается так же, как вперёд. */
(function(){
const SC=window.SC,P=SC.P,DEF=SC.DEF;
const $=id=>document.getElementById(id);
const lerp=(a,b,u)=>a+(b-a)*u, ease=u=>u<0?0:u>1?1:u*u*(3-2*u), seg=(u,a,b)=>ease((u-a)/(b-a));
const clone=o=>JSON.parse(JSON.stringify(o));
const BASE={Lx:DEF.Lx,Ly:DEF.Ly,cell:DEF.cell,pattern:DEF.pattern,amp:DEF.amp,fx:DEF.fx,tw:DEF.tw,ph:DEF.ph,fOn:DEF.fOn,fGain:DEF.fGain,
 colorMode:DEF.colorMode,panelMode:DEF.panelMode,hDens:DEF.hDens,hL:DEF.hL,vDens:DEF.vDens,hang:true,crys:true,extK:1};
const FLAT={amp:0,tw:0,extK:0,fOn:false,hang:false,crys:false};
const PAT=['hex','square','rhomb','tri','hex'];
const CH=[
 {t:'Задача',v:'overview',w:7,orb:1.1,k:[],d:'Подвесной потолок 4 × 3 м из шестиугольных панелей. Форму задают параметры: меняем число, и модель пересчитывается вместе с узлами, подвесами и спецификацией.',
  s:u=>({})},
 {t:'Габариты',v:'overview',w:7,orb:.4,k:['Lx','Ly'],d:'Задаём размер помещения: длину и ширину. Сетка сама заполняет новый контур.',
  s:u=>({...FLAT,Lx:lerp(1.6,DEF.Lx,seg(u,0,.85)),Ly:lerp(1.4,DEF.Ly,seg(u,.1,.95))})},
 {t:'Сетка',v:'overview',w:10,orb:.5,k:['cell','pattern'],d:'Шаг ячейки задаёт ритм и число деталей. Тот же алгоритм строит квадраты, ромбы и треугольники; для потолка выбран шестиугольник.',
  s:u=>({...FLAT,cell:Math.round(lerp(300,DEF.cell,seg(u,0,.3))/5)*5,pattern:u<.3?'hex':PAT[Math.min(4,Math.floor((u-.3)/.7*5))]})},
 {t:'Форма',v:'overview',w:10,orb:.7,k:['amp','fx','tw','ph'],d:'Поверхность получает волны, точки максимума и минимума и лёгкое скручивание. Цвет показывает высоту: от плиты перекрытия до нижней точки.',
  s:u=>({...FLAT,colorMode:'z',amp:lerp(0,DEF.amp,seg(u,0,.4)),extK:seg(u,.15,.55),tw:lerp(0,DEF.tw,seg(u,.4,.7)),ph:1.4*Math.sin(Math.PI*seg(u,.55,1)),fx:lerp(DEF.fx,1.8,Math.sin(Math.PI*seg(u,.55,1)))})},
 {t:'Силовые поля',v:'fields',w:10,orb:.5,k:['fOn','fGain'],d:'Точка и кривая-аттрактор тянут, поворачивают и масштабируют панели. Цвет показывает силу влияния поля.',
  s:u=>({hang:false,crys:false,colorMode:'field',fOn:true,fGain:lerp(0,1.6,seg(u,0,.6))-lerp(0,.6,seg(u,.6,1))})},
 {t:'Вариант: Вороной',v:'overview',w:7,orb:.5,k:['pattern','vDens'],d:'Сетка Вороного сгущается у аттракторов. Система не привязана к одной геометрии: тот же проект можно собрать на другой раскладке.',
  s:u=>({hang:false,crys:false,pattern:'voronoi',vDens:lerp(0,.85,seg(u,0,.8))})},
 {t:'Планарность',v:'overview',w:8,orb:.5,k:['colorMode','panelMode'],d:'Каждая панель проверяется на плоскость: в допуске она режется из листа без изгиба. Карта непланарности подсвечивает проблемные ячейки.',
  s:u=>({hang:false,crys:false,colorMode:'plan',panelMode:u<.5?'facet':'flat'})},
 {t:'Подвесы и кристаллы',v:'overview',w:8,orb:.7,k:['hDens','hL'],d:'В нижних точках поверхности появляются подвесы с кристаллами. Длина каждого считается по формуле от глубины.',
  s:u=>({hDens:lerp(.02,DEF.hDens,seg(u,0,.6)),hL:lerp(.2,DEF.hL,seg(u,.2,.9))})},
 {t:'Фрагмент',v:'fragment',w:7,orb:.6,k:[],d:'Фрагмент крупно: панели, стержни и шаровые узлы в реальном масштабе.',s:u=>({})},
 {t:'Узел крепления',v:'node',w:9,orb:.9,k:[],xr:u=>lerp(0,1,seg(u,.05,.6))-lerp(0,.3,seg(u,.7,1)),d:'Узел разбирается на детали. Каждая позиция пронумерована, развёртка показывает, как он собирается.',s:u=>({})},
 {t:'Инженерия',v:'eng',w:12,k:[],scroll:1,d:'Расчёт по текущим параметрам: допуски, нагрузка, номенклатура панелей, спецификация и порядок монтажа.',s:u=>({})},
 {t:'Итог',v:'overview',w:7,orb:2.2,k:[],d:'Одна модель от формы до спецификации. Любой параметр можно изменить, и весь проект пересчитается.',s:u=>({})}
];
const TOT=CH.reduce((a,c)=>a+c.w,0);let acc=0;CH.forEach(c=>{c.a=acc/TOT;acc+=c.w;c.b=acc/TOT});
function at(t){t=Math.min(.99999,Math.max(0,t));const i=CH.findIndex(c=>t<c.b);const c=CH[i];return{i,c,u:(t-c.a)/(c.b-c.a)}}

/* разметка шкалы */
const ticks=$('tlTicks');
CH.forEach((c,i)=>{const el=document.createElement('button');el.type='button';el.className='tick';el.style.left=(c.a*100)+'%';el.style.width=((c.b-c.a)*100)+'%';
 el.innerHTML=`<i>${i+1}</i><span>${c.t}</span>`;el.onclick=()=>{stop();go(c.a+0.0001)};ticks.appendChild(el)});

let curView=null,curCh=-1,camBase=null,lastSig='';
function apply(t){
 const {i,c,u}=at(t);
 const st={...BASE,...c.s(u)};
 /* параметры модели */
 ['Lx','Ly','cell','pattern','amp','fx','tw','ph','fOn','fGain','colorMode','panelMode','hDens','hL','vDens'].forEach(k=>P[k]=st[k]);
 P.show.hang=st.hang;P.show.crys=st.crys;
 P.ext=clone(DEF.ext).map(e=>({...e,h:e.h*st.extK}));
 const sig=JSON.stringify([st,c.v]);
 const viewChanged=c.v!==curView;
 if(sig!==lastSig||viewChanged){lastSig=sig;SC.update();if(viewChanged){curView=c.v;SC.setView(c.v,true)}SC.syncUI()}
 if(c.xr)SC.setXr(c.xr(u));
 /* камера: облёт вокруг цели внутри главы */
 if(i!==curCh||viewChanged){curCh=i;if(c.v!=='eng'){SC.frame(c.v);camBase={tg:SC.orbit.target.clone(),off:SC.cam.position.clone().sub(SC.orbit.target)}}else camBase=null;
  highlight(c);
  $('tlNum').textContent=String(i+1).padStart(2,'0')+' / '+String(CH.length).padStart(2,'0');$('tlTitle').textContent=c.t;$('tlText').textContent=c.d;
  document.querySelectorAll('.tick').forEach((el,j)=>el.classList.toggle('on',j===i));}
 if(camBase&&c.orb&&!SC.renderer.xr.isPresenting){const a=c.orb*(u-.5),o=camBase.off.clone().applyAxisAngle(new SC.THREE.Vector3(0,1,0),a);SC.cam.position.copy(camBase.tg).add(o);SC.orbit.target.copy(camBase.tg);SC.orbit.update()}
 if(c.scroll){const e=$('eng');e.scrollTop=seg(u,.05,.95)*(e.scrollHeight-e.clientHeight)}
 $('tl').value=Math.round(t*10000);
 $('tlFill').style.width=(t*100)+'%';$('tlKnob').style.left=(t*100)+'%';
}
function highlight(c){
 document.querySelectorAll('#rail .f.live').forEach(e=>e.classList.remove('live'));
 let first=null;
 c.k.forEach(k=>{const el=$('c_'+k);if(el){const f=el.closest('.f');f.classList.add('live');const d=el.closest('details');if(d)d.open=true;first=first||f}});
 if(first){const r=$('rail');r.scrollTo({top:first.offsetTop-r.clientHeight/3,behavior:'smooth'})}
}

/* управление: ползунок, колесо, кнопка, клавиши */
let T=0,want=0,playing=false,last=0,raf=0;
const DUR=110000; /* полный показ, мс */
function go(t){want=Math.min(1,Math.max(0,t));kick()}
function kick(){if(window.SC.renderer.xr.isPresenting)return;if(!raf)raf=requestAnimationFrame(tick)}
function tick(now){raf=0;
 if(playing){const dt=last?now-last:16;last=now;want=Math.min(1,want+dt/DUR);if(want>=1)stop()}
 T+= (want-T)*(playing?1:.35); if(Math.abs(want-T)<1e-4)T=want;
 apply(T);
 if(playing||T!==want)kick();
}
function play(){if(want>=.999){T=want=0}playing=true;last=0;$('tlPlay').textContent='❚❚ Пауза';$('tlPlay').setAttribute('aria-pressed','true');kick()}
function stop(){playing=false;$('tlPlay').textContent='▶ Смотреть';$('tlPlay').setAttribute('aria-pressed','false')}
$('tl').addEventListener('input',e=>{stop();go(+e.target.value/10000)});
$('tlPlay').onclick=()=>playing?stop():play();
$('tlBar').addEventListener('wheel',e=>{e.preventDefault();stop();go(want+(e.deltaY+e.deltaX)/6000)},{passive:false});
addEventListener('keydown',e=>{if(e.target.matches('input:not(#tl),select,textarea'))return;
 const {i}=at(want);
 if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();stop();go(CH[Math.min(CH.length-1,i+1)].a+1e-4)}
 else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();stop();go(CH[Math.max(0,i-1)].a+1e-4)}
 else if(e.key===' '){e.preventDefault();playing?stop():play()}
 else if(e.key==='Home'){stop();go(0)}else if(e.key==='End'){stop();go(.9999)}});
apply(0);
(window.__frame=window.__frame||[]).push(now=>{if(SC.renderer.xr.isPresenting)tick(now)});
window.TL={CH,at,go,play,stop,get t(){return want},get playing(){return playing},next(){const {i}=at(want);stop();go(CH[Math.min(CH.length-1,i+1)].a+1e-4)},prev(){const {i}=at(want);stop();go(CH[Math.max(0,i-1)].a+1e-4)}};
})();
