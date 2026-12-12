"""Build a compact six-samples-per-second gesture track from the released audio.
Run with python3 scripts/voice-pulses.py. Requires ffmpeg and NumPy only for authoring.
No alignment text, voice recordings or generation services are produced or changed.
"""
from pathlib import Path
import json, subprocess, numpy as np, concurrent.futures as cf
root = Path(__file__).resolve().parents[1] / 'web'
data = json.loads((root/'narrative/audio.json').read_text())
def build(record):
    pcm = subprocess.check_output(['ffmpeg','-v','error','-nostdin','-i',str(root/record['src']),
                                   '-ac','1','-ar','6000','-f','s16le','-'])
    s = np.frombuffer(pcm, dtype='<i2').astype(float)
    rms = np.sqrt(np.mean(np.pad(s,(0,-len(s)%1000)).reshape(-1,1000)**2,axis=1))
    # Normalise within each take: loudness should not determine the character's energy.
    env = np.clip((rms / max(1,np.percentile(rms,91)) - .065)*1.15,0,1)
    return ''.join('0123456789abcdef'[int(round(15*v))] for v in env)
with cf.ThreadPoolExecutor(max_workers=4) as pool:
    for language,items in data['languages'].items():
        result = dict(zip(items,pool.map(build,items.values())))
        out = root/f'narrative/pulses/{language}.json'
        out.parent.mkdir(exist_ok=True)
        out.write_text(json.dumps(result, separators=(',',':'))+'\n')
        print(language, len(result),out.stat().st_size,flush=True)
