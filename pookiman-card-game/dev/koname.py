"""Korean names for Pokémon cards, following the official Korean card naming
(checked against the official Korean card list)."""
import csv, re

OWNERS = [("Team Rocket's ", '로켓단의 '), ("Lillie's ", '릴리에의 '), ("N's ", 'N의 '), ("Ethan's ", '심향의 '),
          ("Misty's ", '이슬의 '), ("Brock's ", '웅의 '), ("Cynthia's ", '난천의 '), ("Arven's ", '페퍼의 '),
          ("Hop's ", '호브의 '), ("Marnie's ", '마리의 '), ("Steven's ", '성호의 '), ("Iono's ", '모야모의 '),
          ("Erika's ", '민화의 '), ("Larry's ", '청목의 ')]
REGION = [("Alolan ", '알로라 '), ("Galarian ", '가라르 '), ("Hisuian ", '히스이 '), ("Paldean ", '팔데아 ')]
# whole-name forms: english base name -> korean (without owner / ex)
FORMS = {
    'Teal Mask Ogerpon': '오거폰 벽록의 가면', 'Wellspring Mask Ogerpon': '오거폰 우물의 가면',
    'Hearthflame Mask Ogerpon': '오거폰 화덕의 가면', 'Cornerstone Mask Ogerpon': '오거폰 주춧돌의 가면',
    'Bloodmoon Ursaluna': '다투곰 붉은 달',
    'Heat Rotom': '히트로토무', 'Wash Rotom': '워시로토무', 'Frost Rotom': '프로스트로토무',
    'Fan Rotom': '스핀로토무', 'Mow Rotom': '커트로토무',
    'Sunny Form Castform': '캐스퐁 태양의 모습', 'Rainy Form Castform': '캐스퐁 빗방울의 모습',
    'Snowy Form Castform': '캐스퐁 설운의 모습', 'Castform Sunny Form': '캐스퐁 태양의 모습',
    'Castform Rainy Form': '캐스퐁 빗방울의 모습', 'Castform Snowy Form': '캐스퐁 설운의 모습',
    'Origin Forme Dialga': '오리진디아루가', 'Origin Forme Palkia': '오리진펄기아',
    'Paldean Tauros': '팔데아 켄타로스', 'Black Kyurem': '블랙큐레무', 'White Kyurem': '화이트큐레무',
}

def load_species(path):
    ko, en = {}, {}
    for row in csv.reader(open(path, encoding='utf-8')):
        if row[0] == 'pokemon_species_id': continue
        sid, lang, name = int(row[0]), row[1], row[2]
        if lang == '3': ko[sid] = name
        if lang == '9': en[sid] = name
    e2k = {en[s]: ko[s] for s in en if s in ko}
    # card spellings that differ from the games' english species names
    for a, b in [('Nidoran ♀', 'Nidoran♀'), ('Nidoran ♂', 'Nidoran♂'), ('Flabébé', 'Flabébé'),
                 ('Mr. Mime', 'Mr. Mime'), ("Farfetch'd", "Farfetch’d"), ("Sirfetch'd", "Sirfetch’d"),
                 ('Type: Null', 'Type: Null'), ('Porygon-Z', 'Porygon-Z')]:
        if b in e2k: e2k[a] = e2k[b]
    return e2k

def ko_pokemon(name, e2k):
    s = name.strip(); suf = ''
    if s.endswith(' ex'): s, suf = s[:-3], ' ex'
    pre = ''
    changed = True
    while changed:
        changed = False
        for a, b in OWNERS:
            if s.startswith(a): pre += b; s = s[len(a):]; changed = True
    mega = s.startswith('Mega ')
    if mega: s = s[5:]
    xy = ''
    m = re.match(r'^(.*) ([XY])$', s)
    if m and m.group(1) in e2k: s, xy = m.group(1), m.group(2)
    reg = ''
    for a, b in REGION:
        if s.startswith(a) and s not in FORMS: reg, s = b, s[len(a):]
    if s in FORMS: base = FORMS[s]
    elif s in e2k: base = e2k[s]
    else: return ''
    if mega: base = '메가' + base
    return pre + reg + base + xy + suf
