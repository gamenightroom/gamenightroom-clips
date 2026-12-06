# Social-only map cards (Dec 6, 2026): 60 easy questions for TikTok / Reels / Shorts.
# Not in any Daily deck, so the spoiler rule doesn't limit them.
# Every answer is a world-atlas 50m map name. Territories count as their country
# (Puerto Rico = USA, Greenland = Denmark unless listed, French Guiana = France).
# Tiers: c Common, u Uncommon, r Rare, e Epic, l Legendary. "pick" is the Legendary answer the clip reveals.
import json, re, sys

# ---- the countries: (display name, map name, other names people use) ----
C = [
 ("Afghanistan","Afghanistan",[]),("Albania","Albania",[]),("Algeria","Algeria",[]),("Andorra","Andorra",[]),
 ("Angola","Angola",[]),("Antigua and Barbuda","Antigua and Barb.",[]),("Argentina","Argentina",[]),("Armenia","Armenia",[]),
 ("Australia","Australia",[]),("Austria","Austria",[]),("Azerbaijan","Azerbaijan",[]),("Bahamas","Bahamas",[]),
 ("Bahrain","Bahrain",[]),("Bangladesh","Bangladesh",[]),("Barbados","Barbados",[]),("Belarus","Belarus",[]),
 ("Belgium","Belgium",[]),("Belize","Belize",[]),("Benin","Benin",[]),("Bhutan","Bhutan",[]),("Bolivia","Bolivia",[]),
 ("Bosnia and Herzegovina","Bosnia and Herz.",["Bosnia"]),("Botswana","Botswana",[]),("Brazil","Brazil",[]),
 ("Brunei","Brunei",[]),("Bulgaria","Bulgaria",[]),("Burkina Faso","Burkina Faso",[]),("Burundi","Burundi",[]),
 ("Cabo Verde","Cabo Verde",["Cape Verde"]),("Cambodia","Cambodia",[]),("Cameroon","Cameroon",[]),("Canada","Canada",[]),
 ("Central African Republic","Central African Rep.",[]),("Chad","Chad",[]),("Chile","Chile",[]),("China","China",[]),
 ("Colombia","Colombia",[]),("Comoros","Comoros",[]),("Congo","Congo",[]),("DR Congo","Dem. Rep. Congo",["Congo"]),
 ("Costa Rica","Costa Rica",[]),("Côte d'Ivoire","Côte d'Ivoire",["Ivory Coast"]),("Croatia","Croatia",[]),("Cuba","Cuba",[]),
 ("Cyprus","Cyprus",[]),("Czechia","Czechia",["Czech Republic"]),("Denmark","Denmark",[]),("Djibouti","Djibouti",[]),
 ("Dominica","Dominica",[]),("Dominican Republic","Dominican Rep.",[]),("Ecuador","Ecuador",[]),("Egypt","Egypt",[]),
 ("El Salvador","El Salvador",[]),("Equatorial Guinea","Eq. Guinea",[]),("Eritrea","Eritrea",[]),("Estonia","Estonia",[]),
 ("Eswatini","eSwatini",["Swaziland"]),("Ethiopia","Ethiopia",[]),("Fiji","Fiji",[]),("Finland","Finland",[]),
 ("France","France",[]),("Gabon","Gabon",[]),("Gambia","Gambia",["The Gambia"]),("Georgia","Georgia",[]),
 ("Germany","Germany",[]),("Ghana","Ghana",[]),("Greece","Greece",[]),("Grenada","Grenada",[]),("Guatemala","Guatemala",[]),
 ("Guinea","Guinea",[]),("Guinea-Bissau","Guinea-Bissau",[]),("Guyana","Guyana",[]),("Haiti","Haiti",[]),
 ("Honduras","Honduras",[]),("Hungary","Hungary",[]),("Iceland","Iceland",[]),("India","India",[]),("Indonesia","Indonesia",[]),
 ("Iran","Iran",[]),("Iraq","Iraq",[]),("Ireland","Ireland",[]),("Israel","Israel",[]),("Italy","Italy",[]),
 ("Jamaica","Jamaica",[]),("Japan","Japan",[]),("Jordan","Jordan",[]),("Kazakhstan","Kazakhstan",[]),("Kenya","Kenya",[]),
 ("Kiribati","Kiribati",[]),("Kosovo","Kosovo",[]),("Kuwait","Kuwait",[]),("Kyrgyzstan","Kyrgyzstan",[]),("Laos","Laos",[]),
 ("Latvia","Latvia",[]),("Lebanon","Lebanon",[]),("Lesotho","Lesotho",[]),("Liberia","Liberia",[]),("Libya","Libya",[]),
 ("Liechtenstein","Liechtenstein",[]),("Lithuania","Lithuania",[]),("Luxembourg","Luxembourg",[]),
 ("Madagascar","Madagascar",[]),("Malawi","Malawi",[]),("Malaysia","Malaysia",[]),("Maldives","Maldives",[]),("Mali","Mali",[]),
 ("Malta","Malta",[]),("Marshall Islands","Marshall Is.",[]),("Mauritania","Mauritania",[]),("Mauritius","Mauritius",[]),
 ("Mexico","Mexico",[]),("Micronesia","Micronesia",[]),("Moldova","Moldova",[]),("Monaco","Monaco",[]),("Mongolia","Mongolia",[]),
 ("Montenegro","Montenegro",[]),("Morocco","Morocco",[]),("Mozambique","Mozambique",[]),("Myanmar","Myanmar",[]),
 ("Namibia","Namibia",[]),("Nauru","Nauru",[]),("Nepal","Nepal",[]),("Netherlands","Netherlands",[]),
 ("New Zealand","New Zealand",[]),("Nicaragua","Nicaragua",[]),("Niger","Niger",[]),("Nigeria","Nigeria",[]),
 ("North Korea","North Korea",[]),("North Macedonia","Macedonia",["Macedonia"]),("Norway","Norway",[]),("Oman","Oman",[]),
 ("Pakistan","Pakistan",[]),("Palau","Palau",[]),("Palestine","Palestine",[]),("Panama","Panama",[]),
 ("Papua New Guinea","Papua New Guinea",[]),("Paraguay","Paraguay",[]),("Peru","Peru",[]),("Philippines","Philippines",[]),
 ("Poland","Poland",[]),("Portugal","Portugal",[]),("Qatar","Qatar",[]),("Romania","Romania",[]),("Russia","Russia",[]),
 ("Rwanda","Rwanda",[]),("Saint Kitts and Nevis","St. Kitts and Nevis",[]),("Saint Lucia","Saint Lucia",[]),
 ("Saint Vincent and the Grenadines","St. Vin. and Gren.",[]),("Samoa","Samoa",[]),("San Marino","San Marino",[]),
 ("São Tomé and Príncipe","São Tomé and Principe",[]),("Saudi Arabia","Saudi Arabia",[]),("Senegal","Senegal",[]),
 ("Serbia","Serbia",[]),("Seychelles","Seychelles",[]),("Sierra Leone","Sierra Leone",[]),("Singapore","Singapore",[]),
 ("Slovakia","Slovakia",[]),("Slovenia","Slovenia",[]),("Solomon Islands","Solomon Is.",[]),("Somalia","Somalia",[]),
 ("South Africa","South Africa",[]),("South Korea","South Korea",["Korea"]),("South Sudan","S. Sudan",[]),("Spain","Spain",[]),
 ("Sri Lanka","Sri Lanka",[]),("Sudan","Sudan",[]),("Suriname","Suriname",[]),("Sweden","Sweden",[]),
 ("Switzerland","Switzerland",[]),("Syria","Syria",[]),("Taiwan","Taiwan",[]),("Tajikistan","Tajikistan",[]),
 ("Tanzania","Tanzania",[]),("Thailand","Thailand",[]),("Timor-Leste","Timor-Leste",["East Timor"]),("Togo","Togo",[]),
 ("Tonga","Tonga",[]),("Trinidad and Tobago","Trinidad and Tobago",[]),("Tunisia","Tunisia",[]),("Turkey","Turkey",[]),
 ("Turkmenistan","Turkmenistan",[]),("Uganda","Uganda",[]),("Ukraine","Ukraine",[]),
 ("United Arab Emirates","United Arab Emirates",["UAE"]),("United Kingdom","United Kingdom",["UK"]),
 ("United States","United States of America",["USA"]),("Uruguay","Uruguay",[]),("Uzbekistan","Uzbekistan",[]),
 ("Vanuatu","Vanuatu",[]),("Vatican City","Vatican",[]),("Venezuela","Venezuela",[]),("Vietnam","Vietnam",[]),
 ("Yemen","Yemen",[]),("Zambia","Zambia",[]),("Zimbabwe","Zimbabwe",[]),
]  # Tuvalu has no shape on the 50m map, so it can't be an answer.
NAME = {m: d for d, m, _ in C}
ALLNAMES = {m: [d] + a for d, m, a in C}
def letters(f):  # map names whose display name or another common name passes f
    return [m for d, m, a in C if any(f(n) for n in [d] + a)]
def L(*s): return list(s)

CARDS = []
def card(id, deck, hook, eyebrow, prompt, answers, tiers, pick, fact, sub, fail=None, path=None, note=None):
    CARDS.append(dict(id=id, deck=deck, hook=hook, eyebrow=eyebrow, prompt=prompt, answers=answers, tiers=tiers,
                      pick=pick, fact=fact, sub=sub, fail=fail, path=path, note=note))

# ======================= REGIONS =======================
AFRICA = L("Algeria","Angola","Benin","Botswana","Burkina Faso","Burundi","Cabo Verde","Cameroon","Central African Rep.","Chad","Comoros","Congo","Dem. Rep. Congo","Côte d'Ivoire","Djibouti","Egypt","Eq. Guinea","Eritrea","eSwatini","Ethiopia","Gabon","Gambia","Ghana","Guinea","Guinea-Bissau","Kenya","Lesotho","Liberia","Libya","Madagascar","Malawi","Mali","Mauritania","Mauritius","Morocco","Mozambique","Namibia","Niger","Nigeria","Rwanda","São Tomé and Principe","Senegal","Seychelles","Sierra Leone","Somalia","South Africa","S. Sudan","Sudan","Tanzania","Togo","Tunisia","Uganda","Zambia","Zimbabwe")
card("s-in-africa","Regions","Name a country in Africa","Drop a pin in any country","In Africa",AFRICA,
 dict(c=L("Egypt","Nigeria","South Africa","Kenya"),u=L("Morocco","Ghana","Ethiopia","Madagascar","Algeria"),
      r=L("Tanzania","Uganda","Zimbabwe","Senegal","Tunisia","Libya","Somalia","Sudan","Cameroon","Rwanda","Côte d'Ivoire","Angola","Mozambique","Dem. Rep. Congo","Namibia","Botswana"),
      l=L("Lesotho","eSwatini","Djibouti","Eritrea","Comoros","São Tomé and Principe","Guinea-Bissau","Eq. Guinea","Burundi","Cabo Verde")),
 "Lesotho","Lesotho is completely surrounded by one other country.","Africa has 54 countries.",fail=("Lesotho","South Africa"),
 note="W. Sahara and Somaliland count as Morocco/Somalia here, as in the Daily.")
SAM = L("Argentina","Bolivia","Brazil","Chile","Colombia","Ecuador","Guyana","Paraguay","Peru","Suriname","Uruguay","Venezuela")
card("s-in-south-america","Regions","Name a country in South America","Drop a pin in any country","In South America",SAM,
 dict(c=L("Brazil","Argentina","Colombia"),u=L("Chile","Peru","Venezuela"),r=L("Ecuador","Bolivia","Uruguay","Paraguay"),l=L("Guyana","Suriname")),
 "Guyana","Guyana is the only South American country where English is official.","South America has 12 countries.",fail=("Guyana","Brazil"),
 note="French Guiana is part of France, so it doesn't count here.")
card("s-in-central-america","Regions","Name a country in Central America","Drop a pin in any country","In Central America",
 L("Belize","Costa Rica","El Salvador","Guatemala","Honduras","Nicaragua","Panama"),
 dict(c=L("Costa Rica","Panama"),u=L("Guatemala","Honduras"),r=L("Nicaragua","El Salvador"),l=L("Belize")),
 "Belize","Belize is the only Central American country where English is official.","Seven countries sit between Mexico and Colombia.",
 note="Mexico is in North America, so it doesn't count.")
EUROPE = L("Albania","Andorra","Austria","Belarus","Belgium","Bosnia and Herz.","Bulgaria","Croatia","Cyprus","Czechia","Denmark","Estonia","Finland","France","Germany","Greece","Hungary","Iceland","Ireland","Italy","Kosovo","Latvia","Liechtenstein","Lithuania","Luxembourg","Malta","Moldova","Monaco","Montenegro","Netherlands","Macedonia","Norway","Poland","Portugal","Romania","Russia","San Marino","Serbia","Slovakia","Slovenia","Spain","Sweden","Switzerland","Ukraine","United Kingdom","Vatican","Turkey","Georgia","Armenia","Azerbaijan","Kazakhstan")
card("s-in-europe","Regions","Name a country in Europe","Drop a pin in any country","In Europe",EUROPE,
 dict(c=L("France","Germany","Italy","Spain","United Kingdom"),u=L("Portugal","Greece","Netherlands","Switzerland","Sweden","Norway","Poland","Ireland","Belgium","Austria"),
      r=L("Denmark","Finland","Iceland","Croatia","Czechia","Hungary","Ukraine","Russia","Romania","Bulgaria","Serbia","Turkey"),
      l=L("Montenegro","Kosovo","Liechtenstein","San Marino","Andorra")),
 "Montenegro","Montenegro uses the euro without being in the EU.","Europe has about 45 countries, depending on how you count.",
 note="Countries partly in Europe (Turkey, Georgia, Armenia, Azerbaijan, Kazakhstan, Cyprus) count.")
ASIA = L("Afghanistan","Bahrain","Bangladesh","Bhutan","Brunei","Cambodia","China","India","Indonesia","Iran","Iraq","Israel","Japan","Jordan","Kazakhstan","Kuwait","Kyrgyzstan","Laos","Lebanon","Malaysia","Maldives","Mongolia","Myanmar","Nepal","North Korea","Oman","Pakistan","Palestine","Philippines","Qatar","Russia","Saudi Arabia","Singapore","South Korea","Sri Lanka","Syria","Taiwan","Tajikistan","Thailand","Timor-Leste","Turkey","Turkmenistan","United Arab Emirates","Uzbekistan","Vietnam","Yemen","Georgia","Armenia","Azerbaijan","Cyprus")
card("s-in-asia","Regions","Name a country in Asia","Drop a pin in any country","In Asia",ASIA,
 dict(c=L("China","Japan","India","South Korea"),u=L("Thailand","Vietnam","Philippines","Indonesia","Pakistan","Saudi Arabia","Singapore","Malaysia"),
      r=L("Nepal","Sri Lanka","Bangladesh","Mongolia","North Korea","Iran","Iraq","Israel","United Arab Emirates","Qatar","Taiwan","Cambodia","Afghanistan","Russia"),
      l=L("Laos","Bhutan","Brunei","Timor-Leste","Turkmenistan","Tajikistan","Kyrgyzstan")),
 "Laos","Laos is the only landlocked country in Southeast Asia.","Asia is home to over half the world's people.",fail=("Laos","China"),
 note="Countries partly in Asia (Russia, Turkey, Georgia, Armenia, Azerbaijan, Cyprus) count.")
card("s-in-oceania","Regions","Name a country in Oceania","Drop a pin in any country","In Oceania",
 L("Australia","New Zealand","Fiji","Papua New Guinea","Samoa","Tonga","Vanuatu","Solomon Is.","Kiribati","Marshall Is.","Micronesia","Nauru","Palau"),
 dict(c=L("Australia","New Zealand"),u=L("Fiji","Papua New Guinea"),r=L("Samoa","Tonga"),e=L("Solomon Is.","Kiribati","Marshall Is.","Micronesia","Nauru","Palau"),l=L("Vanuatu")),
 "Vanuatu","Vanuatu is made up of about 80 islands.","Oceania has 14 countries.",note="Tuvalu is a right answer but has no shape on the map.")

# ======================= LETTERS & NAMES =======================
def starts(ch): return letters(lambda n: n.upper().startswith(ch))
card("s-starts-with-a","Letters & names","Name a country that starts with A","Drop a pin in any country that","Starts with A",starts("A"),
 dict(c=L("Australia","Argentina","Austria"),u=L("Afghanistan","Algeria"),r=L("Albania","Armenia","Azerbaijan"),l=L("Angola")),
 "Angola","Angola is bigger than Texas and California combined.","Eleven countries start with A.")
card("s-starts-with-b","Letters & names","Name a country that starts with B","Drop a pin in any country that","Starts with B",starts("B"),
 dict(c=L("Brazil","Belgium"),u=L("Bulgaria","Bolivia","Bangladesh"),r=L("Bahamas","Barbados","Belarus","Bosnia and Herz."),l=L("Benin","Burundi")),
 "Benin","Benin is where the voodoo religion began.","Seventeen countries start with B.")
card("s-starts-with-c","Letters & names","Name a country that starts with C","Drop a pin in any country that","Starts with C",starts("C"),
 dict(c=L("Canada","China","Chile"),u=L("Colombia","Cuba","Croatia","Costa Rica"),r=L("Cambodia","Cameroon","Czechia","Cyprus","Chad"),l=L("Central African Rep.")),
 "Central African Rep.","The Central African Republic sits right in the middle of Africa.","DR Congo counts too, since people call it Congo.")
card("s-starts-with-m","Letters & names","Name a country that starts with M","Drop a pin in any country that","Starts with M",starts("M"),
 dict(c=L("Mexico","Morocco"),u=L("Malaysia","Madagascar","Monaco","Mongolia"),r=L("Maldives","Malta","Mozambique","Myanmar","Montenegro","Moldova"),l=L("Malawi")),
 "Malawi","Lake Malawi has more fish species than any other lake.","Eighteen countries start with M.")
card("s-starts-with-n","Letters & names","Name a country that starts with N","Drop a pin in any country that","Starts with N",starts("N"),
 dict(c=L("Norway","Netherlands","New Zealand"),u=L("Nigeria","Nepal","North Korea"),r=L("Nicaragua","Namibia"),l=L("Niger")),
 "Niger","Niger is the biggest country in West Africa.","Eleven countries start with N.")
card("s-starts-with-p","Letters & names","Name a country that starts with P","Drop a pin in any country that","Starts with P",starts("P"),
 dict(c=L("Portugal","Poland","Peru"),u=L("Philippines","Pakistan","Panama"),r=L("Paraguay"),l=L("Papua New Guinea")),
 "Papua New Guinea","Papua New Guinea has over 800 languages, more than any other country.","Ten countries start with P.")
card("s-starts-with-s","Letters & names","Name a country that starts with S","Drop a pin in any country that","Starts with S",starts("S"),
 dict(c=L("Spain","Sweden","Switzerland"),u=L("South Africa","South Korea","Saudi Arabia","Singapore"),r=L("Senegal","Serbia","Sri Lanka","Somalia","Sudan","Syria","Slovakia","Slovenia"),l=L("Solomon Is.")),
 "Solomon Is.","The Solomon Islands are made up of almost 1,000 islands.","More countries start with S than any other letter.")
card("s-starts-with-u","Letters & names","Name a country that starts with U","Drop a pin in any country that","Starts with U",starts("U"),
 dict(c=L("United States of America","United Kingdom","Ukraine"),u=L("United Arab Emirates","Uruguay"),r=L("Uganda"),l=L("Uzbekistan")),
 "Uzbekistan","Uzbekistan is home to Samarkand, an ancient Silk Road city.","Seven countries start with U.")
card("s-starts-with-e","Letters & names","Name a country that starts with E","Drop a pin in any country that","Starts with E",starts("E"),
 dict(c=L("Egypt","Ecuador"),u=L("Ethiopia","Estonia","El Salvador"),r=L("Eq. Guinea"),l=L("Eritrea")),
 "Eritrea","Eritrea's capital, Asmara, is a UNESCO World Heritage city.","England doesn't count: it's part of the UK.")
card("s-ends-in-ia","Letters & names","Name a country that ends in \"-ia\"","Drop a pin in any country that","Ends in \"-ia\"",letters(lambda n: n.lower().endswith("ia")),
 dict(c=L("Australia","India","Russia","Colombia"),u=L("Austria","Croatia","Indonesia","Saudi Arabia","Nigeria"),r=L("Bulgaria","Romania","Serbia","Ethiopia","Malaysia","Tanzania","Tunisia","Algeria","Georgia"),l=L("Namibia")),
 "Namibia","Namibia is home to the Namib, the oldest desert on Earth.","Almost 40 countries end in -ia.")
card("s-has-a-j","Letters & names","Name a country with a J in its name","Drop a pin in any country with","A \"J\" in its name",letters(lambda n: "j" in n.lower()),
 dict(c=L("Japan","Jamaica"),u=L("Jordan"),r=L("Fiji"),e=L("Azerbaijan","Djibouti"),l=L("Tajikistan")),
 "Tajikistan","Over 90% of Tajikistan is mountains.","Only seven countries have a J.")
card("s-double-letter","Letters & names","Name a country with a double letter","Drop a pin in any country with","A double letter in its name",
 letters(lambda n: re.search(r"([a-z])\1", n.lower()) is not None),
 dict(c=L("Greece","Philippines","Russia"),u=L("Morocco"),r=L("Cameroon"),l=L("Guinea-Bissau")),
 "Guinea-Bissau","Guinea-Bissau is named after its capital, Bissau.","Like the two E's in Greece.")
card("s-four-letters","Letters & names","Name a country with only 4 letters","Drop a pin in any country with","Only 4 letters in its name",
 letters(lambda n: re.fullmatch(r"[A-Za-z]{4}", n) is not None),
 dict(c=L("Cuba","Peru","Iran","Iraq"),u=L("Fiji","Chad"),r=L("Mali","Oman","Laos"),l=L("Togo")),
 "Togo","Togo is less than 100 miles wide.","Ten countries have four-letter names.")

# ======================= BORDERS =======================
def borders(id, of, hook_of, ans, tiers, pick, fact, sub, **kw):
    card(id, "Borders", f"Name a country that borders {hook_of}", "Drop a pin in any country that borders", of, ans, tiers, pick, fact, sub, **kw)
borders("s-borders-france","France","France",L("Belgium","Luxembourg","Germany","Switzerland","Italy","Monaco","Andorra","Spain","Brazil","Suriname","Netherlands"),
 dict(c=L("Spain","Germany","Italy"),u=L("Belgium","Switzerland"),r=L("Luxembourg","Monaco"),l=L("Brazil")),
 "Brazil","France's longest land border is with Brazil, through French Guiana.","France has neighbors on three continents.",fail=("Luxembourg","Germany"),
 note="Brazil and Suriname via French Guiana; the Netherlands via Saint Martin.")
borders("s-borders-spain","Spain","Spain",L("Portugal","France","Andorra","Morocco","United Kingdom"),
 dict(c=L("Portugal","France"),l=L("Morocco")),
 "Morocco","Spain has two cities on the African coast, Ceuta and Melilla.","Spain has five neighbors.",note="Morocco via Ceuta and Melilla; the UK via Gibraltar.")
borders("s-borders-india","India","India",L("Pakistan","China","Nepal","Bhutan","Bangladesh","Myanmar"),
 dict(c=L("Pakistan","China"),u=L("Nepal","Bangladesh"),r=L("Myanmar"),l=L("Bhutan")),
 "Bhutan","Bhutan was one of the last countries to get TV, in 1999.","India has six neighbors.",fail=("Bhutan","China"))
borders("s-borders-turkey","Turkey","Turkey",L("Greece","Bulgaria","Georgia","Armenia","Azerbaijan","Iran","Iraq","Syria"),
 dict(c=L("Greece","Syria","Iran"),u=L("Iraq","Bulgaria"),r=L("Georgia","Armenia"),l=L("Azerbaijan")),
 "Azerbaijan","Turkey and Azerbaijan share a border of only about 11 miles.","Turkey has eight neighbors.",path=(45.3,39.3),
 note="Azerbaijan via its exclave Nakhchivan; the pin lands there.")
borders("s-borders-argentina","Argentina","Argentina",L("Chile","Bolivia","Paraguay","Brazil","Uruguay"),
 dict(c=L("Chile","Brazil"),u=L("Uruguay"),r=L("Bolivia"),l=L("Paraguay")),
 "Paraguay","Paraguay is one of only two landlocked countries in South America.","Argentina has five neighbors.",fail=("Paraguay","Brazil"))
borders("s-borders-poland","Poland","Poland",L("Germany","Czechia","Slovakia","Ukraine","Belarus","Lithuania","Russia"),
 dict(c=L("Germany","Ukraine"),u=L("Belarus","Czechia"),r=L("Slovakia","Lithuania"),l=L("Russia")),
 "Russia","Poland borders Russia through Kaliningrad, a Russian exclave on the Baltic Sea.","Poland has seven neighbors.",path=(20.8,54.7),
 note="Russia via Kaliningrad; the pin lands there.")
borders("s-borders-south-africa","South Africa","South Africa",L("Namibia","Botswana","Zimbabwe","Mozambique","eSwatini","Lesotho"),
 dict(c=L("Zimbabwe","Namibia"),u=L("Botswana","Mozambique"),r=L("Lesotho"),l=L("eSwatini")),
 "eSwatini","Eswatini is one of the world's last absolute monarchies.","South Africa has six neighbors.")
borders("s-borders-iran","Iran","Iran",L("Iraq","Turkey","Armenia","Azerbaijan","Turkmenistan","Afghanistan","Pakistan"),
 dict(c=L("Iraq","Afghanistan","Turkey","Pakistan"),r=L("Turkmenistan","Azerbaijan"),l=L("Armenia")),
 "Armenia","Armenia was the first country to make Christianity its state religion.","Iran has seven land neighbors.",fail=("Armenia","Turkey"))
borders("s-borders-netherlands","the Netherlands","the Netherlands",L("Germany","Belgium","France"),
 dict(c=L("Germany","Belgium"),l=L("France")),
 "France","The Netherlands and France share a border on the Caribbean island of Saint Martin.","Only three countries touch the Netherlands.",
 note="France via Saint Martin (the reveal shows mainland France; the fact explains).")
borders("s-borders-afghanistan","Afghanistan","Afghanistan",L("Pakistan","Iran","Turkmenistan","Uzbekistan","Tajikistan","China"),
 dict(c=L("Pakistan","Iran"),r=L("Turkmenistan","Uzbekistan","Tajikistan"),l=L("China")),
 "China","Afghanistan and China share a short border high in the Pamir Mountains.","Afghanistan has six neighbors.",path=(75.2,37.2))
borders("s-borders-colombia","Colombia","Colombia",L("Venezuela","Brazil","Peru","Ecuador","Panama"),
 dict(c=L("Venezuela","Brazil"),u=L("Ecuador","Peru"),l=L("Panama")),
 "Panama","Colombia is the only South American country that borders Central America.","Colombia has five neighbors.")
borders("s-borders-belgium","Belgium","Belgium",L("France","Netherlands","Germany","Luxembourg"),
 dict(c=L("France","Netherlands","Germany"),l=L("Luxembourg")),
 "Luxembourg","Luxembourg is the world's only grand duchy.","Belgium has four neighbors.",fail=("Luxembourg","France"))

# ======================= SEAS, RIVERS & MOUNTAINS =======================
card("s-caribbean-sea","Seas, rivers & mountains","Name a country on the Caribbean Sea","Drop a pin in any country on","The Caribbean Sea",
 L("Mexico","Belize","Guatemala","Honduras","Nicaragua","Costa Rica","Panama","Colombia","Venezuela","Cuba","Jamaica","Haiti","Dominican Rep.","Trinidad and Tobago","Grenada","St. Vin. and Gren.","Saint Lucia","Dominica","Antigua and Barb.","St. Kitts and Nevis","United States of America","United Kingdom","France","Netherlands"),
 dict(c=L("Jamaica","Cuba","Mexico"),u=L("Dominican Rep.","Haiti","Colombia","Venezuela","Costa Rica","Panama"),r=L("Honduras","Nicaragua","Belize","Trinidad and Tobago"),l=L("Guatemala")),
 "Guatemala","Guatemala has coasts on both the Pacific and the Caribbean.","The Caribbean touches over 20 countries and territories.",fail=("Guatemala","Mexico"),
 note="The US, UK, France and the Netherlands count through their Caribbean islands. The Bahamas and Barbados sit in the Atlantic, so they don't count.")
card("s-north-sea","Seas, rivers & mountains","Name a country on the North Sea","Drop a pin in any country on","The North Sea",
 L("United Kingdom","Norway","Denmark","Germany","Netherlands","Belgium","France"),
 dict(c=L("United Kingdom","Norway","Netherlands"),u=L("Denmark","Germany"),e=L("France"),l=L("Belgium")),
 "Belgium","Belgium's whole coast is only about 40 miles long.","Seven countries touch the North Sea.",fail=("Belgium","Netherlands"))
card("s-pacific-ocean","Seas, rivers & mountains","Name a country on the Pacific Ocean","Drop a pin in any country on","The Pacific Ocean",
 L("United States of America","Canada","Mexico","Guatemala","El Salvador","Honduras","Nicaragua","Costa Rica","Panama","Colombia","Ecuador","Peru","Chile","Russia","Japan","China","Taiwan","South Korea","North Korea","Philippines","Vietnam","Cambodia","Thailand","Malaysia","Singapore","Brunei","Indonesia","Timor-Leste","Papua New Guinea","Australia","New Zealand","Fiji","Samoa","Tonga","Vanuatu","Solomon Is.","Kiribati","Marshall Is.","Micronesia","Palau","Nauru"),
 dict(c=L("United States of America","Japan","Australia","Chile"),u=L("Mexico","Peru","Canada","China","New Zealand","Philippines"),r=L("Colombia","Ecuador","Russia","South Korea","Indonesia","Vietnam"),l=L("Honduras")),
 "Honduras","Honduras touches the Pacific only through the small Gulf of Fonseca.","The Pacific is bigger than all of Earth's land put together.",
 note="Seas that are part of the Pacific count (South China Sea, Sea of Japan, Gulf of Thailand).")
card("s-mekong","Seas, rivers & mountains","Name a country on the Mekong River","Drop a pin in any country on","The Mekong River",
 L("China","Myanmar","Laos","Thailand","Cambodia","Vietnam"),
 dict(c=L("Vietnam","Thailand"),u=L("Cambodia","China","Laos"),l=L("Myanmar")),
 "Myanmar","The Mekong forms part of Myanmar's eastern border.","The Mekong flows through six countries.",fail=("Myanmar","Thailand"))
card("s-himalayas","Seas, rivers & mountains","Name a country in the Himalayas","Drop a pin in any country in","The Himalayas",
 L("Nepal","India","China","Bhutan","Pakistan"),
 dict(c=L("Nepal","India","China"),u=L("Bhutan"),l=L("Pakistan")),
 "Pakistan","The Himalayas end in the west at Nanga Parbat, in Pakistan.","The Himalayas cross five countries.",fail=("Pakistan","India"))
card("s-adriatic-sea","Seas, rivers & mountains","Name a country on the Adriatic Sea","Drop a pin in any country on","The Adriatic Sea",
 L("Italy","Slovenia","Croatia","Bosnia and Herz.","Montenegro","Albania"),
 dict(c=L("Italy","Croatia"),u=L("Albania","Montenegro"),r=L("Slovenia"),l=L("Bosnia and Herz.")),
 "Bosnia and Herz.","Bosnia and Herzegovina's whole coast is under 15 miles long.","Six countries touch the Adriatic.",fail=("Bosnia and Herz.","Croatia"))
card("s-sahara","Seas, rivers & mountains","Name a country in the Sahara","Drop a pin in any country with","Part of the Sahara",
 L("Algeria","Chad","Egypt","Libya","Mali","Mauritania","Morocco","Niger","Sudan","Tunisia"),
 dict(c=L("Egypt","Morocco","Algeria","Libya"),u=L("Sudan","Tunisia"),r=L("Mali","Niger","Chad"),l=L("Mauritania")),
 "Mauritania","Mauritania's Eye of the Sahara can be seen from space.","The Sahara covers parts of ten countries.",fail=("Mauritania","Algeria"),
 note="W. Sahara counts as Morocco, as in the Daily.")

# ======================= LANGUAGES, MONEY & FLAGS =======================
card("s-german-official","Languages, money & flags","Name a country where German is official","Drop a pin in any country where","German is an official language",
 L("Germany","Austria","Switzerland","Liechtenstein","Luxembourg","Belgium"),
 dict(c=L("Germany","Austria","Switzerland"),r=L("Luxembourg"),e=L("Belgium"),l=L("Liechtenstein")),
 "Liechtenstein","Liechtenstein is one of only two doubly landlocked countries.","German is official in six countries.",fail=("Liechtenstein","Switzerland"))
card("s-dutch-official","Languages, money & flags","Name a country where Dutch is official","Drop a pin in any country where","Dutch is an official language",
 L("Netherlands","Belgium","Suriname"),
 dict(c=L("Netherlands","Belgium"),l=L("Suriname")),
 "Suriname","Suriname is the only country in South America where Dutch is official.","Dutch is official in three countries.",
 note="Aruba, Curaçao and Sint Maarten count as the Netherlands.")
card("s-italian-official","Languages, money & flags","Name a country where Italian is official","Drop a pin in any country where","Italian is an official language",
 L("Italy","Switzerland","San Marino","Vatican"),
 dict(c=L("Italy","Switzerland"),e=L("Vatican"),l=L("San Marino")),
 "San Marino","San Marino is the world's oldest republic.","Italian is official in four countries.",fail=("San Marino","Italy"))
card("s-swahili-official","Languages, money & flags","Name a country where Swahili is official","Drop a pin in any country where","Swahili is an official language",
 L("Kenya","Tanzania","Uganda","Rwanda"),
 dict(c=L("Kenya","Tanzania"),e=L("Rwanda"),l=L("Uganda")),
 "Uganda","Uganda added Swahili as an official language in 2005.","Swahili is official in four countries.",fail=("Uganda","Kenya"))
card("s-uses-peso","Languages, money & flags","Name a country that uses the peso","Drop a pin in any country whose money is","The peso",
 L("Mexico","Argentina","Chile","Colombia","Cuba","Dominican Rep.","Philippines","Uruguay"),
 dict(c=L("Mexico","Argentina","Colombia"),u=L("Chile","Cuba"),r=L("Uruguay","Dominican Rep."),l=L("Philippines")),
 "Philippines","The Philippines still uses the peso, from its Spanish past.","Eight countries call their money the peso.")
card("s-uses-pound","Languages, money & flags","Name a country that uses the pound","Drop a pin in any country whose money is","The pound",
 L("United Kingdom","Egypt","Lebanon","Syria","Sudan","S. Sudan"),
 dict(c=L("United Kingdom","Egypt"),r=L("Lebanon","Syria"),e=L("Sudan"),l=L("S. Sudan")),
 "S. Sudan","South Sudan is the world's newest country, independent since 2011.","Six countries call their money the pound.",
 note="British territories with their own pound (Gibraltar, the Falklands) count as the UK.")
card("s-uses-rupee","Languages, money & flags","Name a country that uses the rupee","Drop a pin in any country whose money is","The rupee",
 L("India","Pakistan","Nepal","Sri Lanka","Mauritius","Seychelles"),
 dict(c=L("India","Pakistan"),u=L("Nepal","Sri Lanka"),e=L("Seychelles"),l=L("Mauritius")),
 "Mauritius","Mauritius was the only home of the dodo.","Six countries call their money the rupee.",
 note="Indonesia's rupiah and the Maldives' rufiyaa are different currencies.")
card("s-union-jack-flag","Languages, money & flags","Name a country whose flag has the Union Jack","Drop a pin in any country with","The Union Jack on its flag",
 L("United Kingdom","Australia","New Zealand","Fiji"),
 dict(c=L("United Kingdom","Australia","New Zealand"),l=L("Fiji")),
 "Fiji","Fiji is one of the few countries that still has the Union Jack on its flag.","Only a handful of flags still carry it.",
 note="Tuvalu is a right answer but has no shape on the map.")

# ======================= ANIMALS & ANCIENT PLACES =======================
card("s-wild-tigers","Animals & ancient places","Name a country with wild tigers","Drop a pin in any country with","Wild tigers",
 L("India","Bangladesh","Nepal","Bhutan","Russia","China","Indonesia","Malaysia","Thailand","Myanmar"),
 dict(c=L("India","China"),u=L("Indonesia","Thailand","Bangladesh"),r=L("Nepal","Malaysia"),e=L("Bhutan","Myanmar"),l=L("Russia")),
 "Russia","Russia's Siberian tigers are among the biggest cats on Earth.","Wild tigers live in about ten countries.",fail=("Russia","China"))
card("s-wild-lions","Animals & ancient places","Name a country with wild lions","Drop a pin in any country with","Wild lions",
 L("India","Angola","Benin","Botswana","Burkina Faso","Cameroon","Central African Rep.","Chad","Dem. Rep. Congo","eSwatini","Ethiopia","Kenya","Malawi","Mozambique","Namibia","Niger","Nigeria","Rwanda","Senegal","South Africa","S. Sudan","Tanzania","Uganda","Zambia","Zimbabwe"),
 dict(c=L("Kenya","South Africa","Tanzania"),u=L("Botswana","Zimbabwe","Namibia","Zambia","Uganda"),r=L("Ethiopia","Mozambique","Angola","Rwanda","Malawi"),l=L("India")),
 "India","India's Gir Forest is the only place outside Africa with wild lions.","Wild lions live in about 25 countries.",
 note="African range from Panthera (24 countries); best-effort at the margins.")
card("s-polar-bears","Animals & ancient places","Name a country with wild polar bears","Drop a pin in any country with","Wild polar bears",
 L("United States of America","Canada","Russia","Norway","Denmark","Greenland"),
 dict(c=L("Canada","Russia","United States of America"),u=L("Greenland","Denmark"),l=L("Norway")),
 "Norway","Norway's Svalbard islands have more polar bears than people.","Polar bears live in five countries.",path=(16.5,78.5),
 note="Greenland counts on its own and as Denmark. The pin lands on Svalbard.")
card("s-ancient-pyramids","Animals & ancient places","Name a country with ancient pyramids","Drop a pin in any country with","Ancient pyramids",
 L("Egypt","Sudan","Mexico","Guatemala","Belize","Honduras","El Salvador","Peru"),
 dict(c=L("Egypt","Mexico"),u=L("Guatemala"),r=L("Peru","Belize"),e=L("Honduras","El Salvador"),l=L("Sudan")),
 "Sudan","Sudan has more ancient pyramids than Egypt.","Ancient pyramids stand in Africa and the Americas.",fail=("Sudan","Egypt"))
card("s-wild-hippos","Animals & ancient places","Name a country with wild hippos","Drop a pin in any country with","Wild hippos",
 L("Colombia","Angola","Benin","Botswana","Burkina Faso","Burundi","Cameroon","Central African Rep.","Chad","Congo","Côte d'Ivoire","Dem. Rep. Congo","Ethiopia","Gabon","Gambia","Ghana","Guinea","Guinea-Bissau","Kenya","Malawi","Mali","Mozambique","Namibia","Niger","Nigeria","Rwanda","Senegal","Sierra Leone","Somalia","South Africa","S. Sudan","Sudan","eSwatini","Tanzania","Togo","Uganda","Zambia","Zimbabwe"),
 dict(c=L("Kenya","Tanzania","South Africa"),u=L("Botswana","Zambia","Uganda","Zimbabwe"),r=L("Mozambique","Namibia","Malawi","Ethiopia"),l=L("Colombia")),
 "Colombia","Colombia's wild hippos come from Pablo Escobar's private zoo.","Wild hippos live in about 30 African countries, and one more.",
 note="African range best-effort; Colombia's feral herd is the twist.")

# ======================= HISTORY, GROUPS & EVENTS =======================
card("s-eurovision-winners","History, groups & events","Name a country that has won Eurovision","Drop a pin in any country that","Has won Eurovision",
 L("Sweden","Ireland","Luxembourg","United Kingdom","France","Netherlands","Israel","Norway","Italy","Ukraine","Denmark","Spain","Switzerland","Germany","Austria","Belgium","Monaco","Estonia","Latvia","Turkey","Greece","Finland","Serbia","Russia","Azerbaijan","Portugal","Bulgaria"),
 dict(c=L("Sweden","Italy","Ukraine"),u=L("United Kingdom","Ireland","Switzerland","Austria","Netherlands","Finland","Norway","Israel","France","Bulgaria"),r=L("Germany","Denmark","Portugal","Greece","Russia","Serbia","Spain","Estonia","Turkey"),l=L("Latvia")),
 "Latvia","Latvia won Eurovision in 2002.","27 countries have won, through Bulgaria in 2026.",note="Yugoslavia's 1989 win isn't a country today.")
card("s-g20","History, groups & events","Name a country in the G20","Drop a pin in any country in","The G20",
 L("Argentina","Australia","Brazil","Canada","China","France","Germany","India","Indonesia","Italy","Japan","Mexico","Russia","Saudi Arabia","South Africa","South Korea","Turkey","United Kingdom","United States of America"),
 dict(c=L("United States of America","China","Japan","Germany"),u=L("United Kingdom","France","India","Canada","Italy","Brazil","Russia","Australia"),r=L("Mexico","South Korea","Saudi Arabia","South Africa","Turkey","Argentina"),l=L("Indonesia")),
 "Indonesia","Indonesia is the world's largest island country.","The G20 has 19 countries, plus the EU and the African Union.")
card("s-soviet-union","History, groups & events","Name a country that was in the Soviet Union","Drop a pin in any country that","Was part of the Soviet Union",
 L("Russia","Ukraine","Belarus","Kazakhstan","Uzbekistan","Turkmenistan","Kyrgyzstan","Tajikistan","Georgia","Armenia","Azerbaijan","Moldova","Estonia","Latvia","Lithuania"),
 dict(c=L("Russia","Ukraine"),u=L("Belarus","Kazakhstan","Georgia"),r=L("Lithuania","Latvia","Estonia","Armenia","Azerbaijan","Uzbekistan"),l=L("Moldova")),
 "Moldova","Moldova holds the record for the world's largest wine collection.","Fifteen countries came out of the Soviet Union.",fail=("Moldova","Ukraine"))
COMMON = L("Botswana","Cameroon","Gabon","Gambia","Ghana","Kenya","eSwatini","Lesotho","Malawi","Mauritius","Mozambique","Namibia","Nigeria","Rwanda","Seychelles","Sierra Leone","South Africa","Togo","Uganda","Tanzania","Zambia",
 "Bangladesh","Brunei","India","Malaysia","Maldives","Pakistan","Singapore","Sri Lanka",
 "Antigua and Barb.","Bahamas","Barbados","Belize","Canada","Dominica","Grenada","Guyana","Jamaica","St. Kitts and Nevis","Saint Lucia","St. Vin. and Gren.","Trinidad and Tobago",
 "Cyprus","Malta","United Kingdom","Australia","Fiji","Kiribati","Nauru","New Zealand","Papua New Guinea","Samoa","Solomon Is.","Tonga","Vanuatu")
card("s-commonwealth","History, groups & events","Name a country in the Commonwealth","Drop a pin in any country in","The Commonwealth",COMMON,
 dict(c=L("United Kingdom","Canada","Australia","India"),u=L("New Zealand","South Africa","Nigeria","Jamaica","Kenya","Pakistan"),r=L("Ghana","Bangladesh","Sri Lanka","Malaysia","Singapore","Uganda","Tanzania","Cyprus","Malta","Fiji","Bahamas","Barbados","Trinidad and Tobago"),l=L("Rwanda","Mozambique","Gabon","Togo")),
 "Rwanda","Rwanda joined the Commonwealth in 2009 without ever being a British colony.","The Commonwealth has 56 countries.",
 note="Tuvalu is a member but has no shape on the map.")
card("s-won-the-euros","History, groups & events","Name a country that has won the Euros","Drop a pin in any country that","Has won the men's Euros",
 L("Spain","Germany","Italy","France","Portugal","Netherlands","Denmark","Greece","Czechia","Russia"),
 dict(c=L("Spain","Italy","Germany","France"),u=L("Portugal"),r=L("Netherlands"),e=L("Denmark","Czechia","Russia"),l=L("Greece")),
 "Greece","Greece won Euro 2004 as huge underdogs.","Ten countries have won the men's Euros.",
 note="Czechoslovakia's 1976 win counts for Czechia, and the USSR's 1960 win for Russia (UEFA's successors).")
card("s-yugoslavia","History, groups & events","Name a country that was in Yugoslavia","Drop a pin in any country that","Was part of Yugoslavia",
 L("Slovenia","Croatia","Bosnia and Herz.","Serbia","Montenegro","Macedonia","Kosovo"),
 dict(c=L("Croatia","Serbia"),u=L("Bosnia and Herz.","Slovenia"),r=L("Montenegro"),e=L("Kosovo"),l=L("Macedonia")),
 "Macedonia","North Macedonia changed its name in 2019.","Seven countries came out of Yugoslavia.",fail=("Macedonia","Serbia"))
card("s-capital-same-name","History, groups & events","Name a country whose capital has the same name","Drop a pin in any country whose capital","Has the same name as the country",
 L("Mexico","Singapore","Panama","Guatemala","Kuwait","Luxembourg","Monaco","San Marino","Vatican","Andorra","São Tomé and Principe","Djibouti"),
 dict(c=L("Mexico","Singapore"),u=L("Panama","Guatemala","Kuwait"),r=L("Luxembourg","Monaco"),e=L("San Marino","Vatican","Andorra","São Tomé and Principe"),l=L("Djibouti")),
 "Djibouti","Djibouti sits where the Red Sea meets the Gulf of Aden.","Like Mexico City in Mexico.",note="Andorra la Vella and São Tomé count.")
card("s-one-neighbor","History, groups & events","Name a country with just one neighbor","Drop a pin in any country that borders","Only one other country",
 L("Portugal","Ireland","South Korea","Denmark","Haiti","Dominican Rep.","Qatar","Monaco","Vatican","San Marino","Lesotho","Brunei","Papua New Guinea","Gambia","Timor-Leste"),
 dict(c=L("Portugal","Ireland","South Korea"),u=L("Denmark","Haiti","Dominican Rep."),r=L("Qatar","Monaco","Vatican","San Marino"),e=L("Lesotho","Brunei","Papua New Guinea","Timor-Leste"),l=L("Gambia")),
 "Gambia","The Gambia is the smallest country on mainland Africa.","Land borders only.",
 note="Canada now has two land neighbors (the US and Denmark, on Hans Island), and the UK touches Spain at Gibraltar.")
card("s-shares-an-island","History, groups & events","Name a country that shares an island","Drop a pin in any country that","Shares an island with another country",
 L("Haiti","Dominican Rep.","Ireland","United Kingdom","Indonesia","Papua New Guinea","Timor-Leste","Malaysia","Brunei","Netherlands","France","Chile","Argentina","Cyprus","Canada","Denmark"),
 dict(c=L("Haiti","Dominican Rep.","Ireland","United Kingdom"),u=L("Indonesia","Papua New Guinea"),r=L("Timor-Leste","Malaysia","Brunei"),e=L("Netherlands","France","Cyprus","Chile","Canada","Denmark"),l=L("Argentina")),
 "Argentina","Argentina shares Tierra del Fuego, the island at the tip of South America.","Some islands have a border running through them.",path=(-67.8,-54.2),
 note="Cyprus with the UK's bases; Canada and Denmark on Hans Island; the Netherlands and France on Saint Martin.")

json.dump(CARDS, open(sys.argv[1], "w"), indent=1, ensure_ascii=False)
print(len(CARDS), "cards")
