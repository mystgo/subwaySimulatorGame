# plat.py가 뽑은 것을 역에 붙인다: 출구 번호와 둘레 시설(exits.json), 계단 자리 r.e, 타는 곳 번호 r.b.  exits.py <pinfo.pkl>
import sys, json, pickle, re, collections, numpy as np, shapely
from pyproj import Transformer
from scipy.spatial import cKDTree
R = json.load(open('routes.json')); E, S, P, I = pickle.load(open(sys.argv[1], 'rb')); F = Transformer.from_crs(4326, 5179, always_xy=True)
def xy(p): a = np.array(p, float).reshape(-1, 2); u, v = F.transform(a[:, 0], a[:, 1]); return np.c_[u - 1e6, v - 1.9e6]
EX = xy([e[0] for e in E]); ET = cKDTree(EX); IX = xy([i[0] for i in I]); IT = cKDTree(IX)
W = dict(university=9, college=7, hospital=7, townhall=9, museum=7, palace=10, castle=8, city_gate=8, department_store=8, mall=7, marketplace=8, stadium=9, library=5, courthouse=8, bus_station=9, school=4, police=4, post_office=3, theatre=5, arts_centre=6, attraction=5, park=4, government=5, exhibition_centre=9, fire_station=3, community_centre=3, public_building=3, hotel=3, zoo=8, theme_park=9, monument=3, gallery=3, sports_centre=3, supermarket=2, cinema=4)
steps = [(k, xy(p)) for k, p, _ in S]; SC = np.array([p.mean(0) for _, p in steps]); STT = cKDTree(SC)
PL = []
for p, t, c in P:
    q = xy(p)
    if c and len(q) > 3: g = shapely.polygons(q)
    elif len(q) > 1: g = shapely.buffer(shapely.linestrings(q), 2.5, cap_style='flat')
    else: continue
    if not g.is_valid: g = g.buffer(0)
    if g.is_empty or g.area < 60: continue
    b = g.minimum_rotated_rectangle; e = shapely.get_coordinates(b); u, v = e[1] - e[0], e[2] - e[1]; u = u if np.hypot(*u) > np.hypot(*v) else v; PL.append((g, u / (np.hypot(*u) + 1e-9), t.get('local_ref') or t.get('ref') or '', np.hypot(*u)))
PC = np.array([shapely.get_coordinates(p[0].centroid)[0] for p in PL]); PT = cKDTree(PC)
allst = []; st = collections.Counter()
def geo(r):
    g = np.cumsum(np.array(r['g']).reshape(-1, 2), axis=0).astype(float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; L *= r['len'] / L[-1]; return g, L
for r in R:
    g, L = geo(r); r['e'] = []; r['b'] = []; at = lambda d: np.array([np.interp(d, L, g[:, 0]), np.interp(d, L, g[:, 1])])
    for j, (n, d) in enumerate([*r['s'], *r['p']]):
        c = at(d); t = at(min(r['len'], d + 30)) - at(max(0, d - 30)); t /= np.hypot(*t) + 1e-9; allst.append((n, r['k'], c)); st['역'] += 1; half = (r['q'][j] if r.get('q') else 0) / 2 or r['len'] and 80
        own = []
        for i in PT.query_ball_point(c, 190):
            G, u, ref, ln = PL[i]; o = PC[i] - c; al, la = o @ t, o[0] * t[1] - o[1] * t[0]
            if abs(u @ t) < .93 or ln < 45: continue
            near = G.distance(shapely.linestrings([at(max(0, d - 60)), at(min(r['len'], d + 60))]))
            if near < 9: own.append((near, la, G, ref))
        own.sort(key=lambda z: z[0]); own = [z for z in own if z[0] < own[0][0] + 5][:2]; al = []
        for near, la, G, ref in own:
            for i in STT.query_ball_point(c, 170):
                k, p = steps[i]; e = [z for z in p[[0, -1]] if G.distance(shapely.points(z)) < 1.2]
                if e: al.append(float((e[0] - c) @ t))
        al.sort(); u = []
        for a in al:
            if abs(a) < half - 9 and (not u or a - u[-1] > 17): u.append(a)
        if len(u) > 6: u = [u[round(i * (len(u) - 1) / 5)] for i in range(6)]
        r['e'].append([round(a) for a in u]); st['계단'] += bool(u)
        # 타는 곳 번호: 오른쪽(+) 왼쪽(-) 승강장이 번호 하나씩이면 그대로 쓴다
        b = ['', '']; w = sorted(own, key=lambda z: z[1]); nums = [re.findall(r'\d+', z[3]) for z in w]
        if len(w) == 2 and len(nums[0]) == len(nums[1]) == 1 and w[0][1] < 0 < w[1][1]: b = [nums[1][0], nums[0][0]] # [정방향 오른쪽 승강장, 왼쪽 승강장]
        r['b'].append(b if b[0] else 0); st['번호'] += bool(b[0])
    if not any(r['e']): r.pop('e')
    if not any(r['b']): r.pop('b')
# 출구
X = {}; seen = collections.defaultdict(list)
AC = np.array([a[2] for a in allst]); AT = cKDTree(AC); near1 = collections.defaultdict(list)
for i, e in enumerate(E):
    if not e[1] or not re.fullmatch(r'\d{1,2}(-\d)?', e[1].strip()): continue
    d, k = AT.query(EX[i])
    if d > 420: continue
    near1[allst[k][0]].append((i, allst[k][2]))
used = set()
for n, L in near1.items():
    o = {}
    c0 = L[0][1]
    if max(np.hypot(*(z[1] - c0)) for z in L) > 2500: L = [z for z in L if np.hypot(*(z[1] - c0)) < 1500]; st['같은 이름'] += 1
    for i, c in L:
        ref = E[i][1].strip(); best = ('', 0)
        for q in IT.query_ball_point(EX[i], 380):
            k, nm = I[q][1], I[q][2]
            if len(nm) > 11 or re.search(r'[A-Za-z]{3}|빌딩|주차|화장실|역$|^\d', nm): continue
            # 이 시설에 가장 가까운 출구일 때만
            dd = np.hypot(*(IX[q] - EX[i])); oth = min(np.hypot(*(IX[q] - EX[j])) for j, _ in L)
            if dd > oth + 1: continue
            s = W.get(k, 2) - dd / 90
            if s > best[1]: best = (nm, s)
        if ref not in o or best[0] and not o[ref]: o[ref] = best[0]
    X[n] = [[a, b] for a, b in sorted(o.items(), key=lambda z: [int(v) for v in z[0].split('-')])]
json.dump(X, open('exits.json', 'w'), ensure_ascii=False, separators=(',', ':')); json.dump(R, open('routes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(dict(st), '출구 있는 역', len(X), '시설 이름', sum(bool(b) for v in X.values() for _, b in v), '/', sum(len(v) for v in X.values())); print({n: X.get(n) for n in ('시청', '강남', '노원', '남영', '안양')}); print([(r['n'], r['s'][j][0], r['e'][j], (r.get('b') or [0] * 99)[j]) for r in R[:4] for j in (5, 12, 20) if 'e' in r and j < len(r['s'])])
