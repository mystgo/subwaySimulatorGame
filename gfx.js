// 사실적 렌더링: 사진 질감, 물리 기반 재질, 환경 반사, 후처리, 군중
const AS = {}; let assetsP = null;
const UN = { uSnow: { value: 0 }, uHead: { value: 1 }, uAmb: { value: 1 }, uWet: { value: 0 }, uEnv: { value: 1 }, uT: { value: 0 }, uSunV: { value: null }, uSunC: { value: null }, uLit: { value: 0 }, uGr2: { value: null } };
function loadAssets(on) { // 질감과 인물 자료. 창을 여는 동안 미리 받는다
  if (assetsP) { if (on) assetsP.on = on; return assetsP; }
  const im = ['conc_c', 'conc_n', 'grass_c', 'grass_n', 'ground_c', 'asph_c', 'asph_n', 'metal_c', 'floor_c', 'floor_n', 'tile_c', 'tile_n', 'tact_c', 'tact_n', 'steel_c', 'ballast_c', 'ballast_n', 'f_apt_c', 'f_apt_m', 'f_office_c', 'f_office_m', 'f_villa_c', 'f_villa_m', 'f_shop_c', 'f_shop_m', 'trees_c', 'trees_n', 'clouds', ...Array.from({ length: 18 }, (_, i) => 'p' + i)]; let n = 0; const all = im.length + 1;
  const tick = () => { n++; if (assetsP && assetsP.on) assetsP.on(n / all); };
  const get = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u; }), px = document.createElement('canvas').getContext('2d');
  const file = k => get('assets/' + k + '.webp').then(i => { px.drawImage(i, 0, 0, 1, 1); px.getImageData(0, 0, 1, 1); return i; }); // 3D에 쓸 수 없는 그림이면 여기서 오류가 난다
  let pk; const packs = () => pk || (pk = Promise.all([0, 1, 2].map(i => loadScript(`assets/pack${i}.js`)))); const pack = k => packs().then(() => get('data:image/webp;base64,' + KP[k]));
  const p = Promise.all([...im.map(k => (pk ? pack(k) : file(k).catch(() => pack(k))).then(i => { AS[k] = i; tick(); })), loadScript('assets/crowd.js').then(() => { const b = atob(KP.mesh), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); AS.ph = KP.people.who.map(h => { const m = KP.people.move[h.g]; return { ...h, clips: m.clips, rows: m.rows, mo: m.o }; }); AS.pb = u.buffer; KP.mesh = null; tick(); })]).then(() => { for (const k in window.KP) if (k !== 'people') delete KP[k]; });
  assetsP = p; p.on = on; p.catch(() => { assetsP = null; }); return p;
}
function itex(k, rep, srgb) { const t = new THREE.Texture(AS[k]); t.needsUpdate = true; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = GLX.aniso; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / rep, 1 / rep); } return t; }

// ---------- 재질 ----------
// gnd 지면, lit 야외, raw 지하(정점색에 구운 조명), obj 차량·사람, leaf 나무
function inject(m, kind, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, UN, o.u || {}); const raw = kind === 'raw', S = THREE.ShaderChunk; let f = s.fragmentShader, R = (a, b) => { f = f.replace(a, b); };
    f = `uniform float uSnow,uHead,uAmb,uWet,uEnv,uT,uLit;uniform vec3 uSunV,uSunC;${o.fd || ''}\n` + f;
    let mp = '#include <map_fragment>\n'; if (o.map) mp = o.map;
    if (kind === 'gnd') mp += 'float sn=dot(diffuseColor.rgb,vec3(.33));';
    R('#include <map_fragment>', mp);
    R('#include <color_fragment>', '#include <color_fragment>\n' + (kind === 'gnd' ? 'diffuseColor.rgb=mix(diffuseColor.rgb*(1.-uWet*.45),vec3(.66,.70,.76)*(.8+min(sn,1.)*.4),uSnow*.92);' : kind === 'lit' ? 'diffuseColor.rgb*=1.-uWet*.25;' : ''));
    if (o.mr) R('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + o.mr); R('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (o.pack ? 'roughnessFactor=texture2D(normalMap,vUv).b;' : '') + (o.rough || '') + (kind === 'gnd' ? 'roughnessFactor=mix(roughnessFactor,.28,uWet*(.5+.5*smoothstep(.2,.5,sn)));' : kind === 'lit' ? 'roughnessFactor=mix(roughnessFactor,roughnessFactor*.55,uWet);' : ''));
    if (o.pack) R('#include <normal_fragment_maps>', S.normal_fragment_maps.replace(/vec3 mapN = texture2D\( normalMap, vUv \)\.xyz \* 2\.0 - 1\.0;/g, 'vec3 mapN=vec3(texture2D(normalMap,vUv).xy*2.-1.,1.);mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));'));
    if (o.nrm) R('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.nrm);
    R('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n#if defined(USE_ENVMAP)&&defined(RE_IndirectDiffuse)\niblIrradiance*=${raw ? '0.' : 'uEnv'};\n#endif\n#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)\nradiance*=uEnv;\n#endif\n${raw ? 'irradiance=vec3(0.);' : ''}`);
    R('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + (raw ? `{reflectedLight.directDiffuse=vec3(0.);reflectedLight.directSpecular=vec3(0.);vec3 V=normalize(vViewPosition),dn=normal-geometryNormal;float rl=1.+1.5*dot(dn,normalize((viewMatrix*vec4(.2,1.,.1,0.)).xyz)+V*.35);float hl=exp(-length(vViewPosition)*.028);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(uAmb*clamp(rl,.35,1.9)+uHead*2.4*hl*(.25+.75*max(dot(normal,V),0.))*vec3(1.,.95,.84));${o.spec ? '' : 'reflectedLight.indirectSpecular*=.55;'}}` : '') + (o.end || ''));
    R('#include <fog_fragment>', '#ifdef USE_FOG\nfloat fd=length(vViewPosition);float ff=1.-exp(-pow(fd/fogFar*1.35,1.6));vec3 fc=fogColor+uSunC*pow(max(dot(normalize(-vViewPosition),uSunV),0.),7.)*.55;gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,clamp(ff,0.,1.));\n#endif\nif(!(dot(gl_FragColor.rgb,vec3(1.))<1e4))gl_FragColor.rgb=diffuseColor.rgb*.3;');
    s.fragmentShader = f; if (o.v) s.vertexShader = o.v(s.vertexShader);
  };
  m.customProgramCacheKey = () => 'k' + kind + (o.key || '') + (o.pack ? 'p' : '') + (o.spec ? 's' : ''); return m;
}
// 차체 표면: 철판 이음매, 스테인리스 골, 아래쪽 먼지와 빗물 자국, 살짝 우는 철판. vL은 차체 좌표
const CAR = { v: v => 'varying vec3 vL,vAy,vAz;\n' + v.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vAy=normalMatrix*vec3(0.,1.,0.);vAz=normalMatrix*vec3(0.,0.,1.);'),
  fd: `varying vec3 vL,vAy,vAz;float ch(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float cn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ch(i),ch(i+vec2(1.,0.)),f.x),mix(ch(i+vec2(0.,1.)),ch(i+1.),f.x),f.y);}
    float ln(float d,float w){float a=fwidth(d);return (1.-smoothstep(w,w+a*1.5+.0005,d))*clamp(w*2.5/(a+.0001),0.,1.);}float cDirt(){float e=vL.z+vL.x*2.;return clamp(smoothstep(1.75,.95,vL.y)*(.35+.75*cn(vec2(e*1.7,vL.y*3.)))+.42*smoothstep(.45,.95,cn(vec2(e*11.,vL.y*.7)))*smoothstep(2.1,1.2,vL.y)+smoothstep(3.22,3.5,vL.y)*(.4+.5*cn(vec2(e*2.3,vL.x*4.))),0.,1.);}
    float cSeam(){float z=abs(fract(vL.z/2.5+.25)-.5)*2.5,s=ln(z,.004);s=max(s,ln(abs(vL.y-1.22),.0035));s=max(s,ln(abs(vL.y-3.2),.006));return s*step(vL.y,3.25);}float cBead(){return smoothstep(1.02,1.04,vL.y)*smoothstep(1.2,1.18,vL.y)+smoothstep(1.76,1.78,vL.y)*smoothstep(1.9,1.88,vL.y);}`,
  map: '#include <map_fragment>\nfloat cD=cDirt();diffuseColor.rgb*=1.-.55*cSeam();diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.46,.4)+vec3(.018,.015,.012),cD*.6);', rough: 'roughnessFactor=mix(roughnessFactor,.82,cD*.7);metalnessFactor*=1.-cD*.5;',
  nrm: 'float bf=1.-smoothstep(.006,.03,fwidth(vL.y));normal=normalize(normal+vAz*(cn(vL.zy*vec2(1.1,1.9))-.5)*.05+vAy*((cn(vL.zy*vec2(1.6,2.7)+7.)-.5)*.05+CBEAD*cos(vL.y*209.)*.35*bf));' };
const carSkin = (key, bead) => ({ key, v: CAR.v, fd: CAR.fd, map: CAR.map, rough: '', nrm: CAR.nrm.replace('CBEAD', bead ? 'cBead()' : '0.'), mr: CAR.rough });
const std = (p, k, o) => inject(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: .85, metalness: 0, ...p }), k, o);
function makeMaterials() {
  const v2 = k => new THREE.Vector2(k, k), T = itex, C = (k, r) => T(k, r, true); UN.uGr2.value = T('ground_c', 5);
  const gm = 'vec4 g1=mapTexelToLinear(texture2D(map,vUv));vec4 g2=pow(texture2D(uGr2,vUv*.61),vec4(2.2));float gn=texture2D(uGr2,vUv*.043).g,gq=texture2D(uGr2,vUv*.0091).g;float gk=smoothstep(.42,.72,gn*.6+gq*.5);diffuseColor*=mix(g1,g2*1.1,gk)*(.72+.62*texture2D(uGr2,vUv*.021).g);';
  const M = GLX.M = {
    gnd: std({ map: C('grass_c', 3.2), normalMap: T('grass_n', 3.2), normalScale: v2(.9), roughness: .95 }, 'gnd', { fd: 'uniform sampler2D uGr2;', map: gm, key: 'g' }),
    bal: std({ map: C('ballast_c', 1.7), normalMap: T('ballast_n', 1.7), normalScale: v2(1.1), roughness: .9 }, 'gnd'),
    urb: std({ map: C('asph_c', 6), normalMap: T('conc_n', 6), normalScale: v2(.4), roughness: .85 }, 'gnd', { fd: 'uniform sampler2D uGr2;', key: 'u', map: 'vec4 g1=mapTexelToLinear(texture2D(map,vUv));vec2 pu=vUv*20.;vec2 pg=abs(fract(pu)-.5);float gq=texture2D(uGr2,vUv*.03).g;float pv=step(.52,gq);diffuseColor*=vec4(mix(g1.rgb*.75,vec3(.62,.6,.57)*(.85+.3*fract(sin(dot(floor(pu),vec2(12.9,78.2)))*437.5))*(.6+.4*step(max(pg.x,pg.y),.47)),pv*.8)*(.75+.5*gq),1.);' }),
    road: std({ map: C('asph_c', 4), normalMap: T('asph_n', 4), normalScale: v2(.5), roughness: .82 }, 'gnd'),
    con: std({ map: C('conc_c', 5), normalMap: T('conc_n', 5), normalScale: v2(.8), roughness: .88 }, 'lit'),
    pnt: std({ map: C('conc_c', 9), normalMap: T('conc_n', 9), normalScale: v2(.25), roughness: .75 }, 'lit'),
    flo: std({ map: C('floor_c', 2.4), normalMap: T('floor_n', 2.4) }, 'lit', { pack: 1 }), tac: std({ map: C('tact_c', .6), normalMap: T('tact_n', .6) }, 'lit', { pack: 1 }),
    lit: std({ roughness: .62 }, 'lit'), stl: std({ map: C('steel_c', .7), roughness: .34, metalness: .92 }, 'lit'), rail: std({ roughness: .22, metalness: .95 }, 'lit'),
    raw: std({ map: C('conc_c', 5), normalMap: T('conc_n', 5), normalScale: v2(1), roughness: .8 }, 'raw'), tile: std({ map: C('tile_c', 1.6), normalMap: T('tile_n', 1.6) }, 'raw', { pack: 1, spec: 1 }),
    rflo: std({ map: C('floor_c', 2.4), normalMap: T('floor_n', 2.4) }, 'raw', { pack: 1, spec: 1 }), rtac: std({ map: C('tact_c', .6), normalMap: T('tact_n', .6) }, 'raw', { pack: 1 }), rbal: std({ map: C('ballast_c', 1.7), normalMap: T('ballast_n', 1.7) }, 'raw'),
    rlit: std({ roughness: .55 }, 'raw'), rstl: std({ map: C('steel_c', .7), roughness: .3, metalness: .9 }, 'obj'), rrail: std({ roughness: .22, metalness: .9 }, 'raw', { spec: 1 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), glass: std({ color: 0x7f9490, transparent: true, opacity: .16, roughness: .04, metalness: 0, depthWrite: false, envMapIntensity: 1.0 }, 'obj', { key: 'gl', end: 'diffuseColor.a=clamp(diffuseColor.a+dot(reflectedLight.indirectSpecular+reflectedLight.directSpecular,vec3(.5)),0.,.9);' }),
    water: std({ vertexColors: false, color: 0x16323a, roughness: .07, metalness: .1 }, 'obj', { key: 'wa', nrm: 'vec2 wp=vWp*.35;float wa=sin(wp.x*2.1+uT*1.1)+sin(wp.y*2.7-uT*.9)+.6*sin((wp.x+wp.y)*5.3+uT*2.1),wb=cos(wp.x*1.7-uT*.8)+cos(wp.y*3.1+uT*1.3)+.6*cos((wp.x-wp.y)*6.1+uT*1.7);normal=normalize(normal+(viewMatrix*vec4(wa*.022,0.,wb*.022,0.)).xyz);', fd: 'varying vec2 vWp;', v: s => 'varying vec2 vWp;\n' + s.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position.xz;') })
  };
  M.frs = M.gnd; ['apt', 'office', 'villa', 'shop'].forEach((k, i) => { M['b' + i] = std({ side: THREE.FrontSide, map: C('f_' + k + '_c', 24), roughness: .8 }, 'lit', { key: 'fac', u: { tM: { value: T('f_' + k + '_m', 24) } }, fd: 'uniform sampler2D tM;', rough: 'vec3 fm=texture2D(tM,vUv).rgb;roughnessFactor=mix(roughnessFactor,.06,fm.r);', end: 'reflectedLight.indirectSpecular*=1.+fm.r*3.;float fid=floor(vUv.x*8.)*7.3+floor(vUv.y*8.)*3.1;float on=step(.62,fm.g+fract(sin(fid)*43.7)*.3-.12)*step(.02,fm.g)*fm.r;reflectedLight.indirectDiffuse+=(diffuseColor.rgb*1.1+.10)*on*uLit*(.35+.65*fract(sin(fid*1.7)*91.3))*mix(vec3(1.,.72,.42),vec3(.85,.92,1.),step(.72,fract(fm.g*7.+fid)))*1.6;' }); });
  M.shop = std({ map: shopTex(), roughness: .4 }, 'lit', { key: 'shop', end: 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*uLit*1.9;' });
  M.sgn = inject(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: .3 }), 'obj');
}

// ---------- 환경 반사 ----------
function envRoom(k) { // 지하 공간의 반사 환경
  const s = new THREE.Scene(), b = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  const w = k ? .36 : .07; b(24, .1, 60, 0, -2, 0, [w * .6, w * .6, w * .58]); b(24, .1, 60, 0, 3, 0, [w * .8, w * .8, w * .8]); for (const e of [-1, 1]) { b(.1, 5, 60, e * 12, .5, 0, [w, w, w * .97]); b(24, 5, .1, 0, .5, e * 30, [w * .4, w * .4, w * .4]); for (let z = -28; z < 30; z += 5) b(.5, .06, k ? 4.4 : 1.2, e * (k ? 6 : 9), k ? 2.85 : 1.6, z, k ? [6, 5.9, 5.6] : [3, 2.7, 2.2]); if (k) b(.6, .5, 60, e * 3, 1.4, 0, [.5, .5, .5]); } return s;
}
function updateEnv(key) { // 하늘이 바뀌면 반사 환경을 다시 굽는다
  const X = GLX; if (!X.pm) { X.pm = new THREE.PMREMGenerator(X.ren); X.envTu = X.pm.fromScene(envRoom(0), .03).texture; X.envSt = X.pm.fromScene(envRoom(1), .02).texture; X.skyS = new THREE.Scene(); X.skyM = new THREE.Mesh(X.sky.geometry, X.sky.material); X.skyS.add(X.skyM); X.floorM = new THREE.Mesh(new THREE.CircleGeometry(4900, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); X.floorM.position.y = -40; X.skyS.add(X.floorM); }
  if (X.envKey === key) return; X.envKey = key; const u = X.sky.material.uniforms; X.floorM.material.color.copy(u.hor.value).multiplyScalar(UN.uSnow.value ? .75 : .32); u.env.value = 1; const o = X.pm.fromScene(X.skyS, 0, 1, 9000); u.env.value = 0; if (X.envRT) X.envRT.dispose(); X.envRT = o; X.envSky = o.texture;
}

// ---------- 후처리 ----------
const FSV = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
function initPost() {
  const X = GLX, P = X.post = { sc: new THREE.Scene(), cam: new THREE.Camera(), mode: gset.lite ? 2 : 0 }, sh = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FSV, fragmentShader: 'varying vec2 v;' + f, depthTest: false, depthWrite: false }), U = v => ({ value: v }); P.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); P.q.frustumCulled = false; P.sc.add(P.q);
  P.ao = sh({ tD: U(null), pi: U(new THREE.Matrix4()), pj: U(new THREE.Matrix4()), rs: U(new THREE.Vector2()) }, `uniform sampler2D tD;uniform mat4 pi,pj;uniform vec2 rs;
    vec3 P(vec2 u){vec4 p=pi*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return p.xyz/p.w;}
    void main(){vec3 p=P(v);if(-p.z>170.){gl_FragColor=vec4(1.,1.,1.,1.);return;}vec2 e=1./rs;vec3 a=P(v+vec2(e.x,0.))-p,b=p-P(v-vec2(e.x,0.)),c=P(v+vec2(0.,e.y))-p,d=p-P(v-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
    float r=.9,o=0.,w=r*pj[1][1]*.5/max(-p.z,.6);float s=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;
    for(int i=0;i<12;i++){float t=(float(i)+.5)/12.;float g=s+float(i)*2.4;vec2 q=v+vec2(cos(g)*rs.y/rs.x,sin(g))*min(w,.22)*t;vec3 k=P(q)-p;float l=length(k);o+=max(dot(k,n)/max(l,.001)-.12,0.)*smoothstep(r*1.4,r*.4,l);}
    o=1.-clamp(o/12.*2.6,0.,1.);gl_FragColor=vec4(mix(o,1.,smoothstep(90.,170.,-p.z)),clamp(-p.z/200.,0.,1.),0.,1.);}`);
  P.dn = sh({ t: U(null), e: U(new THREE.Vector2()), th: U(0) }, 'uniform sampler2D t;uniform vec2 e;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 q=min(texture2D(t,v+e*(vec2(mod(float(i),2.),floor(float(i)/2.))*2.-1.)).rgb,vec3(30.));if(th>0.){float l=max(q.r,max(q.g,q.b));q*=max(l-th,0.)/max(l,.001);}c+=q/(1.+(th>0.?max(q.r,max(q.g,q.b))*.15:0.));}gl_FragColor=vec4(c*.25,1.);}');
  P.up = sh({ t: U(null), t2: U(null), e: U(new THREE.Vector2()) }, 'uniform sampler2D t,t2;uniform vec2 e;void main(){vec3 c=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){float w=(2.-abs(float(x)))*(2.-abs(float(y)))/16.;c+=texture2D(t,v+e*vec2(float(x),float(y))).rgb*w;}gl_FragColor=vec4(texture2D(t2,v).rgb+c*.85,1.);}');
  P.out = sh({ t: U(null), b: U(null), a: U(null), ex: U(1), bl: U(1), q: U(2), sun: U(new THREE.Vector3()), sc: U(new THREE.Color()), wm: U(0), tm: U(0), mb: U(new THREE.Vector3()), ar: U(new THREE.Vector2()) }, `uniform sampler2D t,b,a;uniform vec3 mb;uniform float ex,bl,q,wm,tm;uniform vec3 sun,sc;uniform vec2 ar;
    vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
    void main(){vec3 c=texture2D(t,v).rgb;if(q>1.5&&mb.z>0.){float z=texture2D(a,v).g*200.;if(z>2.6){vec2 d=(v-mb.xy)*min(mb.z/z,.09);float n=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),w=1.;for(int i=0;i<7;i++){vec2 u=v-d*((float(i)+n)/7.-.5);float k=step(2.6,texture2D(a,u).g*200.);c+=min(texture2D(t,u).rgb,vec3(12.))*k;w+=k;}c/=w;}}if(q>1.5){vec2 z=texture2D(a,v).rg;float s=0.,w=0.;for(int x=-1;x<3;x++)for(int y=-1;y<3;y++){vec2 k=texture2D(a,v+(vec2(float(x),float(y))-.5)*ar).rg;float g=max(.02,1.-abs(k.y-z.y)*200./(1.+z.y*20.));s+=k.x*g;w+=g;}float ao=s/w;float l=dot(c,vec3(.3));c*=mix(mix(ao,1.,.12),1.,smoothstep(.9,3.,l));}
    if(q>.5){vec3 g=texture2D(b,v).rgb;c+=g*bl;if(sun.z>0.&&q>1.5){vec2 d=(sun.xy-v)/18.;vec2 u=v;float r=0.,k=1.;for(int i=0;i<18;i++){u+=d;r+=dot(texture2D(b,u).rgb,vec3(.33))*k;k*=.94;}c+=sc*r*sun.z*.028;}}
    c=aces(c*ex*1.7);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.04-.34*clamp((c.g-max(c.r*.93,c.b))/max(c.g,.05)*2.2,0.,1.));c=mix(c,c*c*(3.-2.*c),.22);c*=mix(vec3(.97,1.,1.035),vec3(1.03+wm*.02,1.,.955),smoothstep(.1,.75,l));
    vec2 p=v-.5;c*=1.-dot(p,p)*.42;c=pow(max(c,0.),vec3(1./2.2));c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.9898,78.233)))*43758.5453)-.5)*.016;gl_FragColor=vec4(c,1.);}`);
}
function sizePost(w, h) { // 화면 크기에 맞춘 중간 그림판
  const X = GLX, P = X.post; if (P.w === w && P.h === h && P.lv === X.q) return; P.w = w; P.h = h; P.lv = X.q; for (const r of [P.rt, P.art, ...(P.b || []), ...(P.u || [])]) r && r.dispose();
  const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, ms = X.ren.capabilities.isWebGL2 && !P.mode; P.rt = ms ? new THREE.WebGLMultisampleRenderTarget(w, h, o) : new THREE.WebGLRenderTarget(w, h, o); if (ms) P.rt.samples = X.q > 0 ? 4 : 2;
  P.ok = ms && X.q > 1; if (P.ok) { P.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); P.art = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); } else P.art = null;
  P.b = []; P.u = []; for (let i = 0; i < 5; i++) { const a = Math.max(2, w >> i + 1), b = Math.max(2, h >> i + 1); P.b.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); if (i < 4) P.u.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); }
}
const P_ = (T, d) => P(T, d); // renderPost 안에서는 P가 다른 뜻이다
function renderPost(c, sunDir, night) {
  const X = GLX, P = X.post, R = X.ren, s = R.getDrawingBufferSize(new THREE.Vector2()); sizePost(s.x, s.y); const go = (m, t) => { P.q.material = m; R.setRenderTarget(t); R.render(P.sc, P.cam); };
  if (P.mode === 2) { if (!P.dir) { P.dir = 1; R.toneMapping = THREE.ACESFilmicToneMapping; R.outputEncoding = THREE.sRGBEncoding; X.scene.traverse(o => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; }); } R.toneMappingExposure = X.expo * 1.5; R.setRenderTarget(null); R.render(X.scene, c); return glCheck(); }
  R.setRenderTarget(P.rt); R.render(X.scene, c); const sm = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; const O = P.out.uniforms, t = P.rt.texture;
  if (P.ok) { const u = P.ao.uniforms; u.tD.value = P.rt.depthTexture; u.pi.value.copy(c.projectionMatrixInverse); u.pj.value.copy(c.projectionMatrix); u.rs.value.set(s.x >> 1, s.y >> 1); go(P.ao, P.art); O.a.value = P.art.texture; O.ar.value.set(2 / s.x, 2 / s.y); }
  if (X.q > 0 && !P.mode) { let src = t; P.b.forEach((r, i) => { P.dn.uniforms.t.value = src; P.dn.uniforms.e.value.set(.5 / (i ? P.b[i - 1].width : s.x), .5 / (i ? P.b[i - 1].height : s.y)); P.dn.uniforms.th.value = i ? 0 : 1.15; go(P.dn, r); src = r.texture; }); for (let i = 3; i >= 0; i--) { P.up.uniforms.t.value = src; P.up.uniforms.t2.value = P.b[i].texture; P.up.uniforms.e.value.set(1 / P.b[i + 1].width, 1 / P.b[i + 1].height); go(P.up, P.u[i]); src = P.u[i].texture; } O.b.value = src; }
  const p = sunDir.clone().multiplyScalar(1000).add(c.position).project(c), f = new THREE.Vector3(); c.getWorldDirection(f); const vis = f.dot(sunDir) > .1 && !D.tunC ? clamp(1.3 - Math.max(Math.abs(p.x), Math.abs(p.y)), 0, 1) * WX[D.wx].sun * (1 - night) : 0;
  O.t.value = t; O.ex.value = X.expo; O.bl.value = .09 + night * .06; O.q.value = P.ok ? 2 : X.q > 0 && !P.mode ? 1 : 0; { let z = 0; if (P.ok && D.cam === 0 && D.pv == null && D.v > 3 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const h = P_(D.T, D.d + 260), o = X.og, q2 = o && new THREE.Vector3(h.x - o.x, 2.4, -(h.y - o.y)).project(c); if (q2 && q2.z < 1) { O.mb.value.set(q2.x * .5 + .5, q2.y * .5 + .5, D.v * .022); z = 1; } } if (!z) O.mb.value.z = 0; } O.sun.value.set(p.x * .5 + .5, p.y * .5 + .5, vis); O.sc.value.copy(X.sun.color); O.wm.value = 1 - night; O.tm.value = (O.tm.value + 7.31) % 1000; go(P.out, null); R.shadowMap.autoUpdate = sm; glCheck();
}
function renderPip(c, w, h) { // 작은 모니터: 캔버스 왼쪽 아래에 가볍게 그린다 (곧 본 화면이 덮는다)
  const X = GLX, P = X.post, R = X.ren, pr = R.getPixelRatio(), vp = R.getViewport(new THREE.Vector4()), sm = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; const small = () => R.setViewport(0, 0, w / pr, h / pr);
  if (P.mode === 2) { R.setRenderTarget(null); small(); R.render(X.scene, c); }
  else { if (!P.pip || P.pip.width !== w || P.pip.height !== h) { if (P.pip) P.pip.dispose(); P.pip = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); } R.setRenderTarget(P.pip); R.render(X.scene, c); const O = P.out.uniforms; O.t.value = P.pip.texture; O.ex.value = X.expo; O.bl.value = 0; O.q.value = 0; O.mb.value.z = 0; O.sun.value.set(0, 0, 0); P.q.material = P.out; R.setRenderTarget(null); small(); R.render(P.sc, P.cam); }
  R.setViewport(vp); R.shadowMap.autoUpdate = sm; }
function glCheck() { // 처음 몇 장면이 새까맣게 나오면 이 기기에 맞는 쉬운 방식으로 바꾼다
  const P = GLX.post; P.n = (P.n || 0) + 1; if (P.n !== 4 && P.n !== 14 && P.n !== 40) return; const gl = GLX.ren.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(4); let mx = 0; for (let i = 0; i < 25; i++) { gl.readPixels(w * (.1 + .2 * (i % 5)) | 0, h * (.5 + .1 * (i / 5 | 0)) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); mx = Math.max(mx, b[0], b[1], b[2]); }
  if (mx > 10) return; if (P.mode < 2) { P.mode++; P.lv = -1; P.n = 0; if (P.mode === 2) { gset.lite = 1; gsave(); } } else if (P.n === 40 && D) say('이 기기의 브라우저에서 3D 화면을 그리지 못하고 있습니다. 다른 브라우저로 열어 보세요.', false);
}
function glLost() { // 그래픽 메모리가 모자라 화면이 꺼졌을 때
  gset.lite = 1; gsave(); const c = $('#lesson'); if (!D) return; D.hold = 'lost'; c.innerHTML = '<h3>3D 화면이 꺼졌습니다</h3><p>기기의 그래픽 메모리가 모자랐습니다. 새로 고치면 가벼운 화면으로 열립니다.</p><div><button class="go">새로 고침</button></div>'; c.hidden = false; c.onclick = e => { if (e.target.tagName === 'BUTTON') location.reload(); }; }

// ---------- 군중 ----------
const NB = 25, PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 9, 3, 11, 12, 13, 14, 0, 16, 17, 18, 0, 20, 21, 22], WRAP = 2048; // 25번째 뼈는 손에 든 휴대폰
function initPeople() { // 남녀별 동작을 사람마다 체형에 맞춰 뼈 행렬로 풀고, 그림에 담아 그래픽 카드가 자세를 계산한다
  const X = GLX, H = AS.ph, b = AS.pb, rows = H[0].rows, tw = NB * 3, cols = Math.ceil(rows * H.length / WRAP), data = new Float32Array(tw * cols * WRAP * 4), R = new Float64Array(24 * 9), P3 = new Float64Array(72);
  X.ppl = H.map((h, ci) => {
    const geo = (o, V, I) => { const g = new THREE.InstancedBufferGeometry(), p = new Int16Array(b, o, V * 3), f = new Float32Array(V * 3); for (let i = 0; i < V * 3; i++) f[i] = p[i] / 32767 * 2.4; let q = o + V * 6; const u = new Uint16Array(b.slice(q, q + V * 4)); q += V * 4; const n = new Int8Array(b.slice(q, q + V * 3)); q += V * 3; const j = new Uint8Array(b.slice(q, q + V * 4)); q += V * 4; const w = new Uint8Array(b.slice(q, q + V * 4)); q += V * 4; q += (V * 21) % 2; const ix = new Uint16Array(b.slice(q, q + I * 2)); g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('sJ', new THREE.BufferAttribute(j, 4)); g.setAttribute('sW', new THREE.BufferAttribute(w, 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
    const Z = new Float32Array(b.slice(h.b, h.b + 24 * 15 * 4)), m = new Int16Array(b.slice(h.mo, h.mo + rows * 99 * 2)), hold = new Uint8Array(rows); for (const k of ['phone', 'sitphone']) hold.fill(1, h.clips[k][0], h.clips[k][0] + h.clips[k][1]);
    for (let r = 0; r < rows; r++) { const gr = ci * rows + r, at = ((gr % WRAP) * tw * cols + Math.floor(gr / WRAP) * tw) * 4;
      for (let k = 0; k < 24; k++) { const o = r * 99 + k * 4; let w = m[o], x = m[o + 1], y = m[o + 2], z = m[o + 3]; const l = 1 / Math.hypot(w, x, y, z), a = k * 9, p = PAR[k]; w *= l; x *= l; y *= l; z *= l; R[a] = 1 - 2 * (y * y + z * z); R[a + 1] = 2 * (x * y - w * z); R[a + 2] = 2 * (x * z + w * y); R[a + 3] = 2 * (x * y + w * z); R[a + 4] = 1 - 2 * (x * x + z * z); R[a + 5] = 2 * (y * z - w * x); R[a + 6] = 2 * (x * z - w * y); R[a + 7] = 2 * (y * z + w * x); R[a + 8] = 1 - 2 * (x * x + y * y);
        for (let e = 0; e < 3; e++) { P3[k * 3 + e] = p < 0 ? m[r * 99 + 96 + e] / 32767 * 2 * h.h0 : R[p * 9 + e * 3] * Z[k * 15] + R[p * 9 + e * 3 + 1] * Z[k * 15 + 1] + R[p * 9 + e * 3 + 2] * Z[k * 15 + 2] + P3[p * 3 + e]; for (let c = 0; c < 4; c++) { const q = k * 15 + 3 + c; data[at + (k * 3 + e) * 4 + c] = R[a + e * 3] * Z[q] + R[a + e * 3 + 1] * Z[q + 4] + R[a + e * 3 + 2] * Z[q + 8] + (c === 3 ? P3[k * 3 + e] : 0); } } }
      if (hold[r]) data.copyWithin(at + 72 * 4, at + 14 * 12, at + 15 * 12); }
    const map = itex(h.n, 0, true); map.flipY = false; map.anisotropy = 4; return { h, hi: geo(h.o, h.v, h.i), lo: geo(h.lo[0], h.lo[1], h.lo[2]), map };
  });
  const bt = new THREE.DataTexture(data, tw * cols, WRAP, THREE.RGBAFormat, THREE.FloatType); bt.magFilter = bt.minFilter = THREE.NearestFilter; bt.generateMipmaps = false; bt.needsUpdate = true;
  X.bones = { data, tw, cols }; fltPeople();
  const vs = (s, dep) => `attribute vec4 sJ,sW,iA;attribute vec2 iB;uniform highp sampler2D tB;uniform float uT;
    vec4 bt(float b,float r,float y){int R=int(r+.5);return texelFetch(tB,ivec2(R/${WRAP}*${tw}+int(b*3.+y+.5),R%${WRAP}),0);}
    mat4 bm(float r){vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);for(int i=0;i<4;i++){float w=i==0?sW.x:i==1?sW.y:i==2?sW.z:sW.w,j=i==0?sJ.x:i==1?sJ.y:i==2?sJ.z:sJ.w;if(w>0.){a+=bt(j,r,0.)*w;b+=bt(j,r,1.)*w;c+=bt(j,r,2.)*w;}}return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.)));}
    mat4 pose(){float f=fract(iA.z+uT*iA.w)*iA.y,i=floor(f);mat4 A=bm(iA.x+i),B=bm(iA.x+mod(i+1.,iA.y));mat4 M=A*(1.-f+i)+B*(f-i);float k=clamp((uT-iB.y)*3.5,0.,1.);if(k<1.)M=bm(iB.x)*(1.-k)+M*k;return M;}\n` + s.replace(dep ? '~' : '#include <beginnormal_vertex>', 'mat4 PM=pose();vec3 objectNormal=mat3(PM)*normal;').replace('#include <begin_vertex>', (dep ? 'mat4 PM=pose();' : '') + 'vec3 transformed=(PM*vec4(position,1.)).xyz;');
  X.pplG = new THREE.Group(); X.scene.add(X.pplG);
  X.ppl.forEach((c, ci) => { const u = { tB: { value: bt } }, cut = { map: c.map, alphaTest: .42, side: THREE.DoubleSide }; c.mat = inject(new THREE.MeshStandardMaterial({ ...cut, roughness: .78, envMapIntensity: 1.05 }), 'obj', { key: 'ppl', u, v: v => vs(v), end: 'reflectedLight.indirectSpecular*=.6;' });
    c.dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...cut }); c.dep.onBeforeCompile = s => { Object.assign(s.uniforms, u, UN); s.vertexShader = vs(s.vertexShader, 1); }; c.dep.customProgramCacheKey = () => 'pd';
    c.mk = (lo, cap) => { const g = (lo ? c.lo : c.hi).clone(); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2)); const m = new THREE.InstancedMesh(g, c.mat, cap); m.customDepthMaterial = c.dep; m.frustumCulled = false; m.count = 0; m.cap = cap; return m; };
    c.mesh = [c.mk(0, 40), c.mk(1, 140)]; c.mesh[0].castShadow = true; c.mesh.forEach(m => { m.receiveShadow = true; X.pplG.add(m); }); });
  X.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(64, 64, g => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.75)'); q.addColorStop(.45, 'rgba(0,0,0,.35)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1200); X.blob.frustumCulled = false; X.blob.count = 0; X.blob.renderOrder = 1; X.pplG.add(X.blob);
}
const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
function setClip(p, k) { // 동작 전환: 직전 자세에서 부드럽게 이어 간다
  if (p.clip === k) return; const h = AS.ph[p.c], t = UN.uT.value, base = (h.bc ?? p.c) * h.rows; if (p.clip) { const f = ((p.ph + t * p.rate) % 1 + 1) % 1; p.pr = p.a0 + Math.floor(f * p.an); p.pt = t; } else { p.pr = 0; p.pt = -9; }
  const [s, n, d] = h.clips[k]; p.clip = k; p.a0 = base + s; p.an = n; p.rate = (k === 'walk' || k === 'cuffwalk' || k === 'carry' ? (p.run ? 1.2 : p.wv || 1.25) / 1.32 : k === 'run' ? (p.wv || 3) / 3.1 : 1) / d; p.ph = (k === 'miss' ? 0 : p.q || 0) - t * p.rate;
}
// 승객 한 명의 위치와 동작. o: 문이 열린 뒤 지난 초(음수면 열차 없음)
function personAt(p, now, o) {
  if (p.mode === 'stroll') { const L = p.len, s = now * p.wv + p.q * L * 2, m = ((s % (2 * L)) + 2 * L) % (2 * L); return { d: p.d + (m < L ? m : 2 * L - m), lat: p.lat, r: m < L ? 0 : Math.PI, k: 'walk' }; }
  if (p.path && o >= 0) { const Q = p.path; let t = o - p.t0; if (t > 0) { for (let i = 0; i < Q.length - 1; i++) { const [a, b] = [Q[i], Q[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), T = l / p.wv; if (t < T) { const f = t / T; return { d: a[0] + (b[0] - a[0]) * f, lat: a[1] + (b[1] - a[1]) * f, r: Math.atan2(b[1] - a[1], b[0] - a[0]), k: 'walk' }; } t -= T; } if (p.end) return { hide: 1 }; const z = Q[Q.length - 1]; return { d: z[0], lat: z[1], r: p.r, k: p.stand }; } }
  return { d: p.d, lat: p.lat, r: p.r, k: p.stand, y: p.y };
}
function drawCrowd(T, og, camPos, side, cur) { // 가까우면 정밀, 멀면 가벼운 모형
  const X = GLX, now = UN.uT.value, o3 = X.o3 || (X.o3 = new THREE.Object3D()), q = X.q, far = [60, 95, 190][q], near = X.nr = Math.min(X.nr || 99, [7, 14, 26][q]), cap = [[8, 40], [16, 80], [40, 140]][q]; const gl = D.cam >= 4 ? (.12 + .3 * (X.night || 0)) * (1 - .86 * (D.blk || 0)) : 0; X.ppl.forEach(c => { if (!c.mat.emissiveMap && c.mat.map) { c.mat.emissiveMap = c.mat.map; c.mat.needsUpdate = true; } c.mat.emissive.setScalar(gl); c.mesh.forEach(m => { m.count = 0; }); }); let nb = 0; const cur0 = T.all.indexOf(T.stn[D.i]);
  const put = (p, x, y, z, ry, k, blob) => { const l = Math.hypot(x - camPos.x, z - camPos.z); if (l > far || l < (D.cam === 5 ? 1.1 : D.cam === 4 ? (D.ld > .6 ? 1.05 : 1.6) : 1.7) && !isSit(k)) return; setClip(p, k); const c = X.ppl[p.c]; let m = c.mesh[l < near ? 0 : 1]; if (m.count >= cap[l < near ? 0 : 1]) { m = c.mesh[1]; if (m.count >= cap[1]) return; } const i = m.count++; o3.position.set(x, y, z); o3.rotation.y = ry; o3.scale.setScalar(p.s); o3.updateMatrix(); o3.matrix.toArray(m.instanceMatrix.array, i * 16); const g = m.geometry.attributes; g.iA.setXYZW(i, p.a0, p.an, p.ph, p.rate); g.iB.setXY(i, p.pr, p.pt); if (blob && nb < 1200) { o3.position.y += .012; o3.rotation.y = 0; o3.scale.set(k === 'walk' ? 1.05 : .85, 1, .85); o3.updateMatrix(); o3.matrix.toArray(X.blob.instanceMatrix.array, nb++ * 16); } };
  for (const g of X.chunks.values()) for (const p of g.userData.people) { if (D.ev && D.ev.st === 'on') makeRoom(p); const sh = fltShut(), act = D.st === 'dwell' && !sh && D.i < D.to && p.st === cur && p.e === side && (p.aim || (aimDoor(p), 1)), a = act ? personAt(p, now, D.openT) : (sh || D.st === 'run') && D.openT > 0 && p.st === cur0 && p.e === side ? leftBehind(p, now) : p.gone ? { hide: 1 } : personAt(p, now, -1); if (act && a.hide) p.gone = 1; if (a.hide) continue; const h = P(T, a.d), x = h.x + h.dy * LX(T, a.d, a.lat) - og.x, z = -(h.y - h.dx * LX(T, a.d, a.lat) - og.y); put(p, x, p.e ? pfY(T, a.d, a.lat, a.y ?? p.y0) : a.y ?? p.y0, z, Math.atan2(h.dx, -h.dy) - a.r, habit(p, a.k, 'out'), 1); }
  for (const p of D.runs || []) { const w = runnerAt(p); if (!w) continue; const h = P(T, w.d); put(p, h.x + h.dy * LX(T, w.d, w.lat) - og.x, pfY(T, w.d, w.lat, w.y), -(h.y - h.dx * LX(T, w.d, w.lat) - og.y), Math.atan2(h.dx, -h.dy) - w.h, w.stand, 1); }
  drawEvent(put, T, og);
  for (const L of X.riders || []) { const e = L.o.matrixWorld.elements, ry = Math.atan2(e[8], e[10]), away = Math.hypot(e[12] - camPos.x, e[14] - camPos.z) > X.model.cl * (q ? 1.2 : .8), hop = away && (D.cam !== 3 || !q) ? 2 : 1; /* 멀리 있는 칸은 듬성듬성 그린다 */ for (let i = 0; i < (L.on ? L.on.length : Math.min(L.n, 80)); i += hop) { const p = L.on ? L.on[i] : L.p[i], w = L.on ? riderAt(p) : p; if (!w) continue; if (w.d != null) { const h = P(T, w.d); put(p, h.x + h.dy * LX(T, w.d, w.lat) - og.x, pfY(T, w.d, w.lat, w.y), -(h.y - h.dx * LX(T, w.d, w.lat) - og.y), Math.atan2(h.dx, -h.dy) - w.h, w.stand, 1); continue; } const x = e[0] * w.x + e[8] * w.z + e[12], z = e[2] * w.x + e[10] * w.z + e[14]; put(p, x, w.y + e[13], z, ry + (w === p && p.face != null ? p.face : w.r), w === p ? habit(p, p.stand, 'in') : w.stand, 0); }
    if (L.on) for (const p of D.walk || []) { const w = walkerAt(p); if (w && L.o === X.model.own[w.i]) put(p, e[0] * w.x + e[8] * w.z + e[12], w.y + e[13], e[2] * w.x + e[10] * w.z + e[14], ry + w.r, w.k, 0); } if (L.on && D.ev) drawEvent(put, T, og, e, ry, X.model.own.indexOf(L.o)); }
  { let n = 0; X.ppl.forEach(c => n += c.mesh[0].count); const M = [14, 34, 64][q]; if (n > M) X.nr = Math.max(4, X.nr * Math.max(.7, Math.sqrt(M / n))); else if (n < M * .8) X.nr *= 1.02; } // 붐비는 승강장에서는 정밀한 모형을 가까운 사람에게만 쓴다
  X.ppl.forEach(c => c.mesh.forEach(m => { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iA.needsUpdate = m.geometry.attributes.iB.needsUpdate = true; } })); X.blob.count = nb; X.blob.instanceMatrix.needsUpdate = true;
}
