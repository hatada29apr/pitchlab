// 可動域の測り方を示す人体ワイヤーフレーム。関節の角度から姿勢を計算して canvas に描く（画像ファイルは使わない）。
// 図の向き・角度は 検証/romfig.test.mjs が確かめる。文章と出典は romguide.js。
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),nrm=a=>mul(a,1/(len(a)||1));
const crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>add(mul(a,1-t),b,t),rad=d=>d*Math.PI/180;
const R=[1,0,0],H=[0,1,0],F=[0,0,1],neg=a=>mul(a,-1);
/* 輪を並べて面を張る */
function loft(rings,o={}){const n=o.n||14,Q=[],pts=rings.map(g=>Array.from({length:n},(_,i)=>{const t=i/n*2*Math.PI;return add(add(g.c,g.u,Math.cos(t)*g.a),g.v,Math.sin(t)*g.b);}));
  for(let j=0;j<pts.length-1;j++)for(let i=0;i<n;i++){const k=(i+1)%n;Q.push({p:[pts[j][i],pts[j][k],pts[j+1][k],pts[j+1][i]],in:mix(rings[j].c,rings[j+1].c,.5),k:o.k||'body'});}
  [[0,1],[pts.length-1,pts.length-2]].forEach(([e,i])=>Q.push({p:pts[e],in:rings[i].c,k:o.k||'body',cap:1}));return Q;}
/* 骨 a→b。prof=[位置, 前後の半径, 横の半径, 前へのずれ]、front=前の向き */
function limb(a,b,prof,front,k,n){const d=nrm(sub(b,a)),f=nrm(sub(front,mul(d,dot(front,d)))),s=crs(d,f);return loft(prof.map(([t,fr,sr,of=0])=>({c:add(mix(a,b,t),f,of),u:f,v:s,a:fr,b:sr})),{k,n});}
const ball=(c,r,k)=>loft([-.92,-.6,-.2,.2,.6,.92].map(t=>({c:add(c,H,t*r),u:R,v:F,a:r*Math.sqrt(1-t*t),b:r*Math.sqrt(1-t*t)})),{k,n:12});
function hand(w,d,p,t,k){const Q=limb(w,add(w,d,9.5),[[0,1.6,2.6],[.35,1.6,3.9],[1,1.3,4.1]],p,k,10);
  [[3.1,7.5],[1.05,8.6],[-1,8],[-3,6.2]].forEach(([o,l])=>{const s=add(add(w,d,9),t,o);Q.push(...limb(s,add(s,d,l),[[0,.95,.95],[.6,.85,.85],[1,.55,.55]],p,k,6));});
  const s=add(add(w,d,2.5),t,3),e=nrm(add(d,t,.75));Q.push(...limb(s,add(s,e,6.5),[[0,1.3,1.3],[.6,1.1,1.1],[1,.6,.6]],p,k,6));return Q;}
const UA=[[-.06,3.5,3.8],[.06,5.8,5.6],[.25,5.6,5.2],[.6,4.7,4.4],[1,4,4]],FA=[[0,4,4],[.22,4.5,4.6],[.6,3.7,3.7],[1,2.2,2.9]],TH=[[-.04,8,8],[.12,9,8.8],[.45,8,7.8],[.8,6.3,6.2],[1,5.8,5.8]],SH=[[0,5.6,5.6],[.12,5.4,5.3],[.32,6,5.7,-1],[.65,4.4,4.2,-.5],[.92,3.3,3.2],[1,3.6,3.3]];
const arm=(s,e,w,d,p,t,k)=>{const f=nrm(sub(w,e)),fr=Math.abs(dot(nrm(sub(e,s)),f))>.95?F:f;return[...limb(s,e,UA,fr,k),...ball(e,4.1,k),...limb(e,w,FA,p,k),...hand(w,d,p,t,k)];};
/* 足。d=すねの向き（足首側へ）、t=つま先の向き */
function foot(an,d,t,k){const up=neg(d),s=crs(t,up),g=(x,y,a,b)=>({c:add(add(an,t,x),up,y),u:s,v:up,a,b});return loft([g(-6.2,-4.6,1.8,2),g(-5,-4,3,3.7),g(-1,-2.6,3.4,5),g(4,-3.6,3.8,4.2),g(10,-5,4.6,2.8),g(15,-5.9,4.7,1.9),g(18.5,-6.6,3.2,1.2)],{k,n:12});}
const leg=(h,kn,an,tf,toe,k)=>{const d=nrm(sub(an,kn));return[...limb(h,kn,TH,tf,k),...ball(kn,5.9,k),...limb(kn,an,SH,toe,k),...foot(an,d,toe,k)];};
function trunk(o=[0,0,0]){const g=(h,a,b,f=0)=>({c:add(o,[0,h,f]),u:R,v:F,a,b});
  return[...loft([g(-10,7,7),g(-6,14.5,10.5,-1),g(0,17,11.5,-1),g(7,16,10.5),g(14,13.8,9.3),g(20,13.2,9),g(27,14.4,10),g(34,16,11),g(41,17.3,11.3),g(47,17.6,10),g(51.5,14,7.5),g(54.5,8,6)],{n:22}),
  ...loft([g(53,6.2,6),g(58,5.5,5.7),g(63,5.6,6,.5)],{n:14}),
  ...loft([g(60,3.6,4,3.4),g(62,5.4,6.8,2.4),g(65.5,6.7,8.6,1.4),g(70,7.5,9.4,.7),g(74.5,7.6,9.5,.2),g(79,6.6,8.2,0),g(82,4,5,0),g(83,1.4,1.8,0)],{n:16}),
  ...loft([g(66.3,1.7,1.6,10),g(67.6,1.5,2,10.4),g(71.5,.7,.9,9.8)],{n:6}),...[-1,1].flatMap(s=>limb(add(o,[s*7.4,67.5,-.4]),add(o,[s*7.9,73,-.8]),[[0,1.1,.7],[.5,1.9,.9],[1,1.2,.7]],F,'body',8))];}
const restArm=(o,s)=>arm(add(o,[s*18,48,0]),add(o,[s*23,20,-2]),add(o,[s*24,-4,3]),nrm([0,-1,.12]),[-s,0,0],F,'body');
function phone(c,l,w,n,L=15,W=7,T=1.1){const P=[];for(const a of[-1,1])for(const b of[-1,1])for(const e of[-1,1])P.push(add(add(add(c,l,a*L/2),w,b*W/2),n,e*T/2));
  return[[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]].map(q=>({p:q.map(i=>P[i]),in:c,k:'phone'}));}
const plane=(o,u,v,nu,nv,s)=>({o,u,v,nu,nv,s});
function ik(h,a,l1,l2,front){let D=sub(a,h),d=len(D),z=Math.max(1,d/(l1+l2-.3));l1*=z;l2*=z;const m=(l1*l1-l2*l2+d*d)/(2*d),q=Math.sqrt(Math.max(0,l1*l1-m*m)),u=nrm(D),f=nrm(sub(front,mul(u,dot(front,u))));return add(add(h,u,m),f,q);}
const lying=v=>[-v[1],v[2],v[0]],upright=v=>[v[2],v[1],v[0]];

/* 各場面。a=角度（度）、o=選択（外旋/内旋など） */
export const SC={
  sh:{title:'肩の外旋・内旋（外転90°）',opts:['外旋','内旋'],map:lying,min:0,max:[75,45],c:[-46,12,26],zoom:2.75,
    views:[['ななめ',32,28],['真横',0,3],['真上',0,89]],
    build(a,o){const g=rad(o?-a:a),S=[18,48,0],E=[47,48,0],d=[0,Math.sin(g),Math.cos(g)],p=[0,-Math.cos(g),Math.sin(g)],W=add(E,d,25),n=o?neg(p):p,z=[-9,0,0];
      return{q:[...trunk(),...restArm([0,0,0],-1),...arm(S,E,W,d,p,neg(R),'limb'),...leg([9,-2,0],[10,-44,0],[11,-85,-3],F,F,'body'),...leg([-9,-2,0],[-10,-44,0],[-11,-85,-3],F,F,'body'),...limb([34,42,-7.6],[34,54,-7.6],[[0,3.6,3.6],[1,3.6,3.6]],F,'prop',10)],
      floor:plane([-45,-98,-11.5],R,H,11,20,10),hold:[[[14.5,46.5,9],6.2]],arc:{c:E,z:F,d,r:36},lab:[[add(E,F,50),'0°（床に垂直）','ang'],[add(E,nrm(add(F,d)),44),`${SC.sh.opts[o]} ${a}°`,'ang'],[[13.5,46,10],'肩の前を押さえる','brand',o?[-78,-62]:[70,-72]],[add(E,R,4),'肘の先端','ink',[40,52]]]};},},
  hip:{title:'股関節の内旋・外旋',opts:['内旋','外旋'],map:lying,min:0,max:[35,35],c:[6,14,4],zoom:2.4,
    views:[['ななめ',-22,56],['真上',0,89]],
    build(a,o){const g=rad(o?-a:a),h=[9,-2,0],K=add(h,F,42),d=[Math.sin(g),-Math.cos(g),0],A=add(K,d,40);
      return{q:[...trunk(),...restArm([0,0,0],-1),...restArm([0,0,0],1),...leg(h,K,A,H,F,'limb'),...leg([-9,-2,0],[-10,-44,0],[-11,-85,-3],F,F,'body')],
      floor:plane([-45,-98,-11.5],R,H,9,20,10),hold:[[[12,7,8],5.5],[[-12,7,8],5.5]],arc:{c:K,z:neg(H),d,r:32},lab:[[add(K,H,-52),'0°','ang'],[add(K,nrm(add(neg(H),d)),46),`${SC.hip.opts[o]} ${a}°`,'ang'],[[12,7,10.5],'骨盤を固定','brand',[-62,-84]]]};},},
  sit:{title:'股関節の内旋（座って・スマホ）',opts:null,map:upright,min:0,max:[35],c:[14,17,0],zoom:1.95,
    views:[['ななめ',-62,14],['正面',-90,3],['真横',0,5]],
    build(a){const g=rad(a),h=[9,0,0],K=add(h,F,42),d=[Math.sin(g),-Math.cos(g),0],A=add(K,d,40),m=[-Math.cos(g),-Math.sin(g),0];
      return{q:[...trunk(),...restArm([0,0,0],-1),...restArm([0,0,0],1),...leg(h,K,A,H,F,'limb'),...leg([-9,0,0],[-9,0,42],[-9,-40,42],H,F,'body'),...phone(add(add(K,d,20),m,5.6),d,F,m)],
      floor:plane([-40,-9.5,-22],R,F,8,5.4,10),hold:[],arc:{c:K,z:neg(H),d,r:33},lab:[[add(K,H,-51),'0°（真下）','ang'],[add(add(K,d,20),R,5),`内旋 ${a}°`,'ang',[-62,-8]],[add(add(K,d,20),m,6.2),'スマホ','ink',[104,30]]]};},},
  ank:{title:'足首の背屈（体重をかけて）',opts:null,map:upright,min:12,max:[35],c:[14,82,0],zoom:1.62,
    views:[['足元を拡大',10,8,{c:[6,25,0],zoom:4.3}],['全身',0,3],['全身ななめ',28,12]],
    build(a){const g=rad(a),b=rad(25),A=[9,8,0],u=[0,Math.cos(g),Math.sin(g)],K=add(A,u,41),h=add(K,[0,Math.cos(b),-Math.sin(b)],42),o=[0,h[1]+2,h[2]],hl=[-9,h[1],h[2]],Al=[-9,8,27],Kl=ik(hl,Al,42,41,F),bk=[0,Math.sin(g),-Math.cos(g)],T=add(add(A,u,1.5),bk,3.8);
      const L=(h,k,an,tf,kk)=>[...limb(h,k,TH,tf,kk),...ball(k,5.9,kk),...limb(k,an,SH,F,kk),...foot(an,neg(H),F,kk)];
      return{q:[...trunk(o),...restArm(o,-1),...restArm(o,1),...L(h,K,A,F,'limb'),...L(hl,Kl,Al,F,'body'),...phone(add(T,bk,7.5),bk,u,R)],
      floor:plane([-30,0,-30],R,F,6,9,10),wall:plane([-30,0,54],R,H,6,14,10),hold:[[[9,3,-5],3.6]],arc:{c:A,z:H,d:u,r:30},lab:[[add(A,H,38),'0°（床に垂直）','ang',[-66,-14]],[add(A,nrm(add(H,u)),30),`背屈 ${a}°`,'ang',[14,-24]],[[9,3,-6],'踵を浮かせない','brand',[-70,26]],[add(T,bk,11),'スマホ（短い辺を当てる）','ink',[-30,-46]]]};},},
  hadd:{title:'肩の水平内転',opts:null,map:lying,min:0,max:[30],c:[-46,18,6],zoom:2.5,
    views:[['足元から',-90,14],['ななめ',-50,34],['真上',0,89]],
    build(a){const g=rad(a),S=[18,48,0],u=[-Math.sin(g),0,Math.cos(g)],n=[-Math.cos(g),0,-Math.sin(g)],E=add(S,u,29),W=add(E,n,25);
      return{q:[...trunk(),...restArm([0,0,0],-1),...arm(S,E,W,n,neg(u),H,'limb'),...leg([9,-2,0],[10,-44,0],[11,-85,-3],F,F,'body'),...leg([-9,-2,0],[-10,-44,0],[-11,-85,-3],F,F,'body'),...phone(add(add(S,u,15),n,6),u,H,n)],
      floor:plane([-45,-98,-11.5],R,H,9,20,10),hold:[[[16.5,37,-4],6]],arc:{c:S,z:F,d:u,r:38},lab:[[add(S,F,52),'0°（床に垂直）','ang'],[add(S,nrm(add(F,u)),46),`水平内転 ${a}°`,'ang',[54,-6]],[[16.5,37,-4],'肩甲骨の外側の縁を押さえる','brand',[-10,62]],[add(add(S,u,12),n,6.6),'スマホ','ink',[86,34]]]};}},
  flex:{title:'肩の屈曲',opts:null,map:upright,min:0,max:[160],c:[6,46,0],zoom:1.45,
    views:[['真横',0,3],['ななめ',-35,12]],
    build(a){const g=rad(a),S=[19,48,0],u=[0,-Math.cos(g),Math.sin(g)],t=[0,Math.sin(g),Math.cos(g)],E=add(S,u,29),W=add(E,u,25);
      return{q:[...trunk(),...restArm([0,0,0],-1),...limb(S,E,UA,t,'limb'),...ball(E,4.1,'limb'),...limb(E,W,FA,neg(R),'limb'),...hand(W,u,neg(R),t,'limb'),...leg([9,0,0],[9,0,42],[9,-40,42],H,F,'body'),...leg([-9,0,0],[-9,0,42],[-9,-40,42],H,F,'body')],
      floor:plane([-40,-9.5,-22],R,F,8,5.4,10),hold:[],arc:{c:S,z:neg(H),d:u,r:40},lab:[[add(S,H,-44),'0°（真下）','ang',[-62,10]],[add(S,[0,Math.cos(rad(a/2))*-1,Math.sin(rad(a/2))],40),`屈曲 ${a}°`,'ang',[58,8]]]};}},
  elb:{title:'肘の伸展',opts:['伸びきらない（＋）','反りすぎる（−）'],map:upright,min:0,max:[20,10],c:[42,46,14],zoom:2.75,
    views:[['真横',0,3],['ななめ',35,22]],
    build(a,o){const g=rad(o?-a:a),S=[18,48,0],E=add(S,F,29),d=[0,Math.sin(g),Math.cos(g)],p=[0,Math.cos(g),-Math.sin(g)],W=add(E,d,25);
      return{q:[...trunk(),...restArm([0,0,0],-1),...limb(S,E,UA,H,'limb'),...ball(E,4.1,'limb'),...limb(E,W,FA,p,'limb'),...hand(W,d,p,R,'limb'),...leg([9,0,0],[9,0,42],[9,-40,42],H,F,'body'),...leg([-9,0,0],[-9,0,42],[-9,-40,42],H,F,'body')],
      hold:[],arc:{c:E,z:F,d,r:36},lab:[[add(E,F,46),'0°（上腕の延長線）','ang',[-10,o?-46:46]],[add(E,nrm(add(F,d)),36),`${o?'−':'＋'}${a}°`,'ang',[34,o?46:-46]],[add(S,R,5.6),'肩の先端','ink',[-20,-58]],[add(E,R,4),'肘の外側','ink',[-26,58]],[add(W,R,3),'手首の親指側','ink',[-14,-66]]]};}},
  thor:{title:'胸椎の回旋',opts:['右へ','左へ'],map:upright,min:0,max:[40,40],c:[10,34,0],zoom:2.05,
    views:[['ななめ',-68,30],['真上',-90,89],['正面',-90,5]],
    build(a,o){const T=rad(o?-a:a),tw=(p,k)=>{const g=T*k;return[p[0]*Math.cos(g)+p[2]*Math.sin(g),p[1],-p[0]*Math.sin(g)+p[2]*Math.cos(g)];},wr=(qs,f)=>qs.map(q=>({...q,p:q.p.map(v=>tw(v,f(v))),in:tw(q.in,f(q.in))})),lv=v=>Math.max(0,Math.min(1,(v[1]-7)/34)),one=()=>1;
      const cr=s=>{const S=[s*18,48,0],E=[s*20,27,13],W=[-s*1,39,17];return arm(S,E,W,nrm(sub(W,E)),[0,0,-1],[0,1,0],'body');},L=tw(R,1);
      return{q:[...wr(trunk(),lv),...wr([...cr(1),...cr(-1),...limb([-46,46,14.5],[46,46,14.5],[[0,1.4,1.4],[1,1.4,1.4]],F,'limb',8)],one),...leg([9,0,0],[13,0,42],[13,-40,42],H,F,'body'),...leg([-9,0,0],[-13,0,42],[-13,-40,42],H,F,'body'),...ball([0,0,40],7,'prop')],
      floor:plane([-40,-9.5,-22],R,F,8,5.4,10),hold:[],arc:{c:[0,58,0],z:o?neg(R):R,d:o?neg(L):L,r:44},lab:[[[o?-54:54,58,0],'0°（骨盤の線）','ang'],[add([0,58,0],nrm(add(o?neg(R):R,o?neg(L):L)),44),`${o?'左':'右'}へ ${a}°`,'ang',[o?40:-40,-34]],[[0,2,46],'膝にはさむ','ink',[o?-70:70,40]]]};}},
  shs:{title:'肩の外旋・内旋（セルフ）',opts:['外旋','内旋'],map:upright,min:0,max:[75,45],c:[6,44,14],zoom:1.9,
    views:[['ななめ',-52,12],['真横',0,3]],
    build(a,o){const g=rad(o?-a:a),S=[18,48,0],E=[47,48,0],d=[0,Math.sin(g),Math.cos(g)],p=[0,-Math.cos(g),Math.sin(g)],W=add(E,d,25);
      return{q:[...trunk(),...restArm([0,0,0],-1),...arm(S,E,W,d,p,neg(R),'limb'),...leg([9,-2,0],[9,-44,0],[9,-84,-2],F,F,'body'),...leg([-9,-2,0],[-9,-44,0],[-9,-84,-2],F,F,'body'),...phone(add(add(W,d,8),p,2.4),d,R,p)],
      wall:plane([-40,-92,-12.5],R,H,6,18,10),hold:[],arc:{c:E,z:F,d,r:34},lab:[[add(E,F,48),'0°（床と平行）','ang'],[add(E,nrm(add(F,d)),42),`${SC.shs.opts[o]} ${a}°`,'ang',[-20,o?26:-20]],[add(add(W,d,9),p,3),'スマホ','ink',[-58,o?-40:34]]]};}}
};

const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim(),rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function draw(id){const s=SC[id],t=s.st,cv=s.cv,W=cv.clientWidth,Hh=cv.clientHeight,dp=Math.min(3,devicePixelRatio||1);if(!W)return;cv.width=W*dp;cv.height=Hh*dp;const x=cv.getContext('2d');x.scale(dp,dp);x.lineJoin='round';
  const m=s.build(t.a,t.o),v=s.views[t.v]?.[3]||{},c0=v.c||s.c,zm=(v.zoom||s.zoom)*W/350,cy=Math.cos(rad(t.yaw)),sy=Math.sin(rad(t.yaw)),cp=Math.cos(rad(t.pit)),sp=Math.sin(rad(t.pit));
  const pj=b=>{const w=s.map(b),X=w[0]-c0[0],Y=w[1]-c0[1],Z=w[2]-c0[2],x1=X*cy+Z*sy,z1=-X*sy+Z*cy,y2=Y*cp-z1*sp,z2=Y*sp+z1*cp,k=620/(620-z2)*zm;return[W/2+x1*k,Hh/2-y2*k,z2];};
  const C={ink:css('--ink'),ang:css('--wf-ang'),brand:css('--brand'),brandTx:css('--brandTx'),grid:css('--grid'),stage:css('--wf-stage'),bodyL:css('--wf-bodyL'),limbL:css('--wf-limbL')},base={body:rgb(css('--wf-body')),limb:rgb(css('--wf-limb')),phone:rgb(css('--wf-phone')),hold:rgb(css('--brand')),prop:rgb(css('--wf-prop'))};
  for(const g of [m.floor,m.wall]){if(!g)continue;x.strokeStyle=C.grid;x.lineWidth=1;x.beginPath();const ln=(a,b)=>{const p=pj(a),q=pj(b);x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);};
    for(let i=0;i<=g.nu;i++)ln(add(g.o,g.u,i*g.s),add(add(g.o,g.u,i*g.s),g.v,g.nv*g.s));for(let j=0;j<=Math.floor(g.nv);j++)ln(add(g.o,g.v,j*g.s),add(add(g.o,g.v,j*g.s),g.u,g.nu*g.s));x.stroke();}
  const qs=[];for(const q of m.q){const n=q.p.length,mid=mul(q.p.reduce((a,b)=>add(a,b),[0,0,0]),1/n);let nr=crs(sub(q.p[2],q.p[0]),sub(q.p[3%n],q.p[1]));if(q.cap)nr=sub(mid,q.in);if(dot(nr,sub(mid,q.in))<0)nr=neg(nr);
    const P=q.p.map(pj),o0=pj(mid),o1=pj(add(mid,nrm(nr)));if(o1[2]-o0[2]<=0)continue;let k=q.k;if(k!=='phone'&&m.hold.some(([c,r])=>len(sub(mid,c))<r))k='hold';qs.push({P,z:o0[2],l:Math.min(1,o1[2]-o0[2]),k});}
  qs.sort((a,b)=>a.z-b.z);for(const q of qs){const f=.62+.38*q.l;x.beginPath();q.P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fillStyle=`rgb(${base[q.k].map(c=>Math.round(c*f))})`;x.fill();x.strokeStyle=q.k==='phone'?C.stage:q.k==='limb'?C.limbL:q.k==='hold'?C.stage:C.bodyL;x.lineWidth=q.k==='limb'?.8:.6;x.stroke();}
  const A=m.arc,seg=(a,b,d)=>{const p=pj(a),q=pj(b);for(const[c,w]of[[C.stage,5],[C.ang,2.4]]){x.setLineDash(d);x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke();}x.setLineDash([]);};
  seg(A.c,add(A.c,A.z,A.r+10),[6,5]);seg(A.c,add(A.c,A.d,A.r+4),[]);
  const th=Math.acos(Math.max(-1,Math.min(1,dot(A.z,A.d))));if(th>.03){const e=nrm(sub(A.d,mul(A.z,dot(A.z,A.d)))),at=r=>pj(add(add(A.c,A.z,Math.cos(r)*A.r),e,Math.sin(r)*A.r)),ps=[...Array(25)].map((_,i)=>at(th*i/24));
    for(const[c,w]of[[C.stage,7],[C.ang,3.6]]){x.strokeStyle=c;x.lineWidth=w;x.beginPath();ps.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke();}
    const p=ps[24],q=ps[21],g=Math.atan2(p[1]-q[1],p[0]-q[0]);if(th>.15){x.fillStyle=C.ang;x.beginPath();x.moveTo(p[0]+4*Math.cos(g),p[1]+4*Math.sin(g));for(const b of[2.6,-2.6])x.lineTo(p[0]+11*Math.cos(g+b),p[1]+11*Math.sin(g+b));x.fill();}}
  x.font='700 13px system-ui,"Yu Gothic UI",sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=5;x.strokeStyle=C.stage;
  const used=[];// 押さえる場所は、手前の面に隠れていない所だけを指す。全部隠れていれば文字も出さない
  const inP=(P,a,b)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>b)!==(P[j][1]>b)&&a<(P[j][0]-P[i][0])*(b-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;return c;};
  const seen=qs.flatMap((q,i)=>{if(q.k!=='hold')return[];const c=[0,1].map(d=>q.P.reduce((a,p)=>a+p[d],0)/q.P.length);return c[0]<0||c[0]>W||c[1]<0||c[1]>Hh||qs.slice(i+1).some(o=>inP(o.P,c[0],c[1]))?[]:[c];});s.pin=null;
  for(const[p,str,k,of]of m.lab){let q=pj(p);if(k==='brand'){if(!seen.length)continue;q=seen.reduce((a,b)=>Math.hypot(b[0]-q[0],b[1]-q[1])<Math.hypot(a[0]-q[0],a[1]-q[1])?b:a);s.pin=q;}const w=x.measureText(str).width/2+6,sc=W/350,lx=Math.max(w,Math.min(W-w,q[0]+(of?of[0]*sc:0)));let ly=Math.max(12,Math.min(Hh-12,q[1]+(of?of[1]*sc:0)));while(used.some(u=>Math.abs(u[0]-lx)<u[2]+w&&Math.abs(u[1]-ly)<18))ly+=ly<Hh-40?6:-60;used.push([lx,ly,w]);const col=k==='ang'?C.ang:k==='ink'?C.ink:C.brandTx;if(of){for(const[c,lw]of[[C.stage,4],[col,1.4]]){x.strokeStyle=c;x.lineWidth=lw;x.beginPath();x.moveTo(lx,ly);x.lineTo(q[0],q[1]);x.stroke();}x.fillStyle=col;x.beginPath();x.arc(q[0],q[1],3,0,7);x.fill();x.strokeStyle=C.stage;x.lineWidth=5;}x.strokeText(str,lx,ly);x.fillStyle=col;x.fillText(str,lx,ly);}
}

// el に図を置く。id=場面、o=選択、fixed=選択の切り替えを出さない
export function mountFig(el,id,{o=0,fixed=false}={}){
  const s=SC[id],t=s.st={a:s.max[o],o,v:0,yaw:s.views[0][1],pit:s.views[0][2]};
  const render=()=>{el.innerHTML=`${s.opts&&!fixed?`<div class="seg wf-o">${s.opts.map((l,i)=>`<button data-o="${i}" class="${t.o===i?'on':''}">${l}</button>`).join('')}</div>`:''}
    <canvas class="wf" role="img" aria-label="${s.title}の測り方の図"></canvas>
    <label class="wf-mv"><span>動かす</span><input type="range" min="${s.min}" max="${s.max[t.o]}" value="${t.a}"><span class="num wf-dg">${t.a}°</span></label>
    <div class="seg wf-v">${s.views.map((v,i)=>`<button data-v="${i}" class="${t.v===i?'on':''}">${v[0]}</button>`).join('')}</div>`;
    const cv=s.cv=el.querySelector('canvas');
    el.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{t.o=+b.dataset.o;t.a=s.max[t.o];render();});
    el.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{t.v=+b.dataset.v;[,t.yaw,t.pit]=s.views[t.v];el.querySelectorAll('[data-v]').forEach(e=>e.classList.toggle('on',e===b));draw(id);});
    el.querySelector('input').oninput=e=>{t.a=+e.target.value;el.querySelector('.wf-dg').textContent=t.a+'°';draw(id);};
    let g=null;cv.onpointerdown=e=>{g=[e.clientX,e.clientY,t.yaw,t.pit];try{cv.setPointerCapture(e.pointerId);}catch{}};
    cv.onpointermove=e=>{if(!g)return;t.yaw=g[2]+(e.clientX-g[0])*.6;t.pit=Math.max(-5,Math.min(89,g[3]+(e.clientY-g[1])*.4));draw(id);};
    cv.onpointerup=cv.onpointercancel=()=>{g=null;};draw(id);};
  render();
}
