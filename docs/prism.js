/* Cada minuto ocupado es una lámina. Al abrir, las conexiones se separan
   y se materializa una segunda lámina para el tiempo que comparten. */
function slices(row,entries){
  const out=[]
  if(row.minutes===null)return out
  for(let m=0;m<90;m++){
    const lanes=entries.flatMap(({l,h},i)=>l<=m && m<h?[i]:[])
    lanes.forEach((lane,index)=>out.push({m,lane,shared:lanes.length>1,copy:index>0}))
  }
  return out
}
function gradient(ctx,x,y,u,v,stops){
  const g=ctx.createLinearGradient(x,y,u,v)
  for(const [p,color] of stops)g.addColorStop(p,color)
  return g
}
function sheet(g,x,y,A,B,U,V,width,height,sheen,amber,dpr,opacity){
  const c=amber?'177,66,10':'20,71,159', ice=amber?'255,193,109':'154,208,250', base=amber?'#b64b13':'#153684'
  const clear=(s,a)=>`rgba(${s},${a})`
  const tint=gradient(g,-width,-height,width,height,[
    [0,clear(ice,.32)],[.065,clear(c,.20)],[.13,'#fff3'],[.29,clear(ice,.16)],[sheen,clear(c,.23)],
    [sheen+.055,clear(ice,.11)],[.82,clear(ice,.18)],[.93,clear(c,.24)],[1,'#fffc']
  ])
  const polish=gradient(g,-width,height*.4,width,-height,[
    [0,'#fff8'],[.19,base],[.42,'#fff9'],[.51,clear(c,.34)],[.8,'#fffa'],[1,base]
  ])
  const edge=gradient(g,-width,0,width,0,[
    [0,base],[.23,'#fffd'],[.45,clear(c,.5)],[.69,base],[.91,'#fffd'],[1,base]
  ])
  g.setTransform(dpr*A,dpr*B,dpr*U,dpr*V,dpr*(x-1.1),dpr*(y+1.7))
  g.globalAlpha=opacity
  g.beginPath()
  g.roundRect(-width,-height,2*width,2*height,Math.max(2,height*.045))
  g.lineWidth=2.6;g.strokeStyle=edge;g.stroke()
  g.translate(1.4,-1.6)
  g.lineWidth=1.2;g.strokeStyle='#fff9';g.stroke()
  g.beginPath()
  g.roundRect(-width,-height,2*width,2*height,Math.max(2,height*.045))
  g.fillStyle=tint;g.fill()
  g.strokeStyle=polish;g.stroke()
  g.lineWidth=.7;g.strokeStyle=clear(c,.64)
  g.beginPath()
  g.roundRect(-width+2,-height+2,2*width-4,2*height-4,Math.max(2,height*.04))
  g.stroke()
  g.globalAlpha=1
}
// Sección de un prisma a lo largo de una curva en el espacio.
// El plano de cada sección es perpendicular a la tangente de la curva.
// Busca el borde izquierdo de cada cristal dentro de las franjas que
// ocupan las letras. La escultura se desplaza como una sola pieza.
function textZones(canvas){
  const {left,top}=canvas.getBoundingClientRect(),zones=[]
  for(const el of document.querySelectorAll('.lead h1 span, .lead p, .lead button, .lead a')){
    const range=document.createRange()
    range.selectNodeContents(el)
    const rects=el.tagName==='BUTTON'?[el.getBoundingClientRect()]:[...range.getClientRects()]
    for(const rect of rects)if(rect.width&&rect.height)
      zones.push([rect.top-top-15,rect.bottom-top+15,rect.right-left+18])
  }
  return zones
}
function margin(x,y,A,B,U,V,a,b,zones){
  const corners=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([v,w])=>[x+v*A*a+w*U*b,y+v*B*a+w*V*b])
  let delta=0
  for(const [top,bottom,right] of zones){
    if(right<x-Math.abs(A)*a-Math.abs(U)*b)continue
    for(let i=0;i<corners.length;i++){
      const [x0,y0]=corners[i],[x1,y1]=corners[(i+1)%4]
      if(y0>=top&&y0<=bottom)delta=Math.max(delta,right-x0)
      for(const cut of [top,bottom]){
        if((y0<cut&&y1>cut)||(y0>cut&&y1<cut))
          delta=Math.max(delta,right-x0-(x1-x0)*(cut-y0)/(y1-y0))
      }
    }
  }
  return delta
}
function paint(canvas,plates,count,amount){
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const dpr=Math.min(2,Math.max(1.3,window.devicePixelRatio),Math.sqrt(3800000/(w*h)))
  const width=Math.round(w*dpr),height=Math.round(h*dpr)
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  ctx.resetTransform()
  ctx.clearRect(0,0,width,height)
  if(!plates.length)return
  const slim=canvas.dataset.slim==='true',q=Math.min(w*(slim?.78:1),h*(slim?1:1.8)),start=plates[0].m
  const span=Math.max(1,plates.at(-1).m-start)
  const sx=slim?-.04:.26, dx=slim?1.17:.85, vy=slim?.84:.7
  const a=q*(slim?.34:.156), b=q*(slim?.19:.081)
  const pi=Math.PI, zones=slim?[]:textZones(canvas), blocks=[]
  let offset=0
  for(const item of plates){
    if(item.copy&&!amount)continue
    const t=(item.m-start)/span
    const phase=(count===3?[-.61,.32,1.22][item.lane]:item.lane-(count-1)/2)*amount
    const narrow=!slim&&w<1000
    const inset=slim?0:(narrow?.09:.04)*amount
    const compression=count>2?(slim?.16:.18)*amount:0
    const x=w*(sx+dx*t+inset-t*t*compression)-q*.049*phase
    const y=h*((slim?1:1.055)-vy*(t*.91+.15*Math.sin(1.96*pi*(t-.19))))+phase*q*(slim?.41:count>2?.207:.245)
    const ty=-vy*h*(.91+1.96*pi*.15*Math.cos(1.96*pi*(t-.19)))
    const tx=w*dx
    const len=Math.hypot(tx,ty),ux=-ty/len,uy=tx/len
    const depth=.48+.22*Math.cos(2*pi*(t-.12))
    const vx=-depth*uy,vy2=depth*ux
    const theta=.22+3.26*t+.29*Math.sin(t*6)+phase*.58
    const C=Math.cos(theta),S=Math.sin(theta),size=1-amount*(count>2?.43:.30)
    const A=ux*C+vx*S,B=uy*C+vy2*S,U=vx*C-ux*S,V=vy2*C-uy*S
    const scale=1-.56*t*t
    offset=Math.max(offset,margin(x,y,A,B,U,V,a*size,b*size,zones)/scale)
    blocks.push({x,scale,args:[y,A,B,U,V,a*size,b*size,.5+.13*Math.sin(theta*1.4),item.shared,dpr,item.copy?amount:1]})
  }
  for(const block of blocks)sheet(ctx,block.x+offset*block.scale,...block.args)
}
export function glass(t){
  const byId=id=>document.getElementById(id)
  const canvas=byId('minutes'),control=byId('spread')
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  let plates=[],row,lanes=0,opened=false,position=0,frame=0,signature=''
  function draw(){
    canvas.dataset.slim=String(window.innerWidth<760||window.innerHeight>window.innerWidth*1.08)
    paint(canvas,plates,lanes,position)
  }
  function move(){
    const from=position,to=Number(opened),start=performance.now()
    cancelAnimationFrame(frame)
    function step(now){
      const p=reduce.matches||from===to?1:Math.min(1,Math.max(0,now-start)/640)
      position=from+(to-from)*p*p*(3-2*p)
      draw()
      if(p<1)frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
  }
  function describe(){
    const {key,minutes,combined,excess,reasons}=row
    const conflict=reasons.includes('visit-conflict')
    const n=opened?combined:minutes
    const short=minutes===null
    const title=short?(conflict?t('Dos registros','Two records'):t('Sin registro','Attendance')):t(`${n} minutos`,`${n} minutes`)
    const line=short?(conflict?t('en conflicto','in conflict'):t('de asistencia','unconfirmed')):opened?t('al sumar','when added'):t('sin repetir','in class')
    byId('glassScore').textContent=title
    byId('glassLine').textContent=line
    byId('glassNote').textContent=short?
      (conflict?t(`Para ${key} recibí dos horas de salida distintas. Dejé el tiempo sin calcular.`,`Two different end times were recorded for ${key}. I left the duration blank.`):
        t(`Hasta este corte no recibí conexiones de ${key}. No puedo confirmar una ausencia.`,`No visits have arrived for ${key} yet. I can’t confirm an absence.`)):
      excess>0?(opened?
        t(`Al sumar las conexiones de ${key}, los ${excess} minutos en ámbar cuentan dos veces.`,`Adding up the visits for ${key} counts the ${excess} minutes in amber twice.`):
        t(`Las conexiones de ${key} suman ${combined} minutos. Marqué en ámbar los ${excess} que se repiten.`,`The visits for ${key} total ${combined} minutes. I marked the ${excess} overlapping minutes in amber.`)):
        t(`${key} registró ${minutes} minutos en clase. Cada lámina representa un minuto.`,`${key} logged ${minutes} minutes in class. Each sheet stands for one minute.`)
    byId('glassAction').textContent=excess>0?(opened?t('Unir conexiones','Merge visits'):t('Separar conexiones','Separate visits')):t('Revisar registros','Check records')
    control.dataset.open=String(opened)
    if(excess>0)control.setAttribute('aria-pressed',String(opened))
    else control.removeAttribute('aria-pressed')
    canvas.parentElement.classList.toggle('empty',short)
    canvas.dataset.sheets=String(plates.filter(a=>opened||!a.copy).length)
    canvas.dataset.overlap=String(plates.filter(a=>a.shared&&!a.copy).length)
    move()
  }
  control.addEventListener('click',()=>{
    if(!row?.excess){byId('seat').focus({preventScroll:true});byId('review').scrollIntoView();return}
    opened=!opened
    describe()
  })
  const resize=new ResizeObserver(move)
  resize.observe(canvas)
  resize.observe(canvas.parentElement.querySelector('.lead'))
  document.fonts?.addEventListener('loadingdone',move)
  return (r,entries)=>{
    const next=JSON.stringify([r.key,r.minutes,entries])
    if(signature===next)return
    signature=next
    row=r
    plates=slices(row,entries)
    lanes=entries.length
    position=0
    opened=false
    describe()
  }
}
