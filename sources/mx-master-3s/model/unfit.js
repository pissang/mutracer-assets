// Longitudinal stations in mm. First point = parting line at the thumb shelf.
// The next six rails describe its roll, the hollow, the switch bank and shoulder.
const sections=[
[-61.5,17,16,[17,17],[17,17.4],[17,18],[17,18.5],[17,19],[17,20],20,18],
[-61,22,13,[22,14],[22,15],[22,16],[22,17],[22,18],[22,19],20,22],
[-56,27,10,[27,11],[27,12],[27,14],[27,16],[27,18],[27,20],22,27],
[-46,29,6,[29,8],[29,10],[29,14],[29,18],[29,22],[29,26],28,30],
[-34,30,5,[30,7],[30,10],[30,15],[30,22],[30,28],[30,33],36,31],
[-24,30,5,[30,7],[30,10],[30,16],[29,23],[30,30],[30,39],44,31],
[-15,35,5,[35,7],[31,10],[28,15],[27,21],[29.8,31],[30.1,42],50,30],
[-5,48,4,[48,6],[35,8],[28,12],[25.6,20],[29.55,32],[29.9,46],55,30],
[9,53,4,[53,6],[37,8],[28,12],[24.8,21],[28.85,34],[29.3,49],59,30],
[23,53,4,[53,6],[38,9],[29,14],[25,23],[26.75,36],[26.25,49],58,31],
[36,50,5,[50,7],[36.5,11.6],[28.7,17],[24,26],[22.25,37],[19.4,45],52,30],
[45,34,9.6,[33.5,13],[30,17],[25,21],[20.5,28],[17.4,36],[14.6,41],46,26],
[51,26,13.7,[26,16],[23,19],[20,22],[17,27],[14,32],[10,36],40,22],
[55,20,16.4, [20,17],[18,19],[16,22],[14,26],[11,30],[8,32],34,18.8],
[58,15,18.4,[15,19],[14,20],[12,21],[11,23],[9,25],[7,26],28,16],
[59,13,19.6,[13,20],[12,21],[11,21],[9,22],[7,22],[5,23],22.45,13.8]

]
export function design({flare=1,hollow=0}={}){
 const main=[],skirt=[]
 for(const [z,w,b,a,c,d,e,f,g,H,r] of sections){
 const left=[-w,b,z],right=[r,b,z]
 const k=Math.exp(-(((z-13)/23)**2))
 const crown=H-b
 const xy=[a,c,d,e,f,g].map(([x,y],i)=>[-x+(i===3?hollow*k:0),y,z])
 left[0]-=k*(flare-1)*15
 xy[0][0]-=k*(flare-1)*15
 main.push([left,...xy,[-g[0]*.83,H-.018*crown,z],[-g[0]*.54,H+.023*crown,z],[-g[0]*.19,H,z],[.21*r,H-.052*crown,z],[.64*r,H-.19*crown,z],[.93*r,H-.34*crown,z],[r,H-.52*crown,z],[.98*r,b+.21*crown,z],right])
 if(z===-61.5||z===-61){
  const row=main.at(-1)
  for(let i=0;i<row.length;i++){
   const q=2*i/15-1
   if(z===-61.5)row[i]=[w*q,16+2*(1-q*q)**.44,z-1.4*(1-q*q)]
   else {row[i][0]=.6*row[i][0]+.4*q*w;row[i][2]-=.9*(1-q*q)}
  }
 }
 if(z>=45){
  const row=main.at(-1)
  const angle=[-1,-.953,-.86,-.74,-.61,-.48,-.35,-.21,-.05,.12,.3,.49,.67,.82,.94,1]
  const amount=({45:.1,51:.34,55:.64,58:.92,59:1})[z]
  for(let i=0;i<row.length;i++){
   const p=row[i],q=angle[i]
   const w0=q<0?w:r
   p[0]+=(w0*q-p[0])*amount
   p[2]+=(1-q*q)*({45:1,51:2,55:3,58:3.8,59:3.8})[z]
   const target=b+(H-b)*(1-q*q)
   p[1]+=(target-p[1])*amount
  }
 }
 }
 return {main,skirt:skirtFor(main)}
}
export function skirtFor(main){
 const skirt=[]
 const around=[main.map(r=>r[0]),main.at(-1),main.map(r=>r.at(-1)).reverse(),main[0].slice().reverse()]
 for(const edge of around){
  skirt.push(edge.map(([x,y,z])=>{
   const p=(s,h)=>[x*s,h,z*s]
   const back=Math.min(1,Math.max(0,(z-29)/24))
   const t=Math.min(1,Math.max(0,(z+17)/25))
   const fade=t*t*(3-2*t)
   const h=Math.min(.38+fade*4.35,y-.6)
   const bottom= Math.max(0, Math.min(y-h-.3,4.9*(1-fade)))
   const front=Math.max(0,Math.min(1,(-z-40)/20))
   const toe=1-.052*(1-fade)
   const l=y-h-bottom
   const band=(scale,rise,flat,flatRise)=>p(scale*(1-front)+flat*front,bottom+l*((1-front)*rise+front*flatRise))
   return [p(1,y),p(.999,y-h*.04),p(.996,y-h*.075),p(.999,y-h*.12),p(1.003,y-h*.2),p(1.006,y-h*.62),p(1.006,y-h*.88),p(1.004,y-h*.96),p(1,y-h),
   band(.995*toe,.88,.96,.96),band(.965*toe,.73,.949,.78),band(.92-.08*back,.38,.94,.32),band(.82-.13*back,.1,.876,.18),band(.75-.14*back,0,.81,.09),p(.59,bottom),p(.29,bottom*.4),p(.0001,.05)]
  }))
 }
 return skirt
}
