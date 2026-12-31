export function models(folder) {
  const title=folder.match(/\(([^)]+)\)/)?.[1]??''
  return title.split(' и ').map(part=>part.match(/^[А-ЯЁA-Z][а-яёa-z]+(?: [А-ЯЁA-Z][а-яёa-z]*)?/u)?.[0]).filter(Boolean)
}

function identifier(name,date,source){
  const stem=name.replace(/\.\w+$/,'')
  if(date.startsWith('2023')||date.startsWith('2024')){
    // В пакетных экспортах один номер камеры повторяется на всю серию.
    if(!source && / \(\d+\)$/.test(stem)) return null
    if(source && / \(\d+\)$/.test(stem)) return stem
    if(/^\d{8}$/.test(stem)) return 'film/'+stem
    if(/^2024_\d\d_\d\d_/.test(stem)) return stem.split('-Edit')[0]
    const camera=stem.match(/^(1H5A_?\d+|_?IMG_\d+[A-Z]?|[A-Za-z]+_\d+|GOPR\d+)/)
    if(camera) return camera[1].replace(/^_/,'')
    if(stem.startsWith(date)&&/^\d+$/.test(stem.slice(10))) return stem
  }
  const match=stem.match(/^(\d{4}-\d\d-\d\d)_(\d+)/)
  if(match && match[1].slice(0,4)===date.slice(0,4)) return match[1]+'_'+Number(match[2])
  return /^1H5A\d+$/i.test(stem)?stem:null
}

export function aggregate(files, breakdown, {models:resolveNames=models,separateDays=[]}={}) {
  const groups = new Map()
  for (const file of files) {
    const parts = file.split('/')
    const date = parts[0].slice(0,10)
    const name = parts.pop()
    const series=parts.filter(p=>/^\d{4}-\d\d-\d\d /.test(p)).at(-1) ?? parts[0]
    const dirs = parts.slice(1).map(s=>s.toLowerCase())
    const edit=dirs.some(d=>['edit','edited','edit2','colored','ret'].includes(d))
    const rated=dirs.includes('rated')||dirs.includes('rated_jpg')
    if(!edit && !rated && dirs.some(d=>['poster','web','gold','life','lr'].includes(d))) continue
    const key=identifier(name,date,!edit&&!rated)
    if (!key) continue
    const scope=separateDays.includes(date)?parts[0]+"/":""
    const id = scope+key
    if (!groups.has(date)) groups.set(date,{frames:new Set(), rated:new Set(), edited:new Set(), owners:new Map()})
    const row = groups.get(date)
    if (edit) row.edited.add(id)
    else if (rated) row.rated.add(id)
    else {
      row.frames.add(id)
      if(breakdown){
        const names=resolveNames(series,dirs)
        if(!row.owners.has(id)) row.owners.set(id,new Set())
        for(const name of names) row.owners.get(id).add(name)
      }
    }
  }
  if(breakdown) for(const [date,{owners,rated,edited}] of groups){
    const records=new Map()
    for(const [id,names] of owners){
      const key=[...names].sort().join(' + ')
      if(!records.has(key)) records.set(key,{date,names:[...names],frames:0,rated:0,edited:0})
      const entry=records.get(key)
      entry.frames++
      if(rated.has(id)) entry.rated++
      if(edited.has(id)) entry.edited++
    }
    breakdown.push(...records.values())
  }
  return [...groups].filter(([,r])=>r.frames.size).sort(([a],[b])=>a.localeCompare(b)).map(([date,{frames,rated,edited}])=>({
    date,frames:frames.size,rated:frames.intersection(rated).size,
    edited:frames.intersection(edited).size,
    missing:rated.union(edited).difference(frames).size,
    outside:frames.intersection(edited).difference(rated).size
  }))
}
