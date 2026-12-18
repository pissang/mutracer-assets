import {edgeNet} from './relief.js'
import {rail} from './rail.js'
// The overhang rises to the front of the thumbwheel, then turns back
// around the thumb pocket. Both parts share this rail along the reveal.
const line=[
 [-25.82,17.4,-51.2],[-25.9,19.72,-47.2],[-25.98,22.87,-42.15],
 [-26.2,26.47,-35.77],[-26.54,30.86,-27.5],[-27.03,35.4,-18.41],
 [-27.85,40.61,-11.33],[-29.17,32.99,-10.69],[-30.03,29.44,-9.76],
 [-30.26,28.72,-12.6],[-29.92,26.75,-17.49],[-29.48,24.66,-22.23],
 [-29.17,22.65,-24.35],[-29.48,18.46,-23.71],[-30.73,13.94,-21.34],
 [-33.25,9.49,-17.93],[-37.01,6.47,-15.17],[-40.53,5.05,-13.23]
]
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
export function split(shell,{base,rim},keys){
 const start=6
 const path=[
 [-52.1,16.3],[-49.45,17.9],[-47,19.2],[-44.21,20.62],
 [-41.54,21.98],[-39.38,23.08],[-37.39,23.98],[-35.38,24.66],[-33.38,24.87],
 [-31.31,24.56],[-29,23.6],[-26.9,21.92],[-25,19.64],[-23.05,16.74],
 [-20.41,13.02],[-17.72,8.98],[-15.16,6.28],[-13.24,4.97]
 ]
 const ease=x=>x<0?0:x>1?1:x*x*(3-2*x)
 function wall(z,y){
  const drop=rail(z)-y
  return -25.98-.064*(z+42)-.089*drop+.008*Math.max(0,-40-z)**2
   -1.04*ease((drop-2)/5)*ease((z+32)/12)
 }
 for(let [l,edge] of line.entries()){
   const i=l+start
   const r=shell[i],top=r[6]
   const s=rim[i],b=base[i]
   const u=Math.min(1,Math.max(0,(i-17)/6))
   const p=edge.slice()
   const [z,y]=path[l]
   const t=ease((i-5)/4)*(1-ease((i-18)/3))
   const old=b[0]
   const q=[wall(z,y),y,z]
   b[0]=mix(old,q,t)
   p[0]+=t*(wall(p[2],p[1])-p[0])
   for(let j=1;j<=3;j++){
    const v=[0,.2,.53,.81][j]
    const h=mix(b[0],b[5],v)
    h[0]-=[0,.54,.97,.67][j]
    const w=ease((i-6)/4)*(1-ease((i-18)/3))
    const f=[0,1,.24,0][j]
    h[0]+=f*w*(wall(h[2],h[1])-h[0])
    b[j]=mix(b[j],h,t)
   }
   r[0]=p.slice()
   for(let j=1;j<6;j++){
    const v=j/6,q=mix(p,top,v)
    q[0]+=Math.sin(v*Math.PI)*(i<=16?4.7:i<=18?.8:.27)
    r[j]=mix(q,keys[i][j],u)
   }
   for(let j=1;j<=7;j++){
    const q=r[j]
    const f=ease((i-10)/4)*(1-ease((i-18)/4))
    const inset=Math.max(0,wall(q[2],Math.min(q[1],rail(q[2])))-q[0]+1.15)
    q[0]+=inset*f*(j<7?1:.25)
    q[0]+=.94*ease((i-18)/2)*(1-ease((i-21)/2))*ease((j-3)/2)*(1-ease((j-6)/2))
   }
   if(i>=18&&i<=21){
     b[0][2]-=[.08,.69,1.04,.61][i-18]
     b[1][2]-=[.41,1.15,1.32,.75][i-18]
     b[2][2]-=[.49,.86,.99,.54][i-18]
   }
   const bottom=b[0]
   for(let j=0;j<9;j++){
    const v=j/8,q=mix(p,bottom,v)
    if(j>0&&j<8)q[0]+=t*(wall(q[2],q[1])-q[0])
    if(i>=17&&i<=20&&j>=5&&j<8){
      const u=[.26,.64,.89,.49][i-17]
      const alt=mix(b[0],b[1],-(8-j)*.081)
      q[0]+=u*(alt[0]-q[0])*((j-4)/3)
    }
    s[j]=q
    if(j===0&&i>=14&&i<=22){
      const factor=ease((i-13)/2)*(1-ease((i-20)/3))
      q[0]+=.095*factor
      r[0][0]+=.085*factor
      const a=Math.min(1,(i-14)/4)
      r[0][1]-=.105*(1-a)*factor
      r[0][2]+=.13*a*factor
      q[1]+=.105*(1-a)*factor
      q[2]-=.13*a*factor
    }
   }
 }
 edgeNet(shell,rim)
}

// The reveal is recessed between the two lips and stays on the underside.
export function reveal(shell,side){
 const full=shell.map((row,i)=>{
   const a=row[0],b=side.rim[i][0]
   if(i>=21){
     const t=Math.min(1,(i-20)/3,(54-i)/2)
     const d=.145*t
     side.rim[i][0]=[b[0]+.06*t,b[1]-d,b[2]]
     for(let j=1;j<=3;j++)side.rim[i][j][1]-=d*(1-j/4)
   }
   const end=side.rim[i][0]
   return [a,mix(a,end,.14),mix(a,end,.86),end].map((q,j)=>{
    const d=q.slice()
    if(j===1||j===2){
      d[0]+=i>=13&&i<=19?-.115:.15
      if(i<14||i>52)d[1]+=(j===1?.025:-.025)
    }
    return d
   })
 })
 return full
}

// A continuous draft under the button. Taper both patches with the same
// section law so the shared rail stays coincident.
export function draft({rim,base}){
 const ease=t=>t<0?0:t>1?1:t*t*(3-2*t)
 const seen=new Set()
 for(const net of [rim,base])for(let i=1;i<20;i++)for(let j=0;j<net[i].length;j++){
  const p=net[i][j]
  if(net===rim&&j===0)continue
  if(seen.has(p))continue
  seen.add(p)
  const [x,y,z]=p
  const shoulder=ease((rail(z)-y)/10)
  const waist=ease((z+58)/19)*ease((-z-23)/15)
  const toe=ease((-z-46)/9)*ease(i/3)
  const q=(3.15*waist*shoulder+1.15*toe*ease((rail(z)-y+1.8)/4))*ease((y-2)/8)
  p[0]+=q
 }
}
