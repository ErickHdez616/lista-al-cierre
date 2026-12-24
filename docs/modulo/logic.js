// Evidence for a fictional ten-session module, reconstructed at a chosen cutoff.
export const people=Object.freeze(Array.from({length:8},(_,i)=>'R0'+(i+1)))
export const days=Object.freeze([10,12,14])
export const sessions=Object.freeze(Array.from({length:10},(_,i)=>i+1))
const allowed={roll:['present','absent'],task:['pending','valid','void']}
const bySource=['roll','task']
const header='seat,session,source,rev,seen,value'
const fail=()=>{throw new RangeError('Invalid module row or option')}
function validate(r){
  if(!r || !people.includes(r.seat) || !sessions.includes(r.session) || !bySource.includes(r.source) ||
     !Number.isSafeInteger(r.rev) || r.rev<1 || r.rev>999 || !days.includes(r.seen) ||
     !allowed[r.source].includes(r.value))fail()
}

export function readLedger(csv){
  if(typeof csv!=='string')fail()
  const lines=csv.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n')
  if(lines.shift()!==header || !lines.length)fail()
  return lines.map(line=>{
    const fields=line.split(',')
    if(fields.length!==6)fail()
    const [seat,s,source,v,d,value]=fields
    if(![s,v,d].every(token=>/^[1-9]\d{0,2}$/.test(token))) fail()
    const r={seat,session:+s,source,rev:+v,seen:+d,value}
    validate(r)
    return r
  })
}

// The source's revision is authoritative. A higher revision resolves a prior
// disagreement. There is deliberately no "last arrival wins" fallback.
function current(records){
  if(!records.length)return {value:'missing',rev:null}
  const rev=Math.max(...records.map(r=>r.rev))
  const found=new Set(records.filter(r=>r.rev===rev).map(r=>r.value))
  return {value:found.size===1?[...found][0]:'conflict',rev}
}
function cell(number,history){
  const roll=current(history.filter(r=>r.source==='roll'))
  const task=current(history.filter(r=>r.source==='task'))
  // The naive comparison counts each positive source once per session,
  // including superseded evidence. Even this baseline discards exact copies.
  const naive=Number(history.some(r=>r.value==='present'))+Number(history.some(r=>r.value==='valid'))
  let outcome='absent'
  if(roll.value==='conflict'||task.value==='conflict')outcome='conflict'
  else if(roll.value==='present')outcome='present'
  else if(roll.value==='missing')outcome='missing'
  else if(task.value==='valid')outcome='covered'
  else if(task.value==='pending')outcome='pending'
  return {number,outcome,naive,roll,task,history}
}
export function review(events,day=12,percent=80){
  if(!Array.isArray(events)||!days.includes(day)||!Number.isSafeInteger(percent)||percent<1||percent>100)fail()
  for(const r of events)validate(r)
  const required=Math.ceil(percent*sessions.length/100)
  const available=events.filter(r=>r.seen<=day)
  const grouped=new Map()
  for(const r of available){
    const id=r.seat+'/'+r.session
    if(!grouped.has(id))grouped.set(id,new Map())
    const bucket=grouped.get(id)
    const signature=[r.source,r.rev,r.value].join('/')
    const prev=bucket.get(signature)
    if(!prev||prev.seen>r.seen)bucket.set(signature,r)
  }
  let unique=0
  const rows=people.map(seat=>{
    const cells=sessions.map(n=>{
      const current=grouped.get(seat+'/'+n)
      const history=current?[...current.values()]:[]
      history.sort((a,b)=>a.seen-b.seen||a.rev-b.rev||a.source.localeCompare(b.source)||a.value.localeCompare(b.value))
      unique+=history.length
      return cell(n,history)
    })
    const count=(...keys)=>cells.filter(c=>keys.includes(c.outcome)).length
    const attended=count('present'), makeup=count('covered')
    const documented=attended+makeup
    const naive=cells.reduce((acc,c)=>acc+c.naive,0)
    const pending=count('pending','missing'), disputed=count('conflict')
    const state=disputed?'dispute':documented>=required?'review':
      documented+pending>=required?'ask':'short'
    const need=Math.max(0,required-documented)
    return {seat,cells,attended,makeup,documented,need,pending,disputed,naive,state,
      promoted:naive>=required && state!=='review'}
  })
  const ready=rows.filter(r=>r.state==='review').length
  const compare=rows.filter(r=>r.naive>=required).length
  return {day,percent,required,rows,ready,compare,repeats:available.length-unique}
}
export function fileContents(snapshot){
  const head='cutoff_day,min_percent,min_sessions,seat,attended,covered,verified,unresolved,disputed,needs,state,baseline_total,baseline_only'
  return [head,...snapshot.rows.map(r=>[
    snapshot.day,snapshot.percent,snapshot.required,r.seat,r.attended,r.makeup,
    r.documented,r.pending,r.disputed,r.need,r.state,r.naive,+r.promoted
  ].join(','))].join('\n')+'\n'
}
