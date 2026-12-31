import {year,rows,isDemo} from './year'
const files=import.meta.glob('./models*.local.json',{eager:true,import:'default'})
type Session={date:string,names:string[],frames:number,rated:number,edited:number}
const sessions:Session[]=isDemo?rows.map((row,i)=>({...row,names:['Модель '+(1+i%6)]})):(files[year==='2026'?'./models.local.json':'./models'+year+'.local.json']??[]) as Session[]
const names=[...new Set(sessions.flatMap(row=>row.names))]
const people=names.map(name=>{
 const shots=sessions.filter(r=>r.names.includes(name)).sort((a,b)=>a.date.localeCompare(b.date))
 const sum=(k:'frames'|'rated'|'edited')=>shots.reduce((s,r)=>s+r[k],0)
 return {name,shots,days:new Set(shots.map(r=>r.date)).size,frames:sum('frames'),rated:sum('rated'),edited:sum('edited'),share:sum('edited')/sum('frames')}
})
const max=Math.max(...people.map(x=>x.frames))
const fmt=(n:number)=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0')
const pct=(n:number)=>(n*100).toFixed(1).replace('.',',')+'%'
const find=(id:string)=>document.getElementById(id)!
const search=find('search') as HTMLInputElement
const more=find('allPeople')
const columns=['name','days','frames','rated','edited','share'] as const
const labels=['Модель','Дней','Кадры','В отборе','Обработано','Доля обработки']
let sort:typeof columns[number]='frames',direction=-1,all=false
const fold=(s:string)=>s.toLowerCase().replaceAll('ё','е').trim()
const unknown=sessions.filter(s=>!s.names.length).reduce((s,r)=>s+r.frames,0)
find('method').textContent=people.length?
 'Группы по подписям папок. Общие кадры учтены у каждой модели. Без имени — '+fmt(unknown)+' кадров. Нажмите на имя, чтобы увидеть даты.':
 'Для загрузки списка выполните npm run scan и пересоберите приложение.'
const escapeName=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function render(){
 const list=people.filter(p=>fold(p.name).includes(fold(search.value)))
 list.sort((a,b)=>{
  const x=a[sort],y=b[sort]
  const delta=typeof x==='number' && typeof y==='number'? x-y:String(x).localeCompare(String(y),'ru')
  return delta*direction || b.frames-a.frames
 })
 find('count').textContent=String(list.length)
 find('modelCols').innerHTML=columns.map((k,i)=>`<th><button>${labels[i]} ${sort===k?direction===1?'↑':'↓':'↕'}</button></th>`).join('')
 find('modelCols').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
  const col=columns[i]
  direction=sort===col?-direction:col==='name'?1:-1
  sort=col
  render()
 })
 const body=find('people')
 body.innerHTML=list.slice(0,all?undefined:7).map(p=>`<tr>
 <td><button aria-expanded="false">${escapeName(p.name)}</button></td>
 <td>${p.days}</td><td><div class="volume">${fmt(p.frames)}<div style="width:${100*p.frames/max}%"></div></div></td>
 <td>${fmt(p.rated)}</td><td>${fmt(p.edited)}</td><td>${pct(p.share)}</td></tr>
 ${p.shots.map(r=>`<tr class="detail" hidden><td>${new Date(r.date+'T12:00:00').toLocaleDateString('ru',{month:'long',day:'numeric'})}</td>
 <td>${r.names.length>1?escapeName(r.names.join(' + ')):'Соло'}</td>
 <td>${fmt(r.frames)}</td><td>${fmt(r.rated)}</td><td>${fmt(r.edited)}</td><td>${pct(r.edited/r.frames)}</td></tr>`).join('')}`).join('') || '<tr><td colspan="6">Нет совпадений</td></tr>'
 body.querySelectorAll('button').forEach(b=>b.onclick=()=>{
  const show=b.ariaExpanded!=='true'
  b.ariaExpanded=String(show)
  let row=b.closest('tr')!.nextElementSibling
  while(row?.classList.contains('detail')){
   row.toggleAttribute('hidden',!show)
   row=row.nextElementSibling
  }
 })
 more.hidden=list.length<=7
 more.textContent=all?'Свернуть':'Показать все группы ('+list.length+')'
}
search.oninput=()=>{all=false;render()}
more.onclick=()=>{all=!all;render();if(!all)find('models').scrollIntoView()}
render()
