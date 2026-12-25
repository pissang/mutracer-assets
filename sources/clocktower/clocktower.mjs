// Synchrony • Y up, metres. 40 frames of cyclic history on each side.
const fps=24, length=576, pad=40, pi=Math.PI, tau=2*pi
const {sin,cos,sqrt}=Math
const mod=(x,n)=>((x%n)+n)%n
const updates=new WeakMap()
export const output={
  fps,duration:(length+2*pad)/fps,size:[1920,1080],tracer:'hardware',spp:8,
  render:{bounces:6,bevel:true,bevelSamples:3},sampleSequence:'frame',
  denoise:'temporal',temporal:{historyRadius:4,postRadius:3,stabilizationRadius:32,stabilizeSparkle:true},
  display:{toneMapping:'agx',toneMappingExposure:.41466,agxContrast:1.4}
}
export function frame({scene,t}){updates.get(scene)(mod(Math.round(t*fps)-pad,length))}

function curve(values,i){
  const j=Math.floor(i), u=i-j
  const [a,b,c,d]=[-1,0,1,2].map(k=>values[mod(j+k,values.length)])
  return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
}
function skyAt(t){
  const i=daylight.findIndex(k=>k[0]>t)
  const a=daylight[i-1],b=daylight[i],u=(t-a[0])/(b[0]-a[0])
  return a.map((x,j)=>x+(b[j]-x)*u)
}

export async function setup({THREE:T,load,noise=false,progress}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42.554175,16/9,.04,90)
  const V=(...a)=>new T.Vector3(...a), Z=V(0,0,1),Y=V(0,1,0)
  const polar=(r,a,z=0)=>[r*cos(a),r*sin(a),z]
  const place=(parent,o,p=[0,0,0])=>{parent.add(o);o.position.fromArray(p);return o}
  function group(parent,name,p){
    const g=place(parent,new T.Group(),p);g.name=name;return g
  }
  const rigid=[]
  function assembly(name,p){
    const g=group(scene,name,p);rigid.push(g);return g
  }
  const material=(name,rgb,roughness=.38,metalness=0,bevel=.003)=>{
    const m=new T.MeshStandardMaterial({color:new T.Color(...rgb),roughness,metalness})
    m.name=name;m.userData.mutracerBevelSize=bevel
    return m
  }
  await progress?.(0, 'Preparing metal finishes')
  const metals={},ready=[]
  for(const [name,[r,g,b,source]] of Object.entries(finishes)){
    const dark=r<.15
    const m=metals[name]=material(name,[r,g,b],dark?.34:.22,dark?.91:.978,dark?.008:.0049)

    if(load?.materialX)ready.push(load.materialX({source}).then(surface=>{m.userData.mutracerMaterialX=surface}))
  }
  const {Blackened_steel:iron,Mill_scale:cast,Gilt_edges:gold,Bored_bronze:bronze,
    Bored_copper:copper,Hammered_copper:rose,Hobbed_steel:steel,Heat_blued_bolts:blue,
    Turned_brass:brass,Lapped_chamfers:polish,Railings:rail,Polished_land:land}=metals
  const stone=material('Sandstone',[.167,.099,.064],.72,0,.014)
  const ink=material('Blued hands',[.00456,.00658,.01188],.25,.66)
  const dial=material('Rose window',[1,.774,.517],.78),glass=material('Clerestory',[1,.482,.13],.5)
  const ember=material('Last ray',[1,.789,.298]),red=material('Enamel',[.52,.018,.004],.23,.2)
  const mesh=(g,geo,m,p)=>place(g,new T.Mesh(geo,m),p)
  const cube=new T.BoxGeometry(),shapes=new Map()
  function box(g,m,p,w,h,d,a=0){
    const o=mesh(g,cube,m,p);o.scale.set(w,h,d);o.rotation.z=a;return o
  }
  function drum(g,m,p,r,h,n=32){
    if(!shapes.has(n))shapes.set(n,new T.CylinderGeometry(1,1,1,n).rotateX(pi/2))
    const o=mesh(g,shapes.get(n),m,p);o.scale.set(r,r,h);return o
  }
  function rod(g,m,a,b,r,n=12){
    const d=V(...b).sub(V(...a)),p=V(...a).lerp(V(...b),.5)
    const o=drum(g,m,p.toArray(),r,d.length(),n)
    o.quaternion.setFromUnitVectors(Z,d.normalize());return o
  }
  const sphere=new T.SphereGeometry(1,24,14)
  function ball(g,m,p,r,z=r){const o=mesh(g,sphere,m,p);o.scale.set(r,r,z);return o}
  function lathe(g,m,p,profile,n=80){
    const geo=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),n).rotateX(pi/2)
    return mesh(g,geo,m,p)
  }
  function rim(g,m,p,r,w,h,n=72){
    const b=Math.min(w*.21,h*.21,.019),z=h/2,l=r-w
    return lathe(g,m,p,[[l+b,-z],[r-b,-z],[r,-z+b],[r,z-b],[r-b,z],[l+b,z],[l,z-b],[l,-z+b],[l+b,-z]],n)
  }
  function bolts(g,r,z,n,s,m=bronze){
    for(let i=0;i<n;i++){
      const a=tau*i/n
      drum(g,blue,polar(r,a,z),s*1.36,.28*s,16)
      drum(g,m,polar(r,a,z+.45*s),s,.83*s,6)
      drum(g,ink,polar(r,a,z+.88*s),.46*s,.09*s,10)
    }
  }
  // Sweep a closed profile around the shaft. Each band has its own normals and finish.
  function bands(g,sections,finish){
    const sets=new Map()
    for(let j=0;j<finish.length;j++){
      const m=finish[j]
      if(!sets.has(m))sets.set(m,{xyz:[],idx:[]})
      const {xyz,idx}=sets.get(m),base=xyz.length/3
      for(let i=0;i<sections.length;i++){
        const row=sections[i],a=base+2*i,b=base+2*((i+1)%sections.length)
        xyz.push(...row[j],...row[(j+1)%row.length])
        idx.push(a,b,b+1,a,b+1,a+1)
      }
    }
    for(const [m,{xyz,idx}] of sets){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(idx);geo.computeVertexNormals()
      mesh(g,geo,m)
    }
  }
  function hob(g,n,r,w,h,face){
    const half=h/2,u=r/n,depth=Math.min(.74*u,.259*half)
    const flank=[[.094,1,.039,.49],[.137,.92,.051,.45],[.198,.51,.108,.094],[.246,0,.156,-.32],
      [.299,-.84,.211,-1.08],[.34,-1.14,.266,-1.52],[.397,-1.22,.368,-1.7]]
    const profile=[...flank.map(([s,a,l,d])=>[-s,a,-l,d]).reverse(),...flank],rows=[]
    for(let i=0;i<n;i++)for(const [s,a,l,d] of profile){
      const point=(v,x,z)=>polar(x,(i+v)*tau/n,z)
      const edge=[[1,0],[.81,.222],[.11,.819],[0,1]].map(([v,b])=>
        point(.902*s*(1-v)+.907*l*v,r+2*u*(.968*a*(1-v)+d*v),half-depth*b))
      rows.push([point(.907*l,r-w,-half),...edge.map(([x,y,z])=>[x,y,-z]),...edge.reverse(),point(.907*l,r-w,half)])
    }
    bands(g,rows,[face,polish,land,blue,steel,blue,land,polish,face,cast])
  }
  function web(g){
    const sector=group(g,'Cast web')
    const rows=[]
    for(let i=0;i<72;i++){
      const x=cos(i*tau/72),y=sin(i*tau/72),s=Math.max(Math.abs(x),Math.abs(y)),c=(x**4+y**4)**.25
      const r=1.26+1.78*(1+x/s),a=pi/10*y/s
      const rr=1.26+3.56*(.49+.421*x/c),aa=pi/10*y/c*(.737+.068*x/c)
      rows.push([[0,-.39],[.78,-.39],[.88,-.5],[.956,-.5],[1,-.404],[1,.4],[.965,.51],[.86,.51],[.815,.484],[.753,.35],[.699,.338],[0,.338]]
        .map(([u,z])=>polar(r+(rr-r)*u,a+(aa-a)*u,z*.64)))
    }
    bands(sector,rows.reverse(),[cast,cast,cast,cast,cast,steel,cast,gold,cast,cast,cast])
    sector.rotation.z=pi/10
    for(let i=1;i<10;i++){const o=sector.clone();o.rotation.z+=i*tau/10;g.add(o)}
  }
  function pinion(g,n,r,arms=6,face=bronze){
    hob(g,n,r,.334*r,.303*r,face)
    for(const [m,rad,w,z,h] of [[gold,.751,.105,.156,.054],[bronze,.777,.02,.182,.016],[steel,.674,.037,.128,.074]])
      rim(g,m,[0,0,z*r],rad*r,w*r,h*r)
    for(let i=0;i<arms;i++){
      const a=tau*i/arms
      box(g,cast,polar(.46*r,a),.535*r,.107*r,.21*r,a)
      box(g,bronze,polar(.46*r,a,.108*r),.524*r,.06*r,.02*r,a)
    }
    for(const [rad,z,h,m] of [[.32,0,.354,bronze],[.259,.138,.171,steel],[.214,.199,.098,gold],[.153,.211,.133,ink],[.107,.27,.054,bronze]])
      drum(g,m,[0,0,z*r],rad*r,h*r,rad<.12?8:48)
    bolts(g,.7*r,.185*r,arms,.029*r,blue)
  }
  const fixed=assembly('Tower'), yaw=-.747
  const bed=group(fixed,'Gantry',[1.52,4.46,0]);bed.rotation.y=yaw
  const wheels=axles.map(([name,p])=>assembly(name,p))
  const [great,axle,low,driven,upper,barrel,escape]=wheels
  hob(great,60,5.5,.87,.716,steel)
  web(great)
  await progress?.(0.06, 'Cutting gears')
  for(const [m,r,w,z,h] of [[iron,4.91,.42,0,.7],[bronze,4.711,.101,.322,.131],
      [gold,5.197,.501,.368,.109],[bronze,5.201,.046,.428,.031],[blue,5.138,.02,.421,.011],
      [bronze,4.77,.039,.419,.041],[ink,4.826,.022,.421,.009],[gold,4.676,.041,.356,.108]])
    rim(great,m,[0,0,z],r,w,h,240)
  bolts(great,4.98,.43,30,.079)
  const sunGear=group(bed,'Fixed sun',[0,0,.701])
  hob(sunGear,36,3.46*36/52,.931,.34,bronze)
  rim(sunGear,cast,[0,0,0],1.54,1.14,.311)
  rim(sunGear,steel,[0,0,-1.31],.415,.14,2.812)
  rim(sunGear,iron,[0,0,.16],2.113,.46,.104)
  for(const [r,z,h,m] of [[1.81,0,.548,cast],[1.79,1.01,.131,bronze],[1.737,1.073,.08,steel],
      [1.683,1.1,.128,gold],[1.596,1.094,.131,cast],[1.267,1.185,.135,steel],[1.193,1.218,.159,gold],
      [1.1,1.311,.133,blue],[.976,1.382,.174,bronze],[.913,1.449,.158,steel],[.704,1.488,.31,gold],
      [.567,1.573,.244,ink],[.528,1.695,.189,bronze],[.444,1.848,.193,gold],[.359,1.91,.228,steel]])
    drum(great,m,[0,0,z],r,h,112)
  for(const [r,w,z] of [[1.57,.019,1.164],[1.32,.046,1.168],[.992,.037,1.464],[.69,.049,1.647]])
    rim(great,bronze,[0,0,z],r,w,.023,128)
  bolts(great,1.437,1.17,20,.096);bolts(great,.804,1.536,12,.066,blue)
  const planets=[]
  for(let i=0;i<4;i++){
    const a=i*pi/2+.34,g=assembly('Planet '+i)
    pinion(g,16,3.46*16/52)
    planets.push({g,a,phase:a+pi-(.5-36*a/tau)*tau/16})
    drum(great,iron,polar(3.46,a,.56),.126,1.114)
    for(const z of [.361,1.108]){
      box(great,steel,polar(2.54,a,z),1.88,.205,.108,a)
      box(great,gold,polar(2.54,a,z+.052),1.88,.11,.047,a)
      for(const r of [1.682,3.46]){
        drum(great,bronze,polar(r,a,z),.208,.18)
        drum(great,ink,polar(r,a,z+.096),.123,.124,6)
        drum(great,steel,polar(r,a,z+.161),.07,.018,16)
      }
    }
  }
  drum(great,steel,[0,0,-.317],.198,8.935,64)
  for(const z of [2.099,2.46,3.78,4.215])drum(great,bronze,[0,0,z],.296,.105)
  drum(great,blue,[0,0,4.272],.268,.125)
  drum(great,gold,[0,0,4.367],.182,.097,8)
  drum(great,steel,[0,0,4.419],.09,.04,12)
  pinion(axle,24,.793,6,copper)
  for(const [g,n,r,h,q,u,d] of [[low,20,5.5/3,.97,16,.047,driven],[upper,18,.793*.75,.48,15,.032,barrel]]){
    pinion(g,n,r)
    pinion(group(g,'Compound',[0,0,h]),q,q*u,5,copper)
    drum(g,steel,[0,0,h/2-.167],r*.098,h+1.17)
    pinion(d,q*2,q*2*u,8)
    drum(d,steel,[0,0,-.411],.106,1.322)
  }
  for(const g of [low,upper,barrel,driven,escape]){
    const p=bed.worldToLocal(g.position.clone()),z=p.z-(g===upper||g===low?.78:g===escape?.365:.947)
    for(const dx of [-.144,.144])box(bed,cast,[p.x+dx,(p.y-10.8)/2,z],.095,10.8+p.y,.226)
    rim(bed,bronze,[p.x,p.y,z],.244,.174,.215)
  }
  drum(barrel,gold,[0,0,-.45],.284,.453)
  for(let j=-4;j<=4;j++)rim(barrel,iron,[0,0,-.45+j*.048],.312,.029,.041,48)
  for(const z of [-.687,-.213])drum(barrel,steel,[0,0,z],.359,.044)
  const weight=assembly('Counterweight',[-.599628,-.13,3.584203])
  weight.rotation.y=yaw
  for(let i=0;i<6;i++)box(weight,cast,[0,-.274*i,0],.536,.255,.536)
  for(const s of [-1,1])box(weight,gold,[s*.182,-.683,0],.071,1.73,.56)
  const cable=assembly('Suspension',[-.599628,2.918,3.584203])
  rod(cable,iron,[0,0,0],[0,-1,0],.021)
  pinion(escape,15,.48,5,copper)
  drum(escape,steel,[0,0,-.007],.058,1.08)
  const spider=group(escape,'Escapement',[0,0,.359])
  hob(spider,45,.761,.142,.121,bronze)
  rim(spider,gold,[0,0,.046],.685,.076,.072,128)
  await progress?.(0.22, 'Building escapement')
  for(let j=0;j<9;j++){
    const a=tau*j/9
    box(spider,bronze,polar(.38,a),.525,.059,.09,a)
    box(spider,steel,polar(.38,a,.041),.478,.028,.018,a)
  }
  for(const [r,h,z,m] of [[.207,.165,0,cast],[.176,.113,.098,gold],[.13,.069,.178,blue],[.088,.134,.196,bronze]])
    drum(spider,m,[0,0,z],r,h,r<.09?8:48)
  bolts(spider,.646,.082,18,.023,blue)
  const fork=assembly('Pallet fork',[-.340552568,4.26889658,4.92941904])
  for(const s of [-1,1]){
    rod(fork,steel,[0,0,0],[s*.69,-.352,0],.056)
    rod(fork,bronze,[s*.69,-.352,0],[s*.697,-.559,0],.064)
    drum(fork,gold,[s*.699,-.366,.062],.046,.04,8)
  }
  drum(fork,cast,[0,0,0],.16,.163);drum(fork,gold,[0,0,.084],.128,.065)
  drum(fork,steel,[0,0,-.227],.064,1.28)
  drum(fork,copper,[0,0,.306],.115,.117)
  rod(fork,steel,[0,0,.306],[0,.92,.306],.044)
  drum(fork,brass,[0,.92,.35],.068,.192)
  ball(fork,gold,[0,.92,.446],.074)
  const pivot=[-4.115,10.38,3.18], L=7.34
  const pend=assembly('Pendulum',pivot),link=assembly('Coupler')
  drum(fixed,steel,[-4.115,10.38,2.72],.092,1.215)
  drum(pend,brass,[0,0,0],.185,.219)
  drum(pend,steel,[0,0,.13],.129,.048)
  for(const x of [-.102,0,.102])rod(pend,x?brass:steel,[x,-L,0],[x,-.09,0],x?.026:.055,24)
  for(const y of [-.245,-.565,-1.37,-3.28,-5.1,-L+1.09,-L+.873]){
    rod(pend,copper,[0,y-.082,0],[0,y+.082,0],.145,32)
    for(const z of [-.067,.046])rod(pend,gold,[0,y+z,0],[0,y+z+.021,0],.153,32)
  }
  drum(pend,steel,[0,-.565,.15],.059,.15)
  ball(pend,brass,[0,-.565,.22],.086)
  const bob=group(pend,'Spun bob',[0,-L,0])
  ball(bob,copper,[0,0,0],.651,.485)
  lathe(bob,gold,[0,0,0],[[.578,-.19],[.653,-.095],[.667,-.067],[.667,.072],[.658,.097],[.596,.214],[.58,.199],[.578,-.19]],112)
  lathe(bob,brass,[0,0,0],[[.08,.466],[.495,.302],[.54,.28],[.52,.318],[.467,.361],[.38,.408],[.28,.454],[.20,.477],[.08,.49],[.08,.466]],112)
  for(const [r,z] of [[.562,.261],[.511,.321],[.239,.469],[.216,.477]])rim(bob,gold,[0,0,z],r+.012,.03,.032,112)
  drum(bob,iron,[0,0,.47],.194,.043);drum(bob,gold,[0,0,.50],.15,.028)
  ball(bob,copper,[0,0,.502],.116,.075)
  for(let i=0;i<12;i++)drum(bob,blue,polar(.435,i*tau/12,.366),.019,.034,8)
  rod(bob,steel,[0,-.943,0],[0,.12,0],.042);rod(bob,brass,[0,-.845,0],[0,-.695,0],.096)
  ball(bob,gold,[0,-.936,0],.063)
  const tip=a=>V(0,.92,.446).applyAxisAngle(Z,-a).applyAxisAngle(Y,yaw).add(fork.position)
  const stud=a=>V(0,-.565,.22).applyAxisAngle(Z,-a).add(pend.position)
  const reach=tip(0).distanceTo(stud(0))
  rod(link,steel,[0,0,0],[0,reach,0],.029)
  for(const y of [.07,reach-.32])rod(link,brass,[0,y,0],[0,y+.25,0],.044)
  await progress?.(0.31, 'Glazing clock face')
  // Leaded glazing and chapter ring. Numerals use solid strokes, so no fonts are needed.
  const centre=[-7.45,4.49,-10.35], face=group(fixed,'Clock',centre)
  face.scale.setScalar(2.27)
  drum(face,dial,[0,0,0],1.97,.038,192)
  for(const [m,r,w,z,h] of [[stone,2.32,.33,-.045,.347],[cast,2.15,.176,.088,.223],[bronze,2.044,.058,.184,.147],
    [ink,1.989,.032,.051,.08],[ink,1.857,.026,.067,.036],[ink,1.488,.038,.067,.036],[gold,1.442,.012,.067,.047],
    [ink,.919,.016,.07,.047],[ink,.402,.021,.05,.038]])rim(face,m,[0,0,z],r,w,h,160)
  for(let i=-7;i<=7;i++){
    const x=i*.242,d=2*sqrt(1.92**2-x*x)
    box(face,ink,[x,0,.031],.007,d,.014);box(face,ink,[0,x,.031],d,.007,.014)
  }
  const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
  for(let i=0;i<60;i++){
    const a=pi/2-i*tau/60
    box(face,ink,polar(1.919,a,.062),i%5?.052:.092,i%5?.009:.021,.03,a)
    if(i%5)continue
    rod(face,ink,[0,0,.057],polar(1.48,a,.057),.01,8)
    rim(face,ink,polar(.638,a-pi/12,.067),.389,.015,.026,48)
    const label=numerals[i/5],g=group(face,label,polar(1.67,a,.073))
    g.rotation.z=a-pi/2
    const width=c=>c==='I'?.08:.178
    let x=-[...label].reduce((s,c)=>s+width(c),0)/2
    for(const c of label){
      const u=x+width(c)/2
      if(c==='I')box(g,ink,[u,0,0],.027,.298,.02)
      else for(const s of [-1,1])box(g,ink,[u+(c==='V'?s*.044:0),0,0],s<0?.028:.017,c==='V'?.311:.333,.022,-s*(c==='V'?.29:.46))
      for(const sign of [-1,1])box(g,ink,[u,.149*sign,0],c==='V'&&sign<0?.052:width(c)*.96,.013,.025)
      x+=width(c)
    }
  }
  drum(face,ember,[-.67,-.85,.023],.159,.005,48)
  drum(face,iron,[0,0,.207],.16,.393);drum(face,bronze,[0,0,.398],.128,.059)
  drum(face,gold,[0,0,.441],.072,.058)
  const hands=[1.288,1.697,1.829].map((l,i)=>{
    const g=assembly(['Hours','Minutes','Seconds'][i],[centre[0],centre[1],centre[2]+(.138+.06*i)*2.27])
    g.scale.setScalar(2.27)
    const m=i===2?gold:ink
    box(g,m,[0,l*.36,0],i===2?.016:.059,l*1.21,.041)
    if(i<2){
      rim(g,m,[0,l*.714,0],.106,.03,.049,48)
      box(g,m,[0,l*.895,0],.108,.108,.053,pi/4)
    }
    drum(g,m,[0,-.2*l,0],.063,.041)
    return g
  })
  const belt=group(fixed,'Belt',[-7.45,4.49,-11])
  const span=Math.hypot(12.258493,.03),radius=span/(4*pi)
  belt.rotation.z=Math.atan2(-.03,12.258493)
  for(const sign of [-1,1])box(belt,iron,[span/2,sign*radius,0],span,.069,.302)
  const pulleys=[0,span].map((x,i)=>{
    const g=assembly(i?'Driver':'Clock shaft',belt.localToWorld(V(x,0,0)).toArray())
    drum(g,blue,[0,0,0],radius,.316,64)
    for(const z of [-.19,.19])rim(g,gold,[0,0,z],radius+.059,.145,.062)
    for(let j=0;j<4;j++)box(g,steel,[0,0,.19],.096,radius*1.79,.161,pi*j/4)
    drum(g,steel,[0,0,i?5.3:.42],i?.208:.132,i?10.6:1.25)
    return g
  })
  const pins=Array.from({length:50},(_,j)=>{
    const pin=drum(scene,brass,[0,0,0],.06,.08,12)
    pin.name='Belt pin '+j
    return pin
  })
  const crank=assembly('Pump crank',[.786225,1.67,3.390132])
  const piston=assembly('Pump crosshead'),connecting=assembly('Pump rod')
  rim(crank,cast,[0,0,0],.714,.164,.249)
  rim(crank,bronze,[0,0,.12],.711,.052,.062)
  for(let i=0;i<4;i++)box(crank,cast,[0,0,0],.089,1.204,.169,i*pi/4)
  drum(crank,steel,[0,0,-.2],.105,.72);drum(crank,gold,[0,.381,.25],.052,.27)
  drum(crank,iron,[0,.381,.395],.081,.052,6)
  box(connecting,cast,[.66,0,0],1.319,.155,.143);box(connecting,bronze,[.66,0,.083],1.19,.066,.042)
  for(const x of [0,1.319])rim(connecting,gold,[x,0,0],.146,.055,.178)
  drum(piston,steel,[0,0,0],.084,.249,8)
  rod(piston,polish,[0,0,0],[1.388,0,0],.093,32)

  await progress?.(0.4, 'Building the tower')
  // Stone shell, piers, leaded windows and solar gobo.
  for(const s of [-1,1]){
    box(fixed,stone,[-7.45,4.49+s*10.688,-10.46],10.6,10.95,.508)
    box(fixed,stone,[s<0?-18.95:7.2,5,-10.46],s<0?12.5:18.85,31,.559)
    box(fixed,stone,[s<0?-16:10.1,4,0],.63,30,23)
  }
  const opening=new T.Shape()
  opening.moveTo(-5.35,-5.35);opening.lineTo(5.35,-5.35);opening.lineTo(5.35,5.35);opening.lineTo(-5.35,5.35);opening.closePath()
  const hole=new T.Path();hole.absarc(0,0,4.59,0,tau,true);opening.holes.push(hole)
  mesh(fixed,new T.ShapeGeometry(opening,72),stone,[-7.45,4.49,-10.465])
  for(let i=0;i<36;i++){
    const a=tau*(i+.5)/36
    box(fixed,stone,[-7.45+5.25*cos(a),4.49+5.25*sin(a),-10.27],1.09,.895,.927,a)
  }
  for(const x of [-13.51,-1.36,3.15,7.41,11.82])for(const z of [-8.92,-4.79]){
    if(z>-7&&x<2)continue
    for(const off of [0,-.62,.62]){
      const r=off?.27:.692
      rod(fixed,stone,[x+off,-9,z],[x+off,19,z],r,20)
      for(const y of [-2,1,9.91,14.69])for(const [dy,k] of [[0,1.31],[.24,1.128],[-.28,1.146]])
        rod(fixed,stone,[x+off,y+dy-.119,z],[x+off,y+dy+.119,z],r*k,20)
    }
    for(const y of [1.79,5.78,9.306])rod(fixed,gold,[x,y-.08,z],[x,y+.08,z],.741,28)
  }
  for(let i=0;i<13;i++){
    const x=-14+2.17*i
    box(fixed,stone,[x,12.28,-9.6],2.153,5.04,1.09)
    box(fixed,glass,[x,12.289,-8.99],1.376,3.614,.05)
    for(let j=0;j<5;j++)box(fixed,ink,[x-.662+.331*j,12.289,-8.929],.042,3.614,.083)
    for(let j=0;j<6;j++)box(fixed,ink,[x,10.48+.624*j,-8.907],1.39,.042,.068)
    for(let j=0;j<=12;j++){
      const a=pi*j/12
      box(fixed,stone,[x+.764*cos(a),13.475+.764*sin(a),-8.875],.296,.211,.302,a)
    }
    rim(fixed,ink,[x,13.42,-8.865],.356,.043,.061,32)
  }
  box(fixed,iron,[0,16,-1],27,.71,22);box(fixed,iron,[0,-6.59,-1],29,.29,24)
  for(let i=-8;i<6;i++){
    box(fixed,iron,[i*2.25+.45,7,17.5],i%3?.32:.54,25,.04)
    box(fixed,iron,[i*2.25+1.57,7,17.5],.055,25,.04)
  }
  for(let i=0;i<7;i++)box(fixed,iron,[-3,i*2.6+1.42,17.5],29,i%2?.26:.41,.04)
  function post(g,x,y,z,heavy){
    rod(g,rail,[x,y,z],[x,y+1,z],heavy?.054:.024,8)
    if(!heavy)return
    for(const [h,r,m] of [[.065,.114,iron],[.175,.078,gold],[.907,.069,bronze],[.992,.078,iron]])
      rod(g,m,[x,y+h-.045,z],[x,y+h+.045,z],r,8)
    ball(g,brass,[x,y+1.073,z],.066)
  }
  const stair=group(bed,'Spiral stair',[-9.58,-3.66,5.72])
  rod(stair,iron,[0,-7,0],[0,13,0],.227,32)
  for(let i=-32;i<=64;i++){
    const a=tau*i/22,y=i*.184
    const step=group(stair,'Tread',[0,y,0]);step.rotation.y=a
    const shape=new T.Shape()
    shape.moveTo(.207,-.03)
    for(const [x,z] of [[1.76,-.253],[1.76,.253],[.207,.03]])shape.lineTo(x,z)
    shape.closePath()
    mesh(step,new T.ExtrudeGeometry(shape,{depth:.065,bevelEnabled:false}).rotateX(pi/2),cast)
    box(step,iron,[1.743,-.088,0],.085,.177,.52)
    if(Math.abs(i)<2)continue
    post(step,1.74,0,0,i%4===0)
    if(i!==-2)for(const h of [1,.216,.889])rod(step,h===1?bronze:rail,[1.74,h,0],[1.74*cos(tau/22),h+.184,-1.74*sin(tau/22)],h===1?.048:.024)
    if(i%10===0)rod(step,gold,[0,0,0],[0,.156,0],.267,32)
  }
  for(let j=0;j<10;j++){
    const x=-7.025+j*1.55
    box(bed,cast,[x,-3.867,5.72],1.548,.212,1.708)
    for(let k=0;k<19;k++)box(bed,iron,[x-.733+k*.0814,-3.715,5.72],.034,.095,1.59)
    for(const z of [4.872,6.568]){
      box(bed,gold,[x,-3.71,z],1.548,.093,.089)
      if(j%2===0){
        box(bed,cast,[x-.775,-6.639,z],.237,5.6,.234)
        for(const side of [-1,1])rod(bed,iron,[x-.775,-5.397,z],[x-.775+side*1.578,-3.967,z],.09,8)
      }
      if(j>=(z>5?6:4))continue
      for(let k=-1;k<=1;k++){
        rim(bed,gold,[x+.515*k,-2.98,z],.247,.021,.034,24)
        box(bed,iron,[x+.515*k,-3.222,z],.234,.234,.047,pi/4)
      }
      for(let k=0;k<5;k++)post(bed,x-.775+k*.31,-3.66,z,k===0)
      for(const h of [1,.86,.23])rod(bed,h===1?bronze:rail,[x-.775,h-3.66,z],[x+.775,h-3.66,z],h===1?.046:.021)
    }
  }
  await progress?.(0.57, 'Fitting bearings and pipes')
  // Rear bearings, oil feeds and flanged copper returns.
  for(const z of [-2.65,3.53]){
    for(const s of [-1,1])box(bed,cast,[s*.43,-4.8,z],.52,9.6,.58)
    rim(bed,bronze,[0,0,z],.76,.51,.63)
    bolts(group(bed,'Bearing',[0,0,z]),.633,.324,12,.052)
  }
  for(const x of [-6.5,6.5]){
    box(bed,cast,[x,0,-2.45],.54,20,.611)
    for(let j=-4;j<=4;j++)box(bed,bronze,[x,j*2,-2.45],.614,.103,.702)
  }
  box(bed,iron,[0,6,-2.45],13.55,.51,.584)
  box(fixed,cast,[-4.115,10.38,1.94],.58,.714,.48)
  box(fixed,iron,[-3.89,10.38,.77],.28,.28,2.43)
  // Pump housing, tie bars and the crank bearing sit behind the plunger.
  const pump=group(bed,'Lubricator',[4.964,-2.79,3.246])
  box(pump,iron,[-.99,-.908,0],4.47,.168,1.29)
  for(const x of [-.75,.75]){
    box(pump,cast,[x,-.641,0],.32,.753,1.07)
    box(pump,gold,[x,-.798,0],.532,.102,1.184)
  }
  function sleeve(m,x,r,w,h){
    rim(pump,m,[x,0,0],r,w,h,64).rotation.y=pi/2
  }
  sleeve(cast,0,.444,.327,1.94)
  for(const x of [-.953,-.818,.806,.953]){
    sleeve(gold,x,.516,.393,.109)
    sleeve(bronze,x+.053,.51,.379,.016)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      drum(pump,blue,[x,.474*cos(a),.474*sin(a)],.043,.205,6).rotation.y=pi/2
    }
  }
  for(let i=0;i<8;i++){
    const y=.43*cos(i*pi/4),z=.43*sin(i*pi/4)
    rod(pump,steel,[-.755,y,z],[.755,y,z],.029)
  }
  sleeve(steel,-1.051,.294,.182,.286)
  sleeve(bronze,-1.209,.207,.099,.17)
  function pipe(g,points,r,m){
    mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),64,r,16),m)
  }
  for(const x of [-.64,.64]){
    rod(pump,bronze,[x,.38,0],[x,.614,0],.132,24)
    rod(pump,gold,[x,.586,0],[x,.66,0],.157,24)
  }
  pipe(pump,[[-.64,.628,0],[-.64,.78,0],[-.56,.854,0],[.56,.854,0],[.64,.78,0],[.64,.628,0]],.061,rose)
  pipe(pump,[[.64,.604,0],[.64,.604,.28],[.74,.604,.374],[2.84,.604,.374],[3.08,.36,.374],[3.08,-3,.374]],.09,rose)
  for(const x of [1.21,2.39]){
    const g=group(pump,'Union',[x,.604,.374]);g.rotation.y=pi/2
    drum(g,bronze,[0,0,0],.155,.133);bolts(g,.127,.07,8,.017)
  }
  rod(pump,gold,[.64,.604,.374],[.64,.604,.628],.056)
  rim(pump,red,[.64,.604,.628],.202,.042,.047)
  for(let i=0;i<3;i++)box(pump,red,[.64,.604,.628],.35,.022,.028,i*pi/3)
  for(const x of [2.075,4.85,6.29]){
    box(bed,cast,[x,-4.021,4.11],.229,.278,3.15)
    box(bed,cast,[x,-7.177,4.98],.236,6.589,.238)
    rod(bed,iron,[x,-5.6,4.98],[x,-4.148,2.68],.098)
  }
  box(bed,iron,[1.765,-4.21,2.162],.32,2.84,.33)
  rim(bed,bronze,[1.765,-2.79,2.162],.394,.213,.32)
  for(let i=0;i<8;i++){
    if(i===5)continue
    const x=-3.08+1.55*i
    box(fixed,iron,[x,4.89,-6.21],.324,23,.421)
    for(let j=0;j<5;j++){
      const y=-4+j*3.931
      box(fixed,cast,[x,y,-6.21],.502,.36,.569)
      if(i!==4)rod(fixed,iron,[x,y,-6.21],[x+1.55,y+3.93,-6.21],.079,8)
    }
  }
  for(const y of [-3,2,6,10,14])box(fixed,iron,[2.9,y,-6.31],12.36,.502,.335)
  // Merge meshes only within a single moving coordinate system.
  function batch(root){
    root.updateWorldMatrix(true,true)
    const inverse=root.matrixWorld.clone().invert(),sets=new Map()
    root.traverse(o=>{
      if(!o.isMesh)return
      if(!sets.has(o.material))sets.set(o.material,[])
      sets.get(o.material).push(o)
    })
    root.clear()
    for(const [m,items] of sets){
      const count=items.reduce((n,o)=>n+o.geometry.attributes.position.count,0)
      const xyz=new Float32Array(3*count),nor=new Float32Array(3*count),idx=[]
      let base=0
      for(const o of items){
        const g=o.geometry,tf=inverse.clone().multiply(o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(tf),v=V()
        const n=g.attributes.position.count
        for(let j=0;j<n;j++){
          v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(tf).toArray(xyz,3*(base+j))
          v.fromBufferAttribute(g.attributes.normal,j).applyNormalMatrix(nm).toArray(nor,3*(base+j))
        }
        for(let j=0;j<(g.index?.count??n);j++)idx.push(base+(g.index?g.index.getX(j):j))
        base+=n
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.BufferAttribute(xyz,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3))
      geo.setIndex(idx)
      mesh(root,geo,m).name=root.name+' / '+m.name
    }
  }
  belt.updateWorldMatrix(true,false)
  const beltMatrix=belt.matrixWorld.clone()
  await progress?.(0.7, 'Assembling clockwork')
  for(const g of rigid)batch(g)
  const sky=place(scene,new T.AmbientLight()),sun=place(scene,new T.DirectionalLight())
  const lights=[sun,...lamps.map(([type,p,target,size])=>{
    const o=type==='rect'?new T.RectAreaLight(0xffffff,1,...size):new T.SpotLight(0xffffff,1,0,size*pi/180)
    place(scene,o,p)
    if(o.target)place(scene,o.target,target)
    else o.lookAt(...target)
    return o
  })]
  const mist=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false})
  mist.userData.mutracerVolume={color:[.91,.87,.79],anisotropy:.25,density:.01}
  if(noise)mist.userData.mutracerVolume.noise={
    size:[7,2.4,6],coverage:.58,softness:.32,octaves:4,warp:.35
  }
  const fogBox=new T.Mesh(new T.BoxGeometry(26,20,20.5),mist)
  fogBox.name='Tower mist'
  fogBox.position.set(-3,5,-1.25)
  scene.add(fogBox)
  const point=V(),cameraTracks=shots[0].map((_,k)=>shots.map(p=>p[k]))
  updates.set(scene,i=>{
    const t=i/fps,a=phase[i]*tau/60,beat=ticks[i]%48*pi/24
    wheels.forEach((g,k)=>{
      const [,,,rate]=axles[k]
      g.quaternion.fromArray(axles[k][2]).normalize()
      g.rotateZ(-a*rate)
    })
    for(const p of planets){
      p.g.position.fromArray(polar(3.46,p.a,.701)).applyQuaternion(great.quaternion).add(great.position)
      p.g.quaternion.copy(great.quaternion);p.g.rotateZ(p.phase-2.25*a)
    }
    hands.forEach((g,j)=>g.rotation.z=-(437+phase[i])*tau/[43200,3600,60][j])
    for(const g of pulleys)g.rotation.z=-a
    pins.forEach((pin,j)=>{
      const u=mod(a+j*tau/10,10*pi)
      const x=u<4*pi?u:u<5*pi?4*pi+sin(u):u<9*pi?9*pi-u:sin(u)
      const y=u<4*pi?1:u<5*pi?cos(u):u<9*pi?-1:cos(u)
      pin.position.set(radius*x,radius*y,.14).applyMatrix4(beltMatrix)
    })
    weight.position.y=-curve(payout,i/6)
    cable.scale.y=cable.position.y-weight.position.y
    const angle=.051*cos(beat),end=tip(angle)
    fork.rotation.set(0,yaw,-angle,'YXZ')
    let lo=-.27,hi=.27
    for(let j=0;j<32;j++){
      const q=(lo+hi)/2
      if(stud(q).distanceTo(end)<reach)lo=q
      else hi=q
    }
    pend.rotation.z=-lo
    link.position.copy(end)
    link.quaternion.setFromUnitVectors(Y,stud(lo).sub(end).normalize())
    const crankAngle=beat+.64
    crank.rotation.set(0,yaw,-crankAngle,'YXZ')
    const joint=V(0,.381,.26).applyQuaternion(crank.quaternion).add(crank.position)
    const slide=.381*sin(crankAngle)+sqrt(1.319**2-(.381*cos(crankAngle))**2)
    piston.position.set(slide,0,.26).applyAxisAngle(Y,yaw).add(crank.position)
    piston.rotation.y=yaw
    connecting.position.copy(joint)
    connecting.rotation.set(0,yaw,-Math.asin(.381*cos(crankAngle)/1.319),'YXZ')
    const view=cameraTracks.map(track=>curve(track,i/6))
    camera.position.fromArray(view);camera.lookAt(point.fromArray(view,3))
    camera.userData.mutracerLens={sensorHeight:81,focusDistance:view[6],fStop:9}
    camera.updateProjectionMatrix()
    const track=skyAt(t)
    sky.color.fromArray(track,1);sky.intensity=track[4]
    sun.position.fromArray(track,5)
    dial.emissive.fromArray(track,8);glass.emissive.fromArray(track,11)
    ember.emissive.setRGB(480,378.87,142.87);ember.emissiveIntensity=track[14]
    for(const m of [dial,glass,ember])m.needsUpdate=true
    lights.forEach((o,k)=>{o.color.fromArray(track,15+4*k);o.intensity=track[18+4*k]})
    if(scene.fog)scene.fog.color.copy(sky.color).multiplyScalar(.42)
  })
  await progress?.(0.95, 'Setting clock hands')
  frame({scene,t:pad/fps})
  await Promise.all(ready)
  await progress?.(1, 'Clock ready')
  return {scene,camera}
}

// Camera position, aim and focus at quarter-second intervals.
const shots = [
  [1.92,2.53,12.56,-0.24,3.91,1.27,10.311627],
  [1.860458,2.49128,12.447575,-0.265359,3.857162,1.337103,10.195426],
  [1.751369,2.459957,12.32814,-0.288295,3.804886,1.402417,10.061738],
  [1.594604,2.436573,12.203047,-0.308595,3.753612,1.465473,9.913251],
  [1.393188,2.421539,12.07387,-0.326095,3.703779,1.525844,9.753737],
  [1.151183,2.41513,11.942368,-0.340687,3.655821,1.583151,9.587884],
  [0.873547,2.417485,11.810459,-0.352314,3.610165,1.637061,9.421061],
  [0.565976,2.428613,11.680184,-0.360971,3.567226,1.687293,9.259012],
  [0.234736,2.448386,11.553667,-0.366701,3.527409,1.733611,9.107504],
  [-0.113512,2.476557,11.433078,-0.369598,3.4911,1.77583,8.971945],
  [-0.471894,2.512756,11.320588,-0.369797,3.458665,1.813812,8.857015],
  [-0.833495,2.556505,11.218333,-0.367474,3.430449,1.847467,8.766338],
  [-1.191532,2.607224,11.12837,-0.362843,3.40677,1.876749,8.70225],
  [-1.539515,2.664243,11.052642,-0.356148,3.387917,1.901655,8.665703],
  [-1.871391,2.726815,10.99294,-0.347661,3.374148,1.922225,8.656306],
  [-2.181675,2.794129,10.95087,-0.337675,3.365682,1.938534,8.672516],
  [-2.465562,2.86532,10.927823,-0.3265,3.362703,1.950697,8.711931],
  [-2.719012,2.939488,10.924952,-0.314456,3.365352,1.958859,8.77164],
  [-2.938821,3.01571,10.943147,-0.301867,3.373728,1.963193,8.848585],
  [-3.12266,3.093055,10.983023,-0.289059,3.387882,1.963901,8.939871],
  [-3.269095,3.170599,11.044905,-0.276347,3.407818,1.961206,9.043016],
  [-3.377584,3.247439,11.128823,-0.264038,3.433488,1.955351,9.156102],
  [-3.448442,3.32271,11.234509,-0.252421,3.464794,1.946594,9.277842],
  [-3.482802,3.395592,11.361402,-0.241761,3.501585,1.935206,9.407564],
  [-3.482536,3.465329,11.508653,-0.2323,3.543656,1.921467,9.54512],
  [-3.45018,3.531238,11.675141,-0.224245,3.590749,1.905663,9.690755],
  [-3.388823,3.59272,11.859484,-0.217773,3.642549,1.888081,9.844937],
  [-3.302006,3.649268,12.060061,-0.213019,3.698692,1.86901,10.008181],
  [-3.1936,3.700475,12.275033,-0.210082,3.758759,1.848735,10.180877],
  [-3.067681,3.746041,12.502369,-0.209017,3.822281,1.827537,10.363151],
  [-2.928414,3.785775,12.739871,-0.209836,3.888741,1.805689,10.554749],
  [-2.779927,3.819601,12.985202,-0.21251,3.957575,1.783453,10.754975],
  [-2.626204,3.847553,13.235914,-0.216965,4.028178,1.761083,10.962667],
  [-2.470984,3.869776,13.489476,-0.223085,4.099905,1.738819,11.176212],
  [-2.317668,3.886523,13.743304,-0.230715,4.172076,1.716888,11.393601],
  [-2.169253,3.898146,13.994785,-0.239661,4.243984,1.695504,11.612498],
  [-2.028278,3.905089,14.241305,-0.249699,4.314895,1.674865,11.830327],
  [-1.896791,3.907877,14.480274,-0.26057,4.38406,1.655158,12.044358],
  [-1.776337,3.907106,14.709144,-0.271994,4.450718,1.636552,12.251794],
  [-1.667972,3.903424,14.925434,-0.283672,4.514104,1.619204,12.44984],
  [-1.572294,3.897518,15.126746,-0.295289,4.573456,1.603259,12.635768],
  [-1.489498,3.890096,15.310782,-0.306526,4.628026,1.58885,12.80696],
  [-1.41944,3.881866,15.475358,-0.317066,4.677084,1.576097,12.960945],
  [-1.361734,3.873516,15.618419,-0.326599,4.719933,1.565111,13.095427],
  [-1.315839,3.865696,15.738049,-0.334833,4.755913,1.555995,13.208294],
  [-1.28117,3.858991,15.832487,-0.3415,4.784414,1.548844,13.297638],
  [-1.257201,3.853903,15.900133,-0.346365,4.804882,1.543745,13.361761],
  [-1.243564,3.850827,15.939571,-0.349237,4.816836,1.540782,13.399192],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.24,3.85,15.95,-0.35,4.82,1.54,13.409095],
  [-1.229765,3.847474,15.943581,-0.348888,4.818993,1.537175,13.403492],
  [-1.199983,3.840055,15.924726,-0.345682,4.815986,1.529032,13.387017],
  [-1.152038,3.827984,15.894035,-0.340576,4.811004,1.516065,13.360168],
  [-1.087313,3.811499,15.852111,-0.333765,4.804068,1.498771,13.323444],
  [-1.007191,3.790839,15.799556,-0.325443,4.795202,1.477645,13.277343],
  [-0.913057,3.766245,15.73697,-0.315805,4.784429,1.453182,13.222366],
  [-0.806294,3.737956,15.664956,-0.305044,4.771771,1.42588,13.159011],
  [-0.688286,3.70621,15.584114,-0.293356,4.757251,1.396232,13.087777],
  [-0.560416,3.671248,15.495047,-0.280935,4.740894,1.364735,13.009162],
  [-0.424068,3.633309,15.398357,-0.267974,4.72272,1.331885,12.923666],
  [-0.280626,3.592632,15.294644,-0.254669,4.702754,1.298177,12.831788],
  [-0.131474,3.549457,15.184511,-0.241214,4.681018,1.264107,12.734026],
  [0.022006,3.504023,15.068559,-0.227804,4.657536,1.230171,12.63088],
  [0.178429,3.456569,14.947389,-0.214632,4.63233,1.196863,12.522848],
  [0.336412,3.407335,14.821604,-0.201894,4.605422,1.164681,12.410429],
  [0.494571,3.356561,14.691805,-0.189783,4.576837,1.134119,12.294123],
  [0.651522,3.304485,14.558593,-0.178494,4.546597,1.105673,12.174428],
  [0.805882,3.251348,14.42257,-0.168221,4.514725,1.07984,12.051844],
  [0.956267,3.197388,14.284337,-0.15916,4.481244,1.057114,11.926868],
  [1.101294,3.142845,14.144498,-0.151503,4.446177,1.037991,11.8],
  [1.239578,3.087958,14.003651,-0.145446,4.409546,1.022967,11.67174],
  [1.369737,3.032967,13.862401,-0.141184,4.371375,1.012538,11.542585],
  [1.490386,2.978112,13.721347,-0.13891,4.331687,1.007199,11.413035],
  [1.600142,2.923631,13.581093,-0.138818,4.290504,1.007446,11.283589],
  [1.697621,2.869764,13.442238,-0.141104,4.24785,1.013775,11.154745],
  [1.78144,2.816751,13.305386,-0.145962,4.203748,1.026681,11.027004],
  [1.850215,2.76483,13.171137,-0.153585,4.15822,1.04666,10.900862],
  [1.902562,2.714242,13.040093,-0.16417,4.111289,1.074208,10.776821],
  [1.937098,2.665225,12.912855,-0.177909,4.062979,1.109821,10.655377],
  [1.952438,2.61802,12.790026,-0.194997,4.013312,1.153993,10.537031],
  [1.9472,2.572865,12.672207,-0.21563,3.962312,1.207221,10.422282]
]
const lamps = [
  ["rect",[-6,4,-8.2],[-5.350738,4,-7.439435],[4,4]],
  ["rect",[-0.94,11.8,5.35],[-0.746122,10.920554,4.915274],[5,1.7]],
  ["rect",[-6.5,4.6,4],[-5.597021,4.53626,3.575069],[0.69,4]],
  ["rect",[6.88,5.4,3.14],[5.973349,5.072858,2.873613],[0.36,2.28]],
  ["rect",[3.7,5.4,7.6],[3.596802,5.193604,6.626989],[0.37,3.8]],
  ["rect",[-3,4.2,8.11],[-2.653155,4.176877,7.172362],[2.8,1.47]],
  ["rect",[-1.5,0.61,6.82],[-1.18812,1.03291,5.96919],[4,0.43]],
  ["rect",[-7,6.5,1.92],[-6.06539,6.166211,1.797166],[0.29,4.19]],
  ["spot",[-9.91,2.48,-13.49],[-9.576071,2.517211,-12.548136],73.911553],
  ["rect",[-5,9,-2],[-5.272166,8.319586,-1.319586],[1.2,4]],
  ["rect",[-5.05,0.7,5],[-4.353849,1.08591,4.394651],[0.46,3.4]],
  ["rect",[0.6,9.2,4],[0.834641,8.496078,3.329598],[3.8,0.29]],
  ["rect",[4.62,8.3,1.65],[4.215875,7.389473,1.737311],[3.7,0.31]]
]
// Sky, solar position, window radiance and light colours/intensities.
const daylight = [
  [0,0.52,0.71,1,0.14,-4,8,13,8,9,10,2,2.5,3,0,1,0.9,0.72,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [6,0.52,0.71,1,0.14,-4,8,13,8,9,10,2,2.5,3,0,1,0.9,0.72,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [6.8,0.52,0.71,1,0.14,-4.4,7.9,13,8.2,9,9.9,2,2.5,3,0,1,0.87,0.66,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [8.6,0.65,0.52,0.43,0.1,-7,5.6,13,10,6.9,3.8,2.8,1.6,0.77,0,1,0.66,0.35,33,1,0.5,0.18,12.780301,0.435,0.65,1,53.317279,1,0.651,0.328,16.983908,1,0.393,0.126,151.04207,0.752,0.827,1,53.093908,0.43,0.61,1,22.588247,1,0.532,0.207,10.83971,1,0.561,0.216,77.699992,1,0.46,0.128,3345.596059,0.68,0.79,1,105.726624,1,0.553,0.245,43.725519,1,0.84,0.62,79.804624,1,0.57,0.25,233.663318],
  [9.5,0.58,0.29,0.21,0.08,-9,3.4,13,12,4.1,1.12,3,0.71,0.13,0.015,1,0.39,0.104,26,1,0.35,0.067,11.428538,0.36,0.45,0.93,47.677951,1,0.35,0.067,15.187533,1,0.35,0.067,135.066466,0.36,0.45,0.93,47.478206,0.36,0.45,0.93,20.199105,1,0.35,0.067,9.693202,1,0.35,0.067,69.481724,1,0.35,0.067,2991.734937,0.36,0.45,0.93,94.544001,1,0.35,0.067,39.100704,1,0.35,0.067,71.363751,1,0.35,0.067,208.948929],
  [10.15,0.29,0.15,0.35,0.06,-10,1.6,13,8,1.25,0.29,1,0.19,0.078,0.056,1,0.18,0.038,15,1,0.35,0.067,8.136001,0.36,0.45,0.93,38.131276,1,0.35,0.067,12.574625,1,0.35,0.067,118.343952,0.36,0.45,0.93,35.903363,0.36,0.45,0.93,16.061812,1,0.35,0.067,9.250233,1,0.35,0.067,53.310292,1,0.35,0.067,2058.828344,0.36,0.45,0.93,75.423525,1,0.35,0.067,35.163879,1,0.35,0.067,55.083441,1,0.35,0.067,172.592223],
  [10.8,0.09,0.17,0.69,0.04,-11,0.2,13,0.51,0.47,1.91,0.095,0.127,0.55,0,0.99,0.095,0.02,0,0.175,0.406,1,3.37305,0.175,0.406,1,43.396496,1,0.31,0.055,16.820602,1,0.31,0.055,195.192829,0.175,0.406,1,28.737542,0.175,0.406,1,17.7358,1,0.31,0.055,19.308233,0.175,0.406,1,47.429772,1,0.31,0.055,386.030314,0.175,0.406,1,84.726131,1,0.31,0.055,62.836322,0.175,0.406,1,51.018549,1,0.31,0.055,228.557039],
  [11.55,0.045,0.095,0.32,0.028,-12,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [12,0.045,0.095,0.32,0.028,-12,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [16,0.045,0.095,0.32,0.028,-12,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [16.25,0.045,0.095,0.32,0.028,-11.712258,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [16.5,0.045,0.095,0.32,0.028,-10.903323,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [16.75,0.045,0.095,0.32,0.028,-9.654631,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [17,0.045,0.095,0.32,0.028,-8.047618,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [17.25,0.045,0.095,0.32,0.028,-6.163722,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [17.5,0.045,0.095,0.32,0.028,-4.084378,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [17.75,0.045,0.095,0.32,0.028,-1.891023,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [18,0.045,0.095,0.32,0.028,0.334906,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [18.25,0.045,0.095,0.32,0.028,2.511974,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [18.5,0.045,0.095,0.32,0.028,4.558743,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [18.75,0.045,0.095,0.32,0.028,6.393777,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [19,0.045,0.095,0.32,0.028,7.935641,-1,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [19.25,0.045,0.095,0.32,0.028,9.102896,-0.622274,13,0.28,0.75,1.96,0.052,0.17,0.43,0,0.8,0.08,0.01,0,0.175,0.406,1,2.26,0.175,0.406,1,44.338693,1,0.31,0.055,17.691571,1,0.31,0.055,211.624878,0.175,0.406,1,26.91824,0.175,0.406,1,18.011266,1,0.31,0.055,21.497021,0.175,0.406,1,45.790938,1,0.31,0.055,0,0.175,0.406,1,86.341553,1,0.31,0.055,68.798893,0.175,0.406,1,49.774194,1,0.31,0.055,239.995104],
  [19.5,0.144836,0.262306,0.670517,0.037728,9.814108,0.057121,13,0.450631,0.484744,1.922865,0.08403,0.129264,0.543681,0,0.989469,0.289374,0.094847,0,0.175,0.406,1,3.120545,0.175,0.406,1,43.617267,1,0.31,0.055,17.021509,1,0.31,0.055,198.96387,0.175,0.406,1,28.329543,0.175,0.406,1,17.800915,1,0.31,0.055,19.809431,0.175,0.406,1,47.067304,1,0.31,0.055,298.308217,0.175,0.406,1,85.105867,1,0.31,0.055,64.203371,0.175,0.406,1,50.74742,1,0.31,0.055,231.196637],
  [19.75,0.452865,0.426606,0.646169,0.061206,8.914469,1.897366,13,8.304932,1.789648,0.49962,1.085939,0.268911,0.132927,0,1,0.44937,0.196701,15.748605,1,0.35,0.067,8.365668,0.36,0.45,0.93,38.193249,1,0.35,0.067,12.591225,1,0.35,0.067,118.444688,0.36,0.45,0.93,36.473687,0.36,0.45,0.93,16.088751,1,0.35,0.067,9.252413,1,0.35,0.067,53.91067,1,0.35,0.067,2128.31197,0.36,0.45,0.93,75.547813,1,0.35,0.067,35.186717,1,0.35,0.067,55.568824,1,0.35,0.067,172.823587],
  [20,0.619012,0.514953,0.560677,0.079167,7.117563,3.363289,13,11.979385,5.289452,1.802368,2.985023,0.905205,0.212828,0,1,0.622893,0.332445,25.649583,1,0.35,0.067,11.348432,0.36,0.45,0.93,47.345716,1,0.35,0.067,15.089121,1,0.35,0.067,134.32283,0.36,0.45,0.93,47.149601,0.36,0.45,0.93,20.056825,1,0.35,0.067,9.663405,1,0.35,0.067,68.996342,1,0.35,0.067,2970.42537,0.36,0.45,0.93,93.882054,1,0.35,0.067,38.9075,1,0.35,0.067,70.861222,1,0.35,0.067,207.587577],
  [20.25,0.616548,0.570767,0.604734,0.086438,5.886739,4.276441,13,11.719813,6.918055,3.064447,2.979273,1.328655,0.399057,0,1,0.685708,0.409348,28.885037,1,0.378346,0.088354,12.037746,0.374173,0.487795,0.943228,50.09979,1,0.406882,0.116323,15.940962,1,0.358126,0.07815,141.385661,0.434079,0.521244,0.943228,49.957254,0.373228,0.480236,0.943228,21.228581,1,0.384394,0.093457,10.055046,1,0.389874,0.095157,73.087333,1,0.370787,0.078528,3152.650861,0.420472,0.514252,0.943228,99.35355,1,0.388362,0.100638,40.855349,1,0.442598,0.171504,75.056947,1,0.391575,0.101583,219.333585],
  [20.5,0.610151,0.609077,0.680378,0.090272,5.031135,4.887554,13,11.232545,7.948785,4.136029,2.939406,1.628379,0.639251,0,1,0.719927,0.459296,30.688431,1,0.423801,0.122597,12.401947,0.3969,0.548401,0.96444,51.634544,1,0.498093,0.195413,16.432165,1,0.371156,0.096028,145.802994,0.552866,0.635486,0.96444,51.47693,0.39444,0.528721,0.96444,21.878348,1,0.439545,0.135881,10.38383,1,0.453813,0.140309,75.314162,1,0.404121,0.097012,3247.805896,0.517442,0.617282,0.96444,102.396009,1,0.449877,0.154577,42.143726,1,0.591082,0.339079,77.345388,1,0.458241,0.157037,226.089065],
  [20.75,0.601861,0.641869,0.765084,0.093951,4.172052,5.451399,13,10.659746,8.736375,5.217799,2.885054,1.891668,0.925115,0,1,0.748212,0.50349,32.032812,1,0.469705,0.157178,12.652034,0.419853,0.609607,0.985862,52.733204,1,0.590208,0.275287,16.790476,1,0.384315,0.114084,149.165845,0.672829,0.750859,0.985862,52.539839,0.415862,0.577685,0.985862,22.34221,1,0.495242,0.178725,10.667557,1,0.518385,0.185907,76.880003,1,0.437784,0.11568,3312.607394,0.615371,0.721332,0.985862,104.571332,1,0.512001,0.20905,43.151796,1,0.741037,0.508313,78.958301,1,0.525568,0.21304,231.009882],
  [21,0.592913,0.665091,0.834488,0.098277,3.29708,5.950884,13,10.138494,9.14702,6.184911,2.821962,2.084959,1.217171,0,1,0.772479,0.539931,32.853846,1,0.497771,0.178321,12.771998,0.433885,0.647028,0.99896,53.278653,1,0.646527,0.324121,16.971003,1,0.392361,0.125123,150.9146,0.746174,0.821397,0.99896,53.057688,0.42896,0.607622,0.99896,22.571998,1,0.529295,0.204919,10.827508,1,0.557864,0.213786,77.646242,1,0.458365,0.127093,3343.470476,0.675244,0.784947,0.99896,105.650267,1,0.549983,0.242355,43.686128,1,0.832718,0.611781,79.749083,1,0.56673,0.24728,233.486407],
  [21.25,0.582625,0.678001,0.876356,0.104484,2.411103,6.396516,13,9.742321,9.169476,6.998242,2.732126,2.200446,1.5183,0,1,0.793884,0.567172,33.215653,1,0.5,0.18,12.759407,0.435,0.65,1,53.230111,1,0.651,0.328,16.956142,1,0.393,0.126,150.795133,0.752,0.827,1,53.007105,0.43,0.61,1,22.551318,1,0.532,0.207,10.821988,1,0.561,0.216,77.572961,1,0.46,0.128,3340.126386,0.68,0.79,1,105.553773,1,0.553,0.245,43.654032,1,0.84,0.62,79.674153,1,0.57,0.25,233.281305],
  [21.5,0.567116,0.688941,0.91538,0.113495,1.547007,6.849253,13,9.349416,9.136366,7.831197,2.563889,2.301113,1.910037,0,1,0.811698,0.587545,33.497733,1,0.5,0.18,12.667455,0.435,0.65,1,52.846506,1,0.651,0.328,16.833946,1,0.393,0.126,149.70842,0.752,0.827,1,52.625107,0.43,0.61,1,22.388801,1,0.532,0.207,10.743999,1,0.561,0.216,77.013928,1,0.46,0.128,3316.055596,0.68,0.79,1,104.793095,1,0.553,0.245,43.339437,1,0.84,0.62,79.099977,1,0.57,0.25,231.600151],
  [21.75,0.549507,0.698134,0.95069,0.123495,0.674223,7.274089,13,8.969935,9.089286,8.621917,2.358876,2.387056,2.328267,0,1,0.827267,0.604509,33.723962,1,0.5,0.18,12.536709,0.435,0.65,1,52.301054,1,0.651,0.328,16.660196,1,0.393,0.126,148.163215,0.752,0.827,1,52.08194,0.43,0.61,1,22.157716,1,0.532,0.207,10.633105,1,0.561,0.216,76.219034,1,0.46,0.128,3281.829147,0.68,0.79,1,103.71148,1,0.553,0.245,42.892112,1,0.84,0.62,78.283552,1,0.57,0.25,229.209706],
  [22,0.533444,0.705039,0.978774,0.132512,-0.242463,7.628623,13,8.627835,9.041989,9.287858,2.165442,2.452451,2.697606,0,1,0.842114,0.621482,33.887203,1,0.5,0.18,12.40536,0.435,0.65,1,51.753086,1,0.651,0.328,16.485644,1,0.393,0.126,146.61088,0.752,0.827,1,51.536268,0.43,0.61,1,21.925565,1,0.532,0.207,10.5217,1,0.561,0.216,75.420472,1,0.46,0.128,3247.444793,0.68,0.79,1,102.624875,1,0.553,0.245,42.442723,1,0.84,0.62,77.46336,1,0.57,0.25,226.808231],
  [22.25,0.522571,0.709117,0.996123,0.138573,-1.238335,7.87049,13,8.347039,9.008223,9.746546,2.031924,2.491482,2.942707,0,1,0.857769,0.641884,33.980336,1,0.5,0.18,12.311587,0.435,0.65,1,51.361881,1,0.651,0.328,16.361028,1,0.393,0.126,145.502641,0.752,0.827,1,51.146702,0.43,0.61,1,21.759829,1,0.532,0.207,10.442166,1,0.561,0.216,74.850364,1,0.46,0.128,3222.897175,0.68,0.79,1,101.849127,1,0.553,0.245,42.121897,1,0.84,0.62,76.87781,1,0.57,0.25,225.093775],
  [22.5,0.52,0.71,1,0.14,-2.428255,7.965382,13,8.145033,9,9.93067,2,2.5,3,0,1,0.876718,0.671849,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [22.75,0.52,0.71,1,0.14,-3.864545,7.997651,13,8.010853,9,9.99528,2,2.5,3,0,1,0.898033,0.715715,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [23,0.52,0.71,1,0.14,-4,8,13,8,9,10,2,2.5,3,0,1,0.9,0.72,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [23.25,0.52,0.71,1,0.14,-4,8,13,8,9,10,2,2.5,3,0,1,0.9,0.72,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [23.5,0.52,0.71,1,0.14,-4,8,13,8,9,10,2,2.5,3,0,1,0.9,0.72,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [23.75,0.52,0.71,1,0.14,-4,8,13,8,9,10,2,2.5,3,0,1,0.9,0.72,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267],
  [24,0.52,0.71,1,0.14,-4,8,13,8,9,10,2,2.5,3,0,1,0.9,0.72,34,1,0.5,0.18,12.288751,0.435,0.65,1,51.266614,1,0.651,0.328,16.330681,1,0.393,0.126,145.23276,0.752,0.827,1,51.051835,0.43,0.61,1,21.719468,1,0.532,0.207,10.422798,1,0.561,0.216,74.711531,1,0.46,0.128,3216.919287,0.68,0.79,1,101.660216,1,0.553,0.245,42.043768,1,0.84,0.62,76.735216,1,0.57,0.25,224.676267]
]
// One tick per 1/24 second of simulated time.
const ticks = [
  0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,
  24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,
  48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,
  72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,
  96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,
  120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,
  144,145,146,148,150,152,154,1598,3041,5926,8811,11696,16022,20349,24676,30444,36212,41980,47749,53518,59287,65056,70825,76594,
  82362,88131,93900,99669,105438,111207,116976,122745,128514,134283,140052,145821,151590,157359,163128,168896,174665,180434,186203,191972,197741,203510,209279,215048,
  220817,226586,232355,238124,243893,249662,255431,261199,266968,272737,278506,284275,290044,295813,301582,307351,313120,318889,324658,330427,336196,341965,347734,353502,
  359271,365040,370809,376578,382347,388116,393885,399654,405423,411192,416961,422730,428499,434268,440037,445805,451574,457343,463112,468881,474650,480419,486188,491957,
  497726,503495,509264,515033,520802,526571,532339,538108,543877,549646,555415,561184,566953,572722,578491,584260,590029,595798,601567,607336,613105,618874,624642,630411,
  636180,641949,647718,653487,659255,665023,670791,676558,682325,686651,690977,695302,698186,701070,703953,705396,706838,706840,706842,706843,706844,706845,706846,706847,
  706848,706849,706850,706851,706852,706853,706854,706855,706856,706857,706858,706859,706860,706861,706862,706863,706864,706865,706866,706867,706868,706869,706870,706871,
  706872,706873,706874,706875,706876,706877,706878,706879,706880,706881,706882,706883,706884,706885,706886,706887,706888,706889,706890,706891,706892,706893,706894,706895,
  706896,706897,706898,706899,706900,706901,706902,706903,706904,706905,706906,706907,706908,706909,706910,706911,706912,706913,706914,706915,706916,706917,706918,706919,
  706920,706921,706922,706923,706924,706925,706926,706927,706928,706929,706930,706931,706932,706933,706934,706935,706936,706937,706938,706939,706940,706941,706942,706943,
  706944,706945,706946,706948,706950,706952,706955,708398,709842,712727,715612,718498,722825,727152,731480,737248,744457,753107,763196,773286,784816,796346,807876,819406,
  830936,842466,853996,865526,877056,888587,900117,911647,923177,934707,946237,957767,969297,980827,992357,1003887,1015417,1026947,1038477,1050007,1061537,1073067,1084597,1096127,
  1107657,1119187,1130718,1142248,1153778,1165308,1176838,1188368,1199898,1211428,1222958,1234488,1246018,1257548,1269078,1280608,1292138,1303668,1315198,1326728,1338258,1349788,1361318,1372848,
  1384379,1395909,1407439,1418969,1430499,1442029,1453559,1465089,1476619,1488149,1499679,1511209,1522739,1534269,1545799,1557329,1568859,1580389,1591919,1603449,1614979,1626510,1638040,1649570,
  1661100,1672630,1682720,1691370,1698580,1704350,1710120,1715890,1721660,1727430,1733200,1738970,1744740,1750510,1756280,1762050,1767820,1773590,1779360,1785131,1790901,1796671,1802441,1808211,
  1813981,1819751,1825521,1831291,1837061,1842831,1848601,1854371,1860141,1865911,1871681,1877451,1883221,1888991,1894761,1900531,1906302,1912072,1917842,1923612,1929382,1935152,1940922,1946692,
  1952462,1958232,1964002,1969772,1975542,1981312,1987082,1992852,1998622,2004391,2010160,2015928,2021696,2027463,2033229,2038994,2044759,2049083,2053406,2057729,2062051,2064933,2067814,2070695,
  2072136,2073577,2073578,2073579,2073580,2073581,2073582,2073583,2073584,2073585,2073586,2073587,2073588,2073589,2073590,2073591,2073592,2073593,2073594,2073595,2073596,2073597,2073598,2073599
]
const phase = [
  0,0,0,0,0,0,0,0,0,0,0.066987,0.25,0.5,0.75,0.933013,1,1,1,1,1,1,1,1,1,
  1,1,1,1,1,1,1,1,1,1,1.066987,1.25,1.5,1.75,1.933013,2,2,2,2,2,2,2,2,2,
  2,2,2,2,2,2,2,2,2,2,2.066987,2.25,2.5,2.75,2.933013,3,3,3,3,3,3,3,3,3,
  3,3,3,3,3,3,3,3,3,3,3.066987,3.25,3.5,3.75,3.933013,4,4,4,4,4,4,4,4,4,
  4,4,4,4,4,4,4,4,4,4,4.066987,4.25,4.5,4.75,4.933013,5,5,5,5,5,5,5,5,5,
  5,5,5,5,5,5,5,5,5,5,5.066987,5.25,5.5,5.75,5.933013,6,6,6,6,6,6,6,6,6,
  6,6.000297,6.002298,6.009974,6.02562,6.051341,6.141471,66.835814,126.898665,246.965004,367.061756,487.189421,667.708823,847.911102,1028.129494,1268.5,1508.851695,1749.155666,1989.548329,2229.917463,2470.291612,2710.666667,2951.041667,3191.416667,
  3431.75,3672.125,3912.5,4152.875,4393.25,4633.625,4874,5114.375,5354.75,5595.125,5835.5,6075.875,6316.25,6556.625,6797,7037.333333,7277.708333,7518.083333,7758.458333,7998.833333,8239.208333,8479.583333,8719.958333,8960.333333,
  9200.708333,9441.083333,9681.458333,9921.833333,10162.208333,10402.583333,10642.958333,10883.291667,11123.666667,11364.041667,11604.416667,11844.791667,12085.166667,12325.541667,12565.916667,12806.291667,13046.666667,13287.041667,13527.416667,13767.791667,14008.166667,14248.541667,14488.916667,14729.25,
  14969.625,15210,15450.375,15690.75,15931.125,16171.5,16411.875,16652.25,16892.625,17133,17373.375,17613.75,17854.125,18094.5,18334.875,18575.208333,18815.583333,19055.958333,19296.333333,19536.708333,19777.083333,20017.458333,20257.833333,20498.208333,
  20738.583333,20978.958333,21219.333333,21459.708333,21700.083333,21940.458333,22180.791667,22421.166667,22661.541667,22901.916667,23142.291667,23382.666667,23623.041667,23863.416667,24103.791667,24344.166667,24584.541667,24824.916667,25065.291667,25305.666667,25546.041667,25786.416667,26026.75,26267.125,
  26507.5,26747.875001,26988.248073,27228.635742,27468.96089,27709.261222,27949.683594,28189.934625,28430.149861,28610.385357,28790.831677,28970.958085,29091.035732,29211.089001,29331.107285,29391.5,29451.876806,29451.963925,29451.98389,29451.993573,29451.998514,29451.999987,29452,29452,
  29452,29452,29452,29452,29452,29452,29452,29452,29452,29452,29452.066987,29452.25,29452.5,29452.75,29452.933013,29453,29453,29453,29453,29453,29453,29453,29453,29453,
  29453,29453,29453,29453,29453,29453,29453,29453,29453,29453,29453.066987,29453.25,29453.5,29453.75,29453.933013,29454,29454,29454,29454,29454,29454,29454,29454,29454,
  29454,29454,29454,29454,29454,29454,29454,29454,29454,29454,29454.066987,29454.25,29454.5,29454.75,29454.933013,29455,29455,29455,29455,29455,29455,29455,29455,29455,
  29455,29455,29455,29455,29455,29455,29455,29455,29455,29455,29455.066987,29455.25,29455.5,29455.75,29455.933013,29456,29456,29456,29456,29456,29456,29456,29456,29456,
  29456,29456.000284,29456.002196,29456.00954,29456.024529,29456.049207,29456.29258,29516.839633,29576.916441,29696.983142,29817.079459,29937.259083,30117.818871,30298,30478.252035,30718.727733,31019.036296,31379.44118,31799.840816,32220.245516,32700.667608,33181.083333,33661.5,34141.916667,
  34622.333333,35102.75,35583.166667,36063.583333,36544,37024.458333,37504.875,37985.291667,38465.708333,38946.125,39426.541667,39906.958333,40387.375,40867.791667,41348.208333,41828.625,42309.041667,42789.458333,43269.875,43750.291667,44230.708333,44711.125,45191.541667,45671.958333,
  46152.375,46632.791667,47113.25,47593.666667,48074.083333,48554.5,49034.916667,49515.333333,49995.75,50476.166667,50956.583333,51437,51917.416667,52397.833333,52878.25,53358.666667,53839.083333,54319.5,54799.916667,55280.333333,55760.75,56241.166667,56721.583333,57202,
  57682.458333,58162.875,58643.291667,59123.708333,59604.125,60084.541667,60564.958333,61045.375,61525.791667,62006.208333,62486.625,62967.041667,63447.458333,63927.875,64408.291667,64888.708333,65369.125,65849.541667,66329.958333,66810.375,67290.791667,67771.25,68251.666667,68732.083333,
  69212.5,69692.916667,70113.333333,70473.75,70774.166667,71014.583333,71255,71495.416667,71735.833333,71976.25,72216.666667,72457.083333,72697.5,72937.916667,73178.333333,73418.75,73659.166667,73899.583333,74140,74380.458333,74620.875,74861.291667,75101.708333,75342.125,
  75582.541667,75822.958333,76063.375,76303.791667,76544.208333,76784.625,77025.041667,77265.458333,77505.875,77746.291667,77986.708333,78227.125,78467.541667,78707.958333,78948.375,79188.791667,79429.25,79669.666667,79910.083333,80150.5,80390.916667,80631.333333,80871.75,81112.166667,
  81352.583333,81593,81833.416667,82073.833333,82314.25,82554.666667,82795.08329,83035.5,83275.920128,83516.267327,83756.712329,83997,84237.24299,84477.755344,84717.928482,84958.040844,85198.119104,85378.3185,85558.844393,85738.946265,85918.974337,86038.990968,86158.997214,86278.999638,
  86339,86399,86399,86399,86399,86399,86399,86399,86399,86399,86399.066987,86399.25,86399.5,86399.75,86399.933013,86400,86400,86400,86400,86400,86400,86400,86400,86400
]
const axles = [
  ["Great_wheel",[1.52,4.46,0],[0,-0.364876,0,0.931056],1],
  ["Axle_pinion",[-1.22494,4.46,2.964271],[0,-0.364876,0,0.931056],1],
  ["Follower_60",[-2.800941,0.089941,-4.001228],[0.132802,-0.33985,-0.338872,0.867197],-3],
  ["Barrel_60",[-2.023501,-1.031021,-1.9593],[0.091271,-0.353277,-0.232896,0.901457],1.5],
  ["Follower_24",[-1.818548,3.33247,2.414585],[0.010211,-0.364733,-0.026056,0.930691],-4/3],
  ["Barrel_24",[-1.132833,2.91794,3.703755],[-0.352859,-0.092873,0.900391,0.236985],2/3],
  ["Escape_shaft",[-0.095274,3.189897,4.664542],[-0.280242,0.233665,0.715094,-0.596243],-4/3]
]
const payout=[0.13,0.13,0.130045,0.13009,0.13009,0.13009,0.130135,0.13018,0.13018,0.13018,0.130226,0.130271,0.130271,0.130271,0.130316,0.130361,0.130361,0.130361,0.130406,0.130451,0.130451,0.130451,0.130496,0.130541,0.130541,0.130554,0.190211,0.309408,0.439459,0.569515,0.69957,0.829622,0.959677,1.089733,1.219784,1.34984,1.479891,1.609947,1.740002,1.870054,2.000109,2.130161,2.260216,2.390271,2.520323,2.650372,2.753294,2.785843,2.785844,2.785844,2.785889,2.785935,2.785935,2.785935,2.78598,2.786025,2.786025,2.786025,2.78607,2.786115,2.786115,2.786115,2.78616,2.786205,2.786205,2.786205,2.785137,2.773075,2.72458,2.642002,2.530132,2.393104,2.235051,2.060107,1.872409,1.67609,1.475282,1.274125,1.07675,0.887291,0.709881,0.593727,0.51739,0.446358,0.381147,0.32228,0.270273,0.225642,0.188908,0.160588,0.141204,0.131722,0.130009,0.13,0.13,0.13]
const finishes = {
  Blackened_steel: [0.071, 0.082, 0.096,finish0("0.071, 0.082, 0.096","0.18, 0.068, 0.027","0.24200000000000002","0.462","0.91","0.105","0.0")],
  Mill_scale: [0.093, 0.113, 0.14,finish0("0.093, 0.113, 0.14","0.18, 0.068, 0.027","0.259","0.479","0.91","0.105","0.0")],
  Gilt_edges: [0.694, 0.424, 0.158,finish0("0.694, 0.424, 0.158","0.18738, 0.11448, 0.04266","0.08600000000000001","0.306","0.978","0.19","0.34")],
  Railings: [0.066, 0.069, 0.076,finish0("0.066, 0.069, 0.076","0.18, 0.068, 0.027","0.251","0.47100000000000003","0.91","0.105","0.0")],
  Turned_brass: [0.61, 0.361, 0.147,finish0("0.61, 0.361, 0.147","0.1647, 0.09747, 0.03969","0.127","0.347","0.978","0.19","0.34")],
  Lapped_chamfers: [0.64, 0.619, 0.592,finish0("0.64, 0.619, 0.592","0.1728, 0.16713, 0.15984","0.078","0.298","0.978","0.19","0.34")],
  Heat_blued_bolts: [0.115, 0.125, 0.147,finish0("0.115, 0.125, 0.147","0.03105, 0.03375, 0.03969","0.138","0.358","0.978","0.19","0.34")],
  Bored_bronze: [0.497, 0.316, 0.179,finish1("0.497, 0.316, 0.179","0.13419, 0.08532, 0.04833","0.15","0.37")],
  Hobbed_steel: [0.377, 0.39, 0.412,finish1("0.377, 0.39, 0.412","0.10179, 0.1053, 0.11124","0.169","0.389")],
  Hammered_copper: [0.567, 0.188, 0.079,finish1("0.567, 0.188, 0.079","0.15309, 0.05076, 0.02133","0.174","0.394")],
  Polished_land: [0.821, 0.537, 0.293,finish1("0.821, 0.537, 0.293","0.22167, 0.14499, 0.07911","0.075","0.295")],
  Bored_copper: [0.53, 0.196, 0.092,finish1("0.53, 0.196, 0.092","0.1431, 0.05292, 0.02484","0.16","0.38")],
}
function finish0(p13,p14,p17,p18,p20,p21,p23){return `<?xml version='1.0' encoding='utf-8'?>
<materialx version="1.39">
  <nodegraph name="Foundry">
    <position name="P" type="vector3">
      <input name="space" type="string" value="object" />
    </position>
    <multiply name="CastCoord" type="vector3">
      <input name="in1" type="vector3" nodename="P" />
      <input name="in2" type="vector3" value="2.7, 2.7, 2.7" />
    </multiply>
    <noise3d name="Cast" type="float">
      <input name="position" type="vector3" nodename="CastCoord" />
      <input name="amplitude" type="float" value="0.64" />
      <input name="pivot" type="float" value="0.5" />
    </noise3d>
    <multiply name="PoresCoord" type="vector3">
      <input name="in1" type="vector3" nodename="P" />
      <input name="in2" type="vector3" value="47.0, 47.0, 47.0" />
    </multiply>
    <noise3d name="Pores" type="float">
      <input name="position" type="vector3" nodename="PoresCoord" />
      <input name="amplitude" type="float" value="0.64" />
      <input name="pivot" type="float" value="0.5" />
    </noise3d>
    <multiply name="CutCoord" type="vector3">
      <input name="in1" type="vector3" nodename="P" />
      <input name="in2" type="vector3" value="4.0, 149.0, 59.0" />
    </multiply>
    <noise3d name="Cut" type="float">
      <input name="position" type="vector3" nodename="CutCoord" />
      <input name="amplitude" type="float" value="0.64" />
      <input name="pivot" type="float" value="0.5" />
    </noise3d>
    <mix name="Wear" type="float">
      <input name="fg" type="float" nodename="Pores" />
      <input name="bg" type="float" nodename="Cast" />
      <input name="mix" type="float" value="0.31" />
    </mix>
    <smoothstep name="Patina" type="float">
      <input name="in" type="float" nodename="Wear" />
      <input name="low" type="float" value="0.565" />
      <input name="high" type="float" value="0.72" />
    </smoothstep>
    <mix name="Weathered" type="color3">
      <input name="bg" type="color3" value="${p13}" />
      <input name="fg" type="color3" value="${p14}" />
      <input name="mix" type="float" nodename="Patina" />
    </mix>
    <multiply name="GrainScale" type="float">
      <input name="in1" type="float" nodename="Pores" />
      <input name="in2" type="float" value="0.45" />
    </multiply>
    <add name="Grain" type="float">
      <input name="in1" type="float" nodename="GrainScale" />
      <input name="in2" type="float" value="0.76" />
    </add>
    <multiply name="Tint" type="color3">
      <input name="in1" type="color3" nodename="Weathered" />
      <input name="in2" type="float" nodename="Grain" />
    </multiply>
    <mix name="Polish" type="float">
      <input name="bg" type="float" value="${p17}" />
      <input name="fg" type="float" value="${p18}" />
      <input name="mix" type="float" nodename="Patina" />
    </mix>
    <multiply name="Scratches" type="float">
      <input name="in1" type="float" nodename="Cut" />
      <input name="in2" type="float" value="0.103" />
    </multiply>
    <add name="Finish" type="float">
      <input name="in1" type="float" nodename="Polish" />
      <input name="in2" type="float" nodename="Scratches" />
    </add>
    <output name="base_color" type="color3" nodename="Tint" />
    <output name="specular_roughness" type="float" nodename="Finish" />
  </nodegraph>
  <open_pbr_surface name="Surface" type="surfaceshader">
    <input name="base_color" type="color3" nodegraph="Foundry" output="base_color" />
    <input name="specular_roughness" type="float" nodegraph="Foundry" output="specular_roughness" />
    <input name="base_metalness" type="float" value="${p20}" />
    <input name="coat_weight" type="float" value="${p21}" />
    <input name="coat_roughness" type="float" value="0.18" />
    <input name="specular_roughness_anisotropy" type="float" value="${p23}" />
  </open_pbr_surface>
  <surfacematerial name="FinishMetal" type="material">
    <input name="surfaceshader" type="surfaceshader" nodename="Surface" />
  </surfacematerial>
</materialx>`}
function finish1(p13,p14,p17,p18){return `<?xml version='1.0' encoding='utf-8'?>
<materialx version="1.39">
  <nodegraph name="Foundry">
    <position name="P" type="vector3">
      <input name="space" type="string" value="object" />
    </position>
    <multiply name="CastCoord" type="vector3">
      <input name="in1" type="vector3" nodename="P" />
      <input name="in2" type="vector3" value="2.7, 2.7, 2.7" />
    </multiply>
    <noise3d name="Cast" type="float">
      <input name="position" type="vector3" nodename="CastCoord" />
      <input name="amplitude" type="float" value="0.64" />
      <input name="pivot" type="float" value="0.5" />
    </noise3d>
    <multiply name="PoresCoord" type="vector3">
      <input name="in1" type="vector3" nodename="P" />
      <input name="in2" type="vector3" value="47.0, 47.0, 47.0" />
    </multiply>
    <noise3d name="Pores" type="float">
      <input name="position" type="vector3" nodename="PoresCoord" />
      <input name="amplitude" type="float" value="0.64" />
      <input name="pivot" type="float" value="0.5" />
    </noise3d>
    <multiply name="CutCoord" type="vector3">
      <input name="in1" type="vector3" nodename="P" />
      <input name="in2" type="vector3" value="4.0, 149.0, 59.0" />
    </multiply>
    <noise3d name="Cut" type="float">
      <input name="position" type="vector3" nodename="CutCoord" />
      <input name="amplitude" type="float" value="0.64" />
      <input name="pivot" type="float" value="0.5" />
    </noise3d>
    <mix name="Wear" type="float">
      <input name="fg" type="float" nodename="Pores" />
      <input name="bg" type="float" nodename="Cast" />
      <input name="mix" type="float" value="0.31" />
    </mix>
    <smoothstep name="Patina" type="float">
      <input name="in" type="float" nodename="Wear" />
      <input name="low" type="float" value="0.565" />
      <input name="high" type="float" value="0.72" />
    </smoothstep>
    <mix name="Weathered" type="color3">
      <input name="bg" type="color3" value="${p13}" />
      <input name="fg" type="color3" value="${p14}" />
      <input name="mix" type="float" nodename="Patina" />
    </mix>
    <multiply name="GrainScale" type="float">
      <input name="in1" type="float" nodename="Pores" />
      <input name="in2" type="float" value="0.45" />
    </multiply>
    <add name="Grain" type="float">
      <input name="in1" type="float" nodename="GrainScale" />
      <input name="in2" type="float" value="0.76" />
    </add>
    <multiply name="Tint" type="color3">
      <input name="in1" type="color3" nodename="Weathered" />
      <input name="in2" type="float" nodename="Grain" />
    </multiply>
    <mix name="Polish" type="float">
      <input name="bg" type="float" value="${p17}" />
      <input name="fg" type="float" value="${p18}" />
      <input name="mix" type="float" nodename="Patina" />
    </mix>
    <multiply name="Scratches" type="float">
      <input name="in1" type="float" nodename="Cut" />
      <input name="in2" type="float" value="0.103" />
    </multiply>
    <multiply name="Plane" type="vector3">
      <input name="in1" type="vector3" nodename="P" />
      <input name="in2" type="vector3" value="1.0, 1.0, 0.0" />
    </multiply>
    <dotproduct name="Radius2" type="float">
      <input name="in1" type="vector3" nodename="Plane" />
      <input name="in2" type="vector3" nodename="Plane" />
    </dotproduct>
    <sqrt name="Radius" type="float">
      <input name="in" type="float" nodename="Radius2" />
    </sqrt>
    <multiply name="ToolPitch" type="float">
      <input name="in1" type="float" nodename="Radius" />
      <input name="in2" type="float" value="326.0" />
    </multiply>
    <add name="Turn" type="float">
      <input name="in1" type="float" nodename="ToolPitch" />
      <input name="in2" type="float" nodename="Pores" />
    </add>
    <sin name="ToolPass" type="float">
      <input name="in" type="float" nodename="Turn" />
    </sin>
    <multiply name="Groove" type="float">
      <input name="in1" type="float" nodename="ToolPass" />
      <input name="in2" type="float" value="0.022" />
    </multiply>
    <add name="MachineFinish" type="float">
      <input name="in1" type="float" nodename="Scratches" />
      <input name="in2" type="float" nodename="Groove" />
    </add>
    <add name="Finish" type="float">
      <input name="in1" type="float" nodename="Polish" />
      <input name="in2" type="float" nodename="MachineFinish" />
    </add>
    <output name="base_color" type="color3" nodename="Tint" />
    <output name="specular_roughness" type="float" nodename="Finish" />
  </nodegraph>
  <open_pbr_surface name="Surface" type="surfaceshader">
    <input name="base_color" type="color3" nodegraph="Foundry" output="base_color" />
    <input name="specular_roughness" type="float" nodegraph="Foundry" output="specular_roughness" />
    <input name="base_metalness" type="float" value="0.978" />
    <input name="coat_weight" type="float" value="0.19" />
    <input name="coat_roughness" type="float" value="0.18" />
    <input name="specular_roughness_anisotropy" type="float" value="0.34" />
  </open_pbr_surface>
  <surfacematerial name="FinishMetal" type="material">
    <input name="surfaceshader" type="surfaceshader" nodename="Surface" />
  </surfacematerial>
</materialx>`}
