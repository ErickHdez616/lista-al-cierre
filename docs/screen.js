import {parse,close,sources,exportReview} from './ledger.js'
const params=new URLSearchParams(location.search)
const en=params.get('lang')==='en'
const t=(es,english)=>en?english:es
const $=id=>document.getElementById(id)
const labels={
  ready:t('Para revisión final','Final review'),
  follow:t('Seguimiento','Follow-up'),
  wait:t('Falta un dato','Missing data'),
  conflict:t('En conflicto','In dispute')
}
const why={
  'visit-conflict':t('Hay dos versiones de la misma conexión. Pide el registro original antes de calcular minutos.','Two versions of one connection disagree. Request the original log before counting time.'),
  'score-conflict':t('Hay resultados distintos. Pide la evaluación validada sin elegir el valor más alto.','The scores disagree. Ask for a verified result before picking a value.'),
  'visit-missing':t('Aún no consta una conexión. Consulta la bitácora antes de tomarlo como ausencia.','No visit has arrived yet. Check the log before inferring an absence.'),
  'score-missing':t('Falta la evaluación en este corte. Deja el campo en blanco.','The score is missing at this cutoff. Keep the field blank.'),
  time:t('Revisa el tiempo con quien registró la sesión.','Check the duration with the person who recorded this session.'),
  score:t('Revisa el puntaje con quien evaluó la actividad.','Check the score with the person who evaluated the activity.')
}
const cuts=[95,120,180], mins=[60,71,72,80,90], scores=[0,70,79,80,81,100]
const pick=(xs,name,fallback)=>xs.find(v=>String(v)===params.get(name))??fallback
let cut=pick(cuts,'cut',95), minimum=pick(mins,'min',72), score=pick(scores,'score',80)
let key=params.get('seat'), snapshot, files
const options=(xs,v)=>xs.map(x=>`<option${v===x?' selected':''}>${x}</option>`).join('')
const fmt=x=>x??'—'
const altURL=()=>`?${new URLSearchParams({lang:en?'es':'en',cut,min:minimum,score,seat:key})}`
function build() {
  document.documentElement.lang=en?'en':'es-MX'
  document.title=t('Lista al cierre · Dos grupos','The closing roster · Two groups')
  const seats=files.roster.map(r=>r.group+r.seat)
  if(!seats.includes(key))key='A01'
  $('app').innerHTML=`
    <nav aria-label="${t('Menú','Menu')}">
      <strong><svg width="35" height="30" viewBox="0 0 35 30" aria-hidden="true">
        <rect y="1" width="23" height="8" rx="2.5" fill="#4946be"/>
        <rect x="12" y="11" width="23" height="8" rx="2.5" fill="#4946be"/>
        <rect y="21" width="35" height="8" rx="2.5" fill="#087465"/>
        <path d="M12 1h11v8H12zM12 11h11v8H12z" fill="#fcbd6b"/></svg>
        ${t('Lista al cierre','The closing roster')}</strong>
      <div class="actions"><a href="#roster">${t('Dos grupos','Both groups')}</a>
      <a href="#workshop">${t('Taller de 90 min','90-minute workshop')}</a>
      <a href="modulo/${en?'?lang=en':''}">${t('Diez sesiones','Ten sessions')} ↗</a>
      <a id="alt" href="${altURL()}" lang="${en?'es':'en'}">${t('English','Español')}</a></div>
    </nav>
    <header class="head">
      <div><h1>${t('¿Cuánto tiempo cuenta?','How much time counts?')}</h1>
      <p>${t('Cada sesión dura 90 minutos. Cuenta una sola vez el tiempo en dos conexiones.','A session lasts 90 minutes. Count overlapping connections just once.')}</p></div>
      <div><span class="tag" id="label-cut">${t('Corte desde el inicio','Cutoff from start')}</span>
        <div class="switch" aria-labelledby="label-cut" role="group">
        ${cuts.map(n=>`<button data-cut="${n}" aria-pressed="${cut===n}">${n} min</button>`).join('')}</div>
      </div>
    </header>
    <section class="deck" id="review" aria-label="${t('Revisión por lugar','Seat details')}">
      <div class="graph">
        <div class="row">
          <label>${t('Lugar','Seat')} <select id="seat">${options(seats,key)}</select></label>
          <span class="tag">${t('Conexiones · minutos','Visits · minutes')}</span>
        </div>
        <div id="chart"></div>
        <div class="legend">
          <span><i></i>${t('Conexión','Connection')}</span>
          <span><i class="over"></i>${t('Tiempo repetido','Overlap')}</span>
          <span><i class="done"></i>${t('Tiempo único','Unique time')}</span>
        </div>
        <details class="details"><summary>${t('Ver filas y hora de carga','View rows and import times')}</summary><ul id="trace"></ul></details>
      </div>
      <div class="readout" id="detail" aria-live="polite"></div>
    </section>
    <div class="controls row">
      <div class="actions"><label>${t('Minutos mínimos','Minimum minutes')} <select id="minimum">${options(mins,minimum)}</select></label>
      <label>${t('Puntaje mínimo','Minimum score')} <select id="score">${options(scores,score)}</select></label>
      <button id="reset">${t('Reiniciar','Reset')}</button></div>
      <a id="dispute" href="?cut=120&amp;seat=B06">${t('Probar un dato en conflicto','Try a disputed entry')} ↗</a>
    </div>
    <section id="roster">
      <div class="row"><h2>${t('Lista de revisión','Review queue')}</h2>
        <button id="save" class="solid">${t('Descargar corte CSV','Download cutoff CSV')} ↓</button>
      </div>
      <div class="summary" id="summary"></div>
      <p id="method" class="note"></p>
      <div class="inner" tabindex="0" role="region" aria-label="${t('Lista por grupo. Desplaza para ver todas las columnas','Rows by group. Scroll to see all columns')}">
      <table><thead><tr>${[t('Lugar','Seat'),t('Suma','Sum'),t('Únicos','Unique'),t('Puntaje','Score'),t('Estado','Status'),t('Eventos','Events')].map(s=>`<th scope="col">${s}</th>`).join('')}</tr></thead>
        <tbody id="listing"></tbody>
      </table></div>
      <p id="missing" class="down"></p>
      <div class="files"><b>${t('Archivos de práctica','Practice files')}</b>
          <a href="roster.csv" download>${t('Grupos','Roster')} ↓</a>
          <a href="visits.csv" download>${t('Conexiones','Visits')} ↓</a>
          <a href="scores.csv" download>${t('Resultados','Scores')} ↓</a>
      </div>
    </section>
    <section id="workshop" class="lesson">
      <span class="tag">${t('Taller · 90 minutos','Workshop · 90 minutes')}</span>
      <h2>${t('¿A quién le preguntarías?','Who would you ask?')}</h2>
      <div class="stages">
        ${[
          ['00–15',t('Aísla la clave','Choose a key'),t('Busca el lugar 01 en los dos grupos. ¿A quién le corresponde el 73? Comprueba si una búsqueda solo por número daría el resultado correcto.','Seat 01 appears in two groups. Which one scored 73? Can a lookup by seat alone return the right score for both?')],
          ['15–40',t('Reconstruye el tiempo','Rebuild the timeline'),t('En el corte 95, dibuja V01 y V02 con dos lápices. Marca los minutos comunes. Después resuelve A04 sin contar dos veces la fila repetida.','At minute 95, draw V01 and V02 with two pencils. Mark shared minutes. Then solve A04 without counting a duplicate row twice.')],
          ['40–65',t('Cambia de corte','Move the cutoff'),t('Conserva 72 minutos y 80 puntos. Exporta el 95 y el 120. Separa las filas que entran a revisión final de las que salen. Explica qué ocurrió con B06.','Keep 72 minutes and 80 points. Export cuts 95 and 120. Separate the entries moving into final review from those leaving it. Explain B06.')],
          ['65–90',t('Entrega el pendiente','Hand off an exception'),t('Elige B02 o A06 en el corte 120. Escribe una pregunta que cite el dato faltante o contradictorio y la fuente que pedirías. Cambia al corte 180.','Choose B02 or A06 at minute 120. Write a question naming the missing or disputed evidence and the source you need. Move to 180.')]
        ].map(([when,title,task])=>`<div><strong>${when} · ${title}</strong><p>${task}</p></div>`).join('')}
      </div>
      <details><summary>${t('Comparar con la solución','Compare with the key')}</summary>
        <p>${t('B01 tiene 73 puntos. A01 ocupa 68 minutos y A04 ocupa 70 en el corte 95. Al pasar al 120 entran A01, A05 y B05 a revisión final. Sale B06 por dos versiones de V17. La lista crece de tres a cinco, con cuatro cambios.','B01 scored 73. A01 covers 68 minutes and A04 covers 70 at minute 95. At 120, A01, A05 and B05 enter final review. B06 leaves because V17 has two versions. The queue grows from three to five, with four changes.')}</p>
        <p>${t('La conexión de A06 aparece al minuto 145. En B02, G08 y G09 siguen en conflicto. Ejemplo de mensaje interno ficticio. “En B02 encuentro 82 y 77 puntos. ¿Qué acta respalda la calificación vigente?”','The visit for A06 arrives at minute 145. For B02, G08 and G09 still disagree. One example for internal review is “B02 shows both 82 and 77 points. Which assessment record should I verify?”')}</p>
      </details>
    </section>
    <footer><span>${t('Datos ficticios y reglas didácticas. La revisión no acredita asistencia ni emite constancias.','Fictional exercises. This review cannot certify attendance or issue credentials.')}</span>
      <a href="https://github.com/ErickHdez616/lista-al-cierre">${t('Método y pruebas','Method and tests')} ↗</a></footer>`
  $('dispute').href='?'+new URLSearchParams({cut:120,seat:'B06',lang:en?'en':'es'})
}

function chart(r){
  const entries=[...new Map(r.visits.map(v=>[[v.event,v.start,v.end].join('/'),v])).values()]
    .map(({start,end,event})=>({l:Math.max(0,start),h:Math.min(90,end),event}))
  const bar=(l,h,c='')=>l<h?`<i class="${c}" style="left:${100*l/90}%;width:${100*(h-l)/90}%"></i>`:''
  const lane=(label,content,total,sum=false)=>`<div class="lane${sum?' sum':''}"><span>${label}</span>
    <span class="track" aria-hidden="true">${content}</span><span>${fmt(total)}</span></div>`
  const ticks=`<div class="lane" aria-hidden="true"><span></span><div class="ticks">${[0,15,30,45,60,75,90].map(n=>`<i style="left:${100*n/90}%">${n}</i>`).join('')}</div><span>min</span></div>`
  const segments=entries.map(({event,l,h},i)=>{
    const overlay=r.minutes===null?'':entries.map((x,j)=>i===j?'':bar(Math.max(l,x.l),Math.min(h,x.h),'over')).join('')
    return lane(event,bar(l,h)+overlay,Math.max(0,h-l))
  }).join('')||lane('—','',null)
  const final=lane(t('Único','Union'),r.minutes===null?'':r.runs.map(([l,h])=>bar(l,h)).join(''),r.minutes,true)
  $('chart').innerHTML=ticks+segments+final
  $('trace').innerHTML=[
    ...r.visits.map(v=>`${v.event} · ${v.start}–${v.end} min · ${t('carga','loaded')} +${v.loaded}${r.conflicts.includes(v.event)?' · '+labels.conflict:''}`),
    ...r.scores.map(g=>`${g.event} · ${g.score}/100 · ${t('carga','loaded')} +${g.loaded}`),
    t(`Copias exactas omitidas en el cálculo · ${r.copies}`,`Exact copies skipped · ${r.copies}`)
  ].map(s=>`<li>${s}</li>`).join('')
}

const flag=r=>`<span class="state ${r.state}">${labels[r.state]}</span>`
function update() {
  $('alt').href=altURL()
  $('seat').value=key
  $('minimum').value=minimum
  $('score').value=score
  document.querySelectorAll('[data-cut]').forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.cut===cut)))
  snapshot=close(files,cut,minimum,score)
  const {rows,counts,orphans,diff}=snapshot
  const r=rows.find(item=>item.key===key)
  chart(r)
  const explain=r.excess>0 ?
    t(`Al sumar las conexiones resultan ${r.combined} min. Hay ${r.excess} min en común.`,`Adding the visits gives ${r.combined} min. They share ${r.excess} min.`):
    r.minutes===null?'':t(`Hay ${r.minutes} min dentro de la sesión, sin tiempo repetido.`,`These ${r.minutes} minutes fall within the session. They do not overlap.`)
  const note=r.reasons.map(x=>why[x]).join(' ')||t('Ambos datos alcanzan el mínimo. Falta la revisión humana.','Both values meet the threshold. Human review is next.')
  $('detail').innerHTML=`<div class="row"><span class="tag">${key} · +${cut} min</span>${flag(r)}</div>
    <div><span class="big">${fmt(r.minutes)}</span> <span>${t('min únicos','unique min')}</span></div>
    <p>${explain} ${note}</p>
    <dl><div><dt>${t('Mínimo','Minimum')}</dt><dd>${minimum} min</dd></div>
    <div><dt>${t('Puntaje','Score')}</dt><dd>${fmt(r.points)} / 100</dd></div></dl>`
  $('summary').innerHTML=Object.entries(counts).map(([state,n])=>`<div><b>${n}</b>${labels[state]}</div>`).join('')
  $('method').textContent=diff.length?t(
    `La suma simple llevaría ${counts.ready+diff.length} lugares a revisión final. La diferencia se explica por ${diff.join(' y ')}.`,
    `Adding durations would send ${counts.ready+diff.length} seats to final review. The difference comes from ${diff.join(' and ')}.`):
    t('En este corte la suma y el tiempo único envían los mismos lugares a revisión final.','For these settings both methods send the same seats to final review.')
  const events=r=>[...new Set(r.visits.concat(r.scores).map(x=>x.event))].join(' · ')
  $('listing').innerHTML=rows.map(v=>`<tr class="${key===v.key?'chosen':''}">
      <td><button data-show="${v.key}" ${key===v.key?'aria-current="true"':''}>${v.key}</button></td>
      <td>${fmt(v.combined)}</td><td>${diff.includes(v.key)?'<b>'+v.minutes+'</b>':fmt(v.minutes)}</td>
      <td>${fmt(v.points)}</td><td>${flag(v)}</td><td>${events(v)}</td></tr>`).join('')
  $('missing').textContent=t('Fuera de la lista, pendientes de identificar. ','Unmatched and held aside. ')+
    orphans.map(row=>row.event+' ('+row.key+')').join(', ')+'. '+
    t('Un guion indica un valor faltante o en disputa. Solo se exportan los 12 lugares registrados.','A dash means missing or disputed. Only the 12 seats on the roster are exported.')
}

function listen() {
  document.querySelectorAll('[data-cut]').forEach(button=>button.onclick=()=>{
    cut=+button.dataset.cut
    update()
  })
  $('seat').onchange=e=>{key=e.target.value;update()}
  $('minimum').onchange=e=>{minimum=+e.target.value;update()}
  $('score').onchange=e=>{score=+e.target.value;update()}
  $('reset').onclick=()=>{
    key='A01'
    cut=95
    minimum=72
    score=80
    update()
    $('seat').focus()
    $('review').scrollIntoView()
  }
  $('listing').onclick=e=>{
    const btn=e.target.closest('button[data-show]')
    if (!btn) return
    key=btn.dataset.show
    update()
    $('seat').focus()
    $('review').scrollIntoView()
  }
  $('save').onclick=()=>{
    const link=document.createElement('a')
    link.download=`cut-${cut}-min-${minimum}-score-${score}.csv`
    link.href=URL.createObjectURL(new Blob([exportReview(snapshot)],{type:'text/csv;charset=utf-8'}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
}
try {
  files=Object.fromEntries(await Promise.all(sources.map(async source=>{
    const res=await fetch('./'+source+'.csv')
    if(!res.ok)throw Error('CSV')
    return [source,parse(source,await res.text())]
  })))
  build()
  update()
  listen()
  if(['#review','#workshop','#roster'].includes(location.hash)) $(location.hash.slice(1)).scrollIntoView()
} catch {
  $('app').textContent=t('No se pudo abrir el ejercicio. Sirve la carpeta docs por HTTP y revisa los tres archivos CSV.','Could not open the exercise. Serve the docs folder over HTTP and check all three CSV files.')
}
