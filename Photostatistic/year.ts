import {demo} from './demo.mjs'
const files=import.meta.glob('./stats*.json',{eager:true,import:'default'})
const notes=Object.values(import.meta.glob('./notes.local.json',{eager:true,import:'default'}))[0] as Record<string,string>|undefined
export const archive:Record<string,ReturnType<typeof demo>>={}
for(const y of [2023,2024,2025,2026]){
 const data=files[y===2026?'./stats.json':'./stats'+y+'.json']
 if(Array.isArray(data)&&data.length)archive[y]=data
}
export const isDemo=!Object.keys(archive).length
if(isDemo)for(const y of [2023,2024,2025,2026])archive[y]=demo(y)
const requested=new URLSearchParams(location.search).get('year')??'2026'
export const year=Object.hasOwn(archive,requested)?requested:Object.keys(archive).at(-1)!
export const rows=archive[year]
export const note=isDemo?'Демонстрационные данные. Для работы со своим архивом запустите сканирование.':notes?.[year]??''
export const comparison=Object.keys(archive).filter(y=>y>='2024'&&y<=year).length>=2
document.title=year+' · Год в кадрах · PhotoStatistic'
document.querySelector('.tag')!.textContent='Итоги '+year
const nav=document.querySelector('#years')!
for(const y of Object.keys(archive).reverse()){
 const link=document.createElement('a')
 link.href='?year='+y
 link.textContent=y
 if(y===year)link.setAttribute('aria-current','page')
 nav.append(link)
}
document.querySelector('#coverage')!.textContent=note
