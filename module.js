import {readFileSync} from 'node:fs'
import {readLedger,review,fileContents} from './docs/modulo/logic.js'
const events=readLedger(readFileSync(new URL('./docs/modulo/events.csv',import.meta.url),'utf8'))
const [day,minimum]=process.argv.slice(2).map(Number)
if(day!==undefined){
  process.stdout.write(fileContents(review(events,day,minimum)))
}else{
  for(const d of [10,12,14])for(let p=1;p<=100;p++){
    const table=review(events,d,p)
    process.stdout.write(fileContents(table).split('\n').slice(1).join('\n'))
  }
}
