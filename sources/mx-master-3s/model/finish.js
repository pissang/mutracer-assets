// Groove coordinates run across the entire side, including the thumb shelf.
export function finish(part){
 const p=part.p,n=p.length/3
 const uv=part.u=new Float32Array(2*n)
 for(let j=0;j<n;j++){
  const x=p[3*j],y=p[3*j+1],z=p[3*j+2]
  const h=y+.69*(x+28)-.33*z+.0014*(z-10)**2
  uv[2*j]=(z+70)/140
  uv[2*j+1]=(h+64)/160
 }
}
export function graphite(T,m){
 const w=1536,h=1536,p=new Uint8Array(w*h*4),b=new Uint8Array(p.length)
 const ease=t=>t<0?0:t>1?1:t*t*(3-2*t)
 let seed=1
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const z=i*140/w-70,r=j*160/h-64
  const mask=ease((z-15)/16)*ease((37-r)/7)*ease((r+16)/12)
  const q=(r-22)/6.65+12,phase=q-Math.floor(q)
  const height=phase*(1-phase**16)
  const k=4*(w*j+i)
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const grain=(seed>>>27)-16,v=166+grain*.48-77*height*mask
  p.set([v,v,v,255],k)
  b.set([128+grain*.44,128+grain*.32+mask*(17*phase**16-1)*1.3,255,255],k)
 }
 function tex(p){
 const t=new T.DataTexture(p,w,h)
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
 }
 m.map=tex(p);m.normalMap=tex(b)
}
