// Fit the underside in longitudinal stations. The belt follows the exact
// boundary curves of the main SMLib surface.
export function rim(main){
 const frontInset=[0,1,5,7,8,5,1,0]
 const width=[0,0,0,0,0,0,-2,4,-1,-1,3,1,0,0,0,0]
 const line=[16,14,12,9,7,6,6,6,5.8,6,7.1,10.7,14.8,18,20.3,21.25]
 main.forEach((row,i)=>{
  for(let j=0;j<16;j++){
   const p=row[j]
   if(i<frontInset.length&&j<=6)p[0]+=frontInset[i]*[1,1,1,.96,.73,.27,0][j]
   if(i>=6&&i<=10&&j<3)p[0]-=width[i]*[1,1,.45][j]
   if(i>0){
   const k=Math.min(j,15-j),lift=line[i]-row[15][1]
   p[1]+=lift*[1,.89,.63,.35,.16,.04,0,0][k]
   }
   if(i>6&&i<12&&j>=6&&j<=9)p[0]-=[1.6,2.4,1.6,.45][j-6]*[.5,1,1,.68,.32][i-7]
   if(i===15)p[1]=21.25+1.65*(1-(p[0]/13.5)**2)
   if(i===14)p[1]=.6*p[1]+.4*(20.3+5.9*(1-(p[0]/16)**2))
   p[1]*=.924
  }
 })
}
