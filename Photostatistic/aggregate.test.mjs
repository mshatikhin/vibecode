import test from 'node:test'
import assert from 'node:assert/strict'
import {aggregate,models} from './aggregate.mjs'

test('RAW, JPEG и варианты экспорта соответствуют одному кадру',()=>{
 const day='2026-03-05'
 const files=['jpg/2026-03-05_001.JPG','rated/2026-03-05_001.CR3','edit/2026-03-05_001_bw.jpg','edit/JPEG/2026-03-05_001.jpg','scene/2026-03-05_1.CR3','edit/cover.jpg','2025-02-14_11.JPG']
 assert.deepEqual(aggregate(files.map(f=>day+'/'+f)),[{date:day,frames:1,rated:1,edited:1,missing:0,outside:0}])
})

test('Одинаковые номера в независимых сериях',()=>{
 const day='2025-01-01'
 const files=['A','B'].map(label=>day+' ('+label+')/jpg/'+day+'_01.jpg')
 assert.equal(aggregate(files)[0].frames,1)
 assert.equal(aggregate(files,[],{separateDays:[day]})[0].frames,2)
})

test('Настраиваемая группировка по моделям',()=>{
 assert.deepEqual(models('2025-01-01 (Alpha и Beta)'),['Alpha','Beta'])
 const people=[]
 aggregate(['2025-01-01 (AB)/jpg/2025-01-01_1.jpg'],people,{models:()=>['A','B']})
 assert.deepEqual(people[0].names,['A','B'])
})

test('Отбор без исходника и обработка без отметки отбора',()=>{
 const [day]=aggregate(['2026-01-01/jpg/1H5A1234.jpg','2026-01-01/edit/1H5A1234.jpg','2026-01-01/rated/2026-01-01_12.cr3'])
 assert.equal(day.missing,1)
 assert.equal(day.outside,1)
 assert.equal(day.edited,1)
 assert.equal(day.rated,0)
})

test('Пакетная нумерация старых исходников',()=>{
 const files=[1,2].map(n=>'2023-10-01/jpg/IMG_0001 ('+n+').JPG')
 assert.equal(aggregate(files)[0].frames,2)
})
