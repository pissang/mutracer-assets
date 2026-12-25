// Marble Works · local Z-up workshop, metres and seconds.
const arrival=5,loadTime=2.5,intro=arrival+loadTime,runTime=15,outro=2
export const output={duration:intro+runTime+outro,fps:60,seedValue:413,size:[1280,720],tracer:'hardware',spp:4,
 render:{bounces:8},denoise:'temporal',temporal:{reflectionMotion:true},seed:'frame',sampleSequence:'frame',
 display:{toneMapping:'agx',toneMappingExposure:.97,agxContrast:1.18}}
export const requires=['rapier']
export const ui={layout:'bar',theme:'dark',accent:'#f1b260'}
const styles=['Golden','Dusk']
// Spring stiffness is tuned to each layout's length and climbing losses.
const routes=[
 {name:'Classic',spring:2700},
 {name:'Skyline',spring:2800,color:0x1965ce},
 {name:'Cyclone',spring:7000,color:0xff9f0c}
]
export const controls={
 track:{type:'choice',label:'Track',options:routes.map(route=>route.name),default:routes[0].name},
 preset:{type:'choice',label:'Preset',options:styles,default:styles[0]}}
const pi=Math.PI, tau=2*pi, {sin,cos,sqrt,exp}=Math, rad=pi/180
const clamp=x=>Math.min(1,Math.max(0,x)), ease=x=>clamp(x)**2*(3-2*clamp(x))
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/(n-1)))
const updates=new WeakMap()
export function frame({scene,t,state}){updates.get(scene)(t,state?.preset??0,state?.track??0)}
export async function setup({THREE:T,RAPIER,rng,progress}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,16/9,.035,100)
 const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),X=V(1),Y=V(0,1),Z=V(0,0,1)
 const at=(p,d,s)=>p.clone().addScaledVector(d,s), vec=p=>Array.isArray(p)?V(...p):p
 const mat=(color,roughness=.35,metalness=.18)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const lacquer=color=>new T.MeshPhysicalMaterial({color,roughness:.17,metalness:.48,clearcoat:1,clearcoatRoughness:.095})
 // All finish and light pairs follow the order of the preset buttons.
 const finishes=[]
 function tint(material,dusk){
   const colors=[material.color.clone(),new T.Color(dusk)]
   finishes.push(i=>material.color.copy(colors[i]))
   return material
 }
 const blue=lacquer(0x103b69),red=lacquer(0xc91408),gold=mat(0xffc46a,.135,.98),
 steel=mat(0xd6dbe3,.064,1),iron=mat(0x343843,.35,.62),white=mat(0x998674,.36,.18),
 chrome=mat(0xe3e5e9,.023,1)
 tint(blue,0x243c59);tint(red,0xfc390d);tint(gold,0xf09b62)
 tint(white,0x343647);tint(iron,0x172840)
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
     const uv=m.map?new Float32Array(2*count):null
     let base=0
     for(const o of items){
       const g=o.geometry,tf=inv.clone().multiply(o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(tf),p=V()
       for(let j=0;j<g.attributes.position.count;j++){
         p.fromBufferAttribute(g.attributes.position,j).applyMatrix4(tf).toArray(xyz,3*(base+j))
         p.fromBufferAttribute(g.attributes.normal,j).applyNormalMatrix(nm).toArray(nor,3*(base+j))
       }
       if(uv)uv.set(g.attributes.uv.array,2*base)
       for(const i of g.index.array)idx.push(base+i)
       base+=g.attributes.position.count
     }
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setIndex(idx)
     if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2))
     mesh(root,g,m)
   }
 }
 const fixed=group(scene),hall=group(fixed);hall.rotation.z=-34*rad
 fixed.name='Workshop'
 function nightEmission(material,r,g,b){
   const glow=new T.Color(r,g,b)
   finishes.push(i=>i===1?material.emissive.copy(glow):material.emissive.setHex(0))
 }
 // Daylight enters through the windows and roof.
 const sun=put(scene,new T.DirectionalLight(new T.Color(1,.61,.29),45),[-9.65,3.27,3.7])
 const sunlight=[sun.color.clone(),new T.Color(0x438dff)]
 const powers=[sun.intensity,2.4]
 finishes.push(i=>{sun.color.copy(sunlight[i]);sun.intensity=powers[i]})
 // Three.js stores the nadir first. In this Z-up workshop height follows world Z.
 const lightDir=sun.position.clone().normalize()
 function noise(x,y){
   const i=Math.floor(x),j=Math.floor(y),u=ease(x-i),v=ease(y-j)
   function hash(a,b){
     let n=Math.imul(a,374761393)+Math.imul(b,668265263)
     n=Math.imul(n^(n>>>13),1274126177)
     return ((n^(n>>>16))>>>0)/4294967296
   }
   return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))
 }
 function makeSky(preset){
   const w=512,h=w/2,data=new Float32Array(w*h*4)
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const a=tau*((i+.5)/w-.5),b=pi*((j+.5)/h-.5)
     const x=cos(a)*cos(b),y=sin(b),z=sin(a)*cos(b)
     const height=Math.max(0,z),horizon=exp(-4*Math.abs(z))
     const west=Math.max(0,x*lightDir.x+y*lightDir.y+z*lightDir.z)
     const offset=4*(j*w+i)
     if(preset===1){
       const blue=.25+.75*horizon+7*height+west**5
       data.set([.042*blue,.29*blue,1.2*blue,1],offset)
     }else{
       // A soft aureole around the sun keeps window reflections broad enough to bloom.
       const glow=4*west**4+115*west**15+160*west**100
       const skyLight=.65+1.1*horizon+7*height
       data.set([skyLight+glow,.88*skyLight+.61*glow,
         (.72+.58*height)*skyLight+.26*glow,1],offset)
     }
   }
   const sky=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
   sky.mapping=T.EquirectangularReflectionMapping
   sky.colorSpace=T.LinearSRGBColorSpace
   sky.needsUpdate=true
   return sky
 }
 const skies=[]
 let activePreset=-1
 function applyPreset(i){
   if(activePreset===i)return
   skies[i]??=makeSky(i)
   scene.background=scene.environment=skies[i]
   for(const apply of finishes)apply(i)
   activePreset=i
 }
 let seed=output.seedValue
 const rand=rng??(()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296})
 const walnut=mat(0x613423,.37,.04),enamel=mat(0x183648,.34,.33),brass=mat(0xd59242,.26,.76)
 tint(walnut,0x241c20);tint(enamel,0x10233a);tint(brass,0xb56331)
 async function surfaceMap(width,height,start,end,label,sample){
   const pixels=new Uint8ClampedArray(width*height*4)
   for(let j=0;j<height;j++){
     if(j%64===0)await progress?.(start+(end-start)*j/height,label)
     for(let i=0;i<width;i++){
       const k=4*(j*width+i),c=sample(i/width,j/height)
       pixels[k]=pixels[k+1]=pixels[k+2]=c
       pixels[k+3]=255
     }
   }
   return surfaceTexture(pixels,width,height)
 }
 function surfaceTexture(pixels,width,height){
   const map=new T.DataTexture(new Uint8Array(pixels.buffer),width,height)
   map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
   map.generateMipmaps=true;map.needsUpdate=true
   return map
 }
 // Leave a perimeter for manual orbits beyond the automatic camera's working volume.
 const bay=3,rafterStep=bay/4
 const west=-14.75,east=16,front=-3.5*bay,rear=7.5*bay,ridge=(west+east)/2
 const span=east-west,depth=rear-front,eaves=8.95,slope=4.2/11.375,peak=eaves+slope*span/2
 const roofHeight=x=>peak-Math.abs(x-ridge)*slope
 const followFront=-2*bay,followCeiling=x=>11.85-Math.abs(x-ridge)*slope
 // One strip of walnut per plank. The grain follows the length of the board.
 const grainMap=await surfaceMap(1024,1024,0,.25,'Texturing walnut floors',(x,v0)=>{
   const u=tau*x,v=tau*v0
   const warp=noise(u*1.6,v*6)-.5
   const y=v+.067*sin(u+3*v)+.024*sin(2*u+5*v)+.052*warp
   const bands=noise(.83*u,22*y)
   const fibres=noise(5*u,107*y)
   const pores=noise(39*u,244*y)
   return 84+65*bands+64*fibres+40*pores
 })
 const boards=[0x70442c,0x683b25,0x643521,0x7c492d,0x713921].map((color,i)=>{
   const m=new T.MeshPhysicalMaterial({color,map:grainMap,roughness:.51,roughnessMap:grainMap,clearcoat:.46,clearcoatRoughness:.155})
   tint(m,[0x503536,0x493239,0x482c2c,0x614235,0x552f29][i])
   finishes.push(j=>{m.clearcoat=[.46,.82][j];m.clearcoatRoughness=[.155,.12][j]})
   const g=cube.clone(),uv=g.attributes.uv
   for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j),(i+uv.getY(j))/5)
   return {m,g}
 })
 box(hall,[ridge,front+depth/2,-.085],span,depth,.14,walnut)
 const courses=Math.ceil(depth/.29),pitch=depth/courses
 for(let i=0;i<courses;i++)for(let x=west-1.7*(i%2);x<east;x+=3.4){
   const {g,m}=boards[Math.floor(rand()*boards.length)]
   const left=Math.max(west,x),right=Math.min(east,x+3.4)
   mesh(hall,g,m,[(left+right)/2,front+(i+.5)*pitch,-.016]).scale.set(right-left-.005,pitch-.004,.032)
 }
 // Continuous cast concrete. Broad curing stains, vertical streaks and small aggregate
 // share a wall-space projection across the lintels, jambs and window aprons.
 const wallHeight=depth/2
 const cement=await surfaceMap(2048,1024,.25,.7,'Texturing concrete',(u,v)=>{
   const x=u*depth,z=v*wallHeight
   const wash=noise(x*.71,z*.63),warp=noise(x*2,z*2)
   const clouds=noise(3*x+warp,3*z+wash)
   const fines=noise(21*x,21*z),grit=noise(78*x,78*z)
   const runs=noise(28*x+warp,z*1.4)
   const pits=ease((grit-.72)*6)*ease((fines-.28)*3)
   return 58+65*wash+46*clouds+23*runs+49*fines+58*grit-125*pits
 })
 // Shallow relief catches grazing light without making the dark pores shiny.
 function relief({data,width,height}){
   const pixels=new Uint8ClampedArray(data.length)
   const n=V()
   for(let j=0;j<height;j++)for(let i=0;i<width;i++){
     const k=4*(j*width+i)
     const dx=data[i?k-4:k]-data[i+1<width?k+4:k]
     const dy=data[j?k-4*width:k]-data[j+1<height?k+4*width:k]
     n.set(dx,dy,340).normalize().addScalar(1).multiplyScalar(127.5).toArray(pixels,k)
     pixels[k+3]=255
   }
   return surfaceTexture(pixels,width,height)
 }
 await progress?.(0.7, 'Casting concrete walls')
 const concrete=new T.MeshStandardMaterial({color:0xbabcbc,map:cement,roughness:.82,normalMap:relief(cement.image)})
 function wallSection(parent,x,y,z,w,d,h,offset,gabled=false){
   const shape=new T.BoxGeometry(w,d,h,gabled?2:1,1,1)
   const {position,uv}=shape.attributes
   for(let i=0;i<position.count;i++){
     const dx=position.getX(i)
     if(gabled&&position.getZ(i)>0)position.setZ(i,roofHeight(x+dx)-z+.12)
     uv.setXY(i,(offset+dx)/depth,(z+position.getZ(i))/wallHeight)
   }
   if(gabled)shape.computeVertexNormals()
   mesh(parent,shape,concrete,[x,y,z])
 }
 function gableWall(y,base,thickness){
   wallSection(hall,ridge,y,base+.5,span,thickness,1,span/2,true)
 }
 function sideWall(x,y,w,angle){
   const g=group(hall,[x,y,0]);g.rotation.z=angle
   const offset=angle<0?rear-y:y-front
   wallSection(g,w/2,.11,eaves/2,w,.22,eaves,offset+w/2)
 }
 const graphite=mat(0x485663,.39,.59),beam=mat(0xe07624,.32,.38)
 const zinc=mat(0xaeb7ba,.4,.68),bins=[0x667789,0x92999b,0x414b59].map(c=>mat(c,.48,.12))
 gableWall(rear+.11,0,.22)
 sideWall(west,9,rear-9,pi/2)
 // Two adjacent east bays serve deliveries and pedestrian access.
 sideWall(east,rear,rear-6,-pi/2)
 sideWall(east,0,-front,-pi/2)
 function entrance(y,width,h,rolling){
   const g=group(hall,[east,y,0]);g.rotation.z=-pi/2
   wallSection(g,0,.11,(eaves+h)/2,bay,.22,eaves-h,rear-y)
   for(const side of [-1,1]){
     const x=side*(bay+width)/4
     wallSection(g,x,.11,h/2,(bay-width)/2,.22,h,rear-y+x)
     box(g,[side*width/2,-.05,h/2],.105,.15,h,graphite)
   }
   box(g,[0,.035,h/2],width,.07,h,graphite)
   box(g,[0,-.09,h],width+.14,.25,rolling?.35:.12,iron)
   if(rolling){
     for(let z=.14;z<h-.12;z+=.14)box(g,[0,-.013,z],width-.1,.025,.022,zinc)
     box(g,[0,-.048,.07],width-.1,.06,.12,beam)
   }else{
     box(g,[0,-.012,.22],width-.14,.024,.35,zinc)
     for(const z of [.26,1.16,2.06])hub(g,V(-width/2+.055,-.079,z),Z,.025,.16,steel)
     hub(g,V(.46,-.04,1.04),Y,.052,.08,iron)
     rod(g,[.26,-.085,1.04],[.46,-.085,1.04],.025,brass)
   }
 }
 entrance(1.5,2.68,3.4,true)
 entrance(4.5,1.18,2.32,false)
 // Window grids fill the west and front bays between the sill and the eaves.
 for(const [x,y,width,a] of [[west,front,9-front,pi/2],[east,front,span,pi]]){
   const g=group(hall,[x,y]);g.rotation.z=a
   const sill=1.3,lintel=.9,opening=eaves-sill-lintel
   const panes=a===pi?28:4*width/bay
   wallSection(g,width/2,.11,sill/2,width,.22,sill,width/2)
   wallSection(g,width/2,.11,eaves-lintel/2,width,.22,lintel,width/2)
   for(let i=0;i<=panes;i++)box(g,[i*width/panes,0,sill+opening/2],i%4?.052:.19,.14,opening,iron)
   for(let i=0;i<=7;i++)box(g,[width/2,0,sill+i*opening/7],width,.17,i%3?.045:.125,iron)
 }
 await progress?.(0.76, 'Building roof trusses')
 // Main frames carry the roof and pendant loads. Intermediate rafters support the glazing.
 for(let i=0;i<=depth/rafterStep;i++)for(const x of [west,east]){
   const y=rear-rafterStep*i,main=y%bay===0||y===front||y===rear
   rod(hall,[x,y,eaves],[ridge,y,peak],main?.23:.075,main?enamel:iron,true)
   if(main){
     box(hall,[x,y,eaves/2],.28,.31,eaves,enamel)
     const brace=x+(ridge-x)*.16
     rod(hall,[x,y,eaves-.97],[brace,y,roofHeight(brace)],.14,enamel,true)
   }
 }
 const strip=span/12
 for(let i=-6;i<=6;i++){
   const x=ridge+i*strip
   const fascia=Math.abs(i)===6
   box(hall,[x,front+depth/2,roofHeight(x)+.045],fascia?.28:.119,depth,fascia?.32:.21,enamel)
 }
 for(const side of [-1,1])for(let i=0;i<6;i++){
   if(i===2)continue
   const x=ridge+side*(i+.5)*strip
   box(hall,[x,front+depth/2,roofHeight(x)+.17],strip*Math.hypot(1,slope),depth,.16,walnut).rotation.y=side*Math.atan(slope)
 }
 gableWall(front-.11,eaves,.22)
 // Rear inspection gallery above the store. Keep the entire right aisle clear up to the stairs.
 const deckTop=3.79,edge=rear-2.5,postY=edge+.12
 box(hall,[ridge,(rear+edge)/2,deckTop-.1],span,rear-edge,.2,graphite)
 for(const y of [postY,rear-.22])box(hall,[ridge,y,deckTop-.31],span,.21,.24,enamel)
 for(const x of [west+.25,-10.5,-7.5,-4.5,0,4.5,7.5,10.5,east-.25]){
   for(const y of [postY,rear-.22]){
     box(hall,[x,y,(deckTop-.43)/2],.19,.19,deckTop-.43,enamel)
     box(hall,[x,y,.04],.35,.35,.08,graphite)
   }
   box(hall,[x,(rear+edge)/2,deckTop-.31],.17,rear-edge,.22,iron)
 }
 function galleryStairs(){
   function guard(a,b,skipStart=false,skipEnd=false){
     const count=Math.ceil(a.distanceTo(b)/1.25)
     for(let i=skipStart?1:0;i<=count-(skipEnd?1:0);i++){
       const p=a.clone().lerp(b,i/count)
       rod(hall,p,at(p,Z,1.05),.033,graphite)
     }
     for(const z of [.52,1.05])rod(hall,at(a,Z,z),at(b,Z,z),.036,z===1.05?beam:graphite)
   }
   // Two flights share a supported half landing. The landing and gallery are the last treads.
   const risers=11,run=.27,mid=deckTop/2,rise=mid/risers,width=1.24
   const turn=edge-run*(risers-1),end=turn-1.36
   const right=east-.48,upper=right-width,lower=upper-.18-width
   guard(V(west,edge,deckTop),V(upper,edge,deckTop))
   guard(V(right,edge,deckTop),V(east,edge,deckTop))
   box(hall,[(lower+right)/2,(turn+end)/2,mid-.095],right-lower,turn-end,.19,graphite)
   for(const x of [lower,right]){
     for(const y of [end,turn]){
       box(hall,[x,y,(mid-.19)/2],.13,.13,mid-.19,enamel)
       box(hall,[x,y,.04],.25,.25,.08,graphite)
     }
     guard(V(x,end,mid),V(x,turn,mid),false,true)
   }
   guard(V(lower,end,mid),V(right,end,mid),true,true)
   function flight(x,y,z,dir){
     for(let i=0;i<risers-1;i++){
       const front=y+dir*i*run,top=z+(i+1)*rise
       box(hall,[x+width/2,front+dir*run/2,top-.033],width,run,.066,graphite)
       box(hall,[x+width/2,front,top-.03],width,.025,.06,beam)
     }
     for(const side of [x,x+width]){
       const a=V(side,y,z),b=V(side,y+dir*(risers-1)*run,z+mid)
       rod(hall,a,b,.16,enamel,true)
       guard(a,b,false,dir>0)
     }
   }
   flight(lower,edge,0,-1)
   flight(upper,turn,mid,1)
   guard(V(lower+width,turn,mid),V(upper,turn,mid),true,true)
 }
 galleryStairs()
 // Recessed station clock. Depth runs toward the room along local -Y.
 function stationClock(){
   const clock=group(hall,[.9,rear-.175,6.7])
   clock.scale.setScalar(.5)
   box(clock,[0,.31,0],.62,.12,1.95,iron)
   const casework=tint(lacquer(0x291911),0x132439)
   const ink=mat(0x201b1a,.28,.42)
   const ivory=tint(new T.MeshPhysicalMaterial({color:0xffe2a7,roughness:.55,clearcoat:.26,clearcoatRoughness:.19}),
     0xffd18c)
   nightEmission(ivory,.45,.195,.046)
   const center=depth=>V(0,-depth,0)
   function disc(radius,depth,thickness,finish){
     mesh(clock,new T.CylinderGeometry(radius,radius,thickness,96),finish,center(depth))
   }
   disc(1.68,.03,.58,casework)
   disc(1.58,.33,.06,brass)
   disc(1.42,.365,.035,ivory)
   for(const [radius,depth,width,finish] of [
     [1.64,.305,.048,gold],[1.53,.36,.091,brass],[1.44,.413,.036,gold],
     [1.397,.391,.019,ink],[1.33,.385,.008,brass],[1.036,.385,.006,brass]
   ])ring(clock,center(depth),Y,radius,width,finish,96)
   for(let i=0;i<60;i++){
     const a=i*tau/60,d=V(sin(a),0,cos(a)),hour=i%5===0
     const p=center(hour?.413:.395)
     rod(clock,at(p,d,hour?1.09:1.23),at(p,d,1.315),hour?.066:.024,ink,true)
     if(hour)hub(clock,at(center(.46),d,1.53),Y,.035,.044,gold)
   }
   for(const [angle,length,width,depth] of [[-pi/3,.84,.105,.477],[pi/3.6,1.19,.072,.56]]){
     const d=V(sin(angle),0,cos(angle)),p=center(depth)
     rod(clock,at(p,d,-.18),at(p,d,length),width,ink,true)
     const inset=at(p,Y,-width*.5)
     rod(clock,at(inset,d,.22),at(inset,d,length-.1),.015,gold,true)
   }
   disc(.142,.51,.26,brass)
   disc(.091,.66,.05,red)
   disc(.035,.69,.024,gold)
 }
 stationClock()
 await progress?.(0.8, 'Stocking the workshop')
 // Parts bins face the picking aisle between the racks and gallery posts.
 function storageBay(x){
   const rack=group(hall,[x,rear-.76,0])
   for(const s of [-1,1]){
     for(const y of [-.39,.39]){
       box(rack,[s*1.12,y,1.43],.096,.09,2.86,graphite)
       box(rack,[s*1.12,y,.045],.19,.18,.09,zinc)
     }
     for(let j=0;j<4;j++){
       const y=j%2?.37:-.37
       rod(rack,[s*1.12,y,.15+j*.66],[s*1.12,-y,.81+j*.66],.045,zinc,true)
     }
   }
   for(let j=0;j<4;j++){
     const z=.19+j*.68
     box(rack,[0,0,z],2.18,.76,.055,zinc)
     for(const y of [-.39,.39])box(rack,[0,y,z-.03],2.15,.08,.112,beam)
     for(const s of [-1,1])hub(rack,V(s*1.025,-.433,z-.03),Y,.021,.016,steel)
     for(let k=0;k<3;k++){
       if(rand()<.18)continue
       const x=(k-1)*.69,h=rand()<.5?.29:.43
       const bin=bins[Math.floor(rand()*bins.length)]
       box(rack,[x,0,z+.03+h/2],.59,.62,h,bin)
       box(rack,[x,0,z+.03+h],.63,.65,.05,graphite)
       box(rack,[x,-.32,z+h-.065],.21,.025,.06,iron)
       box(rack,[x-.18,-.316,z+.104],.13,.017,.063,white)
     }
   }
 }
 for(const x of [-12,-9,-6,-3,3,6,9,12])storageBay(x)
 const light=mat(0xfff3dd)
 nightEmission(light,510,225,71)
 const pendants=[[-4,12,5.7],[-4.5,0,7.8],[4,6,7.3]]
 for(const [x,y,z] of pendants){
   rod(hall,[x,y,z],[x,y,roofHeight(x)],.015,iron)
   mesh(hall,new T.CylinderGeometry(.09,.36,.24,32),enamel,[x,y,z+.12]).rotation.x=pi/2
   hub(hall,V(x,y,z),Z,.334,.021,light)
   ring(hall,V(x,y,z),Z,.356,.018,brass)
 }
 const C=V(-2.56,9.92,2.82),R=.297,az=41*rad,axis=X.clone().applyAxisAngle(Z,az)
 const seat=a=>V(2.04*cos(a),0,2.04*sin(a)),worldPosition=p=>p.applyAxisAngle(Z,az).add(C)
 const exit=worldPosition(seat(-pi/6)),feed=at(C,Z,2.095),deckPos=at(exit,Z,-.875)
 const H=sqrt((R+.056)**2-.201**2)
 const stand=group(fixed,C),wheel=group(scene,C),rotor=group(wheel),deck=group(scene,deckPos)
 wheel.name='Lift wheel';deck.name='Spring launcher'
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
 await progress?.(0.83, 'Assembling marble lift')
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
   const ball=group(scene);ball.name=`Marble ${i+1}`;balls.push(ball)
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
 batch(rotor)
 const spring=group(deck,[.574,0,0]),shoe=group(deck)
 pipe(spring,seq(181,(_,t)=>V(.72*t,.126*cos(12*pi*t),.126*sin(12*pi*t))),.018,red)
 hub(deck,V(.538),X,.181,.072,blue);hub(deck,V(.659),X,.054,.202,steel)
 hub(shoe,V(-.042),X,.156,.048,gold);hub(shoe,V(-.013),X,.127,.026,iron)
 for(const s of [-1,1]){
   rod(deck,[.54,s*.09,-.065],[.54,s*.201,-H],.07,blue,true)
   rod(shoe,[-.046,.085*s,-.082],[-.046,.201*s,-H],.057,blue,true)
   hub(shoe,V(-.046,.201*s,-H),X,.073,.123,gold)
 }
 // The top basket carries the blue marble to the launcher, then returns empty.
 const receiver=2,stopTime=intro+runTime-1.6,loadAngle=2*pi/3
 const tipAngle=t=>1.67*ease(t/.72)*(1-ease((t-1.22)/.65))
 function wheelAngle(t){
   if(t<=arrival)return loadAngle*ease(t/arrival)
   return loadAngle+(tau-loadAngle)*ease((t-intro)/(stopTime-intro))
 }
 const basketAt=(j,angle)=>seat((j-.5)*pi/3-angle)
 function turnWheel(t){
   const angle=wheelAngle(t)
   rotor.rotation.y=angle
   for(let j=0;j<cups.length;j++){
     const p=basketAt(j,angle)
     cups[j].position.copy(p)
     if(j!==receiver)balls[j===3?receiver:j].position.copy(at(worldPosition(p),Z,.055))
   }
   cups[receiver].rotation.y=tipAngle(t-arrival)
 }
 const chute=group(deck),gate=group(deck),guides=[]
 for(const s of [-1,1]){
   const a=V(.22,s*.17,.45),b=V(.84,s*.17,.25)
   guides.push([a,b]);rod(chute,a,b,.028,steel)
   rod(chute,b,[.84,s*.38,.25],.025,blue)
   rod(chute,[.84,s*.38,.25],[.84,s*.38,-H],.028,blue)
   rod(chute,[.84,s*.38,-H],[.84,s*.201,-H],.03,blue)
   rod(chute,a,[.84,s*.38,.25],.02,blue)
   rod(deck,[1.46,s*.41,-H],[1.46,s*.41,1.62],.025,steel)
   rod(deck,[1.46,s*.41,-H],[1.46,s*.201,-H],.03,blue)
   rod(gate,[1.46,s*.29,.36],[1.46,s*.41,.36],.04,gold)
   hub(gate,V(1.46,s*.41,.36),Z,.048,.19,blue)
 }
 box(gate,[1.46,0,.36],.06,.6,1.02,red)
 const sampleHz=60,substeps=30,lastSample=runTime*sampleHz
 const marbleShape=P=>P.ColliderDesc.ball(R).setMassProperties(1,V(),V().setScalar(.001),Q())
 function basketShape(P,world,body,friction){
   for(const {geometry:g} of cups[receiver].children)
     world.createCollider(P.ColliderDesc.trimesh(g.attributes.position.array,new Uint32Array(g.index.array)).setFriction(friction),body)
 }
 // Simulate the tip in the launcher's local frame, with the shoe latched.
 function* transfer(P){
   const stage=new P.World({x:0,y:0,z:-9.81})
   stage.timestep=1/600
   try{
     const cup=stage.createRigidBody(P.RigidBodyDesc.kinematicPositionBased().setTranslation(0,0,.875))
     basketShape(P,stage,cup,.38)
     for(const [a,b] of guides){
       const d=b.clone().sub(a)
       stage.createCollider(P.ColliderDesc.capsule(d.length()/2,.028)
         .setRotation(Q().setFromUnitVectors(Y,d.normalize())).setTranslation(...a.clone().lerp(b,.5).toArray()))
     }
     for(const s of [-1,1])stage.createCollider(P.ColliderDesc.capsule(1,.056)
       .setRotation(Q().setFromUnitVectors(Y,X)).setTranslation(1.455,s*.201,-H))
     stage.createCollider(P.ColliderDesc.cuboid(.03,.30,.51).setTranslation(1.46,0,.36))
     stage.createCollider(P.ColliderDesc.cylinder(.013,.127).setRotation(Q().setFromUnitVectors(Y,X)).setTranslation(.823,0,0))
     const marble=stage.createRigidBody(P.RigidBodyDesc.dynamic().setTranslation(0,0,.93))
     stage.createCollider(marbleShape(P).setFriction(.24),marble)
     const turn=Q().setFromAxisAngle(Z,az)
     for(let i=0;;i++){
       const p=V().copy(marble.translation())
       const sample={pos:p.applyQuaternion(turn).add(deckPos),q:turn.clone().multiply(Q().copy(marble.rotation())).multiply(turn.clone().invert())}
       if(i===loadTime*sampleHz)return sample
       yield sample
       for(let j=1;j<=10;j++){
         cup.setNextKinematicRotation(Q().setFromAxisAngle(Y,tipAngle((i+j/10)/sampleHz)))
         stage.step()
       }
     }
   }finally{stage.free()}
 }
 await progress?.(0.87, 'Joining workshop meshes')
 batch(fixed)
 camera.up.copy(Z)
 const hero=balls[3]
 function timeline(source,decorate){
   const frames=[]
   hero.children[0].geometry.addEventListener('dispose',()=>source.return())
   return end=>{
     while(frames.length<=end){
       const sample=source.next().value
       if(decorate)Object.assign(sample,decorate(sample,frames.at(-1)))
       frames.push(sample)
     }
     return frames
   }
 }
 const loading=timeline(transfer(RAPIER))
 function placeMarble(t){
   gate.position.z=.98*ease((t-intro+.42)/.4)*(1-ease((t-intro-.25)/.4))
   if(t<arrival){
     hero.position.copy(at(worldPosition(cups[receiver].position.clone()),Z,.055))
     hero.quaternion.identity()
     return
   }
   const f=Math.min(t-arrival,loadTime)*sampleHz,i=Math.floor(f),end=Math.ceil(f),poses=loading(end)
   if(t>=intro)hero.quaternion.multiply(poses[end].q)
   else{
     hero.position.lerpVectors(poses[i].pos,poses[end].pos,f-i)
     hero.quaternion.slerpQuaternions(poses[i].q,poses[end].q,f-i)
   }
 }
 // Control points in the hall's frame, so the aisles and the window line are easy to follow.
 function skyline({curve,loop,depart}){
   curve(depart(2.85),[-4.2,17.6,3.8],[.5,17.6,4.6])
   curve([6,17.6,5.54],[11.5,15,1.25],[11.5,10,1.25])
   loop(3.45,1.65)
   curve([13.15,5,1.25],[6.5,2,1.3],[2.2,4,2.1])
   curve([-2.1,6,2.9],[-1.2,16.2,7.8],[-8.3,16.2,7.8])
   curve([-12.7,16.2,7.8],[-12.4,8.7,4.2],[-11.1,4.6,2.9])
   curve([-9.8,.5,1.6],[-6,-4,1.5],[-.5,-4,1.5])
   loop(1.65,-1.6)
   curve([5,-5.6,1.5],[9.8,-2,6.6],[9.8,2.7,7.1])
   curve([9.8,7.4,7.6],[7.9,13.1,3.1],[3.7,13.1,2.4])
   curve([-.5,13.1,1.7],[-3.6,9.7,2],[-3.6,5.6,3.6])
   curve([-3.6,1.5,5.2],[-1.2,-1.1,7.7],[1.9,-.2,7.7])
   curve([5,.7,7.7],[4.7,5.8,6.1],[1.3,6.5,6.5])
   curve([-2.1,7.2,6.9],[-4.2,6.8,7.4],[-5.8,6.8,7.4])
 }
 function cyclone({curve,coil,loop,depart}){
   curve(depart(2.35),[-6.7,15.6,1.2],[-9.25,15.6,1.8])
   curve([-11.8,15.6,2.4],[-12.3,13,3.2],[-12.3,10,3.7])
   curve([-12.3,7,4.2],[-12.3,2,6.667],[-12.3,-1,6.4])
   coil(-8,-1,4.3,Math.PI,2,6.4,1.6)
   curve([-12.3,-4.5,1.29],[-9.8,-7.1,1.4],[-5,-7.1,1.4])
   loop(2.8,-1.8)
   curve([-2,-8.9,1.4],[.5,-5.1,1.7],[3.5,-5.1,1.7])
   loop(1.48,1.55)
   curve([6,-3.55,1.7],[4,1,3.3],[7,1,3.7])
   curve([10,1,4.1],[12,3.2,4.2],[12,6,4.5])
   curve([12,8.8,4.8],[11.9,15.5,2.2],[7,15.5,1.7])
   curve([2.1,15.5,1.2],[1,12,1.1],[1,9,1.4])
   coil(5,9,4,Math.PI,2,1.4,6.9)
   curve([1,6,7.23],[-.8,3.3,7.6],[-4.1,3.3,7.6])
   curve([-7.4,3.3,7.6],[-11.6,2.9,7.4],[-11.6,4.95,7.3])
   curve([-11.6,6.55,7.22],[-10.55,6.8,7.1],[-9.55,6.8,7.1])
 }
 function buildTrack(id){
   const track=group(scene),route=routes[id],classic=id===0
   track.name=route.name
   const paint=route.color?lacquer(route.color):red
   const launchLength=2.075
   const pts=seq(53,(_,u)=>at(deckPos,axis,.455+launchLength*u)),last=()=>pts.at(-1)
   function bend(b,c,d,n=130){
     const bez=new T.CubicBezierCurve3(last(),vec(b),vec(c),vec(d))
     for(let i=1;i<n;i++)pts.push(bez.getPoint(i/(n-1)))
   }
   const launchEnd=pts.length-1
   const loopSide=[],bankWeight=[],loops=[]
   let start=launchEnd,turn=0,spiral=0
   if(classic){
     bend(at(last(),axis,.92),[2.395,13.22,.918],[2.395,10.69,.907],90)
     bend([2.395,8.84,.899],[-.66,8.4,.91],[-.66,6.81,.818])
     bend([-.66,5.22,.726],[.21,4.21,.66],[1.57,4.06,.66],160)
     start=pts.length-1
     for(let i=1;i<=420;i++){
       const t=tau*i/420
       const loop=V(2.09*sin(t),-.23*t,2.09*(1-cos(t)))
       pts.push(loop.add(pts[start]))
     }
     bend(last().clone().add(V(1,-.11,0)),[5.5,2.33,1.39],[5.5,.54,1.76])
     bend([5.5, -1.28, 2.14],[2.61, -1.98, 2.89],[1.51, -0.5, 2.91])
     bend([0.69, 0.6, 2.93],[1.16, 1.82, 2.69],[1.28, 3.4, 2.59])
     bend([1.4, 4.98, 2.49],[1.31, 5.85, 1.94],[1.43, 7.36, 1.94])
     turn=pts.length-1-start
     for(let i=1;i<=390;i++){
       const t=tau*i/390,h=1-cos(t)
       pts.push(V(1.43+.205*t,7.36+1.83*sin(t),1.94+1.83*h))
     }
     bend([2.95, 9.42, 1.94],[2.78, 11.45, 4.41],[0.85, 10.56, 4.84])
     bend([-1.08, 9.67, 5.27],[-1.55, 6.51, 3.12],[-3.98, 5.64, 2.92])
     bend([-5.94, 4.63, 2.72],[-6.46, 4.45, 4.33],[-6.44, 6.44, 5.09])
     bend([-6.42, 8.43, 5.85],[-4.92, 11.14, 6.24],[-3.85, 12.13, 6.47])
     bend([-2.01, 13.12, 6.7],[0.2, 14.52, 5.24],[2.55, 14.26, 4.48])
     bend([4.9, 14.0, 3.72],[5.99, 12.43, 2.5],[7.32, 10.52, 1.22])
     bend([8.65, 8.61, -0.06],[10.41, 7.44, 0.74],[10.41, 5.42, 1.17])
     spiral=pts.length-1-start
     for(let i=1;i<=720;i++){
       const t=3*pi*i/720
       pts.push(V(7.52+2.89*cos(t),5.42-2.89*sin(t),1.17+.536*t))
     }
     bend([4.63, 6.94, 6.505],[5.19, 9.08, 7.34],[3.91, 9.12, 7.34])
     bend([3.27, 9.14, 7.34],[3.06, 7.92, 6.925],[2.36, 8.06, 6.925])
     bend([1.58, 8.286, 6.925],[0.853, 8.469, 6.919],[0.2, 8.734, 6.881])
     bend([-0.45, 8.998, 6.843],[-0.84, 9.25, 6.65],[-1.58, 9.6, 6.48])
     bend([-2.32,9.95,6.31],at(feed,Z,1.184),at(feed,Z,.738))
   }else{
     const point=p=>vec(p).applyAxisAngle(Z,hall.rotation.z)
     const forward=V()
     function curve(b,c,d){
       const handle=point(c),end=point(d)
       bend(point(b),handle,end,199)
       forward.subVectors(end,handle).normalize()
     }
     // Spread the entry and exit sideways, keeping both tangents level.
     function loop(radius,offset){
       const base=last()
       const across=Z.clone().cross(forward)
       const steps=3*Math.ceil(tau*radius/.105)
       const first=pts.length-1
       const center=at(at(base,Z,radius),across,offset/2)
       const inward=V(ridge,(front+rear)/2).applyAxisAngle(Z,hall.rotation.z).sub(center)
       const normal=across.clone().multiplyScalar(Math.sign(across.dot(inward)))
       loops.push({first,end:first+steps,center,normal,radius})
       const transition=42
       for(let k=0;k<=transition;k++){
         bankWeight[first-k]=bankWeight[first+steps+k]=ease(k/transition)
       }
       loopSide[first]=across
       for(let i=1;i<=steps;i++){
         const u=i/steps,t=tau*u
         const p=at(base,forward,radius*sin(t)).addScaledVector(across,offset*ease(u))
         p.z+=radius*(1-cos(t))
         pts.push(p)
         loopSide[pts.length-1]=across
       }
     }
     function coil(x,y,r,angle,laps,z0,z1){
       for(let i=1;i<=540*laps;i++){
         const u=i/(540*laps),a=angle+tau*laps*u
         pts.push(point([x+r*cos(a),y+r*sin(a),z0+(z1-z0)*u]))
       }
     }
     const depart=length=>at(last(),axis,length).applyAxisAngle(Z,-hall.rotation.z)
     if(id===1)skyline({curve,loop,depart})
     else cyclone({curve,coil,loop,depart})
     bend(at(last(),X.clone().applyAxisAngle(Z,hall.rotation.z),id===1?-.97:.97),at(feed,Z,1.84),at(feed,Z,.738))
   }
   const dist=[0],up=[],side=[],dir=[]
   pts.forEach((p,i)=>{
     if(i)dist.push(dist[i-1]+p.distanceTo(pts[i-1]))
     const d=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize()
     const j=i-start,k=j-turn-390,s=dist[i]
     let a=Z.clone().cross(d).normalize()
     // A horizontal cross product flips at the verticals. Project the loop's
     // axle onto the normal plane instead, so the chassis turns with the rails.
     if(loopSide[i])a=at(loopSide[i],d,-loopSide[i].dot(d)).normalize()
     else if(!classic){
       // Bank into the local turn and level out at the launcher and drop.
       const before=pts[Math.max(0,i-18)],after=pts[Math.min(i+18,pts.length-1)]
       const turnIn=V().subVectors(p,before).normalize()
       const turnOut=V().subVectors(after,p).normalize()
       const bank=Math.atan(4*turnIn.cross(turnOut).z)*ease((s-launchLength)/1.8)*ease(p.distanceTo(last())/2)
       if(i>=pts.length-2)a=side[i-1].clone()
       else a.applyAxisAngle(d,bank*(bankWeight[i]??1))
     }else if(j<0)a.applyAxisAngle(d,rad*(10*exp(-(((s-3.69)/1.64)**2))*clamp((s-launchLength)/1.24)**2-26*exp(-(((s-9.48)/1.13)**2))))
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
   const runningFriction=.12,tubes=[],guards=group(track)
   function trackTube(parent,line,radius,n=10,friction=.04){
     const tube=pipe(parent,line,radius,steel,n)
     tubes.push({geometry:tube.geometry,friction})
   }
   for(const s of [-1,1]){
     trackTube(track,thin(pts.map((_,i)=>rail(i,s))),.056,14,runningFriction)
     trackTube(guards,thin(pts.map((p,i)=>at(p,side[i],s*.334))),.028)
   }
   if(start>launchEnd)trackTube(guards,thin(pts.slice(launchEnd,start+1).map((p,i)=>at(p,up[i+launchEnd],.336))),.029)
   guards.name='Enclosed guide rails'
   for(let i=0,next=0;i<pts.length;i++)if(dist[i]>=next){
     next+=1.6
     for(const sign of [-1,1]){
       const outer=at(pts[i],side[i],sign*.334)
       rod(guards,outer,at(outer,up[i],-H),.021,blue)
       rod(guards,at(outer,up[i],-H),rail(i,sign),.021,blue)
     }
     if(i>=launchEnd&&i<start)ring(guards,pts[i],dir[i],.363,.019,blue)
   }
   batch(guards)
   const spine=pts.map((p,i)=>at(p,up[i],-.479))
   const spineRadius=.079
   pipe(track,thin(spine.slice(start)),spineRadius,paint)
   trackTube(track,thin(pts.map((p,i)=>at(p,up[i],.336)).slice(start)),.029)
   function support(p,offset=0){
     const foot=V(p.x+offset,p.y,.08)
     box(track,foot,.47,.4,.16,white);box(track,at(foot,Z,.095),.36,.28,.05,blue)
     rod(track,foot,p,.08,blue);hub(track,at(foot,Z,.16),Z,.109,.11,gold)
     for(const x of [-.139,.139])for(const y of [-.1,.1])
       hub(track,foot.clone().add(V(x,y,.129)),Z,.022,.018,gold)
     hub(track,p,Z,.094,.12,gold)
   }
   const feet=classic?[.16,2.19,3.08,4.7,6.25,8.36,10.54,12.49,dist[start]-.35]:[.16,1.88]
   for(const w of feet){
     const i=dist.findIndex(x=>x>=w)
     rod(track,at(rail(i,1),up[i],-.088),at(rail(i,-1),up[i],-.088),.11,blue,true)
     support(at(pts[i],up[i],-H-.09))
   }
   for(let i=start,k=0;i<pts.length;i++){
     if(dist[i]-dist[start]<.08+k*.55)continue
     for(const s of [-1,1]){
       const a=at(at(pts[i],side[i],s*.235),up[i],-.343)
       rod(track,spine[i],a,.034,blue);hub(track,a,dir[i],.051,.075,gold)
     }
     if(k++%3===0){
       ring(track,pts[i],dir[i],.42,.027,blue)
       rod(track,at(pts[i],up[i],.35),at(pts[i],up[i],.42),.033,gold)
       hub(track,spine[i],dir[i],spineRadius+.009,.082,gold)
       for(const s of [-1,1])ring(track,at(spine[i],dir[i],s*.037),dir[i],spineRadius+.009,.006,gold,16)
     }
     if(dist.at(-1)-dist[i]<1)ring(track,pts[i],dir[i],.438,.034,red)
   }
   function suspend(i,height){
     ring(track,pts[i],dir[i],.42,.03,blue)
     const q=at(pts[i],up[i],height),a=q.clone().applyAxisAngle(Z,-hall.rotation.z)
     a.y=Math.round(a.y/rafterStep)*rafterStep;a.z=roofHeight(a.x)
     rod(track,q,a.applyAxisAngle(Z,hall.rotation.z),.023,iron)
   }
   if(classic){
     const mounts=[0,87,333,420,512,625,730,775,936,1131,1296,1420,1544,1610,1710,1830,1960,2080,2190,2300,2420,2530,2670,2770,2900,3030,3170,3270,3380,3490]
     for(const j of mounts){
       const i=j+start,p=spine[i]
       if(p.z>4.2||j===1131||j===1544)suspend(i,j===1131?-.42:.42)
       else support(p,j===87?1.06:j===333?-1.06:0)
     }
   }else{
     // Hang upper turns from the rafters when a floor column would hit a lower turn.
     function clear(i,p,sign){
       for(let j=0;j<pts.length;j+=3){
         if(Math.abs(dist[i]-dist[j])<1.3)continue
         const q=pts[j]
         if((q.z-p.z)*sign>-.55&&(q.x-p.x)**2+(q.y-p.y)**2<.86**2)return false
       }
       return true
     }
     let next=dist[start]+2
     for(let i=start;i<pts.length&&dist[i]<dist.at(-1)-1.9;i++){
       if(dist[i]<next)continue
       if(loopSide[i]&&up[i].z<-.96&&clear(i,spine[i],1)){
         suspend(i,-.42)
         next=dist[i]+3.65
         continue
       }
       if(up[i].z<.6)continue
       if(spine[i].z<4.2&&clear(i,spine[i],-1))support(spine[i])
       else if(clear(i,pts[i],1))suspend(i,.42)
       else if(clear(i,spine[i],-1))support(spine[i])
       else continue
       next=dist[i]+3.65
     }
   }
   batch(track)
   function* simulate(P){
     const world=new P.World({x:0,y:0,z:-9.81})
     world.timestep=1/(sampleHz*substeps)
     world.integrationParameters.normalizedPredictionDistance=.00015
     try{
       for(const {geometry:g,friction} of tubes){
         world.createCollider(P.ColliderDesc.trimesh(g.attributes.position.array,new Uint32Array(g.index.array),
           P.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(friction)
           .setFrictionCombineRule(P.CoefficientCombineRule.Min).setRestitution(.35))
       }
       const base=world.createRigidBody(P.RigidBodyDesc.fixed())
       const tip=at(deckPos,axis,1.356),stroke=.52
       const bodyAt=p=>world.createRigidBody(P.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z))
       const piston=bodyAt(at(tip,axis,-stroke))
       world.createCollider(P.ColliderDesc.cylinder(.013,.127).setRotation(Q().setFromUnitVectors(Y,axis))
         .setTranslation(...axis.clone().multiplyScalar(-.013).toArray()).setFriction(.46).setMass(.2),piston)
       const joint=world.createImpulseJoint(P.JointData.prismatic(tip,V(),axis),base,piston,true)
       joint.setLimits(-stroke,0)
       joint.configureMotorModel(P.MotorModel.ForceBased)
       joint.configureMotorPosition(0,route.spring,3)
       const ball=bodyAt(at(tip,axis,R-stroke))
       world.createCollider(marbleShape(P).setFriction(runningFriction).setRestitution(.35),ball)
       const receiverAt=t=>worldPosition(basketAt(receiver,wheelAngle(t)))
       const catchBody=world.createRigidBody(P.RigidBodyDesc.kinematicPositionBased()
         .setTranslation(...receiverAt(intro).toArray()).setRotation(Q().setFromAxisAngle(Z,az)))
       basketShape(P,world,catchBody,.51)
       for(let i=0;;i++){
         const sample={velocity:V().copy(ball.linvel()),pos:V().copy(ball.translation()),q:Q().copy(ball.rotation()),
           press:tip.clone().sub(piston.translation()).dot(axis)}
         if(i===lastSample)return sample
         yield sample
         for(let j=1;j<=substeps;j++){
           const t=intro+(i+j/substeps)/sampleHz
           if(t<=stopTime)catchBody.setNextKinematicTranslation(receiverAt(t))
           world.step()
         }
       }
     }finally{world.free()}
   }
   // Use distance along the track for look-ahead, independent of its tessellation.
   function tangentAt(index,metres){
     const s=dist[index]+metres
     while(index+1<pts.length&&dist[index]<s)index++
     while(index>0&&dist[index]>s)index--
     if(index===pts.length-1)return dir[index].clone()
     return dir[index].clone().lerp(dir[index+1],clamp((s-dist[index])/(dist[index+1]-dist[index]))).normalize()
   }
   // Leave space for the boom when a route reaches the front window bays.
   const wideAisle=pts.some(p=>p.clone().applyAxisAngle(Z,-hall.rotation.z).y<followFront+3)
   // Look back into the hall when the first loop runs along the front wall.
   const frontLoop=loops.length>0&&loops[0].center.clone().applyAxisAngle(Z,-hall.rotation.z).y<0
   const approachView=frontLoop?V(-.8,4.2,.47):V(0,2.8,.81)
   const approachScale=frontLoop?1.32:.96
   function follow({pos,velocity},prev){
     const speed=velocity.length(),drive=ease(speed/3)
     let k=0
     for(let i=1;i<pts.length;i++)if(pts[i].distanceToSquared(pos)<pts[k].distanceToSquared(pos))k=i
     const forward=tangentAt(k,.35+speed*.065).lerp(velocity.normalize(),.55*drive).normalize()
     // The rail pair gives a stable heading even when the ball travels vertically or upside down.
     const course=V().crossVectors(side[k],Z).normalize()
     const flat=V(forward.x,forward.y)
     if(flat.dot(course)<0)flat.negate()
     course.lerp(flat,.6).normalize()
     const heading=prev?prev.heading.clone():course.clone()
     const turn=Math.atan2(heading.x*course.y-heading.y*course.x,heading.dot(course))
     heading.applyAxisAngle(Z,Math.max(-.075,Math.min(.075,turn*.18))*drive)
     const pace=prev?prev.pace+.12*(clamp(speed/20)-prev.pace):0
     // Dolly in and out with distance travelled. Ease off at launch and on final approach.
     const progress=dist[k]/dist.at(-1)
     const envelope=ease((progress-.17)/.14)*ease((.96-progress)/.13)
     const push=envelope*cos(tau*(progress-.32)/.23)
     const aim=V().crossVectors(heading,Z).addScaledVector(heading,-.48-.35*pace)
     aim.z=.67-.12*push
     aim.normalize()
     // Let the marble fall into the basket within the frame.
     const landing=ease(1-(dist.at(-1)-dist[k])/1.25)
     const catchPoint=feed.clone().lerp(last(),.5)
     const center=pos.clone().lerp(catchPoint,landing)
     // Shorten the boom when a neighbouring section crosses the line of sight.
     const delta=V()
     const distance=3.5+1.1*pace-1.55*push
     let reach=distance
     for(let i=0;i<pts.length;i+=3){
       if(Math.abs(dist[i]-dist[k])<1.25)continue
       for(const line of [pts,spine]){
         delta.copy(line[i]).sub(center)
         const along=delta.dot(aim)
         if(along<=0||along>reach+1)continue
         const clearance=delta.addScaledVector(aim,-along).length()-(line===pts ? .48 : .14)
         if(clearance<.42){
           const limit=Math.max(1.45,along-.28)
           reach=Math.min(reach,limit+ease(clearance/.42)*Math.max(0,distance-limit))
         }
       }
     }
     const boom=prev ? prev.boom+(reach-prev.boom)*(reach<prev.boom ? .35 : .1):reach
     // Keep the wider follow shot inside the hall as the track approaches the walls.
     const local=center.clone().applyAxisAngle(Z,-hall.rotation.z)
     const open=ease(progress/.51)
     const view=aim.clone().applyAxisAngle(Z,-hall.rotation.z)
     view.x+=.16*(ridge-local.x)
     view.y+=.105*(followFront-local.y)-.6
     view.z+=.85+1.2*(1-ease(progress/.47))
     // After the last loop, blend back to the normal chase distance.
     let scale=1
     if(loops.length){
       const remaining=dist[loops.at(-1).end]-dist[k]
       const mix=ease((remaining+24)/20)
       const {x,y,z}=approachView
       view.x+=-.32+mix*(x+.32)
       view.y+=-.92+mix*(y+.92)
       view.z*=1.4+mix*(z-1.4)
       scale=.94+(approachScale-.94)*mix
     }
     view.normalize()
     if(prev)view.lerp(prev.view,.93).normalize()
     const wide=open*ease((1-progress)/.08)
     const desired=scale*boom*(1.68+.45*open+.55*wide)
     const range=prev?prev.range+.41*(desired-prev.range):desired
     // Trade elevation for horizontal distance under the sloping roof.
     const across=V(view.x,view.y).normalize()
     const ceiling=followCeiling(local.x+range*view.x)-.9
     const lift=Math.min(view.z*range,ceiling-local.z)
     const eye=local.addScaledVector(across,Math.sqrt(range*range-lift*lift))
     eye.y=Math.max(wideAisle?front+1.4:followFront+.7,eye.y)
     if(wideAisle)eye.y=Math.min(18.8,eye.y)
     eye.z=Math.min(eye.z+lift,followCeiling(eye.x)-.9)
     eye.applyAxisAngle(Z,hall.rotation.z)
     // Look across the loop from the open aisle. Blend by distance along the rail.
     let framingCenter,framingWeight=0
     for(const loop of loops){
       const gap=Math.max(0,dist[loop.first]-dist[k],dist[k]-dist[loop.end])
       const mix=ease(1-gap/18)
       if(mix===0)continue
       const vantage=at(loop.center,loop.normal,loop.radius*3.5+1.6)
       vantage.z+=1.4
       eye.lerp(vantage,.9*mix)
       if(mix>framingWeight){
         framingCenter=loop.center
         framingWeight=mix
       }
     }
     const lead=forward.multiplyScalar((.10+.22*pace)*drive*ease((boom-1.2)/2))
     if(prev)lead.lerp(prev.lead,.8)
     lead.lerp(catchPoint.sub(pos).multiplyScalar(.58),landing)
     const travel=prev?prev.travel+pos.distanceTo(prev.pos):0
     const fast=ease((speed-6)/14)
     const surge=prev?Math.max(0,fast-prev.fast)*ease((speed-prev.speed)*sampleHz/40):0
     return {wideAisle,framingCenter,framingWeight,eye,lead,heading,pace,boom,view,range,speed,travel,fast,surge}
   }
   return {track,riding:timeline(simulate(RAPIER),follow)}
 }
 const tracks=[]
 let active
 // Measure how tightly the ball turns over the next stretch. A straight run needs
 // less room than a bend covering the same distance.
 const horizon=sampleHz,spanFrames=Math.round(.6*sampleHz)
 function bendAmount(a,b){
   const length=b.travel-a.travel
   return length>0?ease((1-a.pos.distanceTo(b.pos)/length)/.36):0
 }
 function framing(ride,i){
   const frame=ride[Math.max(0,i)],offset=V()
   const before=ride[Math.max(0,i-spanFrames/2)],after=ride[Math.max(0,Math.min(lastSample,i+spanFrames/2))]
   const bend=bendAmount(before,after)*ease((after.travel-before.travel-3)/8)
   let response=0
   for(let j=Math.max(1,i-3*horizon);j<=Math.min(lastSample,i+horizon);j++){
     const event=ride[j]
     if(!event.surge)continue
     const end=ride[Math.min(lastSample,j+spanFrames)]
     const chord=end.pos.clone().sub(event.pos)
     const turn=bendAmount(event,end)
     const age=(i-j)/sampleHz
     const distance=Math.max(0,frame.travel-event.travel)
     const release=1-ease(Math.max((distance-16)/26,(age-1)/2))
     const strength=event.surge*release*(.45+.55*turn)
     response+=strength*ease(age+1)
     const pull=strength*ease((age+.9)/1.5)
     const lateral=chord.cross(Z).normalize()
     offset.addScaledVector(lateral,2.5*pull*turn*ease((age+.45)/1.1))
     offset.z+=1.5*pull
   }
   if(response>1)offset.divideScalar(response)
   return {offset,response:clamp(response),bend}
 }
 function shot(ride,i){
   const frame=ride[Math.max(0,i)]
   if(i>=0&&frame.shot)return frame.shot
   const {offset,response,bend}=framing(ride,i)
   const smooth=response+(1-response)*.18*bend
   const radius=sampleHz*(frame.wideAisle ? .48+.15*smooth : .4+.6*smooth)
   const focusRadius=sampleHz*(frame.wideAisle ? .17+.08*smooth : .16+.306*smooth)
   const eye=V(),target=V()
   let weight=0,focusWeight=0
   for(let j=-Math.floor(radius);j<=radius;j++){
     const sample=ride[Math.max(0,Math.min(lastSample,i+j))]
     const w=1+cos(Math.PI*j/radius)
     eye.addScaledVector(sample.eye,w)
     weight+=w
     if(Math.abs(j)<focusRadius){
       const v=1+cos(Math.PI*j/focusRadius)
       const center=sample.framingCenter
       const pull=center ? .8*sample.framingWeight**6 : 0
       target.addScaledVector(sample.pos,v*(1-pull)).addScaledVector(sample.lead,v*(1-pull))
       if(center)target.addScaledVector(center,v*pull)
       focusWeight+=v
     }
   }
   eye.divideScalar(weight).addScaledVector(offset,frame.wideAisle ? .35 : 1).applyAxisAngle(Z,-hall.rotation.z)
   // Give hanging fixtures a wide berth on the aisle side.
   for(const [x,y,z] of pendants){
     const near=ease(1-Math.abs(eye.x-x)/2.5)*ease(1-Math.abs(eye.y-y)/4)
     eye.x+=Math.sign(ridge-x)*.31*near*ease((eye.z-z+1.4)/1.9)
   }
   eye.x=Math.max(west+.7,Math.min(east-.7,eye.x))
   eye.y=Math.max(front+.7,Math.min(rear-.7,eye.y))
   eye.z=Math.min(eye.z,roofHeight(eye.x)-.75)
   eye.applyAxisAngle(Z,hall.rotation.z)
   // Bound the look-ahead by the angular space left around the marble.
   const lead=target.divideScalar(focusWeight).sub(frame.pos)
   const sight=frame.pos.clone().sub(eye),depth=sight.length()
   const along=lead.dot(sight.normalize())
   const tangent=lead.clone().addScaledVector(sight,-along).length()
   const room=Math.max(0,camera.fov*rad*.42-Math.asin(clamp(R/depth)))
   const limit=Math.tan(room)
   if(tangent>limit*(depth+along))lead.multiplyScalar(depth*limit/(tangent-limit*along))
   const result={eye,lead}
   if(i>=0)frame.shot=result
   return result
 }
 // Start closer along the aisle and cut back to the full overview at the end.
 const overview=V(3.1,7,3.45)
 const approach=new T.CubicBezierCurve3(V(5.8,-10.45,6.7),V(-5.4,.65,5.7),V(-1.8,7.8,2.65),V())
 updates.set(scene,(t,preset,id)=>{
   const selected=tracks[id]??=buildTrack(id)
   if(active!==selected){
     if(active)active.track.visible=false
     selected.track.visible=true
     active=selected
   }
   const {riding}=selected
   applyPreset(preset)
   turnWheel(t)
   const time=Math.max(-horizon,Math.min((t-intro)*sampleHz,lastSample))
   const start=Math.floor(time),finish=Math.ceil(time)
   const ride=riding(Math.min(lastSample,finish+horizon+(finish+horizon>0?spanFrames:0)))
   const u=time-start,a=ride[Math.max(0,start)],b=ride[Math.max(0,finish)],press=a.press+(b.press-a.press)*u
   hero.position.lerpVectors(a.pos,b.pos,u);hero.quaternion.slerpQuaternions(a.q,b.q,u)
   placeMarble(t)
   spring.scale.x=1-press/.72;shoe.position.x=1.356-press
   const from=shot(ride,start),to=shot(ride,finish)
   camera.position.lerpVectors(from.eye,to.eye,u)
   const target=V().lerpVectors(from.lead,to.lead,u).add(hero.position)
   const blend=t>=intro+runTime?0:ease(t/arrival)
   if(blend<1){
     approach.v3.copy(from.eye)
     approach.getPoint(t>=intro+runTime?0:.09+.91*blend,camera.position)
     target.lerp(overview,1-blend)
   }
   camera.lookAt(target);camera.updateProjectionMatrix()
   camera.userData.mutracerOrbitTarget=target.toArray()
   const focus=overview.clone().lerp(hero.position,blend).sub(camera.position).dot(camera.getWorldDirection(V()))
   camera.userData.mutracerLens={sensorHeight:30.375,focusDistance:focus,fStop:12-7*blend}
 })
 if(progress){
   await progress(.94,'Building the first track')
   tracks[0]=buildTrack(0)
   tracks[0].track.visible=false
 }
 await progress?.(1, 'Workshop ready')
 return {scene,camera}
}
