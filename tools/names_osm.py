import osmium,json,collections
O=[]
for o in osmium.FileProcessor('osm/sk.pbf',osmium.osm.NODE|osmium.osm.WAY).with_locations('flex_mem').with_filter(osmium.filter.KeyFilter('railway','station','public_transport')):
    t={k.k:k.v for k in o.tags}
    if not(t.get('railway') in('station','halt','stop') or t.get('station') or t.get('public_transport')in('station','stop_position')): continue
    if 'name' not in t or t.get('bus')=='yes' or t.get('highway')=='bus_stop': continue
    O.append({k:v for k,v in t.items() if k.startswith('name') or k in('ref','line','operator','railway','railway:ref','network')})
json.dump(O,open('stn.json','w'),ensure_ascii=False);print(len(O));print([x for x in O if x['name'].startswith('금천구청')][:3])
