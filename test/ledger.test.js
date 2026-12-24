import test from 'node:test'
import assert from 'node:assert/strict'
import {files} from '../files.js'
import {parse,union,close,exportReview} from '../docs/ledger.js'
const at = (key,n=95,data=files)=>close(data,n).rows.find(r=>r.key===key)

test('The same seat number in a different group is independent',()=>{
  assert.equal(at('A01').points,88)
  assert.equal(at('B01').points,73)
  assert.equal(close(files).rows.length,12)
})
test('Clipping a session on both sides',()=>{
  assert.deepEqual(union([{start:-8,end:95}]),{runs:[[0,90]],minutes:90,sum:90})
})
test('Two connections overlap for 15 minutes',()=>{
  assert.deepEqual([at('A01').combined,at('A01').minutes,at('A01').excess],[83,68,15])
  assert.deepEqual(close(files).diff,['A01','A04'])
})
test('Exact equality on both thresholds',()=>{
  const r=at('A02')
  assert.deepEqual([r.minutes,r.points,r.state],[72,80,'ready'])
  assert.equal(at('A02',94).state,'wait')
})
test('One point below',()=>assert.deepEqual(at('A03').reasons,['score']))
test('One minute below and a real gap',()=>{
  const r=at('B03')
  assert.deepEqual([r.minutes,r.runs,r.reasons],[71,[[1,40],[41,73]],['time']])
})
test('A late import cannot change history',()=>{
  assert.equal(at('A01',109).minutes,68)
  assert.equal(at('A01',110).minutes,77)
  assert.equal(at('A01',109).state,'follow')
  assert.equal(at('A01',110).state,'ready')
  assert.equal(at('A06',144).state,'wait')
  assert.equal(at('A06',145).state,'ready')
})
test('Repeated import of the same report is idempotent',()=>{
  const copy={...files,visits:files.visits.concat(files.visits),scores:files.scores.concat(files.scores)}
  const summary=data=>close(data,120).rows.map(r=>[r.key,r.minutes,r.combined,r.points,r.reasons])
  assert.deepEqual(summary(copy),summary(files))
  assert.equal(at('A04').copies,1)
  assert.equal(at('B04').copies,1)
})
test('A revised event needs investigation',()=>{
  assert.equal(at('B06',115).state,'ready')
  const r=at('B06',116)
  assert.equal(r.minutes,null)
  assert.deepEqual(r.conflicts,['V17'])
  assert.equal(r.state,'conflict')
})
test('Two marks are not resolved by arrival order',()=>{
  assert.equal(at('B02').state,'conflict')
  assert.equal(at('B02').points,null)
  const reversed={...files,scores:[...files.scores].reverse(),visits:[...files.visits].reverse()}
  assert.equal(exportReview(close(reversed,120)),exportReview(close(files,120)))
})
test('The same mark from another source need not be disputed',()=>{
  const row=files.scores[0]
  const copy={...files,scores:[...files.scores,{...row,event:'G89'}]}
  assert.equal(at('A01',95,copy).points,88)
})
test('Disputed mark with the same identifier is blocked',()=>{
  const copy={...files,scores:[...files.scores,{...files.scores[0],score:40}]}
  assert.equal(at('A01',95,copy).state,'conflict')
  assert.equal(at('A01',95,copy).points,null)
})
test('Absent and observed zero are different',()=>{
  const row={group:'A',seat:'05',score:0,event:'G77',loaded:95}
  assert.equal(at('A05').state,'wait')
  assert.equal(at('A05',95,{...files,scores:[...files.scores,row]}).state,'follow')
  assert.equal(at('A06').minutes,null)
  const early={...files.visits[0],seat:'06',start:-20,end:-1}
  assert.equal(at('A06',95,{...files,visits:[...files.visits,early]}).minutes,0)
})
test('Adjacent visits touch without double counting',()=>{
  assert.deepEqual(at('B05',120).runs,[[5,88]])
  assert.equal(at('B05',120).excess,0)
})
test('Outside the roster',()=>assert.deepEqual(close(files).orphans,[{key:'A09',event:'V18'},{key:'B08',event:'G14'}]))
test('A clean line for every enrolled seat',()=>{
  const csv=exportReview(close(files))
  assert.equal(csv.trim().split('\r\n').length,13)
  assert.ok(csv.includes('A,A05,95,72,80,87,87,,wait,score-missing,0,V08'))
  assert.ok(!csv.includes('B08'))
  assert.ok(csv.trim().split('\r\n').every(x=>x.split(',').length===12))
})
test('Reject incompatible or ambiguous schemas',()=>{
  for(const raw of ['group,seat\nA,01\nA,01','group,name\nA,01','group,seat\n=2+2,01',
      'group,seat\nA,00','group,seat\nA,1','group,seat\nA,01,11']) assert.throws(()=>parse('roster',raw))
  for(const raw of ['0,9,8','4,4,90','1.0,9,90','01,9,90','2,1,38','-63,10,95']) {
    assert.throws(()=>parse('visits','group,seat,event,start,end,loaded\nA,01,V02,'+raw))
  }
  assert.throws(()=>parse('scores','group,seat,event,score,loaded\nA,01,G05,101,76'))
})
test('The cut and thresholds use whole numbers in range',()=>{
  for(const args of [[95,0,80],[89,72,80],[181],[95,72,101],[95,'72',80],[95,71.1,80]]) {
    assert.throws(()=>close(files,...args))
  }
})
test('Three cutoffs, without overwriting earlier decisions',()=>{
  for(const [cut,values] of [[95,[3,5,3,1]],[120,[5,4,1,2]],[180,[6,4,0,2]]]){
    assert.deepEqual(Object.values(close(files,cut).counts),values)
  }
})
test('Nested, identical and external intervals match a minute-by-minute check',()=>{
  const opts=[-2,0,1,21,38,44,53,71,72,90,94]
  const segments=opts.flatMap(start=>opts.filter(n=>n>start).map(end=>({start,end})))
  let count=0
  for(const a of segments)for(const b of segments){
    const bag=new Set()
    for(const {start,end} of [a,b])for(let m=start;m<end;m++)if(m>=0&&m<90)bag.add(m)
    assert.equal(union([a,b]).minutes,bag.size)
    count++
  }
  assert.equal(count,3025)
})
