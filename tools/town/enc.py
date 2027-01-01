# 건물·도로·물·땅 쓰임·고도를 10km 칸마다 한 파일(town/x_y.js)로 묶는다.  enc.py <town_a.pkl> <town_w.pkl> <ov_b.pkl> <near.npy> <tif 폴더> <out>
import sys, pickle, json, base64, os, time, collections, numpy as np, tifffile, shapely
from shapely import STRtree
from scipy import ndimage
from pyproj import Transformer
t0 = time.time(); A, W, V = [pickle.load(open(f, 'rb')) for f in sys.argv[1:4]]; near = np.load(sys.argv[4]); OUT = sys.argv[6]; C, X0, Y0 = 50, -320000, -500000; TS = 10000; I = Transformer.from_crs(5179, 4326, always_xy=True); D = {}
ok = lambda x, y: near[np.clip(((np.asarray(x) - X0) / C).astype(int), 0, near.shape[0] - 1), np.clip(((np.asarray(y) - Y0) / C).astype(int), 0, near.shape[1] - 1)]
def dem(k, x, y):
    lo, la = I.transform(np.ravel(x) + 1e6, np.ravel(y) + 1.9e6); o = np.zeros(len(lo)); c = np.floor(la).astype(int) * 1000 + np.floor(lo).astype(int)
    for q in np.unique(c):
        a, b = divmod(int(q), 1000); n = f'N{a}_00_E{b}'
        if n not in D:
            try: z = tifffile.imread(f'{sys.argv[5]}/{n}.tif').astype(np.float32); g = ndimage.maximum_filter(ndimage.minimum_filter(z, 7), 5); D[n] = (z, ndimage.gaussian_filter(g, 1.6), ndimage.gaussian_filter(z, 2.5))
            except FileNotFoundError: D[n] = None
        if D[n] is None: continue
        T = D[n][k]; m = c == q; H, Wd = T.shape; u = np.clip((lo[m] - b) * Wd - .5, 0, Wd - 1.01); v = np.clip((a + 1 - la[m]) * H - .5, 0, H - 1.01); i, j = v.astype(int), u.astype(int); p, r = v - i, u - j; o[m] = (T[i, j] * (1 - r) + T[i, j + 1] * r) * (1 - p) + (T[i + 1, j] * (1 - r) + T[i + 1, j + 1] * r) * p
    return o.reshape(np.shape(x))
def num(v):
    import re; m = re.search(r'\d+(\.\d+)?', v or ''); return float(m[0]) if m and '지하' not in str(v) else 0
# 건물
B = []
for k, p, t in A:
    if k == 'b': B.append((p, num(t.get('height')) or num(t.get('building:levels')) * 3.1, t.get('building'), t.get('name', '')))
for p, h, f, st, cl, src in V:
    if src != 'OpenStreetMap': B.append((p, h or (f or 0) * 3.1, '', ''))
G = [shapely.polygons(b[0]) if len(b[0]) > 3 else None for b in B]; cen = np.array([b[0].mean(0) for b in B]); top = dem(0, cen[:, 0], cen[:, 1]); gr = dem(1, cen[:, 0], cen[:, 1]); print('건물', len(B), round(time.time() - t0), flush=True)
RT = '철도역 역사'; T = collections.defaultdict(list); st = collections.Counter()
def zz(v): v = int(v); return v * 2 if v >= 0 else -v * 2 - 1
def vi(o, v):
    while v > 127: o.append(v & 127 | 128); v >>= 7
    o.append(v)
def pts(o, q): # 반 미터 단위 차이값
    q = np.round(q * 2).astype(int); vi(o, len(q)); x = y = 0
    for a, b in q: vi(o, zz(a - x)); vi(o, zz(b - y)); x, y = a, b
tile = lambda x, y: (int(np.floor(x / TS)), int(np.floor(y / TS)))
for i, (p, h, kd, nm) in enumerate(B):
    g = G[i]
    if g is None or g.area < 20: st['작음'] += 1; continue
    g = shapely.simplify(g, .9); q = shapely.get_coordinates(g.exterior)[:-1] if g.geom_type == 'Polygon' and not g.is_empty else []
    if len(q) < 3: continue
    if len(q) > 40: q = shapely.get_coordinates(shapely.simplify(g, 2.5).exterior)[:-1]
    a = g.area; kd = kd or ''; mr = g.minimum_rotated_rectangle; e = shapely.get_coordinates(mr); wd = sorted((np.hypot(*(e[1] - e[0])), np.hypot(*(e[2] - e[1])))) if len(e) > 3 else (5, 5); dh = top[i] - gr[i]
    if not h: h = 46 if kd == 'apartments' else max(dh * 1.25, 46 if 9 < wd[0] < 22 and wd[1] > 32 and dh > 18 and a > 350 else 0, 6.5 if a < 110 else 9.5 if a < 260 else 10)
    if kd in ('roof', 'carport', 'canopy'): h = min(h, 5)
    h = float(np.clip(h, 3, 250)); ty = 0 if kd == 'apartments' or h > 30 and wd[0] < 24 and wd[1] > 24 and kd in ('', 'yes', 'residential') else 4 if kd in ('industrial', 'warehouse', 'factory', 'hangar', 'greenhouse') or a > 1600 and h < 16 else 1 if h > 22 or kd in ('office', 'commercial', 'hospital', 'hotel', 'school', 'university', 'public', 'train_station') else 3 if kd == 'retail' or a > 170 else 2 if a > 95 else 5
    k = tile(*cen[i]); o = T[k]; rec = bytearray(); vi(rec, 1 + ty); vi(rec, int(round(h))); pts(rec, q - [k[0] * TS, k[1] * TS]); o.append(rec); st['건물'] += 1
# 도로: 폭(0.5m), 다리, 끝이 땅에 닿는지
LN = dict(motorway=14, trunk=14, primary=13, secondary=12, tertiary=9, motorway_link=6, trunk_link=6, primary_link=6, secondary_link=5, tertiary_link=5, residential=6, unclassified=6, living_street=5, service=4, track=3, path=2, cycleway=3, pedestrian=5, busway=7)
br = collections.Counter(); 
for k, p, t in W:
    if k == 'r' and t.get('bridge') and t['bridge'] != 'no':
        for e in (p[0], p[-1]): br[tuple(np.round(e, 1))] += 1
for k, p, t in W:
    if k == 'v':
        if t.get('tunnel') or t.get('covered') == 'yes': continue
        cls, w = 31, int((num(t.get('width')) or (12 if t['waterway'] == 'river' else 5)) * 2); bg = 0
    elif k == 'r':
        h = t.get('highway'); 
        if h not in LN or t.get('tunnel') in ('yes', 'building_passage', 'culvert') or t.get('covered') == 'yes' or (t.get('layer') or '0').startswith('-'): continue
        ln = num(t.get('lanes')); w = int((max(ln * 3.2, 3) if ln else LN[h]) * 2); bg = 1 if t.get('bridge') and t['bridge'] != 'no' else 0; cls = 20 if h in ('motorway', 'trunk', 'primary', 'secondary') else 21 if h in ('tertiary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'busway') else 23 if h in ('track', 'path') else 22
    else: continue
    L = shapely.linestrings(p); L = shapely.segmentize(shapely.simplify(L, .8), 40); q = shapely.get_coordinates(L); m = ok(q[:, 0], q[:, 1]); i = 0
    fl = (br[tuple(np.round(p[0], 1))] < 2) * 1 + (br[tuple(np.round(p[-1], 1))] < 2) * 2 if bg else 0; ly = min(3, int(num(t.get('layer')) or 1)) if bg else 0
    while i < len(q):
        if not m[i]: i += 1; continue
        j = i
        while j + 1 < len(q) and m[j + 1]: j += 1
        s = q[max(0, i - 1):j + 2]
        if len(s) > 1:
            kk = tile(*s[len(s) // 2]); rec = bytearray(); vi(rec, cls); vi(rec, w); vi(rec, ly * 4 + (fl if max(0, i - 1) == 0 and j + 2 >= len(q) else fl & (1 if max(0, i - 1) == 0 else 0) | fl & (2 if j + 2 >= len(q) else 0))); pts(rec, s - [kk[0] * TS, kk[1] * TS]); T[kk].append(rec); st['길' if k == 'r' else '물길'] += 1
        i = j + 1
# 땅 쓰임: 50m 칸 (1 숲 2 논밭 3 풀·공원 4 공장 5 모래 6 물), 물은 다각형도
a, b = np.nonzero(near); cx, cy = a * C + X0 + 25., b * C + Y0 + 25.; cl = np.zeros(len(a), np.uint8); CP = shapely.points(cx, cy); ct = STRtree(CP)
for code, kk in ((4, 'i'), (2, 'a'), (3, 'g'), (1, 'f'), (5, 's'), (6, 'w')):
    P = [shapely.make_valid(shapely.polygons(p)) for k, p, t in A if k == kk and len(p) > 3]; r = ct.query(P, predicate='intersects'); cl[r[1]] = code
    if kk == 'w':
        for g in P:
            if g.area < 250: continue
            x0, y0, x1, y1 = g.bounds
            for tx in range(int(x0 // TS), int(x1 // TS) + 1):
                for ty in range(int(y0 // TS), int(y1 // TS) + 1):
                    idx = ct.query(shapely.box(max(x0, tx * TS), max(y0, ty * TS), min(x1, tx * TS + TS), min(y1, ty * TS + TS)))
                    if not len(idx): continue
                    for bx in {(int(cx[z] // 400), int(cy[z] // 400)) for z in idx}: # 400m 조각으로 잘라 둔다
                        h = shapely.simplify(g.intersection(shapely.box(bx[0] * 400, bx[1] * 400, bx[0] * 400 + 400, bx[1] * 400 + 400)), 1.5)
                        for s in shapely.get_parts(h):
                            if s.geom_type != 'Polygon' or s.area < 60: continue
                            c = s.centroid; k2 = tile(c.x, c.y)
                            if k2 != (tx, ty): continue
                            rec = bytearray(); vi(rec, 30); pts(rec, shapely.get_coordinates(s.exterior)[:-1] - [tx * TS, ty * TS]); T[k2].append(rec); st['물'] += 1
print('쓰임', dict(st), round(time.time() - t0), flush=True)
CL = np.zeros(near.shape, np.uint8); CL[a, b] = cl; far = ndimage.binary_dilation(near, iterations=8); os.makedirs(OUT, exist_ok=True); tot = 0; big = []
for (i, j), R in sorted(T.items()):
    x0, y0 = i * TS, j * TS; c0, r0 = (x0 - X0) // C, (y0 - Y0) // C; n = TS // C; o = bytearray()
    sub = CL[c0:c0 + n, r0:r0 + n].ravel(); z = 0 # 땅 쓰임 줄 길이 부호
    e = np.flatnonzero(np.diff(sub)) + 1; e = np.r_[0, e, len(sub)]; vi(o, len(e) - 1)
    for p, q in zip(e[:-1], e[1:]): vi(o, int(sub[p])); vi(o, int(q - p))
    m = far[c0:c0 + n, r0:r0 + n]; m = m.reshape(n // 2, 2, n // 2, 2).any((1, 3)); gx, gy = np.meshgrid(np.arange(n // 2 + 1) * 100. + x0, np.arange(n // 2 + 1) * 100. + y0, indexing='ij'); mm = np.zeros((n // 2 + 1,) * 2, bool)
    for u in (0, 1):
        for v in (0, 1): mm[u:u + n // 2, v:v + n // 2] |= m
    H = np.zeros(mm.shape, int); H[mm] = np.round(dem(1, gx[mm], gy[mm])).astype(int); H = np.where(mm, H + 1, 0); p = 0 # 100m 높이, 0은 없음
    f = H.ravel(); q = 0
    while q < len(f):
        if f[q] == 0:
            w = q
            while w < len(f) and f[w] == 0: w += 1
            vi(o, 0); vi(o, w - q); q = w
        else: vi(o, zz(int(f[q]) - p) + 1); p = int(f[q]); q += 1
    vi(o, len(R))
    for r in R: o += r
    s = f"(window.KT=window.KT||{{}})['{i}_{j}']=\"{base64.b64encode(bytes(o)).decode()}\";"; open(f'{OUT}/{i}_{j}.js', 'w').write(s); tot += len(s); big.append((len(s), f'{i}_{j}', len(R)))
# 먼 산: 선로에서 6km 안을 250m 간격 고도로. 줄마다 왼쪽 값과의 차이
n = 5; W2 = near.shape[0] // n, near.shape[1] // n; q = near[:W2[0] * n, :W2[1] * n].reshape(W2[0], n, W2[1], n).any((1, 3)); k = 24; yy, xx = np.mgrid[-k:k + 1, -k:k + 1]; q = ndimage.distance_transform_edt(~q) <= 24
i0, j0 = [int(z.min()) for z in np.nonzero(q)]; q = q[i0:, j0:]; i1, j1 = [int(z.max()) + 1 for z in np.nonzero(q)]; q = q[:i1, :j1]; gx, gy = np.meshgrid((np.arange(i1) + i0) * 250. + X0, (np.arange(j1) + j0) * 250. + Y0, indexing='ij'); H = np.zeros(q.shape, int); H[q] = np.round(dem(2, gx[q], gy[q]) / 3).astype(int) + 1; f = H.ravel(); o = bytearray(); p = z = 0
while z < len(f):
    if f[z] == 0:
        w = z
        while w < len(f) and f[w] == 0: w += 1
        vi(o, 0); vi(o, w - z); z = w
    else: vi(o, zz(int(f[z]) - p) + 1); p = int(f[z]); z += 1
s = "window.KHILL={x:%d,y:%d,n:%d,m:%d,t:%s,d:\"%s\"};" % (i0 * 250 + X0, j0 * 250 + Y0, i1, j1, json.dumps(sorted(f'{i}_{j}' for i, j in T), separators=(',', ':')), base64.b64encode(bytes(o)).decode()); open(f'{OUT}/hills.js', 'w').write(s); print('산', q.sum(), len(s) // 1000, 'KB')

print('파일', len(T), '합', tot // 1000, 'KB', sorted(big)[-5:], dict(st), round(time.time() - t0))
# 먼 땅의 쓰임(물 1, 숲 2, 시가지 3)
if len(sys.argv) > 7:
    U = pickle.load(open(sys.argv[7], 'rb')); a, b = np.nonzero(q); ct = STRtree(shapely.points((a + i0) * 250. + X0, (b + j0) * 250. + Y0)); c = np.zeros(len(a), np.uint8)
    for code, k2 in ((3, 'i'), (2, 'f'), (1, 'w')): P = [shapely.make_valid(shapely.polygons(p)) for k, p, t in U if k == k2 and len(p) > 3]; c[ct.query(P, predicate='intersects')[1]] = code
    G2 = np.zeros(q.shape, np.uint8); G2[a, b] = c; f = G2.ravel(); e = np.flatnonzero(np.diff(f)) + 1; e = np.r_[0, e, len(f)]; o = bytearray(); vi(o, len(e) - 1)
    for p, w in zip(e[:-1], e[1:]): vi(o, int(w - p) * 4 + int(f[p]))
    s = open(f'{OUT}/hills.js').read()[:-2] + ',c:"%s"};' % base64.b64encode(bytes(o)).decode(); open(f'{OUT}/hills.js', 'w').write(s); print('먼 땅', np.bincount(c), len(s) // 1000, 'KB')
# 40km 묶음으로 합친다
G3 = collections.defaultdict(str)
for i, j in sorted(T): p = f'{OUT}/{i}_{j}.js'; G3[i // 4, j // 4] += open(p).read() + '\n'; os.remove(p)
for (i, j), s in G3.items(): open(f'{OUT}/g{i}_{j}.js', 'w').write(s)
print('묶음', len(G3), max(map(len, G3.values())))
