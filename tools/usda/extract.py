import csv, sys, glob, os
src = glob.glob(os.path.join(sys.argv[1], 'F*'))[0]
want = {'1008':'kcal','1003':'protein','1004':'fat','1005':'carbs','2000':'sugar','1079':'fiber','1093':'sodium'}
foods = {r['fdc_id']: r['description'] for r in csv.DictReader(open(os.path.join(src,'food.csv'), encoding='utf-8'))}
vals = {}
for r in csv.DictReader(open(os.path.join(src,'food_nutrient.csv'), encoding='utf-8')):
    k = want.get(r['nutrient_id'])
    if k and r['fdc_id'] in foods: vals.setdefault(r['fdc_id'], {})[k] = r['amount']
with open(sys.argv[2], 'w', encoding='utf-8') as o:
    o.write('fdc_id\tdescription\t' + '\t'.join(want.values()) + '\n')
    for fid, d in foods.items():
        v = vals.get(fid, {})
        o.write(fid + '\t' + d + '\t' + '\t'.join(v.get(k, '') for k in want.values()) + '\n')
