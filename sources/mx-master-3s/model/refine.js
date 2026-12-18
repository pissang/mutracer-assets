// Refine the uniform cubic knot vector into four spans per original span.
// The same rows on the rim and underside preserve the shared parting line.
import coeff from './knots.js'
const inset=[.01,.06,.27,.57,1.16,-.33,-.31,-.09]
const slope=[.01,.04,.14,.22,.29,.17,.04,0]
export function refine(rows,kind){
 return coeff.map((indices,i)=>rows[0].map((_,j)=>{
   const q=[0,0,0]
   for(const [a,w] of indices)for(let k=0;k<3;k++)q[k]+=rows[a][j][k]*w
   if(i>=12&&i<20){
    const d=inset[i-12],s=slope[i-12]
    if(kind==='main'){
     q[0]+=d*([1,.97,.77,.44,.12][j]||0)+s*([0,0,0,0,.42,.91,1,.54,.14][j]||0)
    } else q[0]+=d*(kind==='rim'?1:[1,.92,.72,.51,.35,.25,.16,.08,0][j])
   }
   return q
 }))
}
