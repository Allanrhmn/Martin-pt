# Samler øvelsestegningerne (assets-src/ex/*.webp, 3 billeder pr. fil) i 8 ark,
# så siden henter få store filer i stedet for 302 små.
from PIL import Image
import glob, json, os

fs = sorted(glob.glob('assets-src/ex/*.webp'))
N = 38
mp = {}
os.makedirs('public/sprites', exist_ok=True)
for k in range(0, len(fs), N):
    chunk = fs[k:k + N]
    a = Image.new('RGBA', (600, 200 * len(chunk)), (0, 0, 0, 0))
    for r, f in enumerate(chunk):
        a.paste(Image.open(f).convert('RGBA'), (0, 200 * r))
        mp[os.path.basename(f)[:-5]] = [k // N, r, len(chunk)]
    a.save(f'public/sprites/ex-{k // N}.webp', 'WEBP', quality=72, method=4)
with open('src/data/sprites.generated.ts', 'w') as out:
    out.write('// Laves af scripts/build-sprites.py: øvelse → [ark, række, rækker i arket]\n')
    out.write('export const SPRITES: Record<string, [number, number, number]> = ' + json.dumps(mp, separators=(',', ':')) + '\n')
print(len(mp), 'øvelser i', len(glob.glob('public/sprites/*.webp')), 'ark')
