-- Grundnahrungsmittel aus USDA FoodData Central (SR Legacy, April 2018; gemeinfrei/CC0).
-- Werte je 100 g. Salz = Natrium × 2,5. Deutsche Namen von Hand zugeordnet.

alter type public.food_source add value if not exists 'usda';

alter table public.foods add column if not exists name_en text check (char_length(name_en) <= 300);
alter table public.foods add column if not exists usda_fdc_id integer unique;

