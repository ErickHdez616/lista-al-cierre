// The browser and the command line both read the same set of supplied records.
export const headers = {
  roster: 'group,seat',
  visits: 'group,seat,event,start,end,loaded',
  scores: 'group,seat,event,score,loaded'
}
const id = row => row.group + row.seat
export const sources = Object.keys(headers)

export function parse(kind, text) {
  if (!Object.hasOwn(headers, kind) || typeof text !== 'string') throw TypeError('source')
  const [head, ...lines] = text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
  if (head !== headers[kind] || !lines.length) throw TypeError('headers')
  const names = head.split(',')
  const rows = lines.map(line => {
    const parts = line.split(',')
    if (parts.length !== names.length) throw TypeError('columns')
    const row = Object.fromEntries(names.map((s,i) => [s, parts[i]]))
    if (!/^[AB]$/.test(row.group) || !/^(0[1-9]|[1-9][0-9])$/.test(row.seat)) throw TypeError('seat')
    if (kind === 'roster') return row
    const eventOK = kind === 'visits' ? /^V\d\d$/ : /^G\d\d$/
    if (!eventOK.test(row.event)) throw TypeError('event')
    for (const key of names.slice(3)) {
      if (!/^(?:0|-?[1-9]\d{0,2})$/.test(row[key])) throw TypeError('integer')
      row[key] = Number(row[key])
    }
    if (row.loaded < 0 || row.loaded > 360) throw RangeError('loaded')
    if (kind === 'visits') {
      if (row.start < -60 || row.end > row.loaded || row.start >= row.end) throw RangeError('visit')
    } else if (row.score < 0 || row.score > 100) throw RangeError('score')
    return row
  })
  if (kind === 'roster' && new Set(rows.map(id)).size !== rows.length) throw TypeError('duplicate seat')
  return rows
}

export function union(segments) {
  // Half-open minutes. Each event is clipped to [0, 90).
  const parts = segments.map(({start,end}) => {
    if (!Number.isInteger(start) || !Number.isInteger(end) || end <= start) throw RangeError('segment')
    return [Math.max(0,start), Math.min(90,end)]
  }).filter(([l,r]) => l < r).sort(([l],[r]) => l-r)
  const runs = []
  for (const [l,r] of parts) {
    const last = runs.at(-1)
    if (last && l <= last[1]) last[1] = Math.max(last[1], r)
    else runs.push([l,r])
  }
  const total = xs => xs.reduce((s,[l,r]) => s+r-l,0)
  return {runs,minutes:total(runs),sum:total(parts)}
}

function normalize(rows, kind) {
  const distinct = new Map(), conflicts = new Set()
  const key = row => row.event
  for (const row of rows) {
    const prev = distinct.get(key(row))
    if (!prev) distinct.set(key(row), row)
    else if (kind === 'visits' ? prev.start !== row.start || prev.end !== row.end : prev.score !== row.score) {
      conflicts.add(row.event)
    }
  }
  return {
    kept:[...distinct.values()].filter(row => !conflicts.has(row.event)),
    copies:rows.length - new Set(rows.map(r=>kind==='visits'?[r.event,r.start,r.end].join('/'):[r.event,r.score].join('/'))).size,
    conflicts:[...conflicts].sort()
  }
}

function report(enrollment, raw, minimum, score) {
  const key = id(enrollment)
  const visits = raw.visits.filter(r=>id(r)===key)
  const scores = raw.scores.filter(r=>id(r)===key)
  const v = normalize(visits,'visits'), g = normalize(scores,'scores')
  const values = [...new Set(g.kept.map(x=>x.score))].sort((a,b)=>a-b)
  const unresolved = g.conflicts.length > 0 || values.length > 1
  const points = values.length === 1 && !unresolved ? values[0] : null
  const attendance = union(v.kept)
  const minutes = v.conflicts.length || !v.kept.length ? null : attendance.minutes
  const combined = minutes === null ? null : attendance.sum
  const reasons = []
  if (v.conflicts.length) reasons.push('visit-conflict')
  else if (minutes === null) reasons.push('visit-missing')
  else if (minutes < minimum) reasons.push('time')
  if (unresolved) reasons.push('score-conflict')
  else if (points === null) reasons.push('score-missing')
  else if (points < score) reasons.push('score')
  const state = unresolved || v.conflicts.length ? 'conflict'
    : minutes === null || points === null ? 'wait' : reasons.length ? 'follow' : 'ready'
  return {key, state, reasons, minutes, combined, points, visits, scores, runs:attendance.runs,
    copies:v.copies+g.copies, conflicts:v.conflicts.concat(g.conflicts),
    excess:combined===null ? null : combined-minutes,
    // Same controls as above. Only the way we count time changes.
    sumWouldClear:combined !== null && combined >= minimum && points !== null && points >= score}
}

export function close(files, cut=95, minimum=72, score=80) {
  for (const [n,lo,hi] of [[cut,90,180],[minimum,1,90],[score,0,100]]) {
    if (!Number.isInteger(n) || n < lo || n > hi) throw RangeError('settings')
  }
  const {roster} = files
  if (!roster || !roster.length || new Set(roster.map(id)).size !== roster.length) throw TypeError('roster')
  const raw = {}, orphans=[]
  for (const kind of ['visits','scores']) {
    const visible = files[kind].filter(row => row.loaded <= cut)
    raw[kind] = visible.filter(row => roster.some(x=>id(x)===id(row)))
    for (const row of visible) {
      if (!roster.some(x=>id(x)===id(row))) orphans.push({key:id(row),event:row.event})
    }
  }
  const rows = roster.map(r=>report(r,raw,minimum,score))
  const counts = Object.fromEntries(['ready','follow','wait','conflict'].map(key=>[key,rows.filter(r=>r.state===key).length]))
  const diff = rows.filter(r=>r.state!=='ready' && r.sumWouldClear).map(r=>r.key)
  return {rows,counts,orphans,diff,cut,minimum,score}
}

export function exportReview(result) {
  const h = 'group,seat_id,as_of_min,min_minutes,min_score,unique_minutes,sum_minutes,score,state,reasons,duplicate_rows,events'
  const rows = result.rows.map(r=>[r.key[0],r.key,result.cut,result.minimum,result.score,
    r.minutes,r.combined,r.points,r.state,r.reasons.join('|'),r.copies,
    [...new Set(r.visits.concat(r.scores).map(x=>x.event))].sort().join('|')].join(','))
  return [h,...rows,''].join('\r\n')
}
