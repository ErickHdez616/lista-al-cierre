import {files} from './files.js'
import {close,exportReview} from './docs/ledger.js'

const args = process.argv.slice(2)
if(args.length>3 || args.some(x=>!/^(0|[1-9]\d{0,2})$/.test(x))) throw TypeError('Use 95 72 80')
const snapshot=close(files,...args.map(Number))
process.stdout.write(exportReview(snapshot))
console.error(JSON.stringify({unmatched:snapshot.orphans,counts:snapshot.counts,changed:snapshot.diff}))
