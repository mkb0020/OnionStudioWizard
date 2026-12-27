/* ONION STUDIO WIZARD - ORPHRAEL
   THE WHEELS-WITHIN-WHEELS BOSS, 100% CODE-ANIMATED FROM ONE PARTS SHEET. NEEDS A CANVAS, NOTHING ELSE, SO IT CAN BE COPIED INTO THE GAME REPO.
   SHEET: glitchRooms/Orphrael.png, FRAMES OF 1000 PX READ LEFT TO RIGHT (ANY NUMBER OF COLUMNS): 0 TOP SPIKE + EYE FRAME + BOTTOM SPIKE, 1 IRIS, 2 WING EYE,
     3 LEFT SHIELD, 4 RIGHT SHIELD (DRAWN LOCKED TOGETHER), 5 RING OUTSIDE, 6 RING INSIDE, 7 UPPER WING ARM, 8 FOREARM, 9 LONG / 10 MEDIUM / 11 SMALL FEATHER,
     12 LEG LIGHTNING, 13-16 THIGH, SHIN, CANNON, HOOF (RIGHT LEG IN PLACE, MIRRORED FOR THE LEFT). STRAY SPECKS ARE IGNORED AT LOAD.

     const O = Orphrael.create({ onWarn, onStrike(x, y), onSlam });   O.setArt(image);
     O.x, O.y = MIDDLE OF HIS EYE, O.k = SCALE (1 = 1000 PX TALL)      ALL POSITIONS ARE IN THE CANVAS SPACE THAT draw() IS CALLED IN
     O.step(dt, lookX, lookY);  O.draw(ctx);
     O.strike(x, y)   RINGS SNAP PARALLEL (THE WARNING, S.warn SECONDS), THEN THE BOLT HITS x, y       O.S.guard / O.S.peek = SHIELDS SHUT / OPEN A CRACK
     O.S = LIVE SETTINGS (SEE DEFAULTS), O.state = 'idle' | 'warn' | 'strike' | 'guard' | 'peek' */
(function (root) {
  'use strict';
  const DEFAULTS = { speed: 1, flap: .8, lag: .45, ring: 1, warn: .8, sway: 1, drift: 1, glow: .8, color: '#ffb066', guard: false, peek: false, align: false, joints: false };
  function create({ settings = {}, onWarn, onStrike, onSlam } = {}) {
const S=Object.assign({},DEFAULTS,settings),SHIELDS=[{n:'L',mx:-1,out:162,px:430,py:425},{n:'R',mx:1,out:152,px:572,py:425}],SEAM=[[501,302],[501,313],[520,331],[519,432],[501,448],[499,590]];
const I={},P={},TEX={},RAD=Math.PI/180,lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sin=Math.sin,cos=Math.cos;
let g=null,T=1.3,TW=1.3,TR=2.2,flare=0,bolt=0,guard=0,guardV=0,slam=0,sparks=[],glowUp=0,ready=false,draws=0,seed=1;
const C=[500,362],LEG=[-17,37];          // MIDDLE OF THE EYE, NUDGE THAT FITS THE LEGS UNDER THE RINGS
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};

/* ---------- drawing space: everything is in creature pixels, B places the creature on the canvas ---------- */
let B=[1,0,0,1,0,0];
const st=(a,b,c,d,e,f)=>g.setTransform(B[0]*a+B[2]*b,B[1]*a+B[3]*b,B[0]*c+B[2]*d,B[1]*c+B[3]*d,B[0]*e+B[2]*f+B[4],B[1]*e+B[3]*f+B[5]);
const put=(img,x,y)=>{g.drawImage(img,x,y);draws++};
const add=(a,f)=>{if(a<=.01)return;g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,a);f();g.globalAlpha=1;g.globalCompositeOperation='source-over'};

/* ---------- art ---------- */
function islands(d,F){   // SEPARATE DRAWINGS IN A FRAME, FOUND ON A COARSE GRID, BIGGEST FIRST. SPECKS (UNDER 6% OF THE BIGGEST) ARE DROPPED
  const q=4,n=F/q,on=new Uint8Array(n*n),out=[];for(let y=0;y<F;y++)for(let x=0;x<F;x++)if(d[(y*F+x)*4+3]>8)on[(y/q|0)*n+(x/q|0)]=1;
  for(let i=0;i<n*n;i++)if(on[i]===1){const s=[i];on[i]=2;let a=0,x0=n,y0=n,x1=0,y1=0;while(s.length){const p=s.pop(),x=p%n,y=p/n|0;a++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let v=-1;v<2;v++)for(let h=-1;h<2;h++){const X=x+h,Y=y+v,k=Y*n+X;if(X>=0&&Y>=0&&X<n&&Y<n&&on[k]===1){on[k]=2;s.push(k)}}}out.push({a,x:x0*q,y:y0*q,w:(x1-x0+1)*q,h:(y1-y0+1)*q})}
  out.sort((a,b)=>b.a-a.a);return out.filter(o=>o.a>=out[0].a*.06)}
function setArt(sheet){const F=1000,cols=Math.round(sheet.width/F),frame=i=>{const c=mk(F,F);c.getContext('2d',{willReadFrequently:true}).drawImage(sheet,i%cols*F,(i/cols|0)*F,F,F,0,0,F,F);return c};
  const crop=(name,c,b,pad=2)=>{const x=b.x-pad,y=b.y-pad,o=mk(b.w+pad*2,b.h+pad*2);o.getContext('2d').drawImage(c,-x,-y);I[name]=o;P[name]={x,y}},px=c=>c.getContext('2d').getImageData(0,0,F,F).data;
  const one=(name,i,pad)=>{const c=frame(i),b=islands(px(c),F)[0];if(!b)throw new Error('ORPHRAEL FRAME '+i+' ('+name+') IS EMPTY');crop(name,c,b,pad);return c};
  const f=frame(0),parts=islands(px(f),F).slice(0,3).sort((a,b)=>a.y-b.y);if(parts.length<3)throw new Error('ORPHRAEL FRAME 0 NEEDS A TOP SPIKE, AN EYE FRAME AND A BOTTOM SPIKE');['top','frame','bot'].forEach((n,i)=>crop(n,f,parts[i]));
  [['iris',1],['weye',2],['shieldL',3],['shieldR',4],['arm1',7],['arm2',8],['long',9],['med',10],['small',11]].forEach(a=>one(...a));
  for(const[n,i,x]of[['bandOut',5,0],['bandIn',6,1]])crop(n,frame(i),{x,y:453,w:999,h:95},0);
  // SHIELD CRACKS = THE NEAR-WHITE LINES ON THE DARK PLATE, LIFTED OFF SO THEY CAN FLASH
  for(const n of['L','R']){const s=I['shield'+n],c=mk(s.width,s.height),x=c.getContext('2d');x.drawImage(s,0,0);const d=x.getImageData(0,0,c.width,c.height),p=d.data;for(let i=0;i<p.length;i+=4){p[i+3]*=clamp((p[i+2]-165)/50,0,1);p[i]=p[i+1]=p[i+2]=255}x.putImageData(d,0,0);I['crack'+n]=c;P['crack'+n]=P['shield'+n]}
  // LEGS, AND THE LIGHTNING CUT INTO FOUR SO EACH PIECE RIDES ITS OWN BONE
  const L=[13,14,15,16].map((i,k)=>{const c=one('leg'+k,i,14),q=mk(F,F),x=q.getContext('2d');x.filter='blur(9px)';x.drawImage(c,0,0);return{a:px(c),b:x.getImageData(0,0,F,F).data}}),z=frame(12),zd=px(z);
  for(let k=0;k<4;k++){const b=I['leg'+k],o=mk(b.width,b.height),x=o.getContext('2d'),d=x.createImageData(o.width,o.height),{x:X,y:Y}=P['leg'+k];
    for(let y=0;y<o.height;y++)for(let h=0;h<o.width;h++){const i=((y+Y)*F+h+X)*4+3;if(!(zd[i]>0))continue;let own=L.findIndex(l=>l.a[i]>8);if(own<0){let m=0;L.forEach((l,j)=>{if(l.b[i]>m){m=l.b[i];own=j}})}if(own===k){const q=(y*o.width+h)*4;d.data[q]=d.data[q+1]=d.data[q+2]=255;d.data[q+3]=zd[i]}}
    x.putImageData(d,0,0);I['bolt'+k]=o;P['bolt'+k]=P['leg'+k]}
  bake();ready=true;for(const w of wings)w.step(.001)}

/* ================= wings ================= */
const SH=[527,497],E1=[475,423],E2=[465,404];
const UPPER=[SH,[502,474],[484,447],E1],FORE=[E2,[446,388],[422,376],[390,371],[344,373]];
// rows, back to front. u: root position (0 shoulder, 1 tip), a: angle (90 down, 180 out), cut: slices used for bending
const ROWS=[
 {tex:'long', n:5,u:[1,.68],  a:[196,162],s:[.82,.74],drop:3, cut:6,soft:1},
 {tex:'med',  n:9,u:[.68,.04],a:[160,106],s:[.92,.7], drop:10,cut:3,soft:.8},
 {tex:'small',n:9,u:[.96,.03],a:[184,108],s:[.66,.74],drop:15,cut:2,soft:.55},
 {tex:'small',n:10,u:[.93,.02],a:[178,106],s:[.48,.56],drop:2,cut:1,soft:.35}];
function along(L,t){const d=[];let n=0;for(let i=1;i<L.length;i++){d.push(Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]));n+=d[i-1]}let q=t*n;for(let i=0;i<d.length;i++){if(q<=d[i]||i==d.length-1){const k=q/d[i];return[lerp(L[i][0],L[i+1][0],k),lerp(L[i][1],L[i+1][1],k)]}q-=d[i]}}
class Wing{constructor(o){Object.assign(this,o);this.f=[];ROWS.forEach((r,ri)=>{for(let i=0;i<r.n;i++){const k=i/(r.n-1),u=lerp(r.u[0],r.u[1],k),fore=u>.4;
    this.f.push({r,fore,p:fore?along(FORE,(u-.4)/.6):along(UPPER,u/.4),base:lerp(r.a[0],r.a[1],k)*RAD,s:lerp(r.s[0],r.s[1],k),u,tint:(i+ri)%2,ang:null,vel:0,curl:0,seed:i*1.7+ri*2.3})}})}
  pose(){const p=TW*2.3+this.phase,f=S.flap;this.up=(sin(p)*22*f+this.rot-guard*this.fold+flare*9)*RAD;this.el=(sin(p-1.05)*16*f-2-guard*12)*RAD;this.down=clamp(-cos(p),-1,1)*Math.min(1,f)}
  bone(q,fore){let[x,y]=q;if(fore){const c=cos(this.el),s=sin(this.el),a=x-E2[0],b=y-E2[1];x=a*c-b*s+E1[0];y=a*s+b*c+E1[1]}
    const c=cos(this.up),s=sin(this.up);x-=SH[0];y-=SH[1];return[x*c-y*s,x*s+y*c]}
  step(dt){this.pose();const stiff=lerp(900,38,Math.pow(S.lag,.55));
    for(const f of this.f){const open=.1+.16*this.down+flare*.42-guard*.1,goal=f.base+(f.base-140*RAD)*open+this.up+(f.fore?this.el:0)+sin(T*1.9+f.seed)*.022+flare*sin(T*46+f.seed*3)*.035;
      if(f.ang===null)f.ang=goal;const k=stiff*lerp(1.5,.6,f.r.soft*f.u);f.vel+=((goal-f.ang)*k-f.vel*2*Math.sqrt(k)*.62)*dt;f.ang+=f.vel*dt;
      f.curl+=(clamp(-f.vel*.24*f.r.soft,-1.1,1.1)+.16*f.r.soft-f.curl)*Math.min(1,dt*14)}}
  draw(){const k=this.k,mx=this.mx,ox=this.ox,oy=this.oy,set=(a,b,c,d,e,f)=>st(k*mx*a,k*b,k*mx*c,k*d,ox+k*mx*e,oy+k*f);
    this.pose();let row=null;
    for(const f of this.f){if(f.r!==row){row=f.r;if(row===ROWS[2])this.skin(set)}
      const t=TEX[f.r.tex][f.tint],w=t.width,h=t.height,sc=f.s,n=f.r.cut,sh=h/n;let[x,y]=this.bone(f.p,f.fore),a=f.ang;
      const tuck=f.fore?w*sc*.42*Math.min(1,(f.u-.4)/.35):0;x+=cos(a)*f.r.drop+sin(a)*tuck;y+=sin(a)*f.r.drop-cos(a)*tuck;
      for(let j=0;j<n;j++){const c=cos(a),s=sin(a),hh=Math.min(sh+3.5,h-j*sh);set(s*sc,-c*sc,c*sc,s*sc,x,y);g.drawImage(t,0,j*sh,w,hh,-w/2,0,w,hh);draws++;x+=c*sh*sc;y+=s*sh*sc;a+=f.curl/n*(j+1)/n*1.6}}
    const a=this.up+this.el,e=this.bone(E1,false);
    set(cos(a),sin(a),-sin(a),cos(a),e[0],e[1]);put(I.arm2,P.arm2.x-E2[0],P.arm2.y-E2[1]);
    const r=a+15*RAD,ex=e[0]+cos(a)*-60-sin(a)*7,ey=e[1]+sin(a)*-60+cos(a)*7,z=.9;set(cos(r)*z,sin(r)*z,-sin(r)*z,cos(r)*z,ex,ey);put(I.weye,-I.weye.width/2,-I.weye.height/2);
    set(cos(this.up),sin(this.up),-sin(this.up),cos(this.up),0,0);put(I.arm1,P.arm1.x-SH[0],P.arm1.y-SH[1]);
    if(S.joints){set(1,0,0,1,0,0);dots([[0,0],e,this.bone(FORE[4],true)])}}
  skin(set){set(1,0,0,1,0,0);const L=[];for(let i=0;i<=6;i++)L.push([this.bone(along(UPPER,i/6),false),this.up+112*RAD]);for(let i=1;i<=8;i++)L.push([this.bone(along(FORE,i/8*.93),true),this.up+this.el+lerp(125,165,i/8)*RAD]);
    g.fillStyle='#8a6fbf';g.beginPath();L.forEach(([q])=>g.lineTo(q[0],q[1]));L.reverse().forEach(([q,a],i)=>{const d=lerp(10,34,Math.min(1,i/5));g.lineTo(q[0]+cos(a)*d,q[1]+sin(a)*d)});g.closePath();g.fill()}}
function dots(L){g.strokeStyle='#00ffff';g.lineWidth=2;g.beginPath();L.forEach(q=>g.lineTo(q[0],q[1]));g.stroke();g.fillStyle='#ff69b4';for(const q of L){g.beginPath();g.arc(q[0],q[1],5,0,7);g.fill()}}
const wings=[{x:314,y:302,k:.88,rot:24,phase:.55,fold:20},{x:270,y:408,k:.88,rot:-14,phase:-.6,fold:-6},{x:288,y:350,k:1.03,rot:3,phase:0,fold:8}].flatMap(o=>[new Wing({...o,mx:1}),new Wing({...o,mx:-1,phase:o.phase-.12})]);

/* ================= legs: hip, knee, hock, fetlock ================= */
const JOINT=[[606,505],[645,597],[561,651],[628,831]];
const legs=[1,-1].map(mx=>({mx,a:[0,0,0,0],v:[0,0,0,0]}));
let push=0;                              // sideways acceleration of the body, legs trail behind it
function stepLegs(dt){for(const L of legs){const ph=L.mx>0?0:.5,q=S.sway;let par=0;
    for(let i=0;i<4;i++){const goal=[4*sin(T*1.25+ph),7*sin(T*1.25+ph-.7)+3,-9*sin(T*1.25+ph-1.3)-2,12*sin(T*1.25+ph-2)][i]*q*RAD+push*L.mx*[.10,.05,.10,.12][i]*q-guard*[.1,-.28,.22,.1][i]+flare*[-.08,.16,-.12,.22][i];
      const k=[70,60,48,40][i];L.v[i]+=((goal-L.a[i])*k-L.v[i]*2*Math.sqrt(k)*.5)*dt;L.a[i]+=L.v[i]*dt}}}
function drawLeg(L){const X=L.mx>0?LEG[0]:1000-LEG[0];let x=JOINT[0][0],y=JOINT[0][1],a=0;const M=[];
  for(let i=0;i<4;i++){a+=L.a[i];M.push([a,x,y]);if(i<3){const dx=JOINT[i+1][0]-JOINT[i][0],dy=JOINT[i+1][1]-JOINT[i][1];x+=dx*cos(a)-dy*sin(a);y+=dx*sin(a)+dy*cos(a)}}
  const place=(i)=>{const[r,jx,jy]=M[i];st(L.mx*cos(r),sin(r),-L.mx*sin(r),cos(r),X+L.mx*jx,LEG[1]+jy)},off=(i,k)=>[P[k].x-JOINT[i][0],P[k].y-JOINT[i][1]];
  for(const i of[3,2,1,0]){place(i);put(TEX.leg[i],...off(i,'leg'+i))}
  for(const i of[3,2,1,0]){place(i);const fl=zap(i*1.3+L.mx);add(S.glow*fl,()=>put(TEX.boltGlow[i],...off(i,'bolt'+i)));g.globalAlpha=clamp(.3+fl*.6,0,1);put(I['bolt'+i],...off(i,'bolt'+i));g.globalAlpha=1}
  if(S.joints){st(L.mx,0,0,1,X,LEG[1]);dots(M.map(m=>[m[1],m[2]]))}}
// flickering current: slow breathing, quick stutters, and a surge on a strike
const zap=k=>{const n=sin(T*7.3+k*4)*sin(T*11.7+k*2.3)*sin(T*3.1+k);return clamp(.5+.2*sin(T*2-k*1.1)+(n>.35?.6:0)+bolt*(1+.4*sin(T*70+k*9)),0,2.2)};

/* ================= gyroscope ================= */
const ART={w:999,h:95},SEG=20,LEVELS=26,RR=141,CAM=4.6;
const RINGS=[{R:1,reps:4,axis:'z',rate:.55,scroll:.03},{R:.84,reps:3,axis:'x',rate:.83,scroll:-.04},{R:.68,reps:3,axis:'z',rate:1.21,scroll:.05}],TH=.03;
// Each ring keeps its own hinge angle. To line up, a ring spins on to its next half turn and springs into place, outer ring first.
const spin=RINGS.map(r=>({a:2.2*r.rate,v:r.rate,goal:null,lit:0}));
let atk=null,flat=0;                     // atk: the strike in progress, flat: 0 tumbling, 1 lined up
function stepRings(dt){const spy=S.guard&&S.peek,on=S.align||spy||!!atk,fast=S.ring*(1+flare*1.5);
  RINGS.forEach((r,i)=>{const q=spin[i],go=on&&(!atk||S.align||spy||atk.t>i*.1*S.warn);
    if(go){if(q.goal===null)q.goal=Math.ceil((q.a+.25)/Math.PI)*Math.PI;const k=(!atk?9:9/clamp(S.warn,.35,1))**2;q.v+=((q.goal-q.a)*k-q.v*2*Math.sqrt(k)*.72)*dt;
      const was=q.lit;q.lit=spy&&!S.align&&!atk?0:Math.abs(q.goal-q.a)<.12?Math.max(.45,was?was-dt*2.2:1.4):was}
    else{q.goal=null;q.v+=(r.rate*fast-q.v)*Math.min(1,dt*3.5);q.lit*=Math.exp(-dt*6);if(q.lit<.01)q.lit=0}
    q.a+=q.v*dt});
  flat+=((on?1:0)-flat)*Math.min(1,dt*(on?7:3))}
let outTex=[],inTex=[],runeTex=null,masks={};
const mul=(a,b)=>{const o=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++)o.push(a[r*3]*b[c]+a[r*3+1]*b[c+3]+a[r*3+2]*b[c+6]);return o};
const rot=(k,t)=>{const c=cos(t),s=sin(t);return k=='x'?[1,0,0,0,c,-s,0,s,c]:k=='y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1]};
const ap=(m,x,y,z)=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];
const LT=(v=>{const n=Math.hypot(...v);return v.map(e=>e/n)})([-.45,.65,.62]);
const proj=p=>{const s=RR*CAM/(CAM-p[2]);return[C[0]+p[0]*s,C[1]-p[1]*s,p[2]]};
const facing=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const light=n=>{const d=n[0]*LT[0]+n[1]*LT[1]+n[2]*LT[2],h=Math.max(0,d*.55+n[2]*.45);return clamp(.56+.3*d+.42*h**8,0,1)};
function band(list,m,ring){const N=ring.reps*SEG,R=ring.R,half=Math.PI*R/ring.reps*ART.h/ART.w,q=R-TH,uw=ART.w/SEG,off=((TR*ring.scroll*ART.w)%ART.w+ART.w)%ART.w,E=[];
  for(let i=0;i<=N;i++){const a=(i/N*2-1)*Math.PI,s=sin(a),c=cos(a);E.push({n:ap(m,s,0,c),ot:proj(ap(m,s*R,half,c*R)),ob:proj(ap(m,s*R,-half,c*R)),it:proj(ap(m,s*q,half,c*q)),ib:proj(ap(m,s*q,-half,c*q))})}
  const up=ap(m,0,1,0),lu=light(up),ld=light(up.map(e=>-e));
  for(let i=0;i<N;i++){const A=E[i],D=E[i+1],n=[0,1,2].map(k=>(A.n[k]+D.n[k])/2),u=(off+i*uw)%ART.w,z=(A.ot[2]+D.ot[2]+A.ob[2]+D.ob[2])/4;
    if(facing(A.ot,D.ot,A.ob)>0){const k=Math.round(light(n)*(LEVELS-1));list.push([z,()=>{slice(outTex[k],u,uw,A.ot,D.ot,A.ob,D.ob);add(S.glow*(.3+.3*sin(i/N*12.566-TR*2.4)+bolt*.7),()=>slice(runeTex,u,uw,A.ot,D.ot,A.ob,D.ob,1))}])}
    if(facing(D.it,A.it,D.ib)>0){const k=Math.round(light(n.map(e=>-e))*.86*(LEVELS-1));list.push([z-.001,()=>slice(inTex[k],u,uw,A.it,D.it,A.ib,D.ib)])}
    if(facing(A.it,D.it,A.ot)>0)list.push([z,()=>rim(A.it,D.it,D.ot,A.ot,lu)]);
    if(facing(A.ob,D.ob,A.ib)>0)list.push([z,()=>rim(A.ob,D.ob,D.ib,A.ib,ld)])}}
function slice(t,u,uw,tl,tr,bl,br,flat){const ax=(tr[0]-tl[0]+br[0]-bl[0])/2/uw,ay=(tr[1]-tl[1]+br[1]-bl[1])/2/uw,bx=(bl[0]-tl[0]+br[0]-tr[0])/2/ART.h,by=(bl[1]-tl[1]+br[1]-tr[1])/2/ART.h,o=flat?0:Math.min(uw*.5,.9/(Math.hypot(ax,ay)||1e-6));
  st(ax,ay,bx,by,(tl[0]+tr[0]+bl[0]+br[0])/4,(tl[1]+tr[1]+bl[1]+br[1])/4);g.drawImage(t,u/2,0,uw/2,ART.h/2,-uw/2,-ART.h/2,uw+o,ART.h);draws++}
function edgeGlow(m,R,lit){const h=Math.PI*R.R/R.reps*ART.h/ART.w*(ap(m,0,1,0)[2]>0?1:-1),r=R.R-TH/2;add(lit*S.glow,()=>{st(1,0,0,1,0,0);for(const[w,c,a]of[[17,S.color,.22],[9,S.color,.5],[2.4,'#fff',.95]]){g.globalAlpha=clamp(lit*S.glow*a,0,1);g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(let i=0;i<72;i++){const t=i/72*Math.PI*2,p=proj(ap(m,sin(t)*r,h,cos(t)*r));g.lineTo(p[0],p[1])}g.closePath();g.stroke()}})}
function rim(a,b,c,d,l){const k=.32+.75*l;st(1,0,0,1,0,0);g.fillStyle=g.strokeStyle=`rgb(${Math.min(255,240*k+14)|0},${Math.min(255,200*k)|0},${Math.min(255,150*k+16)|0})`;g.lineWidth=.8;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.lineTo(d[0],d[1]);g.closePath();g.fill();g.stroke();draws++;}
function pins(list,m,ax,r0,r1){for(const s of[-1,1]){const Q=r=>proj(ax=='x'?ap(m,r*s,0,0):ap(m,0,0,r*s)),a=Q(r0),b=Q(r1);list.push([(a[2]+b[2])/2,()=>{st(1,0,0,1,0,0);for(const[c,w]of[['#4a2f45',5],['#cf9f7c',3.6],['#fbe3bd',1.3]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}}])}}

/* ================= eye ================= */
const look={x:0,y:0},shot={x:0,y:0};let blink=0,nextBlink=3;
function eye(){const open=1-.93*Math.max(0,sin(Math.PI*clamp(blink,0,1))),r=120+bolt*70+glowUp*45;
  st(1,0,0,1,C[0],C[1]);add(.55+bolt*.5+glowUp*.4,()=>{const q=g.createRadialGradient(0,0,0,0,0,r);q.addColorStop(0,'#c98bff');q.addColorStop(.35,'rgba(131,12,222,.6)');q.addColorStop(1,'rgba(55,2,90,0)');g.fillStyle=q;g.fillRect(-r,-r,r*2,r*2)});
  st(1,0,0,open,C[0],C[1]);put(I.frame,P.frame.x-C[0],P.frame.y-C[1]);
  st(1,0,0,open,C[0]+look.x*27,C[1]+look.y*7);put(I.iris,P.iris.x-C[0],P.iris.y-C[1]);add(bolt+glowUp*.6,()=>put(I.iris,P.iris.x-C[0],P.iris.y-C[1]))}

/* ================= textures ================= */
function bake(){
  for(const n of['long','med','small'])TEX[n]=[0,.14].map(d=>{const i=I[n],c=mk(i.width,i.height),x=c.getContext('2d');x.drawImage(i,0,0);x.globalCompositeOperation='source-atop';const q=x.createLinearGradient(0,0,0,i.height);q.addColorStop(0,'rgba(55,20,120,.3)');q.addColorStop(.6,'rgba(55,20,120,0)');x.fillStyle=q;x.fillRect(0,0,c.width,c.height);if(d){x.fillStyle=`rgba(45,10,110,${d})`;x.fillRect(0,0,c.width,c.height)}return c});
  // legs get a thin violet edge light so they stay visible on dark rooms
  TEX.leg=[0,1,2,3].map(n=>{const i=I['leg'+n],e=mk(i.width,i.height),x=e.getContext('2d');x.drawImage(i,0,0);x.globalCompositeOperation='source-in';x.fillStyle='#8a5cd6';x.fillRect(0,0,e.width,e.height);x.globalCompositeOperation='destination-out';x.filter='blur(1.5px)';x.drawImage(i,-2.5,2);const c=mk(i.width,i.height),y=c.getContext('2d');y.drawImage(i,0,0);y.globalAlpha=.75;y.drawImage(e,0,0);return c});
  const strip=i=>{const c=mk(ART.w,48),x=c.getContext('2d');for(const k of[0,1])x.drawImage(i,k*ART.w/2,0,ART.w/2,ART.h/2);return c};   // half size, two copies
  const lit=(s,l)=>{const c=mk(s.width,s.height),x=c.getContext('2d');x.drawImage(s,0,0);x.globalCompositeOperation='source-atop';if(l<.7)x.fillStyle=`rgba(23,0,50,${(.7-l)/.7*.82})`;else{x.globalCompositeOperation='soft-light';x.fillStyle=`rgba(255,244,214,${(l-.7)/.3*.75})`}x.fillRect(0,0,c.width,c.height);return c};
  const o=strip(I.bandOut),n=strip(I.bandIn);for(let i=0;i<LEVELS;i++){outTex[i]=lit(o,i/(LEVELS-1));inTex[i]=lit(n,i/(LEVELS-1))}
  const m=mk(o.width,o.height),x=m.getContext('2d');x.drawImage(o,0,0);const d=x.getImageData(0,0,m.width,m.height),p=d.data;for(let i=0;i<p.length;i+=4){const y=(i/4/m.width)|0;p[i+3]=y>10&&y<37?clamp((p[i]-150)/60,0,1)*255:0;p[i]=p[i+1]=p[i+2]=255}x.putImageData(d,0,0);masks.rune=m;tint()}
function halo(src,b){const c=mk(src.width,src.height),x=c.getContext('2d');x.filter=`blur(${b}px)`;x.drawImage(src,0,0);x.drawImage(src,0,0);x.drawImage(src,0,0);x.filter='none';x.globalCompositeOperation='source-in';x.fillStyle=S.color;x.fillRect(0,0,c.width,c.height);return c}
function tint(){if(!masks.rune)return;runeTex=halo(masks.rune,1.2);TEX.boltGlow=[0,1,2,3].map(i=>halo(I['bolt'+i],4.5));TEX.crackL=halo(I.crackL,4);TEX.crackR=halo(I.crackR,4)}

/* ================= placing, drawing, time ================= */
const O={S,x:0,y:0,k:1},body={x:0,lean:0,bob:0};
function place(m){const k=O.k,c=cos(body.lean)*k,s=sin(body.lean)*k,cx=O.x+body.x*k,cy=O.y+body.bob*k,e=cx-c*C[0]+s*C[1],f=cy-s*C[0]-c*C[1];   // CREATURE PX -> CALLER'S SPACE -> CANVAS PX
  return[m.a*c+m.c*s,m.b*c+m.d*s,-m.a*s+m.c*c,-m.b*s+m.d*c,m.a*e+m.c*f+m.e,m.b*e+m.d*f+m.f]}
O.draw=ctx=>{if(!ready)return;g=ctx;draws=0;g.save();const base=g.getTransform();B=place(base);
  const sl=guard*160,away=1-guard;                                              // how far the shields slide in
  for(const w of wings){const x=w.x+sl*.74-push*5*w.mx;w.ox=w.mx>0?x:1000-x;w.oy=w.y;w.draw()}
  for(const L of legs)drawLeg(L);
  st(1,0,0,1,0,sin(T*1.6)*3-flare*10);put(I.top,P.top.x,P.top.y);st(1,0,0,1,0,-sin(T*1.6)*3+flare*10);put(I.bot,P.bot.x,P.bot.y);
  const list=[],glows=[];let m=mul(mul(rot('x',(.38+look.y*.12)*(1-flat)+look.y*.22*flat),rot('y',(.45+look.x*.35)*(1-flat)+look.x*.22*flat)),rot('x',Math.PI/2));
  RINGS.forEach((r,i)=>{m=mul(m,rot(r.axis,spin[i].a));band(list,m,r);if(spin[i].lit)glows.push([m,r,spin[i].lit]);const n=RINGS[i+1];if(n)pins(list,m,n.axis,n.R-.01,r.R-TH)});
  list.push([0,eye]);list.sort((a,b)=>a[0]-b[0]);for(const e of list)e[1]();for(const q of glows)edgeGlow(...q);
  const jolt=slam*sin(slam*22)*5;
  for(const q of SHIELDS){const f=q.mx,a=f*(sin(T*1.4+(f>0?0:.4))*1.6+flare*9)*RAD*away,X=f*q.out*away-push*9*away,Y=-16*away+sin(T*1.4-.5)*3*away+jolt;
    const at=()=>st(cos(a),sin(a),-sin(a),cos(a),X+q.px,Y+q.py);at();const i='shield'+q.n,k='crack'+q.n;put(I[i],P[i].x-q.px,P[i].y-q.py);
    add(S.glow*(zap(f+6)*.5+slam*1.4),()=>put(TEX[k],P[k].x-q.px,P[k].y-q.py));if(slam>.2)add(slam,()=>put(I[k],P[k].x-q.px,P[k].y-q.py))}
  // light along the join, and sparks when they hit
  const seal=clamp((guard-.985)/.015,0,1),sg=seal*(.28+.12*sin(T*3)+slam*1.2);
  add(sg,()=>{st(1,0,0,1,0,jolt);g.lineJoin='round';for(const[w,c,a]of[[20,S.color,.2],[8,S.color,.5],[2.2,'#fff',.9]]){g.globalAlpha=clamp(sg*a*1.3,0,1);g.strokeStyle=c;g.lineWidth=w;g.beginPath();SEAM.forEach(p=>g.lineTo(p[0],p[1]));g.stroke()}});
  if(sparks.length)add(1,()=>{st(1,0,0,1,0,0);g.strokeStyle=S.color;g.lineWidth=2.6;for(const p of sparks){g.globalAlpha=clamp(p.l*2,0,1);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);g.stroke()}});
  if(bolt>.12)zapLine(base);g.restore()};
O.eye=()=>({x:O.x+(body.x+look.x*27)*O.k,y:O.y+(body.bob+look.y*7)*O.k});
function zapLine(m){const k=O.k,e=O.eye(),x0=e.x,y0=e.y,x1=shot.x,y1=shot.y,L=Math.hypot(x1-x0,y1-y0)||1,nx=-(y1-y0)/L,ny=(x1-x0)/L;let s=seed+Math.floor(T*28);const rnd=()=>{s=(s*16807+11)%2147483647;return s/2147483647-.5};
  g.setTransform(m);g.globalCompositeOperation='lighter';g.lineJoin='round';
  for(let b=0;b<3;b++){const pts=[[x0,y0]],n=9;for(let i=1;i<n;i++){const t=i/n,o=rnd()*L*.17*sin(t*Math.PI)*(b?1.7:1);pts.push([lerp(x0,x1,t)+nx*o,lerp(y0,y1,t)+ny*o])}if(!b)pts.push([x1,y1]);else pts.length=5+b;
    for(const[w,c,a]of[[22,S.color,.16],[9,S.color,.45],[3,'#fff',1]]){g.globalAlpha=Math.min(1,bolt*1.5)*a*(b?.6:1);g.strokeStyle=c;g.lineWidth=w*k*(b?.55:1);g.beginPath();pts.forEach(p=>g.lineTo(p[0],p[1]));g.stroke()}}
  const r=90*k,q=g.createRadialGradient(x1,y1,0,x1,y1,r);q.addColorStop(0,'#fff');q.addColorStop(.25,S.color);q.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=Math.min(1,bolt);g.fillStyle=q;g.fillRect(x1-r,y1-r,r*2,r*2);g.globalAlpha=1;g.globalCompositeOperation='source-over'}
// closing speeds up until the shields hit, opening eases back
function stepGuard(dt){const to=S.guard?(S.peek?.8:1):0;slam*=Math.exp(-dt*4.2);
  if(guard<to){guardV+=11*dt;guard+=guardV*dt;if(guard>=to){guard=to;if(to==1&&guardV>.6){slam=1;if(onSlam)onSlam();for(let i=0;i<34;i++){const k=Math.random()*(SEAM.length-1),j=k|0,a=SEAM[j],b=SEAM[j+1],t=k-j,h=(Math.random()<.5?-1:1)*(120+Math.random()*420);sparks.push({x:lerp(a[0],b[0],t),y:lerp(a[1],b[1],t),vx:h,vy:-260+Math.random()*420,l:.35+Math.random()*.45})}for(const L of legs)L.v[1]-=1.6;for(const L of legs)L.v[3]+=2.4}guardV=0}}
  else{guardV=0;guard+=(to-guard)*Math.min(1,dt*7);if(Math.abs(guard-to)<.001)guard=to}
  sparks=sparks.filter(p=>{p.vy+=700*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;return(p.l-=dt)>0})}
O.step=(d,lookX,lookY)=>{if(!(d>0))return;const n=Math.max(1,Math.ceil(d/.0084)),dt=d/n;for(let i=0;i<n;i++){T+=dt;TW+=dt*S.speed;TR+=dt*S.ring*(1+bolt*5+flare*1.5);stepRings(dt);
    if(atk){const was=atk.t;atk.t+=dt;if(was<S.warn&&atk.t>=S.warn){bolt=1.25;flare=Math.max(flare,.75);seed=(seed*31+7)%99991;if(onStrike)onStrike(shot.x,shot.y)}if(atk.t>S.warn+.55)atk=null}
    const charge=atk&&atk.t<S.warn?atk.t/S.warn:0;glowUp=charge*charge;
    flare*=Math.exp(-dt*1.7);bolt*=Math.exp(-dt*3.6);stepGuard(dt);
    body.x=(sin(T*.55)*46+sin(T*.31)*22)*S.drift;const v=(cos(T*.55)*.55*46+cos(T*.31)*.31*22)*S.drift;push=v/32;body.lean=v*.0016;body.bob=sin(TW*2.3-.6)*9*S.flap;
    for(const w of wings)w.step(dt);stepLegs(dt);
    let tx=sin(T*.7)*.7,ty=sin(T*.43)*.5;const ax=atk?atk.x:lookX,ay=atk?atk.y:lookY;if(Number.isFinite(ax)&&Number.isFinite(ay)){const dx=ax-(O.x+body.x*O.k),dy=ay-O.y,l=Math.hypot(dx,dy)||1,s=Math.min(1,l/(160*O.k));tx=dx/l*s;ty=dy/l*s}
    look.x+=(tx-look.x)*Math.min(1,dt*7);look.y+=(ty-look.y)*Math.min(1,dt*7);
    if(atk)blink=0;else if(blink>0){blink+=dt*4.5;if(blink>1)blink=0}else if(T>nextBlink){blink=.01;nextBlink=T+2.5+3*Math.abs(sin(T*9))}}}
O.strike=(x,y)=>{if(atk&&atk.t<S.warn)return false;shot.x=x;shot.y=y;atk={t:0,x,y};S.guard=S.peek=false;if(onWarn)onWarn();return true};
O.flare=()=>{flare=1};O.setColor=c=>{S.color=c;tint()};O.setArt=setArt;
Object.defineProperties(O,{ready:{get:()=>ready},draws:{get:()=>draws},guard:{get:()=>guard},slam:{get:()=>slam},bolt:{get:()=>bolt},spin:{get:()=>spin},state:{get:()=>atk?(atk.t<S.warn?'warn':'strike'):S.guard?(S.peek?'peek':'guard'):'idle'}});
return O;
  }
  root.Orphrael = { create, DEFAULTS };
})(typeof window !== 'undefined' ? window : globalThis);
