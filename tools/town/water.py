# 교량 가운데 실제로 물 위인 곳을 지도에서 찾아 routes.json의 r.z([시작, 끝, …] m)에, 바다 위(고도 0)는 r.zs에 적는다.  water.py <town_a.pkl> <town_w.pkl> <tif 폴더>
import sys, json, pickle, tifffile, numpy as np, shapely
from pyproj import Transformer
from shapely import STRtree
A, W = [pickle.load(open(f, 'rb')) for f in sys.argv[1:3]]; J = '/home/user/subwaysimulatorgame/routes.json'; R = json.load(open(J))
G = [shapely.make_valid(shapely.polygons(p)) for k, p, t in A if k == 'w' and len(p) > 3]
for k, p, t in W:
    if k != 'v' or t.get('tunnel') or len(p) < 2: continue
    try: w = float(t.get('width', ''))
    except ValueError: w = 12 if t['waterway'] == 'river' else 5
    G.append(shapely.linestrings(p).buffer(w / 2))
I = Transformer.from_crs(5179, 4326, always_xy=True); D = {}
def sea(x, y): # 고도 자료에서 바다는 정확히 0이다
    lo, la = I.transform(x + 1e6, y + 1.9e6); o = np.zeros(len(x), bool)
    for i, (u, v) in enumerate(zip(lo, la)):
        k = (int(v), int(u))
        if k not in D:
            try: D[k] = tifffile.imread(f'{sys.argv[3]}/N{k[0]}_00_E{k[1]}.tif')
            except FileNotFoundError: D[k] = None
        if D[k] is not None: h, w = D[k].shape; o[i] = abs(D[k][min(h - 1, int((k[0] + 1 - v) * h)), min(w - 1, int((u - k[1]) * w))]) < .01
    return o
S = STRtree(G); n3 = n2 = 0
for r in R:
    g = np.cumsum(np.array(r['g']).reshape(-1, 2), axis=0).astype(float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; L *= r['len'] / L[-1]; z = []; zs = []
    for i in range(0, len(r['f']), 2):
        a, c = r['f'][i], r['f'][i + 1]; b = r['f'][i + 2] if i + 2 < len(r['f']) else r['len']
        if c != 2: continue
        d = np.arange(a, b + .1, 5.); P = shapely.points(np.interp(d, L, g[:, 0]), np.interp(d, L, g[:, 1])); m = np.zeros(len(d), bool); m[S.query(P, predicate='dwithin', distance=6)[0]] = 1; n2 += b - a; k = 0
        if b - a > 900:
            q = np.arange(a, b, 50.); o = np.flatnonzero(sea(np.interp(q, L, g[:, 0]), np.interp(q, L, g[:, 1]))); 
            if len(o) > 8: zs += [int(q[o[0]]), int(q[o[-1]])]
        while k < len(d):
            if not m[k]: k += 1; continue
            e = k
            while e + 1 < len(d) and m[e + 1]: e += 1
            s = [int(d[k]), int(d[e])]
            if z and s[0] - z[-1] < 25: z[-1] = s[1]
            else: z += s
            k = e + 1
    z = [v for i in range(0, len(z), 2) if z[i + 1] - z[i] >= 10 for v in z[i:i + 2]]; r['z'] = z; r.pop('zs', 0); r.update({'zs': zs} if zs else {}); n3 += sum(z[1::2]) - sum(z[::2]); print(r['n'], len(z) // 2, sum(z[1::2]) - sum(z[::2]), zs or '')
json.dump(R, open(J, 'w'), ensure_ascii=False, separators=(',', ':')); print('교량', n2, '물 위', n3)
