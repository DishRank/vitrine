"""Fabrique src/data/vege-lyon.json : les plats sans viande des cartes relevées à Lyon.

Entrée : l'export de requete.sql (tableau [nom, adresse, cp, lat, lng, id, site, relevé,
nb plats, type, cuisines, plats]). Aucune donnée inventée : un plat qu'on ne sait pas
lire est écarté, jamais deviné.

  python3 -I scripts/vege/construire.py export.json src/data/vege-lyon.json
"""
import json, re, sys, unicodedata

# Relu à la main le 22/12/2026 : pas un plat, pas sûr d'être sans viande, ou pas un resto.
A_LA_MAIN = re.compile(r"^(savoie, pickles|nos duos de lasagnes|du bon citron|l'unique, l'authentique|nous proposons|wings|demi pita falafel ou|"
    r"noix concassees|lover's|stracciatella \( ?veggie|plat vegetarien . plat contenant|6 california pousse|noodle soup with soya|x-|elles? )|ou shawarma|\bpts$|50% bolognaise")
RESTOS_ECARTES = {'restaurant rockefeller'}
# Fiche en double placée à Lyon 6 alors que le resto est à Genay (contrôlé sur jostel.fr le 29/12/2026).
FICHES_ECARTEES = {'2bc0e172-405b-4d0e-80af-d547d3602108'}
# « Végétarien » tout court : la carte ne dit pas ce qu'on mange. Gardé, mais hors de la liste par défaut.
SANS_NOM = re.compile(r"^((le|la|les|version|option) )?(vege|veggie|vegan|vegane|vegetal|vegetale|vegetariens?|vegetariennes?)( friendly)?$")

def plat_norm(s):
    s = unicodedata.normalize('NFD', s.lower().replace('œ', 'oe').replace('’', "'"))
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn')

CARNE = re.compile(r"\b(pollo|polpo|snow vege|del mare|mare|gamberetti|amatriciana|carbonara|bolognaise?|spek|speck|vongole|noix de saint|mer|"
    r"cent ans|century|pork|pig|hot dog|turbot|sibylle|escalope|caille|pigeon|cochon|andouillettes?|chair|gambas|scampi|rosette|"
    r"cote|lieu noir|lard|lardons?|tarama|anchois|alfredo|rougail|oursin|caviar de|octopus|squid|duck|ham|tuna|salmon|shrimps?|"
    r"poularde|chapon|coquille|noix de st|saint-?jacques|st-?jacques|raie|lapin|cerf|biche|sanglier|bisque|crustace|raviolis? (au |aux )?(boeuf|porc))\b")
SUCRE = re.compile(r"\b(chocolat|vanille|glace|caramel\w*|dessert|cookie|brownie|cake|gateau|tiramisu|patissiere|sable|muffin|pancakes?|gaufres?|crumble|mochi|banane|milkshake|fondant|panna|creme brulee|creme caramel|compote|sirop|the |cafe|latte|smoothie|jus)\b")
JETER = re.compile(r"\b(affines|fondue savoyarde|supplement|suppl|sauce seule|formule enfant|allerg|gluten free|flomage|assiette de fromages?)\b")
VEGE = re.compile(r"\b(vege|vegey?s|veggie?s?|veggi|vegetariens?|vegetariennes?|vegans?|veganes?|vegetal|vegetale|vegetaux|falafels?)\b")
VEGAN = re.compile(r"\b(vegans?|veganes?|100% vegetale?)\b")
SANS_VIANDE = re.compile(r"\b(margherita|marguerite|marghe|(quatre|4|quattro) (fromages|formaggi)|dahl|dal|paneer|aloo|ravioles?|halloumi|parmigiana|shakshuka|tofu|risotto|gnocchi)\b")
PIZZA = re.compile(r"\b(pizzas?|pizz|margherita|marguerite|marghe|calzone|focaccia|pissaladiere)\b|^(4|quatre|quattro|les 4) (fromages|formaggi)|^(la |new |une )?(vegetarienne|veggie|vegetale)\b")
SALADE = re.compile(r"\b(salades?|insalata|cesar|caesar)\b")
SANDWICH = re.compile(r"\b(sandwichs?|burgers?|hamburgers?|wraps?|bagels?|paninis?|toasts?|croque|tacos|banh mi|grilled|kebab|hot-dog|galette|roll|roule|bao|naan|bun brioche|pita|club)\b")
PETIT = re.compile(r"\b(samoussas?|samosas?|nems?|rouleaux?|makis?|sushis?|onigiri|california|soupe|entree|tapas|x ?\d|\d ?(p|pcs?|pieces?|pces)|planche|a partager|hou?mou?s|hommos|moutabal|empanadas?|croquettes?|boules?|beignets?|raviolis|gyozas?|petite?s?|demi|pakora|aged?ashi|fries|frites)\b")

def ranger(nom, desc, prix, pizzeria):
    n, t = plat_norm(nom), plat_norm(nom + ' ' + desc)
    if SALADE.search(n): return 'salade'
    if SANDWICH.search(n): return 'sandwich'
    # « Végétarienne » tout court, au féminin : une pizza dans presque tous les cas.
    if re.fullmatch(r"(\d+ )?((la|new|une) )?(vegetarienne|vegetale|veggie|vegan)( v)?( .)?", n.strip()): return 'pizza'
    if PIZZA.search(n) and (pizzeria or not n.startswith(('vege', 'la vege', 'veggie', 'la veggie'))): return 'pizza'
    if (prix is not None and prix < 8) or (PETIT.search(n) and (prix is None or prix < 11)): return 'petit'
    return 'plat'

def propre(s):
    s = re.sub(r'[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200d]', '', s)
    s = re.sub(r'^[A-Z]{0,3}\d{1,3}\s*[-–.:]\s*', '', s.strip())
    s = re.sub(r'\[[^\]]*\]|_{2,}|→|✶|^\*+|\s[-–•]?\s*Seul$', '', s)
    s = re.sub(r'^[\u4e00-\u9fff\s]+', '', s)
    s = re.sub(r'(\s*[#&æ]|\s-&)[\s#&æ]*\w{0,2}$', '', s)
    s = re.sub(r'\bpice\b', 'pièces de', s)
    s = re.sub(r'\s+', ' ', s).strip(' -–—•,;:(')
    if s.count('(') > s.count(')'): s = s[:s.rindex('(')].strip()
    if len(s) > 3 and s.isupper(): s = s.capitalize()
    return s[:1].upper() + s[1:]

# Lu sur la carte du resto le 29/12/2026 (captures de Grégoire) : [resto, plat] -> composition.
COMPLEMENTS = {
    ('73b0d1b6-1d59-473a-aa81-9284946990c6', 'Burger végétarien'): 'Galette de légumes, salade, tomates, oignons',
    ('76eb3735-895e-4981-9c65-3589501071b5', 'Zoulou Végé'): 'Galette de pomme de terre, bananes plantains, riz parfumé, sauce yassa',
}
CONTROLES = {rid: '2026-12' for rid, _ in COMPLEMENTS}

def composition(desc):
    """Ce qu'il y a dans l'assiette, si la carte le dit. Coupé à 100 caractères par l'export."""
    d = re.sub(r'\s+', ' ', desc).strip(' ,;:.\\-–•')
    d = re.sub(r'^et (?=servis)', '', d)
    if len(desc) >= 99 and ',' in d: d = d[:d.rindex(',')]
    if d.count(')') > d.count('('): d = d.replace(')', '')
    return d[:1].upper() + d[1:] if len(d) >= 8 or d == 'tofu' else ''

def lieu(cp, adresse):
    cp = cp or (re.search(r'\b(69\d{3}|01\d{3})\b', adresse or '') or [None])[0]
    if cp and cp.startswith('6900') and cp[-1] != '0': return 'Lyon ' + cp[-1], cp
    if cp == '69100': return 'Villeurbanne', cp
    return 'Autour', cp

def main(src, dst):
    out, vus, stats = [], set(), {'plats': 0, 'annonces': 0}
    for nom, adr, cp, lat, lng, rid, site, releve, total, _, cuisines, plats in json.load(open(src)):
        if plat_norm(nom).strip() in RESTOS_ECARTES or rid in FICHES_ECARTEES: continue
        noms = [plat_norm(p[1]) for p in plats]
        pizzeria = any(re.search(r'margherita|marguerite|pizza|4 fromages|quattro formaggi', x) for x in noms)
        garde, deja = [], set()
        for annonce, brut, prix, desc in plats:
            n = plat_norm(brut)
            texte = plat_norm(brut + ' ' + desc)
            if A_LA_MAIN.search(n) or desc.startswith('/'): continue
            if (CARNE.search(texte) and not VEGE.search(n)) or 'snow vege' in n: continue
            # Le mot qui l'a fait retenir doit être dans le nom du plat, pas dans sa description.
            if not annonce and not SANS_VIANDE.search(n): continue
            if re.search(r'\b(pollo|gamberetti|amatriciana|carbonara)\b', n) and 'veg' not in n: continue
            if SUCRE.search(n) or JETER.search(n): continue
            p = propre(brut)
            p = re.sub(r'\s*\(\s*(vegan|végan|végé|vegé|plat végé|végétarien|vegetarien|vegan)\s*\)', '', p, flags=re.I).strip() or p
            if len(p) > 3 and p.isupper(): p = p.capitalize()
            # Un prix resté collé au nom : « Gratin de ravioles forestier 20 ».
            m = re.search(r'\s[-–—]?\s*(9|[12]\d)$', p) if prix is None else None
            if m: p, prix = p[:m.start()].strip(' -–—'), int(m.group(1))
            detail = COMPLEMENTS.get((rid, brut)) or composition(desc)
            cle = re.sub(r'[^a-z0-9]', '', plat_norm(re.sub(r'\(.*?\)', '', p) or p))
            if len(cle) < 4 or cle in deja: continue
            deja.add(cle)
            if prix is not None and (prix < 3 or prix > 45): prix = None
            genre = ranger(brut, desc, prix, pizzeria)
            niveau = 2 if VEGAN.search(texte) else 1 if VEGE.search(texte) else 0
            if genre != 'pizza' and SANS_NOM.search(plat_norm(p)):
                if desc: p, detail = f"{p} : {propre(desc)}", ''
                else: p, niveau = 'Option végé, plat non précisé sur la carte', 0
            garde.append([p[:80], prix, genre, niveau, brut, detail])
        if not garde: continue
        zone, cp = lieu(cp, adr)
        cle = (plat_norm(nom), round(float(lat), 3), round(float(lng), 3))
        if cle in vus: continue
        vus.add(cle)
        ordre = {'plat': 0, 'sandwich': 1, 'pizza': 2, 'salade': 3, 'petit': 4}
        garde.sort(key=lambda g: (g[3] == 0, ordre[g[2]], g[1] or 99))
        # Le nom brut sert de clé pour les votes : la base le compare à la carte.
        out.append({'id': rid, 'nom': nom.title() if nom.isupper() and len(nom) > 5 else nom, 'adr': re.sub(r',?\s*France$', '', adr or ''), 'zone': zone, 'cp': cp, 'lat': float(lat), 'lng': float(lng),
            'releve': CONTROLES.get(rid, releve[:7]), 'carte': total,
            'plats': [[a, b, c, d] + ([e if e != a else None, x] if x else [e] if e != a else []) for a, b, c, d, e, x in garde[:12]]})
        stats['plats'] += len(garde[:12]); stats['annonces'] += sum(1 for g in garde[:12] if g[3])
    # Adresse sans code postal : celui des restos les plus proches, s'ils sont d'accord et à moins de 500 m.
    surs = [r for r in out if r['cp']]
    for r in out:
        if r['cp']: continue
        pres = sorted((((r['lat'] - x['lat']) * 111) ** 2 + ((r['lng'] - x['lng']) * 78) ** 2, x['cp'], x['zone']) for x in surs)[:3]
        if pres[2][0] < 0.25 and len({p[1] for p in pres}) == 1: r['cp'], r['zone'] = pres[0][1], pres[0][2]
    for r in out:
        cp = r.pop('cp')
        if r['zone'] == 'Autour' and cp: r['adr'] = f"{r['adr']}, {cp}"
    json.dump(out, open(dst, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'restos', stats)

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
