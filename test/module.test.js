import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readLedger,review,fileContents} from '../docs/modulo/logic.js'
const text=readFileSync(new URL('../docs/modulo/events.csv',import.meta.url),'utf8')
const events=readLedger(text)
const state=(day,seat,threshold=80)=>review(events,day,threshold).rows[seat-1]

test('R01 and R02 attended the same number and only one has a valid substitute',()=>{
  const a=state(12,1),b=state(12,2)
  assert.deepEqual([a.attended,b.attended,a.documented,b.documented],[7,7,8,7])
  assert.deepEqual([a.state,b.state],['review','ask'])
  assert.equal(state(14,2).state,'review')
  assert.equal(state(10,1).state,'ask')
})
test('A substitute cannot double an attended session',()=>{
  const r=state(12,3)
  assert.equal(r.cells[3].roll.value,'present')
  assert.equal(r.cells[3].task.value,'valid')
  assert.deepEqual([r.attended,r.makeup,r.naive,r.promoted,r.state],[7,0,8,true,'short'])
})
test('Withdrawal in a later revision does not rewrite the earlier queue',()=>{
  assert.equal(state(12,4).makeup,1)
  assert.equal(state(14,4).makeup,0)
  assert.equal(state(14,4).promoted,true)
  assert.deepEqual(state(12,4).cells[0].history.map(e=>e.value),['absent','valid'])
})
test('Two values on the top revision are held until explicitly replaced',()=>{
  assert.equal(state(12,5).state,'dispute')
  assert.equal(state(12,5,60).state,'dispute')
  assert.equal(state(14,5).state,'review')
  assert.equal(state(14,5).cells[3].task.rev,2)
})
test('A blank roll call is different from an explicit absence',()=>{
  assert.equal(state(12,6).state,'ask')
  assert.equal(state(14,6).state,'short')
  const late={seat:'R06',session:8,source:'task',rev:1,seen:10,value:'valid'}
  assert.equal(review([...events,late],12).rows[5].documented,7)
  assert.equal(review([...events,late],14).rows[5].documented,8)
})
test('Pending work outside the threshold can be passed on for a human check',()=>{
  assert.equal(state(12,7).pending,1)
  assert.equal(state(12,7).state,'review')
  assert.equal(state(12,7,81).state,'ask')
  assert.equal(state(12,7,91).state,'short')
})
test('Late arrival of a lower version cannot erase a current record',()=>{
  assert.equal(state(14,8).cells[4].task.value,'valid')
  assert.equal(state(14,8).documented,8)
  assert.deepEqual(state(14,8).cells[4].history.map(e=>e.value),['absent','valid','pending'])
})
test('Permutation and full replay keep all results and the earliest observation',()=>{
  const earlier={...events[0],seen:12}
  for(const d of [10,12,14]){
    const base=review(events,d)
    assert.deepEqual(review(events.toReversed(),d),base)
    const again=review([earlier,...events,...events],d)
    assert.deepEqual(base.rows,again.rows)
    assert.equal(again.repeats,events.filter(x=>x.seen<=d).length+base.repeats+Number(d>=12))
  }
})
test('The reference table does not infer an unobserved record or mark',()=>{
  const blank=review([])
  assert.equal(blank.ready,0)
  assert.ok(blank.rows.every(r=>r.pending===10 && r.state==='ask'))
})
test('Only valid statuses, integers and column order enter the queue',()=>{
  for(const [a,b] of [['R01','r01'],['R01','R11'],['01,1,','01,01,'],['roll','task'],['seen','event'],['present',''],['10,present','11,present'],[',roll,1,',',roll,1.0,']]){
    assert.throws(()=>readLedger(text.replace(a,b)),RangeError)
  }
  for(const d of [9,11,15,NaN,'12'])assert.throws(()=>review(events,d))
  for(const p of [0,100.5,101,'80',NaN])assert.throws(()=>review(events,12,p))
  assert.deepEqual(readLedger(text.replaceAll('\n','\r\n')),events)
})
test('At the final cutoff, a conflict in the roll blocks submission despite a task',()=>{
  const other={...events[0],seen:14,value:'absent'}
  assert.equal(review([...events,other],14,50).rows[0].state,'dispute')
  assert.equal(review([...events,other],12,50).rows[0].state,'review')
})
test('All 100 whole percentages and all cutoffs stay within ten sessions',()=>{
  for(let d of [10,12,14])for(let p=1;p<=100;p++){
    const out=review(events,d,p)
    assert.equal(out.required,Math.floor((p+9)/10))
    const lines=fileContents(out).trimEnd().split('\n')
    assert.equal(lines.length,9)
    for(const seat of out.rows){
      assert.ok(seat.documented<=10 && seat.need<=10)
      assert.ok(seat.documented+seat.pending+seat.disputed<=10)
      assert.ok(seat.naive>=seat.documented)
      assert.ok(seat.cells.every(c=>c.history.every(k=>k.seen<=d)))
    }
    assert.equal(out.compare-out.ready,out.rows.filter(x=>x.promoted).length)
    assert.ok(lines.every(row=>row.split(',').length===13))
  }
})
