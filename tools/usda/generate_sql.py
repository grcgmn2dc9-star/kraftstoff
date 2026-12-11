import csv
import sys
S=sys.argv[1].rstrip('/')+'/'  # Ordner mit sr.tsv und zuordnung.txt
rows={r['description']:r for r in csv.DictReader(open(S+'sr.tsv',encoding='utf-8'),delimiter='\t',quoting=csv.QUOTE_NONE)}
def num(v,d=1):
    if v in ('',None): return 'null'
    x=round(float(v),d); return str(int(x)) if x==int(x) else str(x)
q=lambda s:"'"+s.replace("'","''")+"'"
out=[]
for line in open(S+'zuordnung.txt',encoding='utf-8'):
    line=line.strip()
    if not line or line.startswith('#'): continue
    de,en=line.split('|',1); r=rows[en]
    salt='null' if not r['sodium'] else num(float(r['sodium'])*2.5/1000,2)
    out.append(f"({r['fdc_id']},{q(de)},{q(en)},{num(r['kcal'],0)},{num(r['protein'] or 0)},{num(r['carbs'] or 0)},{num(r['fat'] or 0)},{num(r['sugar'])},{num(r['fiber'])},{salt})")
print("""-- Grundnahrungsmittel aus USDA FoodData Central (SR Legacy, April 2018; gemeinfrei/CC0).
-- Werte je 100 g: id, Name, USDA-Name, kcal, Protein, KH, Fett, Zucker, Ballaststoffe, Salz (= Natrium × 2,5).
insert into public.foods (usda_fdc_id,name,name_en,kcal,protein,carbs,fat,sugar,fiber,salt,owner_id,source)
select v.*,null,'usda'::public.food_source from (values
""" + ",\n".join(out) + """
) v(id,n,e,k,p,c,f,s,fi,sa)
on conflict (usda_fdc_id) do update set name=excluded.name,name_en=excluded.name_en,kcal=excluded.kcal,protein=excluded.protein,
carbs=excluded.carbs,fat=excluded.fat,sugar=excluded.sugar,fiber=excluded.fiber,salt=excluded.salt;""")
