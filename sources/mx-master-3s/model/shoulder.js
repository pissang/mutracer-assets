// Fan out the crown rails where the shoulder runs out towards the heel.
export function shoulder(main){
 for(const [i,x6,y6,x7,y7,x8,y8] of [
 [8,29.3,47.8,25.7,53.7,17.4,53.1],
 [9,25.9,47.7,22.4,53.1,15.7,52.35],
 [10,19.5,44.9,15.5,48.45,10.7,47.1],
 [11,14.1,40.4,10.8,42.5,7.2,40.3],
 [12,11.3,35.35,7.8,36.2,4.1,34.4],
 [13,7.45,28.55,5.15,28.85,2.25,28.5]
 ]){
 const r=main[i]
 for(const [j,x,y] of [[6,x6,y6],[7,x7,y7],[8,x8,y8]]){
 r[j][0]=-x;r[j][1]=y
 }
 }
}
