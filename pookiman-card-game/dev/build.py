import json, glob, csv, re, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from koname import ko_pokemon, load_species
E2K = load_species('species_names.csv')

D = 'ptcgdata'
sets = json.load(open(f'{D}/sets/en.json'))
set_by_id = {s['id']: s for s in sets}
code_to_sets = {}
for s in sets:
    c = s.get('ptcgoCode')
    if c: code_to_sets.setdefault(c, []).append(s['id'])
code_to_sets.setdefault('MEE', []).append('sve')
code_to_sets.setdefault('SVE', []).append('sve')

allcards = {}
for f in glob.glob(f'{D}/cards/en/*.json'):
    for c in json.load(open(f)):
        allcards[c['id']] = c
# cards missing from pokemon-tcg-data (promos etc.), converted from TCGdex
_TRD0 = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tr') if os.path.isdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tr')) else '/home/claude/tr'
_byname = {}
for c in allcards.values():
    if c['supertype'] == 'Pokémon': _byname.setdefault(c['name'], []).append(c)
for c in json.load(open(f'{_TRD0}/extra_cards.json', encoding='utf-8')):
    if c['id'] in allcards: continue
    if c['supertype'] == 'Pokémon':
        sig = [a['name'] for a in c.get('attacks', [])]
        for t in _byname.get(c['name'], []):
            if [a['name'] for a in t.get('attacks', [])] == sig:
                c['subtypes'] = t.get('subtypes', c['subtypes'])
                if t.get('rules'): c['rules'] = t['rules']
                break
        # TCGdex 프로모는 약점/저항력이 비어 있는 경우가 있음 → 같은 이름(없으면 같은 종) 카드에서 가져옴
        if not c.get('weaknesses') or not c.get('resistances'):
            base = re.sub(r"^(.*'s |Mega )", '', c['name']).replace(' ex', '')
            src = _byname.get(c['name'], []) + [t for n, l in _byname.items() if re.sub(r"^(.*'s |Mega )", '', n).replace(' ex', '') == base for t in l if t.get('types') == c.get('types')]
            for t in src:
                if not c.get('weaknesses') and t.get('weaknesses'): c['weaknesses'] = t['weaknesses']; break
            for t in _byname.get(c['name'], []):
                if not c.get('resistances') and t.get('resistances'): c['resistances'] = t['resistances']; break
    allcards[c['id']] = c

# Korean species names
ko, en = {}, {}
for row in csv.reader(open('species_names.csv', encoding='utf-8')):
    if row[0] == 'pokemon_species_id': continue
    sid, lang, name = int(row[0]), row[1], row[2]
    if lang == '3': ko[sid] = name
    if lang == '9': en[sid] = name

PREFIX = [("Team Rocket's ", '로켓단의 '), ("Lillie's ", '릴리에의 '), ("N's ", 'N의 '), ("Ethan's ", '히비키의 '),
          ("Misty's ", '이슬의 '), ("Brock's ", '웅의 '), ("Cynthia's ", '난천의 '), ("Arven's ", '페퍼의 '),
          ("Hop's ", '호프의 '), ("Marnie's ", '마리의 '), ("Steven's ", '성호의 '), ("Iono's ", '모야모의 '),
          ("Erika's ", '민화의 '), ("Larry's ", '시퍼의 '), ("Alolan ", '알로라 '), ("Galarian ", '가라르 '),
          ("Hisuian ", '히스이 '), ("Paldean ", '팔데아 '), ("Teal Mask ", '벽록의가면 '), ("Wellspring Mask ", '우물의가면 '),
          ("Hearthflame Mask ", '화덕의가면 '), ("Cornerstone Mask ", '주춧돌의가면 ')]

TR = {"Ultra Ball": '하이퍼볼', "Nest Ball": '네스트볼', "Rare Candy": '이상한사탕', "Switch": '포켓몬 교체',
      "Boss's Orders": '보스의 지령', "Professor's Research": '박사의 연구', "Iono": '모야모',
      "Night Stretcher": '밤의 들것', "Energy Retrieval": '에너지 회수', "Pokégear 3.0": '포켓기어 3.0'}
EN_KO = {'Grass': '풀', 'Fire': '불꽃', 'Water': '물', 'Lightning': '번개', 'Psychic': '초', 'Fighting': '격투',
         'Darkness': '악', 'Metal': '강철', 'Dragon': '드래곤', 'Colorless': '무색'}

def ko_name(c):
    n = c['name']
    if c['supertype'] == 'Energy' and 'Basic' in c.get('subtypes', []):
        t = n.replace('Basic ', '').replace(' Energy', '')
        return f'기본 {EN_KO.get(t, t)} 에너지'
    if c['supertype'] != 'Pokémon':
        return TR.get(n, '')
    k2 = ko_pokemon(c['name'], E2K)
    if k2: return k2
    nums = c.get('nationalPokedexNumbers') or []
    if not nums: return ''
    sid = nums[0]
    k, e = ko.get(sid), en.get(sid)
    if not k or not e: return ''
    out = n
    mega = False
    if out.startswith('Mega '):
        mega = True; out = out[5:]
    pre = ''
    changed = True
    while changed:
        changed = False
        for a, b in PREFIX:
            if out.startswith(a):
                pre += b; out = out[len(a):]; changed = True
    if out.startswith(e):
        out = k + out[len(e):]
    elif e in out:
        out = out.replace(e, k)
    else:
        return ''
    if mega: out = '메가' + out
    return (pre + out).strip()

TC = {'Grass': 'G', 'Fire': 'R', 'Water': 'W', 'Lightning': 'L', 'Psychic': 'P', 'Fighting': 'F', 'Darkness': 'D',
      'Metal': 'M', 'Dragon': 'N', 'Colorless': 'C', 'Fairy': 'Y', 'Free': ''}

def img_path(c):
    if c.get('_src') == 'tcgdex': return 's' + c['id']
    sm = c.get('images', {}).get('small', '')
    m = re.match(r'https://images\.pokemontcg\.io/(.+)\.png$', sm)
    if m: return 'p' + m.group(1)
    m = re.match(r'https://images\.scrydex\.com/pokemon/(.+)/small$', sm)
    return ('s' + m.group(1)) if m else ''

RA = {'Common': 'C', 'Uncommon': 'U', 'Rare': 'R', 'Rare Holo': 'R', 'Double Rare': 'RR', 'Illustration Rare': 'AR',
      'Ultra Rare': 'SR', 'Special Illustration Rare': 'SAR', 'Hyper Rare': 'UR', 'ACE SPEC Rare': 'ACE', 'Promo': 'PR',
      'Pikachu Rare': 'PCR', 'Mega Hyper Rare': 'MUR', 'MEGA_ATTACK_RARE': 'MA', 'Black White Rare': 'BWR', 'Futuristic Rare': 'FR',
      'Shiny Rare': 'S', 'Shiny Ultra Rare': 'SSR'}

def compact(c, legal=True):
    r = {'i': c['id'], 'n': c['name'], 'k': ko_name(c), 's': c['supertype'][0], 'u': c.get('subtypes', []),
         'm': c.get('regulationMark') or '', 'e': c['id'].split('-')[0], 'no': c.get('number', ''),
         'g': img_path(c)}
    if not legal: r['x'] = 1
    ra = RA.get(c.get('rarity') or ('Promo' if c['id'].split('-')[0] in ('svp', 'mep') else ''), '')
    if ra: r['ra'] = ra
    if c.get('_img'): r['g2'] = 't' + c['_img']
    if c['supertype'] == 'Pokémon':
        r['hp'] = int(c.get('hp') or 0)
        r['t'] = ''.join(TC.get(t, '') for t in c.get('types', []))
        if c.get('evolvesFrom'): r['f'] = c['evolvesFrom']
        if c.get('abilities'): r['ab'] = [[a.get('name', ''), a.get('text', ''), BN.get(a.get('name', ''), ''), TXI.get(a.get('text', ''), -1)] for a in c['abilities']]
        r['at'] = [[a.get('name', ''), ''.join(TC.get(x, '') for x in a.get('cost', [])), a.get('damage', ''), a.get('text', ''), AN.get(a.get('name', ''), ''), TXI.get(a.get('text', ''), -1)] for a in c.get('attacks', [])]
        if not r['k'] and c['name'] in PN: r['k'] = PN[c['name']]
        if c['name'] in OLDK and OLDK[c['name']] and OLDK[c['name']].replace(' ', '') != r['k'].replace(' ', ''): r['a'] = OLDK[c['name']]
        if c.get('weaknesses'): r['w'] = [TC.get(c['weaknesses'][0]['type'], ''), c['weaknesses'][0]['value']]
        if c.get('resistances'): r['r'] = [TC.get(c['resistances'][0]['type'], ''), '-30']  # H·I·J 시대 저항력은 모두 -30 (원본 데이터 오류 보정)
        r['rc'] = c.get('convertedRetreatCost', 0) or 0
        if c.get('rules'): r['ru'] = c['rules']
    else:
        if c.get('rules'):
            r['ru'] = c['rules']; r['ri'] = [TXI.get(x, -1) for x in c['rules']]
        if c['name'] in TN: r['k'] = TN[c['name']]
        if c['name'] in OFF:
            if r['k'] and r['k'].replace(' ', '') != OFF[c['name']].replace(' ', ''): r['a'] = r['k']
            r['k'] = OFF[c['name']]
        if c['supertype'] == 'Energy' and 'Basic' in c.get('subtypes', []):
            t = c['name'].replace('Basic ', '').replace(' Energy', '')
            r['t'] = TC.get(t, 'C')
    return r

# ---- translations ----
TRD = '/home/claude/tr'
texts = json.load(open(f'{TRD}/texts.json'))
TXI = {o['t']: o['id'] for o in texts}
TX = [None] * len(texts)
import glob as _g
for f in sorted(_g.glob(f'{TRD}/o[0-9]*.txt')):
    for l in open(f, encoding='utf-8'):
        if l.strip():
            i, kot, fx = l.rstrip('\n').split('|', 2)
            TX[int(i)] = [kot, fx.strip()]
assert all(TX), 'missing tx'
def namemap(src, dst):
    a = [l.rstrip('\n').split('|', 1) for l in open(f'{TRD}/{src}', encoding='utf-8') if l.strip()]
    b = {}
    for f in (dst if isinstance(dst, list) else [dst]):
        for l in open(f'{TRD}/{f}', encoding='utf-8'):
            if l.strip():
                i, k = l.rstrip('\n').split('|', 1); b[int(i)] = k
    return {n: b[int(i)] for i, n in a}
TN = namemap('names_trainer.txt', 'on_trainer.txt')
BN = namemap('names_ability.txt', 'on_ability.txt')
AN = {}
for k in range(5): AN.update(namemap(f'names_attack{k}.txt', [f'on_attack{j}.txt' for j in range(5)]))
PN = namemap('names_pokemon.txt', '/tmp/pkn.txt'.replace(TRD + '/', '') if False else 'pkn.txt')
GEN = json.load(open(f'{TRD}/generic.json'))
OFF = dict(l.rstrip('\n').split('|', 1) for l in open(f'{TRD}/official_trainer.txt', encoding='utf-8') if l.strip())
OLDK = {}
_ok = f'{TRD}/old_pokemon_ko.json'
if os.path.exists(_ok): OLDK = json.load(open(_ok, encoding='utf-8'))

pool = {}
order = [s['id'] for s in sets]
for cid, c in allcards.items():
    if c.get('regulationMark') in ('H', 'I', 'J'):
        pool[cid] = compact(c)
# basic energy: one of each type from sve
seen = set()
for cid in sorted([k for k in allcards if k.startswith('sve-')], key=lambda x: int(x.split('-')[1])):
    c = allcards[cid]
    if c['supertype'] == 'Energy' and 'Basic' in c['subtypes'] and c['name'] not in seen:
        seen.add(c['name']); pool[cid] = compact(c)

# resolve deck lists
def find(name, code, num):
    for sid in code_to_sets.get(code, []):
        cid = f'{sid}-{num}'
        if cid in allcards:
            return cid
    return None

basic_e = {v['n']: k for k, v in pool.items() if v['s'] == 'E' and 'Basic' in v['u']}
decks, cur, problems = [], None, []
for line in open('metadecks.txt', encoding='utf-8'):
    line = line.strip()
    if not line: continue
    if line.startswith('###'):
        title, sub = line[3:].strip().split('|', 1)
        cur = {'title': title, 'sub': sub, 'cards': []}; decks.append(cur); continue
    m = re.match(r'(\d+) (.+) \((\S+) (\S+)\)$', line)
    q, name, code, num = int(m.group(1)), m.group(2), m.group(3), m.group(4)
    cid = None
    if name.endswith(' Energy') and ('Basic ' + name) in basic_e and code in ('MEE', 'SVE'):
        cid = basic_e['Basic ' + name]
    else:
        cid = find(name, code, num)
    if cid and cid not in pool:
        # older printing legal through same-name reprint rule: look for legal printing of same name
        alt = [k for k, v in pool.items() if v['n'] == allcards[cid]['name']]
        if alt: cid = alt[0]
        else: pool[cid] = compact(allcards[cid], legal=False)
    if not cid or allcards.get(cid, {}).get('name', name).replace('é', 'e') != name.replace('é', 'e') and cid not in basic_e.values():
        problems.append((cur['title'], line, cid, allcards.get(cid, {}).get('name')))
    cur['cards'].append([cid, q])

for d in decks:
    if d['title'].startswith('@'):
        parts = []
        for n in d['title'][1:].split('+'):
            cand = [v for v in pool.values() if v['n'] == n and v['k']]
            parts.append(cand[0]['k'] if cand else n)
        d['title'] = ' · '.join(parts)
    d['total'] = sum(q for _, q in d['cards'])

print('problems', problems)
print([(d['title'], d['total']) for d in decks])
# sort pool by set order then number
def key(v):
    try: n = int(re.sub(r'\D', '', v['no']) or 0)
    except: n = 0
    return (order.index(v['e']) if v['e'] in order else 999, n)
arr = sorted(pool.values(), key=key)
# ---- 같은 카드의 다른 등급(일러스트) 묶기: 게임 데이터는 하나로 통일 ----
PROMO = ('svp', 'mep')
def fsig(v):
    if v['s'] != 'P': return json.dumps([v['n'], v['s']])
    return json.dumps([v['n'], v['hp'], [[a[0], a[1], a[2]] for a in v.get('at', [])], [a[0] for a in v.get('ab', [])]])
GAME = ['t', 'w', 'r', 'rc', 'u', 'f', 'at', 'ab', 'ru', 'ri', 'hp', 'k', 'a']
groups = {}
for v in arr: groups.setdefault(fsig(v), []).append(v)
nfix = 0
for l in groups.values():
    if len(l) == 1: l[0]['gi'] = l[0]['i']; continue
    from collections import Counter
    tup = lambda v: json.dumps([v.get(k) for k in GAME if k not in ('ri', 'k', 'a')], sort_keys=True)
    cnt = Counter(tup(v) for v in l)
    best = max(l, key=lambda v: (cnt[tup(v)], v['e'] not in PROMO, -order.index(v['e']) if v['e'] in order else -999))
    for v in l:
        v['gi'] = best['i']
        if v is best: continue
        if tup(v) != tup(best): nfix += 1
        for k in GAME:
            if k in best: v[k] = json.loads(json.dumps(best[k]))
            elif k in v: del v[k]
print('rarity groups', sum(1 for l in groups.values() if len(l) > 1), 'unified prints', nfix)
from collections import Counter as _C
print('rarity', _C(v.get('ra', '-') for v in arr))
setinfo = {s['id']: [s['name'], s.get('ptcgoCode', ''), s['releaseDate']] for s in sets if any(v['e'] == s['id'] for v in arr)}
nko = sum(1 for v in arr if v['s'] == 'P' and v['k'])
npk = sum(1 for v in arr if v['s'] == 'P')
print('cards', len(arr), 'ko pokemon names', nko, '/', npk)
print('no img', [v['i'] for v in arr if not v['g']][:10])
os.makedirs('../app', exist_ok=True)
js = 'window.CARD_DB=' + json.dumps({'cards': arr, 'sets': setinfo, 'decks': decks, 'tx': TX, 'built': '2026-12-09'}, ensure_ascii=False, separators=(',', ':')) + ';'
open('../app/cards.js', 'w', encoding='utf-8').write(js)
print('bytes', len(js.encode()))
print([ (v['n'],v['k']) for v in arr if v['s']=='P'][::150])
