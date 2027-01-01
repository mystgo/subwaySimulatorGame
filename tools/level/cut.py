# 터널 입구가 산으로 드는 곳인지 평지에서 지하로 내려가는 곳인지 가린다(Copernicus 30m 고도). r.m = 평지 입구의 거리들.  cut.py <tif 폴더>
import json, sys, numpy as np, tifffile
from pyproj import Transformer
D0 = sys.argv[1]; P = '/home/user/subwaysimulatorgame/routes.json'; R = json.load(open(P)); I = Transformer.from_crs(5179, 4326, always_xy=True); DEM = {}
def dem(x, y):
    lo, la = I.transform(x + 1e6, y + 1.9e6); o = np.full(lo.shape, np.nan)
    for k in range(len(lo)):
        a, b = int(la[k]), int(lo[k]); n = f'{D0}/N{a}_00_E{b}.tif'
        if n not in DEM:
            try: DEM[n] = tifffile.imread(n)
            except FileNotFoundError: DEM[n] = None
        T = DEM[n]
        if T is not None: H, W = T.shape; o[k] = T[min(H - 1, int((a + 1 - la[k]) * H)), min(W - 1, int((lo[k] - b) * W))]
    return o
OFF = np.array([-130, -100, -70, -40, 0, 40, 70, 100, 130]); S = {}; tot = drop = 0
for r in R:
    g = np.cumsum(np.array(r['g']).reshape(-1, 2), axis=0).astype(float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; L *= r['len'] / L[-1]; F = r['f']; m = []
    def low(ds): # 그 자리 둘레에서 건물 지붕을 뺀 땅 높이
        o = []
        for d in ds:
            d = min(max(d, 1), r['len'] - 1); p = [np.interp(q, L, g[:, j]) for q in (d - 15, d, d + 15) for j in (0, 1)]; a = np.arctan2(p[5] - p[1], p[4] - p[0]); o.append(np.nanpercentile(dem(p[2] - np.sin(a) * OFF, p[3] + np.cos(a) * OFF), 25))
        return np.array(o)
    for i in range(0, len(F), 2):
        if F[i + 1] != 1: continue
        a, b = F[i], F[i + 2] if i + 2 < len(F) else r['len']
        for d, s in ((a, -1), (b, 1)):
            if d < 60 or d > r['len'] - 60: continue
            n = min(b - a, 420); out = low([d + s * q for q in (40, 80, 120, 160)]); ins = low([d - s * q for q in np.linspace(30, max(60, n * .8), 8)]); rise = np.percentile(ins, 75) - np.median(out)
            tot += 1
            if rise < 9: m.append(int(d))
            S.setdefault(r['n'], []).append((int(d), round(float(rise), 1)))
    for i in range(2, len(F) - 2, 2): # 평지의 짧은 덮개(길이 위로 지나는 곳)는 터널이 아니다. 둘레 300m에 다른 평지 입구가 있으면 그대로 둔다
        a, b = F[i], F[i + 2]
        if F[i + 1] == 1 and b - a < 160 and a in m and b in m and not any(x not in (a, b) and min(abs(x - a), abs(x - b)) < 300 for x in m) and F[i - 1] == F[i + 3] == 0: F[i + 1] = 0; m = [x for x in m if x not in (a, b)]; drop += 1
    G2 = []
    for i in range(0, len(F), 2):
        if not G2 or G2[-1] != F[i + 1]: G2 += [F[i], F[i + 1]]
    r['f'] = G2; r['m'] = m
if '-n' not in sys.argv: open(P, 'w').write('[' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in R) + ']\n')
print('덮개', drop, '입구', tot, '평지', sum(len(r['m']) for r in R))
for n in ('경부선 KTX', '1호선 광명 셔틀', '4호선', '신분당선', '강릉선 KTX-이음'): print(n, S.get(n, [])[:16])
