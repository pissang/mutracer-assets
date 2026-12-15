// Velocity · local Z-up workshop, metres and seconds. One second of temporal handles.
export const output={duration:26,fps:30,size:[1280,720],tracer:'hardware',spp:4,
 render:{bounces:8},denoise:'temporal',temporal:{reflectionMotion:true},seed:'frame',sampleSequence:'frame',
 display:{toneMapping:'agx',toneMappingExposure:.52}}
const pi=Math.PI, tau=2*pi, {sin,cos,sqrt,exp}=Math, rad=pi/180
const clamp=x=>Math.min(1,Math.max(0,x)), ease=x=>clamp(x)**2*(3-2*clamp(x))
const mod=(x,n)=>(x%n+n)%n
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/(n-1)))
const updates=new WeakMap()
export function frame({scene,t}){updates.get(scene)(mod(t-1,24))}
export function setup({THREE:T}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,16/9,.035,100)
 const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),X=V(1),Y=V(0,1),Z=V(0,0,1)
 const at=(p,d,s)=>p.clone().addScaledVector(d,s), vec=p=>Array.isArray(p)?V(...p):p
 const mat=(color,roughness=.35,metalness=.18)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const blue=mat(0x204da3,.27,.43),red=mat(0xc4291b,.26,.3),gold=mat(0xe2b572,.21,.87),
 steel=mat(0xbec9d9,.15,.92),iron=mat(0x343843,.35,.62),white=mat(0xfaf1e3,.6,0),
 wood=mat(0xb5794e,.48,0),chrome=mat(0xe3e5e9,.023,1)
 function put(parent,obj,p=[0,0,0]){parent.add(obj);obj.position.copy(vec(p));return obj}
 const group=(parent,p)=>put(parent,new T.Group(),p)
 const mesh=(a,g,m,p)=>put(a,new T.Mesh(g,m),p)
 const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,16)
 function box(a,p,x,y,z,m){const o=mesh(a,cube,m,p);o.scale.set(x,y,z);return o}
 function rod(a,p,q,r,m,square=false){
   p=vec(p);q=vec(q)
   const o=mesh(a,square?cube:cylinder,m,p.clone().lerp(q,.5))
   o.scale.set(r,p.distanceTo(q),r);o.quaternion.setFromUnitVectors(Y,q.clone().sub(p).normalize());return o
 }
 const hub=(a,p,d,r,h,m)=>rod(a,at(p,d,-h/2),at(p,d,h/2),r,m)
 function ring(a,p,d,r,w,m,n=32){
   const o=mesh(a,new T.TorusGeometry(r,w,8,n),m,p)
   o.quaternion.setFromUnitVectors(Z,d);return o
 }
 function pipe(a,pts,r,m,n=10){
   const curve=new T.CatmullRomCurve3(pts)
   curve.arcLengthDivisions=pts.length*2
   return mesh(a,new T.TubeGeometry(curve,pts.length-1,r,n),m)
 }
 // Batch rigid assemblies by finish. Keep one transform per moving part.
 function batch(root){
   root.updateWorldMatrix(true,true)
   const inv=root.matrixWorld.clone().invert(),sets=new Map()
   root.traverse(o=>{if(o.isMesh){
     if(!sets.has(o.material))sets.set(o.material,[])
     sets.get(o.material).push(o)
   }})
   root.clear()
   for(const [m,items] of sets){
     const count=items.reduce((s,o)=>s+o.geometry.attributes.position.count,0)
     const xyz=new Float32Array(3*count),nor=new Float32Array(3*count),idx=[]
     let base=0
     for(const o of items){
       const g=o.geometry,tf=inv.clone().multiply(o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(tf),p=V()
       for(let j=0;j<g.attributes.position.count;j++){
         p.fromBufferAttribute(g.attributes.position,j).applyMatrix4(tf).toArray(xyz,3*(base+j))
         p.fromBufferAttribute(g.attributes.normal,j).applyNormalMatrix(nm).toArray(nor,3*(base+j))
       }
       for(const i of g.index.array)idx.push(base+i)
       base+=g.attributes.position.count
     }
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setIndex(idx)
     mesh(root,g,m)
   }
 }
 const fixed=group(scene),hall=group(fixed);hall.rotation.z=-34*rad
 const sun=put(scene,new T.DirectionalLight(new T.Color(1,.803,.64),14.9),[-4.5,-10,9.25])
 // Three.js stores the nadir first. In this Z-up workshop height follows world Z.
 const w=512,h=256,data=new Float32Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const a=tau*((i+.5)/w-.5),b=pi*((j+.5)/h-.5)
   const x=cos(a)*cos(b),y=sin(b),z=sin(a)*cos(b)
   const haze=exp(-3.6*Math.max(0,z)),day=ease((z+.09)/.13)
   const glow=3.4*Math.max(0,(-4.5*x-10*y+9.25*z)/14.345)**22
   const cloud=.48*ease((sin(17*x+4*y)+sin(19*y-7*z)+.4*cos(37*x+15*y)-.68)/1.2)
   const light=day*(1.22*haze+cloud+glow)
   data.set([.22+day*.15+light,.19+day*.67+.86*light,.16+day*1.65+.59*light,1],4*(j*w+i))
 }
 const sky=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
 sky.mapping=T.EquirectangularReflectionMapping
 sky.colorSpace=T.LinearSRGBColorSpace
 sky.needsUpdate=true
 scene.background=scene.environment=sky
 box(fixed,[0,6,-.09],44,41,.18,mat(0xc7b6a4,.29,.095))
 let seed=413
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const chalk=[0xede2d7,0xe3d7ca,0xf1e6da,0xeadcd0].map(c=>mat(c,.72,0))
 function wall(x,y,w,h,angle){
   const g=group(hall,[x,y,0]);g.rotation.z=angle
   box(g,[w/2,.11,h/2],w,.21,h,mat(0xb6a492,.82,0))
   for(let j=0;j<h/.18;j++)for(let i=-.21*(j%2);i<w;i+=.42){
     const left=Math.max(i,0),right=Math.min(w,i+.42)
     if(right-left>.02)box(g,[(left+right)/2,.023,(j+.5)*.18],right-left-.009,.048,.17,chalk[Math.floor(rand()*4)])
   }
 }
 wall(-10.75,18,22.75,10.5,0);wall(-10.75,6,12,7.64,pi/2)
 box(hall,[12.1,5,3.83],.2,26,7.66,white)
 for(let x=-8;x<=12;x+=5)box(hall,[x,17.86,4.2],.39,.34,8.4,white)
 for(let i=0;i<=25;i++)box(hall,[-10.75,-9+i*.6,3.85],.09,.053,7.7,iron)
 for(let i=0;i<10;i++)box(hall,[-10.75,-1.5,.8*i],.09,15,.05,iron)
 for(let i=0;i<24;i++)box(hall,[i-11,-6,3.8],.09,.12,7.6,iron)
 for(let i=0;i<8;i++)box(hall,[.5,-6,i],23,.12,.065,iron)
 for(let i=0;i<=36;i++)for(const s of [-1,1]){
   const y=18-.75*i,x=.625+s*11.375
   rod(hall,[x,y,7.65],[.625,y,11.85],i%5?.052:.22,i%5?iron:white,true)
   if(!(i%5)){box(hall,[x,y,3.8],.28,.31,7.6,white);rod(hall,[x,y,6.35],[x-s*2.275,y,8.49],.14,white,true)}
 }
 for(let i=-6;i<=6;i++)box(hall,[.625+i*11.375/6,4.5,11.85-Math.abs(i)*.7],.119,27,.14,white)
 box(hall,[2,16.75,3.65],20,2.5,.28,white)
 for(let i=-8;i<=12;i++)rod(hall,[i,15.49,3.77],[i,15.49,4.83],.025,iron)
 for(const z of [3.84,4.31,4.82])rod(hall,[-8,15.49,z],[12,15.49,z],.025,iron)
 for(const x of [-6,-3,4,7]){
   for(const s of [-1,1])for(const q of [-1,1])box(hall,[x+s*.81,17.3+q*.305,1.18],.046,.046,2.36,iron)
   for(let j=0;j<5;j++){
     const z=.16+j*.53;box(hall,[x,17.3,z],1.71,.66,.057,wood)
     for(let k=0;k<3;k++)for(let l=0;l<1+rand()*3;l++)box(hall,[x-.5+.5*k,17.3,z+.065+l*.07],.39,.36,.06,[white,wood,red,blue][Math.floor(rand()*4)]).rotation.z=rand()*.2
   }
 }
 for(const x of [3,-2]){
   box(hall,[x,14.55,.58],3,.61,.09,wood)
   for(const i of [-1,1])for(const j of [-1,1])box(hall,[x+i*1.2,14.55+.23*j,.29],.065,.065,.58,iron)
 }
 const light=mat(0xfff3dd);light.emissive.setRGB(4,3.6,3)
 for(const [x,y,z] of [[-4.63,10,4.98],[-.91,14.9,6.52],[6.92,11.5,5.16],[-1.9,3,5.7],[5.1,5.69,7.31]]){
   rod(hall,[x,y,z],[x,y,11.85-Math.abs(x-.625)*4.2/11.375],.015,iron)
   mesh(hall,new T.CylinderGeometry(.09,.31,.24,32),steel,[x,y,z+.12]).rotation.x=pi/2
   hub(hall,V(x,y,z),Z,.295,.021,light)
 }
 const C=V(-2.56,9.92,2.82),R=.297,az=41*rad,axis=X.clone().applyAxisAngle(Z,az)
 const seat=a=>V(2.04*cos(a),0,2.04*sin(a)),world=p=>p.applyAxisAngle(Z,az).add(C)
 const exit=world(seat(-pi/6)),feed=at(C,Z,2.095),deckPos=at(exit,Z,-.875)
 const pts=seq(53,(_,u)=>at(deckPos,axis,.455+2.075*u)),last=()=>pts.at(-1)
 function bend(b,c,d,n=130){
   const bez=new T.CubicBezierCurve3(last(),vec(b),vec(c),vec(d))
   for(let i=1;i<n;i++)pts.push(bez.getPoint(i/(n-1)))
 }
 bend(at(last(),axis,.92),[2.395,13.22,.918],[2.395,10.69,.907],90)
 bend([2.395,8.84,.899],[-.66,8.4,.91],[-.66,6.81,.818])
 bend([-.66,5.22,.726],[.21,4.21,.66],[1.57,4.06,.66],160)
 const start=pts.length-1
 for(let i=1;i<=420;i++){
   const t=tau*i/420;pts.push(V(2.09*sin(t),-.23*t,2.09*(1-cos(t))).add(pts[start]))
 }
 bend(last().clone().add(V(1,-.11,0)),[5.5,2.33,1.39],[5.5,.54,1.76])
 bend([5.5, -1.28, 2.14],[2.61, -1.98, 2.89],[1.51, -0.5, 2.91])
 bend([0.69, 0.6, 2.93],[1.16, 1.82, 2.69],[1.28, 3.4, 2.59])
 bend([1.4, 4.98, 2.49],[1.31, 5.85, 1.94],[1.43, 7.36, 1.94])
 const turn=pts.length-1-start;for(let i=1;i<=390;i++){const t=tau*i/390;pts.push(V(1.43+.205*t,7.36+1.83*sin(t),1.94+1.83*(1-cos(t))))}
 bend([2.95, 9.42, 1.94],[2.78, 11.45, 4.41],[0.85, 10.56, 4.84])
 bend([-1.08, 9.67, 5.27],[-1.55, 6.51, 3.12],[-3.98, 5.64, 2.92])
 bend([-5.94, 4.63, 2.72],[-6.46, 4.45, 4.33],[-6.44, 6.44, 5.09])
 bend([-6.42, 8.43, 5.85],[-4.92, 11.14, 6.24],[-3.85, 12.13, 6.47])
 bend([-2.01, 13.12, 6.7],[0.2, 14.52, 5.24],[2.55, 14.26, 4.48])
 bend([4.9, 14.0, 3.72],[5.99, 12.43, 2.5],[7.32, 10.52, 1.22])
 bend([8.65, 8.61, -0.06],[10.41, 7.44, 0.74],[10.41, 5.42, 1.17])
 const spiral=pts.length-1-start;for(let i=1;i<=720;i++){const t=3*pi*i/720;pts.push(V(7.52+2.89*cos(t),5.42-2.89*sin(t),1.17+.536*t))}
 bend([4.63, 6.94, 6.505],[5.19, 9.08, 7.34],[3.91, 9.12, 7.34])
 bend([3.27, 9.14, 7.34],[3.06, 7.92, 6.925],[2.36, 8.06, 6.925])
 bend([1.58, 8.286, 6.925],[0.853, 8.469, 6.919],[0.2, 8.734, 6.881])
 bend([-0.45, 8.998, 6.843],[-0.84, 9.25, 6.65],[-1.58, 9.6, 6.48])
 bend([-2.32,9.95,6.31],at(feed,Z,1.184),at(feed,Z,.738))
 const dist=[0],H=sqrt((R+.056)**2-.201**2),up=[],side=[],dir=[]
 pts.forEach((p,i)=>{
   if(i)dist.push(dist[i-1]+p.distanceTo(pts[i-1]))
   const d=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize()
   const j=i-start,k=j-turn-390,s=dist[i]
   let a=Z.clone().cross(d).normalize()
   if(j<0)a.applyAxisAngle(d,rad*(10*exp(-(((s-3.69)/1.64)**2))*clamp((s-2.075)/1.24)**2-26*exp(-(((s-9.48)/1.13)**2))))
   else if(j<=420)a=at(Y,d,-d.y).normalize()
   else if(j>=turn&&k<=0)a=at(X,d,-d.x).normalize().negate()
   else{
     if(i>=pts.length-2)a=side[i-1].clone()
     const bank=-53*ease((j-spiral+70)/120)*(1-ease((j-spiral-732)/110))
       -56*ease((j-420)/88)*(1-ease((j-695)/64))+46*ease(k/60)*(1-ease((k-130)/58))
       -49*ease((k-149)/84)*(1-ease((k-620)/89))-23*exp(-(((j-spiral-949)/49)**2))
     a.applyAxisAngle(d,bank*rad)
   }
   dir.push(d);side.push(a);up.push(d.clone().cross(a).normalize())
 })
 const rail=(i,s)=>at(at(pts[i],up[i],-H),side[i],s*.201)
 const thin=arr=>arr.filter((_,i)=>i%3===0||i===arr.length-1)
 for(const s of [-1,1])pipe(fixed,thin(pts.map((_,i)=>rail(i,s))),.056,steel,14)
 const spine=pts.map((p,i)=>at(p,up[i],-.479))
 pipe(fixed,thin(spine.slice(start)),.064,red)
 pipe(fixed,thin(pts.map((p,i)=>at(p,up[i],.336)).slice(start)),.029,steel)
 function support(p,offset=0){
   const foot=V(p.x+offset,p.y,.08)
   box(fixed,foot,.47,.4,.16,white);box(fixed,at(foot,Z,.095),.36,.28,.05,blue)
   rod(fixed,foot,p,.08,blue);hub(fixed,at(foot,Z,.16),Z,.109,.11,gold)
   hub(fixed,p,Z,.094,.12,gold)
 }
 for(const w of [.16,2.19,3.08,4.7,6.25,8.36,10.54,12.49,dist[start]-.35]){
   const i=dist.findIndex(x=>x>=w)
   rod(fixed,at(rail(i,1),up[i],-.088),at(rail(i,-1),up[i],-.088),.11,blue,true)
   support(at(pts[i],up[i],-H-.09))
 }
 for(const [lo,hi,s] of [[2.12,7.66,1],[8.75,13.43,-1]]){
   const line=[]
   for(let i=0;i<start;i++)if(dist[i]>=lo&&dist[i]<=hi){
     const a=Z.clone().cross(dir[i]).normalize().multiplyScalar(s)
     const p=at(pts[i],a,.33);line.push(p)
     if(line.length%30===1)rod(fixed,rail(i,s),p,.024,blue)
   }
   pipe(fixed,line,.028,steel)
 }
 for(let i=start,k=0;i<pts.length;i++){
   if(dist[i]-dist[start]<.08+k*.55)continue
   for(const s of [-1,1]){
     const a=at(at(pts[i],side[i],s*.235),up[i],-.343)
     rod(fixed,spine[i],a,.034,blue);hub(fixed,a,dir[i],.051,.075,gold)
   }
   if(k++%3===0){ring(fixed,pts[i],dir[i],.42,.027,blue);rod(fixed,at(pts[i],up[i],.35),at(pts[i],up[i],.42),.033,gold)}
   if(dist.at(-1)-dist[i]<1)ring(fixed,pts[i],dir[i],.438,.034,red)
 }
 for(const j of [0,87,333,420,512,625,730,775,936,1131,1296,1420,1544,1610,1710,1830,1960,2080,2190,2300,2420,2530,2670,2770,2900,3030,3170,3270,3380,3490]){
   const i=j+start,p=spine[i]
   if(p.z>4.2||j===1131||j===1544){
     ring(fixed,pts[i],dir[i],.42,.03,blue)
     const q=at(pts[i],up[i],j===1131?-.42:.42),a=q.clone().applyAxisAngle(Z,34*rad)
     a.y=Math.round(a.y/.75)*.75;a.z=11.85-Math.abs(a.x-.625)*4.2/11.375
     rod(fixed,q,a.applyAxisAngle(Z,-34*rad),.023,iron)
   }else support(p,j===87?1.06:j===333?-1.06:0)
 }
 const stand=group(fixed,C),wheel=group(scene,C),rotor=group(wheel),deck=group(scene,deckPos)
 wheel.rotation.z=stand.rotation.z=deck.rotation.z=az
 for(const y of [-.55,1.3]){
   for(const s of [-1,1]){
     const p=V(s*1.27,y,-2.71)
     box(stand,p,.64,.5,.21,white);box(stand,at(p,Z,.15),.47,.32,.09,blue)
     rod(stand,p,[0,y,0],.182,blue,true)
   }
   hub(stand,V(0,y),Y,.238,.26,blue);ring(stand,V(0,y-.134),Y,.146,.032,gold)
 }
 hub(stand,V(0,.35),Y,.106,2.2,steel)
 ring(rotor,V(0,.56),Y,2.04,.094,red,112)
 for(const y of [.49,.63])ring(rotor,V(0,y),Y,2.04,.014,gold,112)
 hub(rotor,V(0,.55),Y,.358,.33,red);ring(rotor,V(0,.38),Y,.264,.025,gold,64)
 const balls=[],cups=[]
 for(let i=0;i<6;i++){
   const a=(i-.5)*pi/3,b=seat(a)
   for(const s of [-1,1])rod(rotor,at(seat(a+s*.29).multiplyScalar(.14),Y,.56),at(b,Y,.56),.103,red,true)
   hub(rotor,at(b,Y,.52),Y,.131,.22,red);hub(rotor,at(b,Y,.409),Y,.088,.147,gold)
   const cup=group(wheel);cups.push(cup)
   ring(cup,V(),Z,.327,.021,blue,48)
   ring(cup,V(0,0,.017),Z,.334,.009,gold,48)
   for(let j=0;j<8;j++)pipe(cup,seq(11,(_,u)=>{
     const t=.48+.92*u;return V(.322*sin(t)*cos(j*pi/4),.322*sin(t)*sin(j*pi/4),.057-.322*cos(t))
   }),.012,gold,6)
   hub(cup,V(0,0,-.246),Z,.151,.02,white);ring(cup,V(0,0,-.222),Z,.169,.013,gold)
   batch(cup)
   const ball=group(scene);balls.push(ball)
   mesh(ball,new T.SphereGeometry(R,80,52),chrome)
   const stripe=mat([0x8435de,0xffbf05,0xeb1912,0x084ffe,0x00b54f,0xff6405][i],.066,.76)
   const g=new T.BufferGeometry(),v=[],indices=[]
   for(let j=0;j<=960;j++)for(let k=0;k<=4;k++){
     const t=j*pi/80,l=Math.min(pi,(j+k*13.3333)*pi/960),idx=j*5+k
     v.push(sin(l)*cos(t),sin(l)*sin(t),cos(l))
     if(j&&k)indices.push(idx-6,idx-5,idx,idx-6,idx,idx-1)
   }
   g.setAttribute('normal',new T.Float32BufferAttribute(v,3));g.setAttribute('position',new T.Float32BufferAttribute(v.map(x=>x*(R+.00095)),3));g.setIndex(indices)
   mesh(ball,g,stripe).rotation.set(-.31,.64,-.8)
 }
 batch(rotor);batch(fixed)
 const spring=group(deck,[.574,0,0]),shoe=group(deck)
 pipe(spring,seq(181,(_,t)=>V(.72*t,.126*cos(12*pi*t),.126*sin(12*pi*t))),.018,red)
 hub(deck,V(.538),X,.181,.072,blue);hub(deck,V(.659),X,.054,.202,steel)
 hub(shoe,V(-.042),X,.156,.048,gold);hub(shoe,V(-.013),X,.127,.026,iron)
 for(const s of [-1,1]){
   rod(deck,[.54,s*.09,-.065],[.54,s*.201,-H],.07,blue,true)
   rod(shoe,[-.046,.085*s,-.082],[-.046,.201*s,-H],.057,blue,true)
   hub(shoe,V(-.046,.201*s,-H),X,.073,.123,gold)
 }
 // Integrate rolling energy, then solve the launch speed for the bucket arrival.
 const eff=R*H/(R+.056),factor=19.62/(1+.4*(R/eff)**2)
 const top=Math.max(...pts.map(p=>p.z)),release=12.63-.75*(sqrt(1.05**2+19.62*.738)-1.05)/9.81
 const begin=63/32,clock=[],velocity=[]
 let low=.01,high=8
 for(let iter=0;iter<36;iter++){
   const crest=(low+high)/2,loss=crest**2+factor*(top-last().z)-1.05**2
   pts.forEach((p,i)=>{
     velocity[i]=sqrt(crest**2+factor*(top-p.z)-loss*clamp(1+(dist[i]-dist.at(-1))/1.14))
     clock[i]=i?clock[i-1]+1.5*(dist[i]-dist[i-1])/(velocity[i]+velocity[i-1]):begin-.75*1.198/velocity[0]
   })
   if(clock.at(-1)>release)low=crest;else high=crest
 }
 const stroke=velocity[0]*1.45/(12*pi)
 const draw=f=>f<61.55?stroke*ease((f-46)/15.55):f<63?stroke*cos(pi*.5*(f-61.55)/1.45):0
 const tilt=t=>91*rad*ease(t/.64)*(1-ease((t-.83)/.363))
 const phase=t=>pi/3*(Math.floor(t/3)+ease((mod(t,3)-1.032)/1.62))
 function pose(t){
   const f=t*32
   if(t<begin){
     let p=Z.clone().multiplyScalar(.055).applyAxisAngle(Y,tilt(t))
     if(f>12&&f<24){const u=(f-12)/12;p.add(V(.49*u*u,0,-.056*u**3))}
     if(f>=24&&f<38){const u=(f-24)/14;p=V(.545+1.4*u,0,-.057-.818*(.16*u+.84*u*u))}
     if(f>=38){
       const x=f<40?2.044-.099*((40-f)/2)**2:2.044-.391*ease((f-40)/6)-draw(f)
       p=V(x,0,-.875+.024*sin(pi*clamp((f-38)/3)))
     }
     return [p.applyAxisAngle(Z,az).add(exit),Z]
   }
   if(t<release){
     const i=clock.findIndex(v=>v>=t),u=(t-clock[i-1])/(clock[i]-clock[i-1])
     return [pts[i-1].clone().lerp(pts[i],u),up[i-1].clone().lerp(up[i],u).normalize()]
   }
   if(t<12.741){
     const s=(t-release)/.75,b=(t-12.63)/.75
     return [at(feed,Z,b<0?.738-1.05*s-4.905*s*s:4.905*b*(.148-b)),Z]
   }
   return [at(world(seat(-pi/6-phase(t))),Z,.055),Z]
 }
 const path=[],spin=[]
 for(let i=0;i<720;i++){
   const t=i/40,[p,n]=pose(t),q=i?spin[i-1].clone():Q()
   if(t>.392&&t<12.741){
     const delta=p.clone().sub(path[i-1]),a=n.clone().cross(delta)
     if(a.length()>1e-7)q.premultiply(Q().setFromAxisAngle(a.normalize(),delta.length()/eff)).normalize()
   }
   path.push(p);spin.push(q)
 }
 const correction=spin.at(-1).clone().invert()
 spin.forEach((q,i)=>q.multiply(Q().slerp(correction,ease((i/40-release)/(12.741-release)))))
 // Periodic cubic camera track, with a damped lead on the hero.
 function spline(rows,t){
   const i=rows.findLastIndex(r=>r[0]<=t),N=rows.length
   const [a,b,c,d]=[-1,0,1,2].map(j=>rows[mod(i+j,N)])
   const dt=mod(c[0]-b[0],24),u=(t-b[0])/dt
   return b.slice(1).map((v,k)=>{
     const j=k+1
     return v+(c[j]-v)*ease(u)+dt*u*(1-u)*((1-u)*(c[j]-a[j])/mod(c[0]-a[0],24)-u*(d[j]-v)/mod(d[0]-b[0],24))
   })
 }
 const eye=[[0,2.76,-8.02,5.46],[1.5,0.63,-6.51,5.03],[3.45,-3.2,3.1,3.65],[4.68,-1.28,7.5,2.3],[5.85,-0.28,8.45,2.54],[7.3,0.1,9.58,1.61],[7.97,0.56,9.9,1.32],[8.49,0.17,9.05,1.59],[9.13,-1.87,6.5,2.47],[9.63,-2.03,2.8,2.3],[10.02,1.42,-0.27,3.98],[10.36,1.94,-0.06,5.26],[10.78,0.02,0.4,3.16],[11.13,2.3,-1.51,1.26],[11.62,5.13,-4.0,2.38],[12.04,2.51,-2.56,3.42],[12.46,1.36,1.19,5.53],[12.85,2.28,4.32,6.84],[13.25,4.01,6.18,7.72],[13.66,3.32,6.52,6.86],[14.21,3.23,6.45,6.85],[14.8,0.25,4.35,6.93],[15.48,-2.52,4.57,5.37],[16.17,-2.74,7.71,7.47],[16.89,0.19,10.38,6.91],[17.53,3.73,9.42,4.28],[18.07,6.17,5.31,2.26],[18.72,6.68,-0.48,4.99],[19.12,4.4,-0.32,4.78],[19.72,6.39,1.85,6.82],[20.18,9.19,-0.74,6.61],[20.7,8.25,1.16,7.44],[21.35,6.84,5.13,8.31],[22.05,2.1,4.94,7.9],[22.83,4.85,-4.82,7.25]]
 const aim=[[0,0.03,10,2.94],[1.72,-0.39,10.47,2.9],[3.4,-0.85,10.88,3.41],[4.83,-0.93,11.19,2.53],[6.21,-0.85,11.51,1.75],[7.21,-0.26,11.8,1.33],[7.82,-0.14,12.06,0.99],[8.26,-0.03,12.06,0.9],[8.62,0.48,12.19,0.9],[9.18,1.37,11.18,1.0],[9.76,0.68,7.17,0.76],[10.14,2.17,5.01,0.7],[10.72,6.43,4.18,0.85],[11.42,7.5,5.67,3.81],[12.6,5.56,7.62,5.41],[14.8,3.75,8.01,6.72],[16.75,2.41,8.14,6.85],[18.89,1.18,8.55,6.39],[20.8,0.34,9.07,4.49],[22.0,-0.05,9.34,3.62]]
 const optics=[[0,28,12],[2.6,34,9.6],[4.3,41,5.12],[5.92,46,2.34],[6.8,46,2.0],[7.95,43,1.89],[8.46,36,2.83],[9.21,30,4.8],[10.1,28,4],[11.2,30,4],[12.1,30,4],[13.25,34,5],[14.7,38,5],[15.8,36,4],[17.58,35,4.82],[18.6,27,4],[19.9,31,6],[21.5,36,5]]
 const hero=i=>path[mod(i-180,720)]
 function smooth(i,sample,r){
   const p=V();let total=0
   for(let j=-3*r;j<=3*r;j++){
     const w=exp(-.5*(j/r)**2);total+=w;p.addScaledVector(sample(mod(i+j,720)),w)
   }
   return p.divideScalar(total)
 }
 const shots=seq(720,i=>{
   const t=i/30,e=V(...spline(eye,t)),target=V(...spline(aim,t)).lerp(hero(i),.61)
   const chase=smooth(i,hero,3).addScaledVector(smooth(i+1,hero,4).sub(smooth(i-1,hero,4)),.645)
   target.lerp(chase,ease((t-8.12)/1.05)*ease((23.38-t)/1.27))
   return {e,d:target.sub(e).normalize(),lens:spline(optics,t)}
 })
 const cameras=shots.map(({e,lens},i)=>{
   const t=i/30,w=ease((t-.7)/2.77)*ease((23.74-t)/1.4),s=t>21?t-24:t
   const p=V(2.76-.105*s,-8.02+.105*s,5.46).lerp(e,w)
   const d=V(-.063+.006*s,1,-.158-.001*s).normalize().lerp(smooth(i,j=>shots[j].d,4),w).normalize()
   const focal=(30.375/(2*Math.tan(51*rad/2))+.12*s)*(1-w)+lens[0]*w
   return {p,d,fov:2*Math.atan(15.1875/focal)/rad,fStop:12*(1-w)+w*lens[1],focus:Math.max(.4,hero(i).clone().sub(p).dot(d))}
 })
 camera.up.copy(Z)
 updates.set(scene,t=>{
   const i=mod(Math.round(t*30),720),time=i/40+4.5,phi=phase(time)
   rotor.rotation.y=phi
   for(let j=0;j<6;j++){
     const k=mod(i+180-j*120,720)
     cups[j].position.copy(seat((j-.5)*pi/3-phi));cups[j].rotation.y=tilt(k/40)
     balls[j].position.copy(path[k]);balls[j].quaternion.copy(spin[k])
   }
   const press=draw(mod(time,3)*32)
   spring.scale.x=1-press/.72;shoe.position.x=1.356-press
   const {p,d,fov,fStop,focus}=cameras[i]
   camera.position.copy(p);camera.lookAt(at(p,d,1));camera.fov=fov;camera.updateProjectionMatrix()
   camera.userData.mutracerLens={sensorHeight:30.375,focusDistance:focus,fStop}
 })
 frame({scene,t:1})
 return {scene,camera}
}
