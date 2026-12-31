// Детерминированный пример. Не добавляется к данным сканера.
export function demo(year){
 const rows=[]
 for(let month=year===2023?10:1;month<=12;month++){
  const days=2+(year+month*3)%7
  for(let i=0;i<days;i++){
   const date=new Date(Date.UTC(year,month-1,i*3+1)).toISOString().slice(0,10)
   const frames=250+(month*311+i*517)%910+(year-2023)*100
   const rated=Math.round(frames*0.23)
   rows.push({date,frames,rated,edited:Math.round(rated*0.8),missing:0,outside:0})
  }
 }
 return rows
}
