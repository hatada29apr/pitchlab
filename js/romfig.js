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

// 器具・椅子・立ち姿の部品
const box=(c,l,w,n,L,W,T,k)=>phone(c,l,w,n,L,W,T).map(q=>({...q,k}));
const tube=(a,b,r,k,front=F)=>{const n=Math.max(2,Math.round(len(sub(b,a))/5));return limb(a,b,Array.from({length:n+1},(_,i)=>[i/n,r,r]),front,k,8);};
const stool=()=>loft([-46,-36,-26,-16,-9.6].map((y,i)=>({c:[0,y,-1],u:R,v:F,a:i>2?20:17,b:i>2?17:14})),{k:'prop',n:20});
const sitLegs=()=>[...leg([9,0,0],[9,0,42],[9,-40,42],H,F,'body'),...leg([-9,0,0],[-9,0,42],[-9,-40,42],H,F,'body')];
const standLegs=()=>[...leg([9,-2,0],[10,-44,0],[11,-85,-3],F,F,'body'),...leg([-9,-2,0],[-10,-44,0],[-11,-85,-3],F,F,'body')];
const standFloor=()=>plane([-50,-92,-40],R,F,10,8,10);
const legIK=(h,a,k,toe=F)=>{const K=ik(h,a,42,41,F);return leg(h,K,a,F,toe,k);};

/* 各場面。a=角度（度）、o=選択（外旋/内旋など）。still=動かすつまみの無い、手順を切り替える図（say=手順の文） */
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
      wall:plane([-40,-92,-12.5],R,H,6,18,10),hold:[],arc:{c:E,z:F,d,r:34},lab:[[add(E,F,48),'0°（床と平行）','ang'],[add(E,nrm(add(F,d)),42),`${SC.shs.opts[o]} ${a}°`,'ang',[-20,o?26:-20]],[add(add(W,d,9),p,3),'スマホ','ink',[-58,o?-40:34]]]};}},
  scap:{title:'肩甲骨の上方回旋',still:1,opts:['腕を下げる','60°','90°','120°'],min:0,max:[4,14,24,36],map:upright,c:[0,42,14],zoom:2.15,views:[['後ろ',90,3],['ななめ後ろ',62,14]],
    say:['普段の姿勢で立ち、腕を下ろした位置で測る。','棒などで腕の高さを60°に決めて止める。','腕を90°で止めて測る。','腕を120°で止めて測る。'],
    build(a,o){const el=[0,60,90,120][o],g=rad(el),S=[18.5,48,0],u=nrm([Math.sin(g)+(el?0:.12),-Math.cos(g),0]),n=[-Math.cos(g),-Math.sin(g),0],E=add(S,u,29),W=add(E,u,25),t=rad(a)-Math.atan2(2,14),z=-12.6,rot=(x,y)=>[10+x*Math.cos(t)-y*Math.sin(t),40+x*Math.sin(t)+y*Math.cos(t),z];
      const M=rot(-5,3),A=rot(9,5),I=rot(-3,-12),d=nrm(sub(A,M)),up=nrm(crs(neg(F),d)),mid=mix(M,A,.5),q=[...trunk(),...restArm([0,0,0],-1),...limb(S,E,UA,F,'limb'),...ball(E,4.1,'limb'),...limb(E,W,FA,n,'limb'),...hand(W,u,n,F,'limb'),...standLegs()];
      const P=[M,A,rot(8,1),I];q.push({p:P,in:[10,40,0],k:'bone'},...tube(add(M,F,-1),add(A,F,-1),1,'cuff'),...box(add(add(mid,F,-3),up,3.2),d,F,up,15,4,3.4,'phone'));
      if(el)q.push(...tube([W[0]+5,-92,0],[W[0]+5,W[1]-3+(el===60?-4:0),0],1.3,'prop'));
      return{q,lines:[],floor:standFloor(),arc:{c:add(M,F,-2),z:R,d,r:33},lab:[[add(add(A,F,-4),up,5),'傾斜計','ink',[-74,64]],[M,'肩甲骨の付け根側','brand',[-70,-22]],[add(A,F,-2),'肩の先端の後ろ外側','brand',[38,-84]],[add(add(M,R,27),F,-2),'この傾きを読む','ang',[60,52]],...(el?[[[W[0]+5,W[1]-22,0],'高さを決める棒','ink',[-30,40]]]:[])]};}},
  chest:{title:'胸郭の広がり',still:1,opts:['息を吐ききる','いっぱいに吸う'],min:0,max:[0,0],map:upright,c:[0,34,0],zoom:2.7,views:[['正面',-90,4],['ななめ',-55,18]],
    say:['腕を横に下ろして立ち、息を吐ききって止める。みぞおちの上の骨の先（剣状突起）の高さで、床と平行に布メジャーを巻く。肌がへこむほど締めない。','いっぱいに吸って止め、同じ高さで測る。「吸ったとき − 吐いたとき」が胸郭の広がり。'],
    build(a,o){const k=y=>1+(o?.075:0)*Math.max(0,1-Math.abs(y-34)/22),wr=q=>({...q,p:q.p.map(v=>[v[0]*k(v[1]),v[1],v[2]*k(v[1])])}),s=k(32),w=o?1.5:0;
      const ring=loft([30.8,33.2].map(y=>({c:[0,y,0],u:R,v:F,a:16.3*s+.5,b:11.4*s+.5})),{k:'cuff',n:28}).filter(q=>!q.cap);
      return{q:[...trunk().map(wr),...ring,...[-1,1].flatMap(m=>arm([m*(18+w),48,0],[m*(25+w),20,-2],[m*(27+w),-4,3],nrm([0,-1,.12]),[-m,0,0],F,'body')),...standLegs()],lines:o?[{a:[-5,42,14],b:[-17,42,17],k:'ang',head:1,w:3},{a:[5,42,14],b:[17,42,17],k:'ang',head:1,w:3}]:[],lab:[[[0,32,12],'剣状突起の高さ','brand',[0,56]],[[-13,32,9],'床と平行','ink',[70,26]]]};}},
  er:{title:'肩の外旋筋力',still:1,opts:['① 座り方','② つなぎ方','③ 引く','✕ 間違い例'],min:0,max:[0,0,0,0],map:upright,c:[12,27,-6],zoom:2.42,
    views:[['ななめ',-58,24],['正面',-90,6],['真上',-90,86]],
    say:['椅子に座り、肘を体の横につけて90°に曲げる。前腕は床と平行、親指が上。肘と体の間に小さなタオルを挟む。',
      '手首のすぐ手前にベルトを巻く。体の内側に向けて「ベルト → はかり → ひも → 動かない柱」の順につなぐ。ひもは床と平行で、前腕に直角。',
      '肘を体につけたまま、手を外へ引く。腕はほとんど動かず、ひもが張ってはかりに数字が出る。その最大値を記録する。',
      '肘が体から離れる、ひもが斜めになる、体をひねって引く。どれも数字が変わるので、やり直す。'],
    build(a,o){const bad=o===3,g=rad(36),S=[18,48,0],E=bad?add(S,[Math.sin(g),-Math.cos(g),0],29):[20.5,19.3,0],W=add(E,F,25),C=add(E,F,21.5),q=[...trunk(),...restArm([0,0,0],-1),...arm(S,E,W,F,neg(R),H,'limb'),...sitLegs(),...stool()],lab=[],lines=[];
      if(!bad)q.push(...box([14.9,27.5,1],H,F,R,10,9,2.4,'towel'));
      if(o>0){const A=[-62,bad?58:C[1],C[2]],d=nrm(sub(A,C)),n=nrm(crs(d,F)),s1=add(C,d,30),s2=add(C,d,42);
        q.push(...limb(add(C,F,-2.2),add(C,F,2.2),[[0,4.5,4.5],[1,4.5,4.5]],H,'cuff',14),...tube(add(C,d,4),s1,.75,'strap'),...tube(s2,A,.75,'strap'),...box(add(C,d,36),d,n,F,12,8,3.4,'phone'),...tube([-64,-46,C[2]],[-64,78,C[2]],2.4,'prop'));
        if(o===1)lab.push([C,'手首のベルト','brand',[-40,42]],[add(add(C,d,36),n,-3),'吊りはかり','ink',[0,40]],[add(C,d,58),'伸びないひも','ink',[4,-34]],[[-64,66,C[2]],'動かない柱','ink',[-42,-14]]);
        if(o===2){lines.push({a:add(W,R,6),b:add(W,R,30),k:'brand',head:1,w:5});lab.push([add(W,R,20),'外へ引く','brand',[-6,34]],[add(add(C,d,36),n,-3),'最大値を読む','ink',[0,42]],[E,'肘は体につけたまま','ink',[-34,-70]]);}
        if(bad)lab.push([E,'✕ 肘が離れている','brand',[-20,66]],[add(C,d,60),'✕ ひもが斜め','brand',[10,-40]]);}
      else lab.push([[15.5,31,5],'タオルを挟む','ink',[-66,-32]],[add(E,F,14),'前腕は床と平行','ink',[-34,66]],[W,'親指が上','ink',[54,30]],[E,'肘は90°','ang',[-40,-6]]);
      return{q,lines,lab,floor:plane([-70,-47,-30],R,F,11,9,10),arc:null};}},
  mb:{title:'回旋投げ',still:1,opts:['ためる','投げる'],min:0,max:[0,0],map:upright,c:[0,2,24],zoom:1.62,views:[['正面',-90,6],['ななめ',-62,18]],
    say:['投げる方向に横向きで立つ。足は肩幅の1.5倍くらい。両手でボールを持ち、投げる方向と反対へひねる。','足を線から出さず、腰から順に回して遠くへ投げる。線からボールが最初に落ちた跡までの距離を測る。左右とも行う。'],
    build(a,o){const T=rad(o?-50:45),lv=v=>Math.max(0,Math.min(1,(v[1]-4)/36)),tw=(p,k)=>{const g=T*k;return[p[0]*Math.cos(g)+p[2]*Math.sin(g),p[1],-p[0]*Math.sin(g)+p[2]*Math.cos(g)];},B=o?[-36,64,20]:[30,20,18],q=trunk().map(q=>({...q,p:q.p.map(v=>tw(v,lv(v))),in:tw(q.in,lv(q.in))}));
      for(const s of[-1,1]){const S=tw([s*18,48,0],1),W=add(B,nrm(sub(add(S,H,-6),B)),9),E=ik(S,W,29,25,nrm([s*.4,-1,.2])),d=nrm(sub(B,W));q.push(...arm(S,E,W,d,nrm(sub(B,add(W,d,6))),H,'limb'));}
      q.push(...ball(B,10,'cuff'),...legIK([9,-2,0],[27,-78,0],'body'),...legIK([-9,-2,0],[-27,-78,0],'body'));if(o)q.push(...ball([-108,-76,0],9,'cuff'));
      return{c:o?[0,0,-36]:[0,0,0],q,floor:plane([-120,-86,-30],R,F,18,7,10),lines:[{a:[-36,-86,-30],b:[-36,-86,40],k:'ink',w:3},...(o?[{a:[-37,-86,24],b:[-108,-86,24],k:'ang',head:2,w:3}]:[])],lab:[[[-36,-86,38],'線','ink',[-4,22]],...(o?[[[-72,-86,24],'この距離（m）','ang',[0,-30]]]:[[[-36,30,0],'投げる方向 →','brand']])]};}},
  bj:{title:'立ち幅跳び',still:1,opts:['構える','着地する'],min:0,max:[0,0],map:upright,c:[-8,40,0],zoom:1.8,views:[['真横',0,5],['ななめ',30,18]],
    say:['つま先を線の手前にそろえる。腕を振って、両足で同時に踏み切る。','両足で着地して止まる。線から、近いほうのかかとまでを測る。手をついたり後ろへ倒れたりしたらやり直し。'],
    build(a,o){const z=o?62:-82,hz=o?z-24:z-14,hy=o?56:62,le=rad(o?38:42),rx=v=>{const y=v[1],w=v[2];return[v[0],hy+y*Math.cos(le)-w*Math.sin(le),hz+y*Math.sin(le)+w*Math.cos(le)];},q=trunk().map(q=>({...q,p:q.p.map(rx),in:rx(q.in)}));
      for(const s of[-1,1]){const S=rx([s*18,48,0]),u=nrm(o?[s*.05,-.1,1]:[s*.08,-.35,-1]),E=add(S,u,29),W=add(E,u,25);q.push(...arm(S,E,W,u,[-s,0,0],H,'body'),...legIK([s*9,hy-1,hz],[s*9,8,z],s>0?'limb':'body'));}
      return{c:o?[14,46,0]:[-84,46,0],q,floor:plane([-30,0,-150],R,F,6,26,10),lines:[{a:[-30,0,-60],b:[30,0,-60],k:'ink',w:3},...(o?[{a:[24,0,-59],b:[24,0,z-7],k:'ang',head:2,w:3}]:[])],lab:[[[30,0,-60],'線','ink',[0,24]],...(o?[[[24,0,-8],'この距離（cm）','ang',[0,-30]],[[9,3,z-6],'近いほうのかかと','brand',[-30,46]]]:[[[9,3,z+18],'つま先は線の手前','brand',[56,34]]])]};}},
};

const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim(),rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function draw(id){const s=SC[id],t=s.st,cv=s.cv,W=cv.clientWidth,Hh=cv.clientHeight,dp=Math.min(3,devicePixelRatio||1);if(!W)return;cv.width=W*dp;cv.height=Hh*dp;const x=cv.getContext('2d');x.scale(dp,dp);x.lineJoin='round';
  const m=s.build(t.a,t.o),v=s.views[t.v]?.[3]||{},c0=v.c||m.c||s.c,zm=(v.zoom||s.zoom)*W/350,cy=Math.cos(rad(t.yaw)),sy=Math.sin(rad(t.yaw)),cp=Math.cos(rad(t.pit)),sp=Math.sin(rad(t.pit));
  const pj=b=>{const w=s.map(b),X=w[0]-c0[0],Y=w[1]-c0[1],Z=w[2]-c0[2],x1=X*cy+Z*sy,z1=-X*sy+Z*cy,y2=Y*cp-z1*sp,z2=Y*sp+z1*cp,k=620/(620-z2)*zm;return[W/2+x1*k,Hh/2-y2*k,z2];};
  const C={ink:css('--ink'),ang:css('--wf-ang'),brand:css('--brand'),brandTx:css('--brandTx'),grid:css('--grid'),stage:css('--wf-stage'),bodyL:css('--wf-bodyL'),limbL:css('--wf-limbL')},base={body:rgb(css('--wf-body')),limb:rgb(css('--wf-limb')),phone:rgb(css('--wf-phone')),hold:rgb(css('--brand')),prop:rgb(css('--wf-prop')),strap:rgb(css('--wf-strap')),towel:rgb(css('--wf-towel')),bone:rgb(css('--wf-bone')),cuff:rgb(css('--brand'))};
  for(const g of [m.floor,m.wall]){if(!g)continue;x.strokeStyle=C.grid;x.lineWidth=1;x.beginPath();const ln=(a,b)=>{const p=pj(a),q=pj(b);x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);};
    for(let i=0;i<=g.nu;i++)ln(add(g.o,g.u,i*g.s),add(add(g.o,g.u,i*g.s),g.v,g.nv*g.s));for(let j=0;j<=Math.floor(g.nv);j++)ln(add(g.o,g.v,j*g.s),add(add(g.o,g.v,j*g.s),g.u,g.nu*g.s));x.stroke();}
  const qs=[];for(const q of m.q){const n=q.p.length,mid=mul(q.p.reduce((a,b)=>add(a,b),[0,0,0]),1/n);let nr=crs(sub(q.p[2],q.p[0]),sub(q.p[3%n],q.p[1]));if(q.cap)nr=sub(mid,q.in);if(dot(nr,sub(mid,q.in))<0)nr=neg(nr);
    const P=q.p.map(pj),o0=pj(mid),o1=pj(add(mid,nrm(nr)));if(o1[2]-o0[2]<=0)continue;let k=q.k;if(k!=='phone'&&(m.hold||[]).some(([c,r])=>len(sub(mid,c))<r))k='hold';qs.push({P,z:o0[2],l:Math.min(1,o1[2]-o0[2]),k});}
  qs.sort((a,b)=>a.z-b.z);for(const q of qs){const f=.62+.38*q.l;x.beginPath();q.P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fillStyle=`rgb(${base[q.k].map(c=>Math.round(c*f))})`;x.fill();x.strokeStyle=['phone','cuff','strap'].includes(q.k)?C.stage:q.k==='limb'?C.limbL:q.k==='hold'?C.stage:C.bodyL;x.lineWidth=q.k==='limb'?.8:.6;x.stroke();}
  const A=m.arc,seg=(a,b,d)=>{const p=pj(a),q=pj(b);for(const[c,w]of[[C.stage,5],[C.ang,2.4]]){x.setLineDash(d);x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke();}x.setLineDash([]);};
  for(const l of m.lines||[]){const p=pj(l.a),q=pj(l.b),c=l.k==='ang'?C.ang:l.k==='brand'?C.brand:C.ink,w=l.w||3;for(const[cc,ww]of[[C.stage,w+3],[c,w]]){x.strokeStyle=cc;x.lineWidth=ww;x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke();}
    const hd=(p,q)=>{const g=Math.atan2(q[1]-p[1],q[0]-p[0]),z=5+w*1.7;x.fillStyle=c;x.beginPath();x.moveTo(q[0]+z*.6*Math.cos(g),q[1]+z*.6*Math.sin(g));for(const b of[2.6,-2.6])x.lineTo(q[0]+z*Math.cos(g+b),q[1]+z*Math.sin(g+b));x.fill();};if(l.head)hd(p,q);if(l.head===2)hd(q,p);}
  if(A){seg(A.c,add(A.c,A.z,A.r+10),[6,5]);seg(A.c,add(A.c,A.d,A.r+4),[]);
  const th=Math.acos(Math.max(-1,Math.min(1,dot(A.z,A.d))));if(th>.03){const e=nrm(sub(A.d,mul(A.z,dot(A.z,A.d)))),at=r=>pj(add(add(A.c,A.z,Math.cos(r)*A.r),e,Math.sin(r)*A.r)),ps=[...Array(25)].map((_,i)=>at(th*i/24));
    for(const[c,w]of[[C.stage,7],[C.ang,3.6]]){x.strokeStyle=c;x.lineWidth=w;x.beginPath();ps.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke();}
    const p=ps[24],q=ps[21],g=Math.atan2(p[1]-q[1],p[0]-q[0]);if(th>.15){x.fillStyle=C.ang;x.beginPath();x.moveTo(p[0]+4*Math.cos(g),p[1]+4*Math.sin(g));for(const b of[2.6,-2.6])x.lineTo(p[0]+11*Math.cos(g+b),p[1]+11*Math.sin(g+b));x.fill();}}
  }
  x.font='700 13px system-ui,"Yu Gothic UI",sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=5;x.strokeStyle=C.stage;
  const used=[];// 押さえる場所は、手前の面に隠れていない所だけを指す。全部隠れていれば文字も出さない
  const inP=(P,a,b)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>b)!==(P[j][1]>b)&&a<(P[j][0]-P[i][0])*(b-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;return c;};
  const seen=qs.flatMap((q,i)=>{if(q.k!=='hold')return[];const c=[0,1].map(d=>q.P.reduce((a,p)=>a+p[d],0)/q.P.length);return c[0]<0||c[0]>W||c[1]<0||c[1]>Hh||qs.slice(i+1).some(o=>inP(o.P,c[0],c[1]))?[]:[c];});s.pin=null;
  for(const[p,str,k,of]of m.lab){let q=pj(p);if(k==='brand'&&m.hold){if(!seen.length)continue;q=seen.reduce((a,b)=>Math.hypot(b[0]-q[0],b[1]-q[1])<Math.hypot(a[0]-q[0],a[1]-q[1])?b:a);s.pin=q;}const w=x.measureText(str).width/2+6,sc=W/350,lx=Math.max(w,Math.min(W-w,q[0]+(of?of[0]*sc:0)));let ly=Math.max(12,Math.min(Hh-12,q[1]+(of?of[1]*sc:0)));while(used.some(u=>Math.abs(u[0]-lx)<u[2]+w&&Math.abs(u[1]-ly)<18))ly+=ly<Hh-40?6:-60;used.push([lx,ly,w]);const col=k==='ang'?C.ang:k==='ink'?C.ink:C.brandTx;if(of){for(const[c,lw]of[[C.stage,4],[col,1.4]]){x.strokeStyle=c;x.lineWidth=lw;x.beginPath();x.moveTo(lx,ly);x.lineTo(q[0],q[1]);x.stroke();}x.fillStyle=col;x.beginPath();x.arc(q[0],q[1],3,0,7);x.fill();x.strokeStyle=C.stage;x.lineWidth=5;}x.strokeText(str,lx,ly);x.fillStyle=col;x.fillText(str,lx,ly);}
}

// el に図を置く。id=場面、o=選択、fixed=選択の切り替えを出さない
export function mountFig(el,id,{o=0,fixed=false}={}){
  const s=SC[id],t=s.st={a:s.max[o],o,v:0,yaw:s.views[0][1],pit:s.views[0][2]};
  const render=()=>{el.innerHTML=`${s.opts&&!fixed?`<div class="seg wf-o">${s.opts.map((l,i)=>`<button data-o="${i}" class="${t.o===i?'on':''}">${l}</button>`).join('')}</div>`:''}
    <canvas class="wf" role="img" aria-label="${s.title}の測り方の図"></canvas>
    ${s.still?'':`<label class="wf-mv"><span>動かす</span><input type="range" min="${s.min}" max="${s.max[t.o]}" value="${t.a}"><span class="num wf-dg">${t.a}°</span></label>`}
    <div class="seg wf-v">${s.views.map((v,i)=>`<button data-v="${i}" class="${t.v===i?'on':''}">${v[0]}</button>`).join('')}</div>${s.say?`<p class="wf-say" aria-live="polite">${s.say[t.o]}</p>`:''}`;
    const cv=s.cv=el.querySelector('canvas');
    el.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{t.o=+b.dataset.o;t.a=s.max[t.o];render();});
    el.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{t.v=+b.dataset.v;[,t.yaw,t.pit]=s.views[t.v];el.querySelectorAll('[data-v]').forEach(e=>e.classList.toggle('on',e===b));draw(id);});
    if(!s.still)el.querySelector('input').oninput=e=>{t.a=+e.target.value;el.querySelector('.wf-dg').textContent=t.a+'°';draw(id);};
    let g=null;cv.onpointerdown=e=>{g=[e.clientX,e.clientY,t.yaw,t.pit];try{cv.setPointerCapture(e.pointerId);}catch{}};
    cv.onpointermove=e=>{if(!g)return;t.yaw=g[2]+(e.clientX-g[0])*.6;t.pit=Math.max(-5,Math.min(89,g[3]+(e.clientY-g[1])*.4));draw(id);};
    cv.onpointerup=cv.onpointercancel=()=>{g=null;};draw(id);};
  render();
}
