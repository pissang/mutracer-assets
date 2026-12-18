// Side elevation of the lower lip beneath the button.
export function rail(z){
 return 43.94+.394*z-.002523*z*z
}
export function width(z){
 const r=Math.min(1,Math.max(0,(-z-52)/11))
 return -26.69-.066*(z+35)-.00115*(z+35)**2+9.4*r**3
}
