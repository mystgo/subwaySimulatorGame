import osmium,pickle,time,sys
from pyproj import Transformer
t0=time.time(); rail=[];emb=[];road=[]
RW={'rail','subway','light_rail','narrow_gauge','monorail'}
fp=osmium.FileProcessor('sk.pbf',osmium.osm.NODE|osmium.osm.WAY).with_locations('flex_mem').with_filter(osmium.filter.KeyFilter('railway','highway','man_made','embankment','barrier','waterway'))
for o in fp:
    if not o.is_way(): continue
    t=o.tags; rw=t.get('railway'); hw=t.get('highway'); k=None
    if rw in RW: k=rail
    elif t.get('man_made')=='embankment' or t.get('embankment') in('yes','both','left','right') and not hw or t.get('barrier')=='retaining_wall': k=emb
    elif hw and hw not in('construction','proposed','platform') or t.get('waterway') in('river','stream','canal'): k=road
    if k is None: continue
    try: g=[(n.lon,n.lat) for n in o.nodes]
    except osmium.InvalidLocationError: continue
    if len(g)<2: continue
    k.append((o.id,{a.k:a.v for a in t if a.k in('railway','highway','waterway','bridge','tunnel','layer','embankment','cutting','man_made','barrier','name','service','usage','maxheight','ele','level','incline','covered','bridge:structure','width','lanes')},g))
print(len(rail),len(emb),len(road),round(time.time()-t0)); pickle.dump((rail,emb,road),open('o.pkl','wb'))
