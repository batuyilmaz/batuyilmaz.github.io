(()=>{
'use strict';
const $=s=>document.querySelector(s),html=document.documentElement;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let reduce=motion.matches, effect='aurora', curtain,ink,weather,ctx,W,H,stamp=-100;
const menu=$('#skyOptions'), toggle=$('#skyToggle'), quiet=$('#stillView');
function sync(){
 html.dataset.fx=effect;
 curtain.hidden=effect==='original';
 weather.hidden=curtain.hidden;
 $('#houseDoor').hidden=curtain.hidden;
 menu.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===effect)));
 if(!curtain.hidden)render(performance.now());
}
function closeMenu(){
 menu.hidden=true;
 toggle.setAttribute('aria-expanded','false');
}
toggle.onclick=()=>{
 if(html.classList.contains('justSky')){setQuiet(false);return}
 menu.hidden=!menu.hidden;
 toggle.setAttribute('aria-expanded',String(!menu.hidden));
};
function setQuiet(on){
 html.classList.toggle('justSky',on);
 toggle.textContent=on?'Geri dön':'Gökyüzü';
 closeMenu();
 toggle.focus({preventScroll:true});
}
quiet.onclick=()=>setQuiet(true);
menu.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
 effect=b.dataset.view;
 sync();
 closeMenu();
 toggle.focus({preventScroll:true});
});
document.addEventListener('click',e=>{if(!e.target.closest('#skyTools'))closeMenu()});
document.addEventListener('focusin',e=>{if(!e.target.closest('#skyTools'))closeMenu()});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||$('dialog[open]'))return;
 if(!menu.hidden){closeMenu();toggle.focus({preventScroll:true})}
 else if(html.classList.contains('justSky'))setQuiet(false);
});
addEventListener('btylmz:theme',sync);
function node(name,id,p=document.body){const el=document.createElement(name);el.id=id;p.append(el);return el}
function init(){
 curtain=node('canvas','veil');ink=curtain.getContext('2d');weather=node('canvas','drift');ctx=weather.getContext('2d');
 const door=node('button','houseDoor');door.style.display='none';door.setAttribute('aria-label','Kulübeye gir');
 window.placeHut=(x,y)=>{door.style.display="";door.style.left=x*100+'%';door.style.top=y*100+'%'};
 const box=node('dialog','inside');box.setAttribute('aria-label','Kulübenin içi');
 const room=node('canvas','room',box);room.width=180;room.height=94;
 const msg=node('p','letter',box),flip=node('button','flip',box),leave=node('button','leave',box);
 const notes=['ışığı açık bıraktım. belki yolun düşer diye.','dışarıdan bakınca ben de küçük bir ışığım.','pencerenin öbür tarafında az önce sen vardın.'];
 let n=0;msg.textContent=notes[0];flip.textContent='Bir not daha';leave.textContent='Dışarı çık';
 flip.onclick=()=>msg.textContent=notes[++n%notes.length];leave.onclick=()=>box.close();
 door.onclick=()=>{box.showModal();cabin(0)};box.onclick=e=>{if(e.target===box)box.close()};
 function cabin(t){
 const c=room.getContext('2d'),p=(x,y,w,h,a)=>{c.fillStyle=a;c.fillRect(Math.floor(x),Math.floor(y),w,h)};
 p(0,0,180,94,'#23182a');
 for(let i=0;i<10;i++){p(0,i*8,180,7,i%2?'#462637':'#392334');for(let j=0;j<8;j++)p((i*17+j*39)%180,i*8+j%6,8,1,'#592e39')}
 p(0,78,180,16,'#160f1c');for(let i=0;i<4;i++)p(0,80+i*4,180,1,'#492b2c');
 p(12,8,64,54,'#190f21');p(15,11,58,47,'#775043');c.drawImage(curtain,0,0,W,H*.8,17,13,54,43);
 p(17,13,54,43,effect==='dusk'?'#ba627e99':'#11255599');
 for(let i=0;i<32;i++)p(18+i*23%52,14+i*7%32,1,1,'#dddffd');
 for(let i=0;i<54;i++){let h=6+3*Math.sin(i*.19)+2*Math.cos(i*.31);p(i+17,56-h,1,h+1,'#172037')}
 p(42,12,3,45,'#271525');p(16,32,56,2,'#291528');p(9,58,70,3,'#a1593a');
 p(108,0,54,79,'#241b28');for(let y=0;y<13;y++)for(let x=0;x<4;x++)p(109+x*13+(y%2)*3,y*6,11,5,(x+y)%2?'#49303a':'#3c2733');
 p(100,35,70,5,'#1e1222');p(100,35,70,1,'#b25e35');p(113,46,44,33,'#180f1b');p(110,78,51,3,'#b35221');
 for(let i=0;i<32;i++){let a=Math.abs(i-16)/16,h=(1-a)*19+6+5*Math.sin(i*1.3+t*.008);p(119+i,76-h,1,h,'#fc5820');p(119+i,76-h*.64,1,h*.64,'#ffac30');p(119+i,76-h*.32,1,h*.32,'#fff1a4')}
 for(let i=0;i<9;i++)p(124+i*7%24,69-(i*19+t/90)%27,1,1,'#ffd584');
 const gl=c.createRadialGradient(135,67,2,135,67,62);gl.addColorStop(0,'#ff9d2688');gl.addColorStop(1,'#ff611000');c.fillStyle=gl;c.fillRect(65,0,115,94);
 p(8,68,83,5,'#251628');p(8,68,83,1,'#c5713e');p(14,73,5,21,'#241322');p(80,73,5,21,'#251628');
 p(27,63,24,5,'#904033');p(25,60,23,3,'#e0a454');p(59,60,8,8,'#c57447');p(67,62,3,4,'#9f4931');p(67,63,2,2,'#442834');
 for(let i=0;i<12;i++)p(63+Math.sin(i*.55-t*.003),58-i,1,2,'#ffe4be65');
 }
 let last=-1000;function fire(t){if(box.open&&t-last>110){last=t;cabin(t)}if(box.open&&!reduce&&!html.classList.contains("lite"))requestAnimationFrame(fire)}
 door.addEventListener('click',()=>fire(performance.now()));
 const resize=()=>{W=curtain.width=weather.width=Math.ceil(innerWidth/2);H=curtain.height=weather.height=Math.ceil(innerHeight/2);sync()};
 addEventListener('resize',resize);resize();
 function loop(t){if(t-stamp>70&&!document.hidden&&effect!=='original'){stamp=t;render(t)}schedule()}
 motion.addEventListener?.('change',e=>{reduce=e.matches;sync();schedule()});
 let request=0;
 function schedule(){
  cancelAnimationFrame(request);
  if(!reduce&&!html.classList.contains('lite')&&!document.hidden&&effect!=='original')request=requestAnimationFrame(loop);
 }
 document.addEventListener('visibilitychange',schedule);
 new MutationObserver(schedule).observe(html,{attributes:true,attributeFilter:['class','data-fx']});
 schedule();
}
function render(ms){
 if(!W)return;
 let t=reduce?7:ms*.001,day=html.dataset.theme==='light',dusk=effect==='dusk',snow=effect==='snow';
 ink.clearRect(0,0,W,H);ctx.clearRect(0,0,W,H);
 let bg=ink.createLinearGradient(0,0,0,H*.92);
 const palette=dusk?(day?['#9897df66','#f8abb68a','#ffd283e6']:['#43278052','#be487a64','#ff895ac9']):snow?(day?['#9bb2c744','#bfd6df66','#cedfe8bb']:['#12253d70','#39476275','#93b3dbc2']):(day?['#84c2f830','#eeedff40','#ffd0a877']:['#0e274233','#1026534a','#66509580']);
 palette.forEach((v,i)=>bg.addColorStop([0,.57,1][i],v));ink.fillStyle=bg;ink.fillRect(0,0,W,H);
 if(dusk){
  let x=W*.81,y=H*.745;
  const halo=ink.createRadialGradient(x,y,0,x,y,H*.36);halo.addColorStop(0,'#ffe699c9');halo.addColorStop(.42,'#ff925f76');halo.addColorStop(1,'#ff734000');ink.fillStyle=halo;ink.fillRect(0,0,W,H);
  for(let j=0;j<64;j++){let p=(j*71.74+t*(j%3+1)*.6)%(W+85)-64;ink.fillStyle=j%2?'#ffce8d50':'#ffbcb339';ink.fillRect(Math.floor(p),Math.floor(H*(.57+(j*37%25)/100)),6+j%19,1+j%2)}
  for(let i=0;i<5;i++){let a=Math.round(W*(.07+((t*.012+.06)% .65))+i*7),b=Math.round(H*.63+Math.abs(2-i)*3+Math.sin(i+t));ink.fillStyle=day?'#372639':'#281b33';ink.fillRect(a,b,2,1);ink.fillRect(a-2,b+Math.sign(Math.sin(t*3+i)),2,1);ink.fillRect(a+2,b+Math.sign(Math.sin(t*3+i)),2,1)}
 }else if(!snow){
  for(let j=0;j<3;j++)for(let x=0;x<W;x+=2){
   let u=x/W,fade=Math.sin(u*Math.PI),h=H*(.23+.12*Math.sin(6*u+t*.15+j*.43)+.046*Math.cos(14*u-t*.18+j)+j*.053),len=H*(.13+.14*fade+.02*Math.sin(x*5));
   let ray=ink.createLinearGradient(0,h-len,0,h+12);let col=day?['#f8fcff','#ffd8ec','#b6eef9'][j]:['#5de8d8','#52e5b7','#9988ff'][j];
   ray.addColorStop(0,col+'00');ray.addColorStop(.8,col+'90');ray.addColorStop(.94,col+'ce');ray.addColorStop(1,col+'00');
   ink.globalAlpha=(.18+.39*fade)*(.79+.15*Math.sin(.31*x+t)+.05*Math.cos(x*9));ink.fillStyle=ray;ink.fillRect(x,Math.floor(h-len),2,Math.ceil(len+12))
  }ink.globalAlpha=1
 }
 let count=snow?Math.floor(W*.68):Math.floor(W*.13);
 for(let i=0;i<count;i++){
  let f=(i*97%61)/61,xx=(i*153.77+W+Math.sin(i+t*.45)*8+(snow?t*3:0))%W,yy=snow?(i*73+t*(4+f*12))%H:H*(.76+.18*f)+Math.sin(i+t*.67)*5;
  if(!snow&&xx>W*.32&&xx<W*.68)continue;
  ctx.fillStyle=snow?(day?'#ffffff':'#e6f4ff'):(day?'#fff7bc':'#ffcf7a');ctx.globalAlpha=snow?.26+f*.63:.5+.45*Math.sin(t*1.6+i*18);let a=snow&&f>.8?2:1;
  ctx.fillRect(Math.floor(xx),Math.floor(yy),a,a);if(!snow){ctx.globalAlpha*=.16;ctx.fillRect(Math.floor(xx)-1,Math.floor(yy)-1,3,3)}
 }ctx.globalAlpha=1;
}

init();
})();
