import {readLedger,review,fileContents,days,people,sessions} from './logic.js'

const search=new URLSearchParams(location.search)
const en=search.get('lang')==='en'
const t=(es,english)=>en?english:es
const $=id=>document.getElementById(id)
const get=(key,items,standard)=>items.find(item=>String(item)===search.get(key))??standard
const cutoffs=[60,70,75,80,81,90,100]
let day=get('day',days,12), min=get('min',cutoffs,80)
let seat=get('seat',people,'R01'), session=get('session',sessions,8)
let data,table
const samples={R01:8,R02:8,R03:4,R04:1,R05:4,R06:8,R07:9,R08:5}
const symbol={present:'P',absent:'–',covered:'+',pending:'…',missing:'?',conflict:'!'}
const words={
  present:t('Presente','Present'),absent:t('Ausencia','Absent'),covered:t('Sustitución','Makeup'),
  pending:t('Pendiente','Pending'),missing:t('Sin lista','No roll'),conflict:t('Conflicto','Conflict'),
  valid:t('Validada','Verified'),void:t('Anulada','Voided')
}
const step={dispute:t('Resolver conflicto','Resolve conflict'),review:t('Revisión final','Review file'),
  ask:t('Pedir evidencia','Ask for evidence'),short:t('Faltan sesiones','Below minimum')}
const label=t('Sesión','Session')
const dayname=t('Día','Day')
const title=t('Diez sesiones','Ten sessions')
const yes=t('Asistencia','Attendance'),task=t('Actividad','Task')
const url=(lang=false)=>'?'+new URLSearchParams({lang:(lang?!en:en)?'en':'es',day,min,seat,session})
const option=(arr,choice,postfix='')=>arr.map(n=>`<option value="${n}"${choice===n?' selected':''}>${n}${postfix}</option>`).join('')
function build(){
  document.documentElement.lang=en?'en':'es-MX'
  document.title=title+' · '+t('Lista al cierre','The closing roster')
  $('app').innerHTML=`
    <nav>
      <a class="home" href="../${en?'?lang=en':''}"><svg viewBox="0 0 35 30" aria-hidden="true">
        <rect y="1" width="23" height="8" rx="2.5" fill="#4946be"/>
        <rect x="12" y="11" width="23" height="8" rx="2.5" fill="#4946be"/>
        <rect y="21" width="35" height="8" rx="2.5" fill="#087465"/>
        <path d="M12 1h11v8H12zM12 11h11v8H12z" fill="#fcbd6b"/></svg>
        ${t('Lista al cierre','The closing roster')}</a>
      <div><a href="#cases">${t('8 casos','8 records')}</a><a href="#guide">${t('Reglas','Rules')}</a>
      <a lang="${en?'es':'en'}" id="other" href="${url(true)}">${t('English','Español')}</a></div>
    </nav>
    <header>
      <div><small>02 &nbsp; / &nbsp; ${t('CIERRE DE MÓDULO','MODULE REVIEW')}</small>
      <h1>${t('¿Bastan siete asistencias?','Are seven visits enough?')}</h1>
      <p>${t('Compara R01 y R02. Ambos asistieron a siete sesiones. Abre la sesión 8 y decide qué falta para revisar cada expediente.','Compare R01 and R02. Both attended seven sessions. Check session 8 and decide what each file still needs.')}</p></div>
      <div class="settings"><span class="tag" id="day-label">${t('Corte de la lista','Roster cutoff')}</span>
        <div class="days" role="group" aria-labelledby="day-label">
        ${days.map(d=>`<button data-day="${d}">${dayname} ${d}</button>`).join('')}</div></div>
    </header>
    <section class="focus" aria-label="${t('Revisión de las sesiones','Session review')}">
      <article class="timeline">
        <div class="tools"><label>${t('Folio','Record')} <select id="who">${option(people,seat)}</select></label>
        <label>${t('Mínimo','Minimum')} <select id="minimum">${option(cutoffs,min,' %')}</select></label>
        <button id="swap">${t('Ver R02','See R02')}</button></div>
        <div class="cells" id="cells" role="group" aria-label="${title}">${sessions.map(k=>`<button data-session="${k}"><span>${String(k).padStart(2,'0')}</span><b></b></button>`).join('')}</div>
        <ul class="key">${Object.keys(symbol).map(k=>`<li><i class="${k}">${symbol[k]}</i>${words[k]}</li>`).join('')}</ul>
        <div id="trace" aria-live="polite"></div>
      </article>
      <aside id="decision" aria-live="polite"></aside>
    </section>
    <section id="cases">
      <div class="bar"><h2>${t('Ocho expedientes','Eight records')}</h2>
      <div><button id="reset">${t('Reiniciar','Reset')}</button>
      <button class="go" id="export">${t('Descargar corte CSV','Download cutoff CSV')} ↓</button></div></div>
      <p class="caption" id="summary"></p>
      <div class="panel"><table>
        <thead><tr>${[t('Folio','Record'),t('Presentes','Attended'),t('Sustituciones','Makeups'),t('Verificadas','Verified'),t('Suma simple','Simple sum'),t('Próximo paso','Next step')].map(col=>`<th scope="col">${col}</th>`).join('')}</tr></thead>
        <tbody id="rows"></tbody></table></div>
      <p class="caption">${t('La suma simple cuenta cada registro de asistencia positivo y cada actividad que fue válida alguna vez, como máximo una vez por fuente y sesión. El asterisco marca los folios que esa suma promovería antes de tiempo.','The simple sum counts a positive roll call and any task ever marked valid, at most once per source and session. An asterisk flags records that this shortcut would promote prematurely.')}</p>
    </section>
    <section id="guide">
      <h2>${t('Dos minutos para comprobarlo','Two minutes to check')}</h2>
      <div class="notes">
        <article><small>01</small><h3>${t('Una sola vez','Count once')}</h3>
          <p>${t('Prueba R03. Una actividad validada cubre solo la falta registrada en esa sesión. Si el folio ya estaba presente, no puede sumar dos veces. Diez sesiones al 81 % requieren nueve verificadas.','Try R03. A verified makeup only covers a recorded absence in that session. Someone already present gets no extra credit. A threshold of 81% over ten sessions requires nine verified sessions.')}</p></article>
        <article><small>02</small><h3>${t('Antes y después','Before and after')}</h3>
          <p>${t('En R04 cambia el corte del día 12 al 14. Se anuló una sustitución. En R08 llega tarde una versión más antigua. Compara primero la revisión de cada fuente, dentro del corte disponible.','In R04 change day 12 to day 14. A makeup was withdrawn. In R08 an older version arrives late. Use each source’s highest revision available at the cutoff.')}</p></article>
        <article><small>03</small><h3>${t('Pide la fuente','Check the evidence')}</h3>
          <p>${t('En R05 el día 12 hay dos valores de una revisión. El expediente espera a que se resuelva. Si solo falta un dato, pide evidencia cuando podría cambiar el resultado. Nada aquí decide una acreditación.','R05 has conflicting values for a revision on day 12. Hold the file until resolved. If a record is missing, request it when it could change the result. Nothing here grants course credit.')}</p></article>
      </div>
      <p>${t('Módulo y reglas ficticios. Esta práctica es independiente de la sesión individual. No se recoge información personal.','The module and rules are fictional. This exercise is separate from the single-session example. No personal data is collected.')}</p>
      <div class="downloads"><a href="events.csv" download>${t('95 filas ficticias en CSV','95 synthetic CSV rows')}</a><a href="../${en?'?lang=en':''}">${t('Volver a una sesión','Return to one session')}</a><a href="https://github.com/ErickHdez616/lista-al-cierre/blob/main/MODULO.md">${t('Guía y código','Guide and code')}</a></div>
    </section>`
}
function explain(c){
  switch(c.outcome){
    case 'present':return c.task.value==='valid'
      ?t('Ya consta la asistencia. La actividad validada no añade otra sesión.','Attendance is recorded. A verified task cannot add another session.')
      :t('Hay una asistencia. Esta sesión cuenta una vez.','The roll shows attendance. This session counts once.')
    case 'covered':return t('La actividad validada cubre esta ausencia. Cuenta una sesión.','A verified task covers this absence and counts for one session.')
    case 'conflict':return t('La misma revisión tiene dos valores. Pide la corrección de la fuente.','Two values for the same revision. Ask the source to resolve the discrepancy.')
    case 'missing':return t('Pide primero la lista. Falta saber si hubo una ausencia.','Ask for the roll first. An absence has not been established.')
    case 'pending':return t('La actividad está pendiente. Aún no cubre la ausencia.','The task is pending. It does not yet cover the absence.')
    default:return c.task.value==='void'
      ?t('La actividad fue anulada. La ausencia sigue sin cubrirse.','The task was voided. The absence is still uncovered.')
      :t('Falta registrada sin sustitución válida.','Recorded absence with no verified makeup.')
  }
}
function show(){
  table=review(data,day,min)
  const r=table.rows.find(x=>x.seat===seat)
  const chosen=r.cells[session-1]
  $('other').href=url(true)
  $('who').value=seat
  $('minimum').value=min
  const alternate=seat==='R01'?'R02':'R01'
  $('swap').textContent=t('Ver ','See ')+alternate
  document.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.day===day)))
  document.querySelectorAll('[data-session]').forEach(b=>{
    const n=+b.dataset.session,c=r.cells[n-1]
    b.setAttribute('aria-pressed',String(n===session))
    b.setAttribute('aria-label',label+' '+n+', '+words[c.outcome])
    b.className=c.outcome
    b.querySelector('b').textContent=symbol[c.outcome]
  })
  const missing=t('Sin registros anteriores al cierre.','No records by this cutoff.')
  const detail=chosen.history.map(h=>`<li><time>${dayname} ${h.seen}</time><span>${h.source==='roll'?yes:task} · v${h.rev}</span><strong>${words[h.value]}</strong></li>`).join('') || `<li>${missing}</li>`
  $('trace').innerHTML=`<h3>${label} ${session} · ${words[chosen.outcome]}</h3>
    <p>${explain(chosen)}</p><ul>${detail}</ul>`
  const notes={
    review:t('Reúne el mínimo. Pasa la evidencia a quien revisa el módulo.','Meets the minimum. Pass the evidence to the module reviewer.'),
    ask:t('La evidencia pendiente podría cambiar el siguiente paso.','Outstanding evidence could change the next step.'),
    short:t('No llega al mínimo incluso si se aclara todo lo pendiente a favor.','Below the minimum even if all open items count.'),
    dispute:t('Una revisión tiene valores distintos. Detén la revisión final.','A revision has conflicting values. Hold final review.')
  }
  $('decision').innerHTML=`<div class="stamp">${seat}<span>${dayname} ${day}</span></div>
    <div class="number">${r.documented}<span> / 10</span></div>
    <p>${t('Sesiones verificadas','Verified sessions')}</p>
    <dl>${[[t('Presentes','Attended'),r.attended],[t('Ausencias cubiertas','Covered absences'),r.makeup],[t('Mínimo','Minimum'),table.required],[t('Suma simple','Simple sum'),r.naive]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <h3>${step[r.state]}</h3><p>${notes[r.state]}</p>`
  const summary=en?`At ${min}% the simple sum would advance ${table.compare} files. The review rules advance ${table.ready}.`:
    `Con el ${min} %, la suma simple pasaría ${table.compare} expedientes a revisión final. Con las reglas de control pasan ${table.ready}.`
  $('summary').textContent=summary
  const names=[...document.querySelectorAll('th')].map(h=>h.textContent)
  $('rows').innerHTML=table.rows.map(q=>`<tr class="${seat===q.seat?'selected':''}">
    <th scope="row"><button data-pick="${q.seat}">${q.seat} ↗</button></th>
    ${[q.attended,q.makeup,q.documented,q.naive+(q.promoted?' *':''),step[q.state]].map((v,i)=>`<td data-caption="${names[i+1]}">${v}</td>`).join('')}</tr>`).join('')
  history.replaceState(null,'',url()+location.hash)
}
function choose(s){
  seat=s
  session=samples[s]
  show()
}
function start(){
  $('who').onchange=e=>choose(e.target.value)
  $('swap').onclick=()=>choose(seat==='R01'?'R02':'R01')
  $('minimum').onchange=e=>{min=+e.target.value;show()}
  document.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{day=+b.dataset.day;show()})
  document.querySelectorAll('[data-session]').forEach(b=>b.onclick=()=>{session=+b.dataset.session;show()})
  const focus=()=>{
    $('who').focus({preventScroll:true})
    document.querySelector('.focus').scrollIntoView()
  }
  $('rows').onclick=e=>{
    const b=e.target.closest('button[data-pick]')
    if(!b)return
    choose(b.dataset.pick)
    focus()
  }
  $('reset').onclick=()=>{day=12;min=80;choose('R01');focus()}
  $('export').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([fileContents(table)],{type:'text/csv;charset=utf-8'}))
    a.download=`module-day-${day}-min-${min}.csv`
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1200)
  }
}
try{
  const reply=await fetch('./events.csv')
  if(!reply.ok)throw Error('CSV')
  data=readLedger(await reply.text())
  build()
  if(!search.has('session'))session=samples[seat]
  show();start()
  if(['#guide','#cases'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView()
}catch{
  $('app').textContent=t('No se pudo leer el ejemplo. Abre la práctica por HTTP y revisa el archivo de eventos.','The example did not load. Open it over HTTP and check the events file.')
}
