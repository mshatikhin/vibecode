import '@fontsource-variable/manrope/wght.css'
import './style.css'
import {createIcons,Aperture,Info,SquarePen,Camera,CalendarDays,Star,SlidersHorizontal,Flame,Images,Trophy,X,TrendingUp} from 'lucide'
import {year,rows,note,archive,comparison} from './year'
import {Users} from 'lucide'
import './people'
import hero from './hero.png'

const $ = <T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!
const fmt=(n:number)=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0')
const percent=(n:number,total:number)=>(100*n/total).toFixed(1).replace('.',',')+'%'
const months='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ')
const short='Янв Фев Мар Апр Май Июн Июл Авг Сен Окт Ноя Дек'.split(' ')
type Day=typeof rows[number]
type Key='frames'|'rated'|'edited'|'days'
const labels:Record<Key,string>={frames:'Кадры',days:'Дни',rated:'Отбор',edited:'Обработка'}
const keys=Object.keys(labels) as Key[]
const icons=['camera','calendar-days','star','sliders-horizontal']
const titles=['Всего кадров','Съёмочных дней','В отборе','Обработано']
function summary(days:Day[]){
  const sum=(k:Exclude<keyof Day,'date'>)=>days.reduce((a,r)=>a+r[k],0)
  return {frames:sum('frames'),days:days.length,rated:sum('rated'),edited:sum('edited'),missing:sum('missing'),outside:sum('outside')}
}
const total=summary(rows)
const byMonth=months.map((_,i)=>summary(rows.filter(r=>Number(r.date.slice(5,7))===i+1)))
const peak=(key:Key)=>byMonth.findIndex(m=>m[key]===Math.max(...byMonth.map(x=>x[key])))
const best=rows.toSorted((a,b)=>b.frames-a.frames)[0]
const date=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('ru',{day:'numeric',month:'long'})
const ratio=percent(total.edited,total.frames)
$('#metrics').innerHTML=keys.map((k,i)=>`<div><label><i data-lucide="${icons[i]}"></i>${titles[i]}</label><b>${fmt(total[k])}</b></div>`).join('')
const records=[
 ['flame','Больше всего кадров',months[peak('frames')],fmt(byMonth[peak('frames')].frames)+' кадров'],
 ['calendar-days','Больше всего съёмочных дней',months[peak('days')],byMonth[peak('days')].days+' дн.'],
 ['trophy','Рекорд за день',date(best.date),fmt(best.frames)+' кадров']
]
$('#records').innerHTML=records.map(([icon,name,value,count])=>`<div class="record"><em><i data-lucide="${icon}"></i></em><div><small>${name}</small><div>${value}<span>${count}</span></div></div></div>`).join('')
const filter=$<HTMLSelectElement>('#filter')
filter.innerHTML='<option value="-1">Все месяцы</option>'+months.map((m,i)=>`<option value="${i}">${m}</option>`).join('')
function chart(k:Key){
 const max=byMonth[peak(k)][k]
 const step=Math.ceil(max/4/(max>4000?1000:max>100?100:1))*(max>4000?1000:max>100?100:1)
 $('#tabs').innerHTML=keys.map(key=>`<button aria-pressed="${key===k}">${labels[key]}</button>`).join('')
 $('#tabs').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>chart(keys[i]))
 $('#chart').innerHTML=[0,1,2,3,4].map(n=>`<div class="line" style="bottom:${n*25}%"><span>${fmt(step*n)}</span></div>`).join('')+
 byMonth.map((m,i)=>`<button class="bar ${m[k]===max?'peak':''}" aria-label="${months[i]}, ${labels[k]} — ${m[k]}. Показать дни"><span style="height:${100*m[k]/(4*step)}%"><b>${fmt(m[k])}</b></span><small>${short[i]}</small></button>`).join('')
 $('#chart').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
  filter.value=String(i);table(); filter.closest('section')!.scrollIntoView({behavior:'smooth'})
 })
 $('#caption').innerHTML=`<i data-lucide="trending-up"></i>Пик за год <b>${months[peak(k)]} · ${fmt(max)}</b>`
 createIcons({icons:{Users,Aperture,Info,SquarePen,Camera,CalendarDays,Star,SlidersHorizontal,Flame,Images,Trophy,X,TrendingUp}})
}
chart('frames')
const cols=['date','frames','rated','edited','share'] as const
let order:typeof cols[number]='date', direction=-1, expanded=false
const value=(r:Day,k:typeof order)=>k==='share'?r.edited/r.frames:r[k]
function table(){
 const list=rows.filter(r=>+filter.value===-1||Number(r.date.slice(5,7))===+filter.value+1)
 list.sort((a,b)=>direction*(value(a,order)>value(b,order)?1:value(a,order)<value(b,order)?-1:0))
 $('#columns').innerHTML=['Дата','Кадры','В отборе','Обработано','Доля обработки'].map((name,i)=>`<th><button>${name} ${order===cols[i]?direction===1?'↑':'↓':'↕'}</button></th>`).join('')
 $('#columns').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{direction=order===cols[i]?-direction:-1;order=cols[i];table()})
 $('#columns').closest('table')!.tBodies[0].innerHTML=list.slice(0,expanded?undefined:7).map(r=>`<tr><td>${date(r.date)}</td><td>${fmt(r.frames)}</td><td>${fmt(r.rated)}</td><td>${fmt(r.edited)}</td><td>${percent(r.edited,r.frames)}</td></tr>`).join('')
 $('#more').hidden=list.length<=7
 $('#more').textContent=expanded?'Свернуть':'Показать все дни ('+list.length+')'
}
filter.onchange=()=>{expanded=false;table()}
$('#more').onclick=()=>{expanded=!expanded;table();if(!expanded)filter.scrollIntoView({block:'center'})}
table()
const modal=$<HTMLDialogElement>('dialog')
function open(title:string,html:string){
 $('#title').textContent=title
 $('#content').innerHTML=html
 modal.showModal()
}
$('#close').onclick=()=>modal.close()
$('#info').ariaLabel='Как считали'
$('#info').onclick=()=>{open('Как считали',`
<p>Фотоархив за ${year} год. <span id="sourceNote"></span> Дата определяется по папке с исходными кадрами.</p>
<p>За один кадр считаются RAW и JPEG с одинаковой датой и номером внутри дня. Копии, цветные и чёрно-белые версии объединены по имени. Метаданные камеры не проверялись.</p>
<p>Отбор учитывает rated и rated_jpg, обработка — edit, edited, edit2, colored и ret. Считаются только совпадения с исходными кадрами. Доля обработки за год — <b>${ratio}</b>.</p>
<p>Номеров без исходников на учтённых датах — ${total.missing}. Обработано без совпадения в отборе — ${total.outside}. Ноль означает, что совпадений не найдено. Ранние архивы могут быть неполными.</p>`)
$('#sourceNote').textContent=note
}
$('#share').onclick=()=>{
 open('Пост за '+year+' год',`<div class="post"><img id="card" alt="Карточка итогов"><textarea aria-label="Текст поста"></textarea></div><div class="actions"><a id="save" download="photo-${year}.png">Скачать PNG</a><button id="copy">Скопировать текст</button></div><button id="viewSeries">Посмотреть карусель →</button>`)
 $('#viewSeries').onclick=()=>{modal.close();showSlide(0)}
 const area=$<HTMLTextAreaElement>('textarea')
 area.value=`Мой ${year} год в кадрах 📷${year==='2023'?'\nОктябрь — декабрь':''}

В моём архиве — ${total.days} съёмочных дней. Всего кадров — ${fmt(total.frames)}, в отборе — ${fmt(total.rated)}, в обработке — ${fmt(total.edited)}. Это ${ratio} всех снимков.

Больше всего съёмочных дней пришлось на ${months[peak('days')].toLowerCase()} — ${byMonth[peak('days')].days}. По числу кадров лидирует ${months[peak('frames')].toLowerCase()} — ${fmt(byMonth[peak('frames')].frames)}. Рекорд за день — ${fmt(best.frames)} (${date(best.date)}).

${year==='2026'&&comparison?growthText('frames')+'\n\n':''}Спасибо всем, кто в этом году был по ту сторону объектива! А какой кадр запомнился вам?`
 $('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(area.value);$('#copy').textContent='Скопировано'}
  catch{area.select();$('#copy').textContent='Нажмите Ctrl+C'}
 }
 area.oninput=()=>$('#copy').textContent='Скопировать текст'
 void saveCard()
}
async function saveCard(){
 const img=new Image()
 img.src=hero
 await Promise.all([img.decode(),document.fonts.ready])
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=1350
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#111';ctx.fillRect(0,0,1080,1350)
 ctx.drawImage(img,-700,0,1920,640)
 const fade=ctx.createLinearGradient(0,310,0,640)
 fade.addColorStop(0,'transparent');fade.addColorStop(1,'#111')
 ctx.fillStyle=fade;ctx.fillRect(0,310,1080,330)
 function line(text:string,x:number,y:number,size:number,color='#fff'){
  ctx.font='750 '+size+'px "Manrope Variable"';ctx.fillStyle=color;ctx.fillText(text,x,y)
 }
 line(year==='2023'?'ОКТЯБРЬ — ДЕКАБРЬ 2023':'ИТОГИ '+year,70,505,32,'#ff5533');line('Год в кадрах',65,626,110)
 keys.forEach((k,i)=>{
  const x=70+i%2*495,y=755+Math.floor(i/2)*210
  line(titles[i],x,y,34,'#ccc');line(fmt(total[k]),x,y+100,88)
 })
 byMonth.forEach((m,i)=>{
  const h=115*m.frames/byMonth[peak('frames')].frames
  ctx.fillStyle=i===peak('frames')?'#ff5533':'#eee';ctx.fillRect(70+i*80,1240-h,52,h)
  line(short[i],70+i*80,1283,23)
 })
 const link=$<HTMLAnchorElement>('#save')
 const card=$<HTMLImageElement>('#card')
 canvas.toBlob(blob=>{
  if(!blob || !link.isConnected) return
  const url=URL.createObjectURL(blob)
  link.href=card.src=url
  modal.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true})
 })
}
const trend=$<HTMLSelectElement>('#trendKey')
const yearly=Object.entries(archive).map(([y,d])=>{
 const totals=summary(d)
 return {y,...totals,average:Math.round(totals.frames/totals.days)}
})
const trendLabels={frames:'Кадры',days:'Съёмочные дни',rated:'В отборе',edited:'Обработано',average:'Кадров за день'}
type TrendKey=keyof typeof trendLabels
trend.innerHTML=Object.entries(trendLabels).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')
function growthText(k:TrendKey){
 const full=yearly.filter(r=>r.y>='2024')
 if(full.length<2)return ''
 const a=full[0], b=full.at(-1)!
 if(a.y!=='2024'||b.y!=='2026'||!a[k]||full.length<3)return a.y+' → '+b.y+' · '+fmt(a[k])+' → '+fmt(b[k])
 const change=Math.round(100*(b[k]/a[k]-1))
 if(k==='frames'&&a.days===b.days&&change>0)return `В 2024 и 2026 годах у меня было по ${a.days} съёмочных дней. А кадров в 2026-м получилось на ${change}% больше.`
 if(k==='days'&&a.days===b.days)return `В 2024 и 2026 годах — по ${a.days} съёмочных дней. В 2025 году — ${yearly.find(r=>r.y==='2025')!.days}.`
 return `2024 → 2026  ·  ${fmt(a[k])} → ${fmt(b[k])}  (${change>0?'+':''}${change}%)`
}
function compareYears(){
 const key=trend.value as TrendKey
 const max=Math.max(...yearly.map(d=>d[key]))
 $('#bars').innerHTML=yearly.map(r=>`<a href="?year=${r.y}" class="${r.y===year?'selected':''}"><b>${r.y}${r.y==='2023'?'*':''}</b><span><i style="width:${100*r[key]/max}%"></i></span><b>${fmt(r[key])}</b></a>`).join('')
 $('#growth').textContent=growthText(key)
}
trend.onchange=compareYears
compareYears()
const topics=['Обложка','Календарь','Кадры по месяцам','Рекорд за день','Обработка',...(comparison?['Динамика']:[]),'Вопрос подписчикам']
const urlFor=(index:number)=>`/cards/${year}/0${index+1}-${year}.png`
const zip=$<HTMLAnchorElement>('.zip')
zip.href='/cards/photo-'+year+'.zip'
zip.download='photo-'+year+'.zip'
$('#slides').innerHTML=topics.map((topic,i)=>`<button><img src="${urlFor(i)}" alt="${topic}" loading="lazy"></button>`).join('')
$('#slides').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>showSlide(i))
function showSlide(index:number){
 open('Карусель · '+year,`<img id="large"><div class="slideLinks"><button aria-label="Предыдущая">←</button><b></b><button aria-label="Следующая">→</button><a download>PNG ↓</a><a href="${zip.href}" download>ZIP ↓</a></div>`)
 function draw(delta:number){
  index=(index+delta+topics.length)%topics.length
  const img=$<HTMLImageElement>('#large')
  img.src=urlFor(index)
  img.alt=topics[index]
  $('.slideLinks b').textContent=(index+1)+' / '+topics.length
  $<HTMLAnchorElement>('.slideLinks a').href=img.src
 }
 draw(0)
 $('.slideLinks button').onclick=()=>draw(-1)
 $('.slideLinks button:last-of-type').onclick=()=>draw(1)
 modal.onkeydown=e=>{
  if(e.key==='ArrowRight')draw(1)
  if(e.key==='ArrowLeft')draw(-1)
 }
 modal.addEventListener('close',()=>modal.onkeydown=null,{once:true})
}
