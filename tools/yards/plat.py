# 역마다 출구(번호, 둘레 시설), 승강장 폭·번호, 계단·승강기·에스컬레이터 자리를 OSM에서 뽑는다.  plat.py <sk.pbf> <out.pkl>
import osmium, pickle, sys, time, numpy as np, collections
t0 = time.time(); E = []; S = []; P = []; I = []
POI = {'amenity': {'school', 'university', 'college', 'hospital', 'townhall', 'police', 'library', 'post_office', 'marketplace', 'theatre', 'arts_centre', 'courthouse', 'bus_station', 'community_centre', 'fire_station', 'public_building', 'cinema', 'exhibition_centre'}, 'tourism': {'museum', 'attraction', 'gallery', 'zoo', 'hotel', 'theme_park'}, 'leisure': {'park', 'stadium', 'sports_centre'}, 'shop': {'department_store', 'mall', 'supermarket'}, 'office': {'government'}, 'historic': {'palace', 'castle', 'city_gate', 'monument'}}
def kind(t):
    for k, v in POI.items():
        if t.get(k) in v: return t.get(k)
fp = osmium.FileProcessor(sys.argv[1], osmium.osm.NODE | osmium.osm.WAY).with_locations('flex_mem').with_filter(osmium.filter.KeyFilter('railway', 'highway', 'public_transport', *POI))
for o in fp:
    t = o.tags
    if o.is_node():
        q = (o.location.lon, o.location.lat)
        if t.get('railway') in ('subway_entrance', 'train_station_entrance'): E.append((q, t.get('ref'), t.get('name'), t.get('wheelchair')))
        elif t.get('highway') == 'elevator': S.append(('e', [q], t.get('level')))
    else:
        try: p = [(n.lon, n.lat) for n in o.nodes]
        except Exception: continue
        if t.get('railway') == 'platform' or t.get('public_transport') == 'platform' and t.get('highway') != 'platform' and t.get('bus') != 'yes': P.append((p, {k: t.get(k) for k in ('ref', 'local_ref', 'name', 'width', 'level', 'layer', 'covered', 'area', 'railway') if k in t}, len(o.nodes) > 2 and o.nodes[0].ref == o.nodes[-1].ref))
        elif t.get('highway') == 'steps': S.append(('x' if t.get('conveying') else 's', p, t.get('level') or t.get('layer')))
        elif t.get('highway') == 'elevator': S.append(('e', p, t.get('level')))
        q = tuple(np.mean(p, axis=0))
    k = kind(t); n = t.get('name:ko') or t.get('name')
    if k and n: I.append((q, k, n))
print(len(E), sum(bool(e[1]) for e in E), 'S', collections.Counter(s[0] for s in S), 'P', len(P), sum(p[2] for p in P), 'ref', sum('ref' in p[1] or 'local_ref' in p[1] for p in P), 'POI', len(I), round(time.time() - t0)); pickle.dump((E, S, P, I), open(sys.argv[2], 'wb'), 4)
