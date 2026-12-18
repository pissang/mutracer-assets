// Cubic displacement field on design control points, evaluated before SMLib.
// A point shared across surface boundaries always receives the same offset.
import field from './field-data.js'
function basis(t) {
 return [(1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6]
}
export function fitPoint([x,y,z]){
 const {spacing,n,delta}=field
 const a=(x+55)/spacing,b=(y+1)/spacing,c=(z+65)/spacing
 const i=Math.floor(a),j=Math.floor(b),k=Math.floor(c)
 const X=basis(a-i),Y=basis(b-j),Z=basis(c-k)
 for(let l=0;l<4;l++)for(let m=0;m<4;m++){
  const off=((i+l)*n[1]+j+m)*n[2]+k
  for(let r=0;r<4;r++){
   const w=X[l]*Y[m]*Z[r],d=delta[off+r]
   x+=w*d[0];y+=w*d[1];z+=w*d[2]
  }
 }
 // Retract the nose below the left key while keeping its lip proud.
 const sat=t=>Math.max(0,Math.min(1,t))
 const ease=t=>sat(t)**2*(3-2*sat(t))
 const back=ease((-z-52)/6)*ease((-x-12)/8)*ease((14.8-y)/1.45)*ease((y-10)/3.7)
 return [x+.45*back,y+.14*back,z+2.12*back]
}
export function fit(net){return net.map(row=>row.map(fitPoint))}
