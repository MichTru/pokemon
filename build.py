"""Run with python3 build.py PATH_TO_POKEAPI/data/v2/csv"""
import csv, sys, json
from pathlib import Path
def rows(file):
    with open(Path(sys.argv[1])/(file+'.csv'),encoding='utf8') as f:
        yield from csv.DictReader(f)
names={r['pokemon_species_id']:r['name'] for r in rows('pokemon_species_names') if r['local_language_id']=='8'}
species=list(rows('pokemon_species'))
parents={r['evolves_from_species_id'] for r in species}
default={r['species_id']:r['id'] for r in rows('pokemon') if r['is_default']=='1'}
stats={}
types={}
labels='- Normale Lotta Volante Veleno Terra Roccia Coleottero Spettro Acciaio Fuoco Acqua Erba Elettro Psico Ghiaccio Drago Buio Folletto'.split()
for p,i,v,_ in map(dict.values,rows('pokemon_stats')):
    stats.setdefault(p,{})[int(i)]=int(v)
for p,t,s in map(dict.values,rows('pokemon_types')):
    types.setdefault(p,[]).append(labels[int(t)])
dex={}
for r in species:
    i=r['id']
    p=default[i]
    # Evolutions exclusive to regional variants do not evolve the standard species.
    evolves=i in parents and int(i) not in [83,222,264,211]
    category='Misterioso' if int(r['is_mythical']) else 'Leggendario' if int(r['is_legendary']) else 'Finale' if not evolves else 'Intermedio' if r['evolves_from_species_id'] else 'Base'
    dex[i]=dict(name=names[i],gen=int(r['generation_id']),types=types[p],category=category,stats=[stats[p][j] for j in range(1,7)])
assert len(dex)==1025
Path('dex.js').write_text('export const dex = '+json.dumps(dex,ensure_ascii=False)+';\n')
