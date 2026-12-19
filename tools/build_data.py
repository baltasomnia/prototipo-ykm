"""Gera js/data.js a partir das fontes descarregadas.

Uso: python tools/build_data.py <pasta_das_fontes>

A pasta das fontes tem:
  osm/raw.json        resposta do Overpass (agua, wc, duches, parques)
  osrm.json           tabela de tempos do OSRM entre bases e pontos
  osrm_pts.txt        linha 1: ids pela ordem da tabela
  ykm/sq/1572474898.json                   alojamentos Your Key (coordenadas, fotos, comodidades)
  ykm/pd_page-data_pt-pt_rentals_page-data.json   nomes dos alojamentos
  ykm/mapa.kml        o mapa de recomendacoes da Your Key (Google My Maps)
E le data/pois.json deste repositorio.
"""
import html
import json
import math
import os
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)


def km(a_lat, a_lng, b_lat, b_lng):
    r = math.radians
    x = (r(b_lng) - r(a_lng)) * math.cos(r((a_lat + b_lat) / 2))
    y = r(b_lat) - r(a_lat)
    return 6371 * math.hypot(x, y)


def ponto(e):
    if 'lat' in e:
        return e['lat'], e['lon']
    c = e.get('center')
    if c:
        return c['lat'], c['lon']
    b = e.get('bounds')  # o Overpass com "out center bb" devolve so a caixa nas vias
    if b:
        return (b['minlat'] + b['maxlat']) / 2, (b['minlon'] + b['maxlon']) / 2
    return None, None


def area_m2(e):
    b = e.get('bounds')
    if not b:
        return 0
    return (b['maxlat'] - b['minlat']) * 111000 * (b['maxlon'] - b['minlon']) * 111000 * math.cos(math.radians(32.7)) * 0.7


def r5(x):
    return round(x, 5)


def main(fontes):
    pois = json.load(open(os.path.join(RAIZ, 'data', 'pois.json'), encoding='utf-8'))
    zonas = pois['zonas']

    def zona_de(lat, lng):
        if lat > 32.95:
            return 'ps'
        best = min((z for z in zonas if z['id'] != 'ps'), key=lambda z: km(lat, lng, z['lat'], z['lng']))
        return best['id']

    # ---------- OpenStreetMap ----------
    osm = json.load(open(os.path.join(fontes, 'osm', 'raw.json'), encoding='utf-8'))
    agua, wc, duches, parques = [], [], [], []
    for e in osm['elements']:
        t = e.get('tags', {})
        lat, lng = ponto(e)
        if lat is None:
            continue
        nome = t.get('name', '')
        horas = t.get('opening_hours', '')
        am = t.get('amenity')
        if t.get('access') in ('private', 'no'):
            continue
        if am in ('drinking_water', 'water_point') or t.get('man_made') == 'water_tap' or (am == 'fountain' and t.get('drinking_water') == 'yes'):
            if t.get('drinking_water') == 'no':
                continue
            tipo = 'a' if am == 'water_point' else ('t' if t.get('man_made') == 'water_tap' else 'b')
            agua.append([r5(lat), r5(lng), nome, tipo])
        elif am == 'toilets':
            if t.get('access') == 'customers':
                continue
            wc.append([r5(lat), r5(lng), nome, horas, 1 if t.get('fee') == 'yes' else 0,
                       1 if t.get('shower') in ('yes', 'free') else 0, 1 if t.get('wheelchair') == 'yes' else 0])
        elif am == 'shower' or t.get('leisure') in ('swimming_area',) or (t.get('leisure') == 'sports_centre' and t.get('sport') == 'swimming'):
            tipo = 'p' if (am == 'shower' and t.get('shower') != 'indoor') else 'b'
            duches.append([r5(lat), r5(lng), nome, horas, 1 if t.get('fee') == 'yes' else 0, tipo])
        elif am == 'parking':
            if t.get('parking') in ('underground', 'multi-storey', 'rooftop'):
                continue
            if t.get('access') in ('customers', 'delivery', 'permit', 'permissive', 'destination'):
                continue
            if t.get('fee') == 'yes':
                continue
            cap = t.get('capacity', '0')
            cap = int(cap) if cap.isdigit() else 0
            a = area_m2(e)
            if a < 600 and cap < 20:
                continue
            tam = 2 if (a >= 2500 or cap >= 60) else (1 if (a >= 1200 or cap >= 30) else 0)
            confirmado = 1 if t.get('fee') == 'no' else 0
            parques.append([r5(lat), r5(lng), nome, tam, confirmado])

    # ---------- Alojamentos Your Key ----------
    sq = json.load(open(os.path.join(fontes, 'ykm', 'sq', '1572474898.json'), encoding='utf-8'))
    pd = json.load(open(os.path.join(fontes, 'ykm', 'pd_page-data_pt-pt_rentals_page-data.json'), encoding='utf-8'))
    nomes = {a['ApartmentId']: (a.get('Name') or '').strip()
             for a in pd['result']['data']['apartmentMlContent']['edges'][0]['node']['ApartmentsMlContent']}
    aloj = []
    for ed in sq['data']['allApartment']['edges']:
        a = ed['node']
        try:
            lat, lng = float(a['Latitude']), float(a['Longitude'])
        except (TypeError, ValueError):
            continue
        codes = {m['Code'] for m in (a.get('Amenities') or [])}
        est = 2 if 22 in codes else (1 if 45 in codes else 0)
        nome = (a.get('Locality') or '').strip() or nomes.get(a['ApartmentId'], '') or 'Alojamento Your Key'
        nome = re.sub(r'\s*(\|.*|by YOUR KEY.*|by Your Key.*)$', '', nome, flags=re.I).strip() or nome
        fotos = [p['Url'] for p in (a.get('Photos') or [])][:3]
        aloj.append({
            'id': a['ApartmentId'], 'n': nome, 'c': a['City'], 'lat': r5(lat), 'lng': r5(lng),
            'p': a.get('BasePrice'), 'q': a.get('NumberOfRooms'), 'g': a.get('NumberOfGuests'),
            'f': fotos, 'e': est, 'z': zona_de(lat, lng),
            'pisc': 1 if 37 in codes else 0, 'ac': 1 if 0 in codes else 0,
        })

    # ---------- Recomendacoes Your Key (KML) ----------
    kml = open(os.path.join(fontes, 'ykm', 'mapa.kml'), encoding='utf-8').read()
    recs = []
    for pm in re.findall(r'<Placemark>(.*?)</Placemark>', kml, re.S):
        n = re.search(r'<name>(.*?)</name>', pm, re.S)
        c = re.search(r'<coordinates>\s*([-0-9.]+),([-0-9.]+)', pm)
        if not (n and c):
            continue
        nome = html.unescape(re.sub(r'<!\[CDATA\[|\]\]>', '', n.group(1))).strip()
        dsc = re.search(r'<description>(.*?)</description>', pm, re.S)
        dsc = html.unescape(re.sub(r'<!\[CDATA\[|\]\]>|<[^>]+>', ' ', dsc.group(1))) if dsc else ''
        dsc = re.sub(r'\s+', ' ', dsc).strip()
        if len(dsc) > 160:
            dsc = dsc[:157].rsplit(' ', 1)[0] + '...'
        recs.append([r5(float(c.group(2))), r5(float(c.group(1))), nome, dsc])

    # ---------- Tempos de estrada (OSRM) ----------
    ids = open(os.path.join(fontes, 'osrm_pts.txt'), encoding='utf-8').readline().split()
    osrm = json.load(open(os.path.join(fontes, 'osrm.json'), encoding='utf-8'))
    minutos = [[None if v is None else round(v / 60) for v in linha] for linha in osrm['durations']]

    dados = {
        'gerado': 'OpenStreetMap (ODbL), alojamentos e mapa da Your Key Madeira, tempos OSRM',
        'zonas': zonas, 'pois': pois['pois'], 'avisos': pois['avisos'],
        'agua': agua, 'wc': wc, 'duches': duches, 'parques': parques,
        'aloj': aloj, 'recs': recs,
        'tempos': {'ids': ids, 'min': minutos},
    }
    out = os.path.join(RAIZ, 'js', 'data.js')
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Gerado por tools/build_data.py. Nao editar a mao. */\nwindow.DADOS = ')
        json.dump(dados, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print('agua', len(agua), '| wc', len(wc), '| duches', len(duches), '| parques', len(parques),
          '(grandes', sum(1 for p in parques if p[3] == 2), ', confirmados', sum(1 for p in parques if p[4]), ')',
          '| aloj', len(aloj), '| recs', len(recs), '| tempos', len(ids), '| bytes', os.path.getsize(out))


if __name__ == '__main__':
    main(sys.argv[1])
