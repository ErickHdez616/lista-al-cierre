"""Run SQL and compare it to the interval engine. Offline, standard library."""
from pathlib import Path
import csv
import json
import sqlite3
import subprocess

root = Path(__file__).resolve().parent
con = sqlite3.connect(':memory:')
for name, schema, count in [
    ('visits','team, seat, event, start INTEGER, finish INTEGER, loaded INTEGER',20),
    ('roster','team, seat, PRIMARY KEY(team,seat)',12),
    ('scores','team, seat, event, score INTEGER, loaded INTEGER',15)
]:
    with (root/'docs'/f'{name}.csv').open(encoding='utf8', newline='') as f:
        reader = csv.reader(f)
        n = len(next(reader))
        rows = list(reader)
        assert len(rows) == count
    con.execute(f'CREATE TABLE {name}({schema})')
    con.executemany(f'INSERT INTO {name} VALUES(' + ','.join(['?']*n)+')',rows)

js = json.loads(subprocess.check_output(['node','sweep.js'],cwd=root))
verify = (root/'minutes.sql').read_text(encoding='utf8')
assert len(js)==91
cases = checks = changed = 0
for cut, batches in enumerate(js, start=90):
    sql = con.execute(verify, dict(cut=cut)).fetchall()
    assert len(sql)==12
    grid = {(m,s) for m in (60,71,72,80,90) for s in (0,70,79,80,81,100)}
    for minimum, score, rows in batches:
        grid.remove((minimum,score))
        cases += 1
        expect = []
        for key, time, total, mark, conflict in sql:
            if conflict:
                state = 'conflict'
            elif time is None or mark is None:
                state = 'wait'
            elif time >= minimum and mark >= score:
                state = 'ready'
            else:
                state = 'follow'
            added = total is not None and mark is not None and total>=minimum and mark>=score
            if added and state != 'ready':
                changed += 1
            expect.append([key,time,total,mark,state,added])
        assert rows==expect,(cut,minimum,score,rows,expect)
        checks += len(rows)
    assert not grid
print(dict(settings=cases,rows=checks,values=checks*6,changed_by_addition=changed))
