"""PixelLab create-tiles-pro building kit for the expedition prototype. Key from PIXELLAB_KEY_FILE. Logs docs/pixellab_ledger.csv.
Usage: python tools/pl_exped_kit.py <name> <seed>   (prompts in this file)"""
import sys, os, io, json, time, csv, urllib.request
name, seed = sys.argv[1], int(sys.argv[2])
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST', raw=False):
    req = urllib.request.Request(path if path.startswith('http') else 'https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers=({} if path.startswith('http') else {'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'}) | {'User-Agent': 'Mozilla/5.0'})
    try: r = urllib.request.urlopen(req, timeout=180); return r.read() if raw else json.load(r)
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:900]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
body = {'description': 'abandoned underground biological research facility, dark industrial sci-fi, rusted bronze and gunmetal, worn golden-yellow trim, cyan status lights, dark pixel outlines, handcrafted detailed pixel art',
        'tile_type': 'square_topdown', 'tile_size': 32, 'tile_view': 'high top-down', 'tile_feature': 'building', 'seed': seed,
        'building_wall_description': 'dark riveted industrial metal bulkhead walls, gunmetal with rust stains and bronze pipes, a few cyan indicator lights',
        'building_floor_description': 'dark worn industrial metal floor panels with seams and rust, laboratory deck plating'}
before = bal()
RES = os.environ.get('RESUME_TILE_ID')
job = {'tile_id': RES, 'background_job_id': os.environ.get('RESUME_JOB_ID')} if RES else call('/create-tiles-pro', body); print('job', bool(job))
tid = job.get('tile_id') or job.get('id') or job.get('data', {}).get('tile_id'); jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(90):
    time.sleep(5); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
print(st); 
if st != 'completed': print(json.dumps(r)[:900]); sys.exit(1)
g = call(f'/tiles-pro/{tid}', method='GET'); os.makedirs(f'assets/source/pixellab/exped/{name}', exist_ok=True)
for k, u in g['storage_urls'].items():
    open(f'assets/source/pixellab/exped/{name}/{k}.png', 'wb').write(call(u, method='GET', raw=True))
json.dump({'tile_rules': g.get('tile_rules'), 'kind': g.get('kind')}, open(f'assets/source/pixellab/exped/{name}/rules.json', 'w'), indent=1)
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'exped/{name}', 'create-tiles-pro building', '32px', len(g['storage_urls']), st, before, after, before - after, 'facility building kit'])
print(len(g['storage_urls']), 'tiles; spent', before - after, 'remaining', after)
if RES: print('resumed: the generation cost was logged by the first run' )
