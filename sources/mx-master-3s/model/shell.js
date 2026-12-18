import {shoulder} from "./shoulder.js"
import {refine} from "./correction.js"
import {arc} from "./arc.js"
import {rim} from "./rim.js"
import {sweep} from "./sweep.js"
import {rise,cross} from './fit.js'
import {design as initial,skirtFor} from './unfit.js'
export function design(opts){
 const shell=initial(opts)
 // Longitudinal and transverse control point displacements, fitted to SMLib silhouettes.
 const across=[0,0,0,0,.04,.15,.52,1,1,1,1,.9,.7,.4,.15,0]
 const along=[0,0,.1,.3,.5,.7,.88,1,1,1,.85,.65,.45,.22,.06,0]
 shell.main.forEach((row,i)=>row.forEach((p,j)=>{
  p[1]+=rise[i]*across[j]+cross[j]*along[i]
  if(!opts?.skip && i>=7 && i<13)p[0]+=sweep[i-7]*([0,0,0,.1,.4,.9,1,.42,.1,0,0,0,0,0,0,0][j])
  if(!opts?.skip && i>=7 && i<13)p[1]+=sweep[i-1]*[0,0,0,0,.1,.46,1,.08,0,0,0,0,0,0,0,0][j]
 }))
 rim(shell.main)
 arc(shell.main)
 if(!opts?.initialArc) for(let i=7;i<=12;i++)for(let j=3;j<=8;j++){
 const p=shell.main[i][j];p[0]+=refine[i-7]*[.1,.4,.9,1,.42,.1][j-3];p[1]+=refine[i-1]*[0,.1,.46,1,.08,0][j-3]
 }
 if(!opts?.initialArc)shoulder(shell.main)
 // Recess below the overhanging front keys.
 for(const [i,depth] of [[0,.85],[1,.65],[2,.25]]){
 for(const q of shell.main[i])q[2]+=depth
 }
 shell.skirt=skirtFor(shell.main)
 return shell
}
