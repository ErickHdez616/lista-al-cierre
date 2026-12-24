"""Compare all exported decisions to a second computation using an in-memory database."""
from pathlib import Path
import csv, sqlite3, subprocess

base=Path(__file__).resolve().parent
db=sqlite3.connect(':memory:')
db.execute('create table events(seat,ss integer,src,revision integer,day integer,status)')
with (base/'docs/modulo/events.csv').open(encoding='utf8', newline='') as stream:
    reader=csv.reader(stream)
    assert next(reader)==['seat','session','source','rev','seen','value']
    db.executemany('insert into events values(?,?,?,?,?,?)',reader)

# Every expected (seat, session) pair is present here, even if no event is.
db.execute("create table slots(seat,ss)")
db.executemany("insert into slots values(?,?)",
    [('R%02d'%n,j) for n in range(1,9) for j in range(1,11)])
sql="""
with available as (select distinct seat,ss,src,revision,status from events where day<=?),
top_rev as (
    select seat,ss,src,max(revision) rev from available group by seat,ss,src
), effective as (
    select t.seat,t.ss,t.src,
           case when min(a.status)=max(a.status) then min(a.status) else 'clash' end val
    from top_rev t join available a using (seat,ss,src) where a.revision=t.rev
    group by t.seat,t.ss,t.src
), seen_before as (
    select seat,ss,count(distinct src) n from available
    where status in ('valid','present') group by seat,ss
), marked as (
    select s.seat,s.ss,coalesce(r.val,'?') attendance,coalesce(t.val,'?') task,
           coalesce(b.n,0) naive
    from slots s
    left join effective r on s.seat=r.seat and s.ss=r.ss and r.src='roll'
    left join effective t on s.seat=t.seat and s.ss=t.ss and t.src='task'
    left join seen_before b on s.seat=b.seat and s.ss=b.ss
)
select seat,
       sum(attendance='present' and task!='clash'),
       sum(attendance='absent' and task='valid'),
       sum((attendance='?' and task!='clash') or (attendance='absent' and task='pending')),
       sum(task='clash' or attendance='clash'),sum(naive)
from marked group by seat order by seat
"""
rows=subprocess.run(['node','module.js'],cwd=base,check=True,capture_output=True,text=True).stdout.splitlines()
assert len(rows)==3*100*8
truth=[]
for d in (10,12,14):
    results=db.execute(sql,(d,)).fetchall()
    for percent in range(1,101):
        required=next(j for j in range(1,11) if 10*j>=percent)
        for seat,p,m,u,x,raw in results:
            confirmed=p+m
            delta=max(0,required-confirmed)
            if x:label='dispute'
            elif delta==0:label='review'
            elif delta>u:label='short'
            else:label='ask'
            reference=[d,percent,required,seat,p,m,confirmed,u,x,delta,label,raw,int(raw>=required and label!='review')]
            truth.append(','.join(str(x) for x in reference))
assert len(truth)==len(rows)
for n,(actual,target) in enumerate(zip(rows,truth),1):
    if actual!=target:raise ValueError((n,actual,target))
print(len(truth),'rows matched across 300 settings,',len(truth)*13,'fields.')
db.close()
