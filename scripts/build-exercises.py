"""Bygger src/data/exercises.generated.ts ud fra Workout Guide (manifest.json) og free-exercise-db.

Brug: python3 scripts/build-exercises.py <sti til workout-guide manifest.json> <sti til free-exercise-db exercises.json>
"""
import json, re, sys, difflib

manifest = json.load(open(sys.argv[1]))
fedb = json.load(open(sys.argv[2]))

GROUP = {
    'Chest': 'Bryst', 'Shoulders': 'Skuldre', 'Rear Delts': 'Skuldre',
    'Back': 'Ryg', 'Lats': 'Ryg', 'Upper Back': 'Ryg', 'Lower Back': 'Ryg',
    'Biceps': 'Arme', 'Triceps': 'Arme', 'Forearms': 'Arme',
    'Quads': 'Ben', 'Hamstrings': 'Ben', 'Calves': 'Ben', 'Legs': 'Ben', 'Adductors': 'Ben',
    'Glutes': 'Baller og hofter', 'Hips': 'Baller og hofter', 'Posterior Chain': 'Baller og hofter',
    'Core': 'Core', 'Mobility': 'Udstrækning',
}
MUSCLE_DA = {
    'Chest': 'Bryst', 'Shoulders': 'Skuldre', 'Rear Delts': 'Bagside skulder', 'Back': 'Ryg', 'Lats': 'Brede rygmuskel',
    'Upper Back': 'Øvre ryg', 'Lower Back': 'Lænd', 'Biceps': 'Biceps', 'Triceps': 'Triceps', 'Forearms': 'Underarme',
    'Quads': 'Forlår', 'Hamstrings': 'Baglår', 'Calves': 'Lægge', 'Legs': 'Ben', 'Adductors': 'Inderlår', 'Glutes': 'Baller',
    'Hips': 'Hofter', 'Posterior Chain': 'Bagkæde', 'Core': 'Core', 'Mobility': 'Mobilitet', 'Cardio': 'Kondition',
    'Grip': 'Greb', 'Groin': 'Lyske',
}
BODY = {  # react-body-highlighter
    'Chest': ['chest'], 'Shoulders': ['front-deltoids'], 'Rear Delts': ['back-deltoids'], 'Back': ['upper-back', 'lower-back'],
    'Lats': ['upper-back'], 'Upper Back': ['upper-back', 'trapezius'], 'Lower Back': ['lower-back'], 'Biceps': ['biceps'],
    'Triceps': ['triceps'], 'Forearms': ['forearm'], 'Grip': ['forearm'], 'Quads': ['quadriceps'], 'Hamstrings': ['hamstring'],
    'Calves': ['calves', 'left-soleus', 'right-soleus'], 'Legs': ['quadriceps', 'hamstring', 'calves'], 'Adductors': ['adductor'],
    'Groin': ['adductor'], 'Glutes': ['gluteal'], 'Hips': ['gluteal', 'abductors'], 'Posterior Chain': ['gluteal', 'hamstring', 'lower-back'],
    'Core': ['abs', 'obliques'], 'Mobility': [], 'Cardio': [],
}
EQUIP = {
    'Bodyweight': 'Kropsvægt', 'Dumbbell': 'Håndvægte', 'Machine': 'Maskine', 'Barbell': 'Vægtstang', 'Cable': 'Kabeltræk',
    'Resistance Band': 'Elastik', 'Cardio': 'Kondimaskine', 'Pull-up Bar': 'Pull-up-stang', 'Wall': 'Væg', 'Towel': 'Håndklæde',
    'Plate': 'Vægtskive', 'Kettlebell': 'Kettlebell', 'Doorway': 'Dørkarm', 'Box': 'Kasse', 'Bench': 'Bænk', 'Chair': 'Stol',
    'Stability Ball': 'Pilatesbold',
}
LEVEL = {'beginner': 'Begynder', 'intermediate': 'Øvet', 'expert': 'Erfaren'}

norm = lambda s: re.sub(r'[^a-z0-9 ]', '', s.lower().replace('-', ' ')).strip()
names = {norm(x['name']): x for x in fedb}
keys = list(names)

out = []
matched = 0
for e in manifest:
    group = 'Kondition' if e['equipment'] == 'Cardio' or e['exerciseType'] == 'distance_duration' else ('Udstrækning' if e['isStretch'] else GROUP[e['primaryMuscle']])
    n = norm(e['name'])
    hit = names.get(n)
    if not hit:
        close = difflib.get_close_matches(n, keys, n=1, cutoff=0.86)
        hit = names[close[0]] if close else None
    steps = hit['instructions'] if hit else []
    matched += bool(hit)
    sec = [s for s in e['secondaryMuscles'] if s != e['primaryMuscle']]
    prim_b = BODY.get(e['primaryMuscle'], [])
    sec_b = sorted({m for s in sec for m in BODY.get(s, [])} - set(prim_b))
    out.append({
        'id': 'ex-' + e['slug'],
        'slug': e['slug'],
        'name': e['name'],
        'group': group,
        'muscle': MUSCLE_DA.get(e['primaryMuscle'], e['primaryMuscle']),
        'secondary': [MUSCLE_DA.get(s, s) for s in sec],
        'body': prim_b,
        'bodySecondary': sec_b,
        'equipment': EQUIP.get(e['equipment'], e['equipment']),
        'type': e['exerciseType'],
        'level': LEVEL.get(hit['level'], '') if hit else '',
        'steps': steps,
    })

with open('src/data/exercises.generated.ts', 'w') as f:
    f.write('// Genereret af scripts/build-exercises.py. Ret ikke i hånden.\n')
    f.write('// Øvelser og tegninger: Bryl Lim, "Workout Guide" (github.com/bryllim/workout-guide), baseret på Everkinetic, CC BY-SA 4.0.\n')
    f.write('// Instruktioner: free-exercise-db (github.com/yuhonas/free-exercise-db), Unlicense.\n')
    f.write('import type { LibraryExercise } from "./types"\n\n')
    f.write('export const LIBRARY: LibraryExercise[] = ')
    f.write(json.dumps(out, ensure_ascii=False))
    f.write('\n')
print(len(out), 'øvelser,', matched, 'med instruktioner')
