import {readdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import path from 'node:path'
import {aggregate} from './aggregate.mjs'

const years=['2023','2024','2025','2026']
const requested=process.argv[2]??'2026'
if(requested!=='all'&&!years.includes(requested))throw Error('Укажите год с 2023 по 2026 или all')
if(!existsSync('archive.local.mjs'))throw Error('Скопируйте archive.example.mjs в archive.local.mjs и укажите путь к архиву')
const config=await import('./archive.local.mjs')

async function collect(year){
 const roots=[path.join(config.root,year),...(config.extra?.[year]??[])]
 const files=[]
 for(const root of roots){
  const before=files.length, queue=['']
  while(queue.length){
   await Promise.all(queue.splice(0,8).map(async p=>{
    for(const entry of await readdir(path.join(root,p),{withFileTypes:true})){
     if(entry.name.startsWith('.')||entry.isSymbolicLink())continue
     const f=p+entry.name
     if(entry.isDirectory()){
      if(!p&&(!entry.name.startsWith(year)||!/^\d{4}-\d\d-\d\d/.test(entry.name)))continue
      if(!/^(CaptureOne|TIFF16)$/i.test(entry.name))queue.push(f+'/')
     }else if(/\.(cr[23]|jpe?g|dng|arw|nef)$/i.test(entry.name))files.push(f)
    }
   }))
  }
  if(files.length===before)throw Error('Empty source: '+root)
  console.log(root,files.length-before)
 }
 return files.sort()
}
const results=[]
for(const year of requested==='all'?years:[requested]){
 const files=await collect(year)
 const breakdown=[],rows=aggregate(files,breakdown,config)
 if(!rows.length)throw Error('Не найдены исходные кадры')
 for(const row of rows)for(const key of ['frames','rated','edited']){
  const sum=breakdown.filter(r=>r.date===row.date).reduce((s,r)=>s+r[key],0)
  if(sum!==row[key])throw Error('Расхождение итогов '+row.date)
 }
 console.log(year,rows.length,'days',new Set(breakdown.flatMap(x=>x.names)).size,'groups')
 results.push({suffix:year==='2026'?'':year,rows,breakdown})
}
for(const {suffix,rows,breakdown} of results){
 await writeFile('models'+suffix+'.local.json',JSON.stringify(breakdown,null,2))
 await writeFile('stats'+suffix+'.json',JSON.stringify(rows,null,2))
}
