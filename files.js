import {readFileSync} from 'node:fs'
import {parse, sources} from './docs/ledger.js'
export const files = Object.fromEntries(sources.map(key=>[
  key,parse(key,readFileSync(new URL('./docs/'+key+'.csv',import.meta.url),'utf8'))
]))
