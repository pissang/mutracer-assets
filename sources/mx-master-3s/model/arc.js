// Meridians run from the parting line over the thumb hollow to the crown.
// Measured in mm. Keep the front undercut below the edge of the click panel.
const flank=[
 [2,19,18.7,18.5,19,21,26,28],
 [3,21,20.8,20.5,20.3,21,25.3,30],
 [4,22,21.5,21.3,21.5,22,25.6,30.8],
 [5,23,22.9,22.7,23,24.5,27.5,31],
 [6,29,28.5,26.5,25,26,28,30.4],
 [7,53.7,53.7,36.2,27.7,25.6,27.9,30.1],
 [8,52.6,52.6,36,28,25.6,27.4,29.3],
 [9,51.7,51.7,37,28.4,25,26,26.9],
 [10,52,52,38,28.5,23.6,22.6,21.4],
 [11,35,34,30,25,20.2,18,15.4],
 [12,26,25.6,22.8,19.8,16.6,14.2,11]
]
export function arc(net){
 for(const [i,...widths] of flank){
 const row=net[i]
 widths.forEach((w,j)=>row[j][0]=-w)
 if(i<=5){
  row[5][1]=[0,0,18,23.5,29,32][i]
  row[4][1]=[0,0,15.5,19,23,24][i]
  row[3][1]=[0,0,13.2,15,16.5,16][i]
  row[7][0]=-27.5
  row[7][1]=row[6][1]+1.45
 }
 }
 for(let i=6;i<=11;i++){
 const row=net[i]
 const drop=[0,.55,1,.9,.4,0][i-6]
 row[3][1]-=drop*.3;row[4][1]-=drop
 row[5][1]-=drop*.75
 }
}
