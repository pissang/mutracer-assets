// Solve two coordinates on the parameter grid of the fitted SMLib surface.
export function seat(p,U,V){
 const point=(i,j,d)=>p[(i*(V+1)+j)*3+d]
 function interpolate(u,v,d){
  const i=Math.min(U-1,Math.floor(u)),j=Math.min(V-1,Math.floor(v)),a=u-i,b=v-j
  return (1-a)*((1-b)*point(i,j,d)+b*point(i,j+1,d))+a*((1-b)*point(i+1,j,d)+b*point(i+1,j+1,d))
 }
 return (z,val,top=false)=>{
  let u=Math.max(5,Math.min(154,118+1.76*z)),v=top?126+val*1.25:56+(val-32)*1.4
  const axis=top?0:1
  for(let count=0;count<12;count++){
   const zz=interpolate(u,v,2),vv=interpolate(u,v,axis)
   if(Math.abs(zz-z)+Math.abs(vv-val)<1e-4)break
   const A=interpolate(u+.2,v,2)-zz,B=interpolate(u,v+.2,2)-zz
   const C=interpolate(u+.2,v,axis)-vv,D=interpolate(u,v+.2,axis)-vv
   const det=A*D-B*C
   u=Math.min(U-1,Math.max(0,u+.2*((z-zz)*D-(val-vv)*B)/det))
   v=Math.min(V-1,Math.max(0,v+.2*((val-vv)*A-(z-zz)*C)/det))
  }
  return interpolate(u,v,1-axis)
 }
}
