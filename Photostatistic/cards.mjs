import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {zipSync} from 'fflate'
import {demo} from './demo.mjs'
import {existsSync} from 'node:fs'
const supported=[2023,2024,2025,2026]
const file=y=>'stats'+(y===2026?'':y)+'.json'
const local=supported.filter(y=>existsSync(file(y)))
const years=local.length?local:supported
const sets=await Promise.all(years.map(async y=>{
 const rows=local.length?JSON.parse(await readFile(file(y),'utf8')):demo(y)
 const sum=(k,arr=rows)=>arr.reduce((s,d)=>s+d[k],0)
 const months=Array.from({length:12},(_,i)=>rows.filter(d=>+d.date.slice(5,7)===i+1))
 const values=months.map(a=>sum('frames',a))
 const best=rows.toSorted((a,b)=>b.frames-a.frames)[0]
 const peak=values.indexOf(Math.max(...values))
 return {y,rows,months,values,best,peak,days:rows.length,frames:sum('frames'),edit:sum('edited'),rated:sum('rated')}
}))
const hero=await loadImage('hero.png')
const ink='#171716', paper='#f4f1e8', red='#fa4927',white='#ffffff'
const fmt=n=>n.toLocaleString('ru-RU').replace(/\s/g,' ')
const labels='Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек'.split(' ')
const names='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ')
const canvas=createCanvas(1080,1350),c=canvas.getContext('2d')
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
function text(str,x,y,size,color=ink,weight=700,max=942,align='left'){
 c.font=weight+' '+size+'px Arial';c.fillStyle=color;c.textAlign=align
 c.fillText(String(str),x,y,max)
}
function line(x,y,a,b,w,col){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function iris(x,y,r,color){
 c.save();c.translate(x,y)
 for(let i=0;i<8;i++){
  c.rotate(Math.PI/4);c.beginPath()
  c.arc(0,0,r,0,Math.PI/4-.045)
  c.lineTo(.30*r,-.20*r);c.lineTo(.07*r,-.36*r);c.closePath()
  c.fillStyle=color;c.fill()
 }
 c.restore()
}
const out='public/cards'
const sheet=createCanvas(1080,1350),preview=sheet.getContext('2d')
for(const {y,rows,values,best,peak,days,frames,edit,rated,months} of sets){
 const folder=out+'/'+y
 await mkdir(folder,{recursive:true})
 const data=sets.filter(s=>s.y>=2024&&s.y<=y)
 const slides={},compare=data.length>=2,count=compare?7:6
 const period=!local.length?'ДЕМО  /  '+y:y===2023?'ОКТ — ДЕК  /  2023':'ФОТОАРХИВ  /  '+y
 const firstMonth=values.findIndex(v=>v>0)
 const lastMonth=values.findLastIndex(v=>v>0)
 const busy=months.reduce((a,b)=>a.length>=b.length?a:b)
 const busyName=names[months.indexOf(busy)]
 async function finish(fg,accent,topic){
  const n=Object.keys(slides).length+1
  iris(89,86,24,accent)
  text(period,132,97,28,fg)
  text('0'+n+' / 0'+count,1010,97,30,fg,700,180,'right')
  line(70,1226,1010,1226,2,fg)
  text(topic,70,1285,27,fg)
  for(let i=0;i<count;i++)box(1010-42*count+42*i,1267,32,8,i===n-1?accent:fg)
  const file='0'+n+'-'+y+'.png'
  const bytes=canvas.toBuffer('image/png')
  slides[file]=bytes
  await writeFile(folder+'/'+file,bytes)
  if(y===years.at(-1)){
   let i=n-1
   if(n===1)preview.drawImage(canvas,0,0,720,900)
   else if(n<4)preview.drawImage(canvas,720,(i-1)*450,360,450)
   else preview.drawImage(canvas,(i-3)*270,900,270,337.5)
  }
 }
 box(0,0,1080,1350,ink)
 c.drawImage(hero,-1370,0,2640,880)
 const shade=c.createLinearGradient(0,0,0,880)
 for(const [p,col] of [[0,'#000a'],[.29,'#0000'],[.58,'#0000'],[1,ink]])shade.addColorStop(p,col)
 c.fillStyle=shade;c.fillRect(0,0,1080,880)
 text(y===2023?'Осень и зима':'Год в кадрах',60,842,141,paper)
 text(fmt(frames),55,1067,245,paper)
 text('КАДРОВ В АРХИВЕ',72,1158,44,red)
 await finish(paper,red,'ЛИСТАЙ ДАЛЬШЕ  →')

 box(0,0,1080,1350,paper)
 text(days,52,425,340,red)
 text('съёмочных дней',68,525,95)
 const active=new Set(rows.map(r=>r.date))
 for(let month=firstMonth;month<=lastMonth;month++){
  const top=608+(month-firstMonth)*(y===2023?90:32)
  text(labels[month],70,top+8,23,ink)
  for(let d=1;d<=new Date(Date.UTC(y,month+1,0)).getUTCDate();d++){
   const stamp=new Date(Date.UTC(y,month,d)).toISOString().slice(0,10)
   dot(162+(d-1)*28,top,10,active.has(stamp)?red:'#cdcac2')
  }
 }
 dot(84,1024,11,red);text('День с камерой',112,1035,34)
 text(busyName+' — самый активный месяц',70,1138,49)
 text('Дней с камерой — '+busy.length,70,1190,35,ink,400)
 await finish(ink,red,'КАЛЕНДАРЬ СЪЁМОК')

 box(0,0,1080,1350,ink)
 text('Больше всего',62,280,103,paper)
 text('кадров',62,391,103,paper)
 text(names[peak],60,581,156,red)
 text(fmt(values[peak])+' за месяц',70,662,54,paper)
 values.forEach((v,i)=>{
  const h=355*v/values[peak],x=72+i*79
  box(x,1095-h,57,h,i===peak?red:paper)
  text(labels[i],x+28,1148,26,i===peak?red:paper,700,72,'center')
 })
 await finish(paper,red,'КАДРЫ ПО МЕСЯЦАМ')

 box(0,0,1080,1350,red)
 const stamp=new Date(best.date+'T12:00:00').toLocaleDateString('ru',{month:'long',day:'numeric'})
 text('Рекорд за день',65,257,100,ink)
 text(stamp,70,344,63,ink,400)
 for(let i=0;i<80;i++){
  const a=i/80*Math.PI*2
  const p=i%5?420:377
  line(540+Math.cos(a)*p,780+Math.sin(a)*p*.89,540+Math.cos(a)*459,780+Math.sin(a)*409, i%5?3:7,ink)
 }
 text(fmt(best.frames),540,825,226,paper,700,775,'center')
 text('КАДРОВ',540,915,51,ink,700,500,'center')
 await finish(ink,paper,'ОДИН ДЕНЬ В АРХИВЕ')

 box(0,0,1080,1350,paper)
 text('Что осталось',64,265,105)
 text('после отбора?',64,375,105)
 const percent=edit/frames*100
 for(let i=0;i<100;i++){
  const x=70+(i%20)*47,y=470+Math.floor(i/20)*57
  box(x,y,38,44,i<Math.round(percent)?red:'#d2d0c8')
 }
 text(percent.toFixed(1).replace('.',',')+'%',54,954,224,red)
 text('всех кадров обработано',70,1030,58)
 text('В отборе',70,1154,36,ink,400);text(fmt(rated),267,1154,49)
 text('Обработано',535,1154,36,ink,400);text(fmt(edit),1010,1154,49,ink,700,220,'right')
 await finish(ink,red,'ОТ СЪЁМКИ ДО ОБРАБОТКИ')

 if(compare){
  const start=data[0].y
  const growth=Math.round(100*(frames/data[0].frames-1))
  box(0,0,1080,1350,ink)
  text(start+'  →  '+y,64,265,100,paper)
  text((growth>0?'+':'')+growth+'%',52,505,246,red)
  text('по числу кадров в архиве',70,587,53,paper)
  data.forEach((s,i)=>{
   const top=710+i*165
   text(s.y,70,top,46,paper)
   text(s.days+' дн.',333,top,41,paper,400)
   text(fmt(s.frames),1010,top,54,paper,700,340,'right')
   box(70,top+30,940*s.frames/Math.max(...data.map(x=>x.frames)),38,s.y===y?red:'#777672')
  })
  if(days===data[0].days)text('В '+start+' и '+y+' — по '+days+' съёмочных дней.',70,1180,41,paper)
  await finish(paper,red,'ДНИ И КАДРЫ  /  '+start+' — '+y)
 }
 box(0,0,1080,1350,paper)
 iris(544,491,307,red)
 text('А какой кадр',64,960,106)
 text('запомнился вам?',64,1070,106)
 text('Расскажите в комментариях.',70,1165,47,ink,400)
 await finish(ink,red,'СПАСИБО, ЧТО БЫЛИ В КАДРЕ')
 await writeFile(out+'/photo-'+y+'.zip',zipSync(slides,{level:0}))
}
const contact=createCanvas(1080,1238)
contact.getContext('2d').drawImage(sheet,0,0)
await writeFile(out+'/preview.png',contact.toBuffer('image/png'))
