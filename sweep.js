import {close} from './docs/ledger.js'
import {files} from './files.js'

const references = []
for (let n=90;n<=180;n++) {
  const results = []
  for (const minutes of [60,71,72,80,90]) {
    for (const points of [0,70,79,80,81,100]) {
      const {rows} = close(files,n,minutes,points)
      results.push([minutes,points,rows.map(r=>[r.key,r.minutes,r.combined,r.points,r.state,r.sumWouldClear])])
    }
  }
  references.push(results)
}
process.stdout.write(JSON.stringify(references))
