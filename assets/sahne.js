/* Yorunge Sahne — Kutuphanesiz WebGL1 gercekci ISS Dunya ve yildiz cizicisi */
(function (global) {
  'use strict';

  var RAD = Math.PI / 180, IKI_PI = Math.PI * 2;
  var R = 6371.0, ALT = 420.0, RCAM = (R + ALT) / R, S0 = Math.sqrt(RCAM * RCAM - 1.0);
  var SIN_UFUK = S0 / RCAM, COS2_UFUK = 1.0 - SIN_UFUK * SIN_UFUK, UFUK_ACI = Math.asin(SIN_UFUK);
  var EGIM = -13.0 * RAD, C_EG = Math.cos(EGIM), S_EG = Math.sin(EGIM);
  var UFUK_A = C_EG * C_EG - SIN_UFUK * SIN_UFUK, OMEGA = 6.8 / R;

  function capraz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nokta(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function birim(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function baz(enlem, boylam) {
    var a = enlem * RAD, o = boylam * RAD, ca = Math.cos(a);
    var up = [ca * Math.cos(o), ca * Math.sin(o), Math.sin(a)], e = [-Math.sin(o), Math.cos(o), 0];
    return { up: up, e: e, n: capraz(up, e) };
  }

  // Buyuk cember rotasi: 30.8K 34.5D baslangic, 75 derece yon, 6.8 km/sn yer hizi
  var basBaz = baz(30.8, 34.5), YON_R = 75.0 * RAD, C_YON = Math.cos(YON_R), S_YON = Math.sin(YON_R);
  var P0 = basBaz.up;
  var T0 = [basBaz.n[0] * C_YON + basBaz.e[0] * S_YON, basBaz.n[1] * C_YON + basBaz.e[1] * S_YON, basBaz.n[2] * C_YON + basBaz.e[2] * S_YON];
  function upKonum(sn) {
    var d = OMEGA * sn, cd = Math.cos(d), sd = Math.sin(d);
    return [P0[0] * cd + T0[0] * sd, P0[1] * cd + T0[1] * sd, P0[2] * cd + T0[2] * sd];
  }
  function boylamDerece(u) { return Math.atan2(u[1], u[0]) / RAD; }

  // 74D bitis suresini sabit 30 adimlik ikiye bolmeyle bul
  var T_SON = (function () {
    var a = 0, b = 900, m;
    for (var i = 0; i < 30; i++) { m = (a + b) * 0.5; if (boylamDerece(upKonum(m)) < 74.0) a = m; else b = m; }
    return (a + b) * 0.5;
  })();

  function gmstHesapla(zaman) {
    var t = (zaman instanceof Date && isFinite(zaman.getTime())) ? zaman.getTime() : Date.now();
    var deg = (280.46061837 + 360.98564736629 * (t / 86400000.0 + 2440587.5 - 2451545.0)) % 360.0;
    return (deg < 0 ? deg + 360.0 : deg) * RAD;
  }
  // B-V indeksinden dusuk doygunluklu yildiz rengi
  function bvRenk(bv) {
    var t = bv < -0.4 ? -0.4 : (bv > 2.0 ? 2.0 : bv), r, g, b, k;
    if (t < 0.0) { k = (t + 0.4) / 0.4; r = 0.62 + 0.38 * k; g = 0.76 + 0.24 * k; b = 1.0; }
    else if (t < 0.4) { k = t / 0.4; r = 1.0; g = 0.96 - 0.04 * k; b = 1.0 - 0.14 * k; }
    else if (t < 1.2) { k = (t - 0.4) / 0.8; r = 1.0; g = 0.92 - 0.22 * k; b = 0.86 - 0.44 * k; }
    else { k = (t - 1.2) / 0.8; r = 1.0; g = 0.70 - 0.20 * k; b = 0.42 - 0.20 * k; }
    var l = 0.299 * r + 0.587 * g + 0.114 * b;
    return [l + (r - l) * 0.30, l + (g - l) * 0.30, l + (b - l) * 0.30];
  }

  var PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  var VS_YER = PREC + 'attribute vec2 aPos; varying vec2 vUv; void main(){ vUv=vec2(aPos.x*0.5+0.5,0.5-aPos.y*0.5); gl_Position=vec4(aPos,0.0,1.0); }';
  var FS_YER = PREC + `
varying vec2 vUv;
uniform sampler2D uZemin0, uZemin1, uZemin2, uIsik0, uIsik1, uIsik2, uBulut;
uniform vec2 uGorus, uGrenFaz;
uniform float uDiscPx, uGunduz, uAy;
uniform vec3 uC, uF, uRT, uU, uSun, uAyYon, uKaroLon, uKaroHazir;
uniform vec4 uBulutFaz, uDalga;
const float S0 = ${S0.toFixed(8)}, R_KM = 6371.0, RAD2DEG = 57.2957795, DEG2RAD = 0.01745329;
float sq(float x) { return x * x; }
float srgb2lin1(float c) { return c < 0.04045 ? c / 12.92 : pow(max((c + 0.055) / 1.055, 0.0001), 2.4); }
vec3 srgb2lin(vec3 c) { return mix(c / 12.92, pow(max((c + 0.055) / 1.055, vec3(0.0001)), vec3(2.4)), step(vec3(0.04045), c)); }
vec3 lin2srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0001)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
float bulutTek(float lat, float lon, float bias) {
  vec2 uv = vec2((lon - 10.0) * 0.0125, (56.0 - lat) / 23.0);
  vec2 k = smoothstep(0.0, 0.025, uv) * smoothstep(0.0, 0.025, 1.0 - uv);
  return texture2D(uBulut, clamp(uv, 0.0, 1.0), bias).r * k.x * k.y;
}
float bulutCift(float lat, float lon, float shear, float bias) {
  float a = bulutTek(lat, lon - uBulutFaz.x * shear, bias), b = bulutTek(lat, lon - uBulutFaz.y * shear, bias);
  float m = a * uBulutFaz.z + b * uBulutFaz.w;
  return mix(m, smoothstep(0.05, 0.95, m), 0.50 * uBulutFaz.z * uBulutFaz.w);
}
vec3 atmoHesapla(float hKm, vec3 D, vec3 nH, float az) {
  float h = min(hKm, 150.0), nlH = dot(nH, uSun), gunLimb = smoothstep(-0.08, 0.07, nlH);
  float batim = exp(-sq((nlH + 0.015) / 0.070)), sac = 1.0 + 0.22 * pow(max(dot(D, uSun), 0.0001), 3.0);
  vec3 gunAtmo = (vec3(0.76, 0.90, 1.04) * exp(-h / 7.5) * 1.25 + vec3(0.11, 0.34, 0.92) * exp(-h / 20.0) * 0.72) * sac * (1.0 - smoothstep(65.0, 98.0, h));
  vec3 batAtmo = (vec3(0.72, 0.26, 0.14) * exp(-h / 12.0) * 0.55 + vec3(0.05, 0.11, 0.28) * exp(-h / 22.0) * 0.40) * batim * (1.0 - smoothstep(70.0, 105.0, h));
  float ayOl = mix(0.25, 1.0, uAy), airD = 0.65 * sin(az * 6.0 - uDalga.x) + 0.35 * sin(az * 13.0 + uDalga.y * 0.7 + 1.1);
  vec3 gecAtmo = vec3(0.0012, 0.0022, 0.0044) * exp(-h / 13.0) * ayOl
    + vec3(0.0010, 0.0017, 0.0021) * exp(-h / 48.0) + vec3(0.0058, 0.0080, 0.0046) * exp(-sq((h - (88.0 + 1.8 * airD)) / 11.0)) * (1.0 + 0.11 * airD) * (1.0 - smoothstep(115.0, 142.0, h));
  return lin2srgb(1.0 - exp(-(mix(gecAtmo, gunAtmo, gunLimb) + batAtmo))) * (1.0 - smoothstep(125.0, 145.0, h));
}
void main() {
  float xKam = (vUv.x - 0.5) * uGorus.x, yKam = (0.5 - vUv.y) * uGorus.y;
  vec3 D = normalize(uF + xKam * uRT + yKam * uU);
  float s = -dot(D, uC), disc = (s - S0) * (s + S0), az = atan(xKam, 1.0);
  vec2 vp = (vUv - 0.5) * vec2(1.35, 1.0);
  float vig = 1.0 - 0.13 * dot(vp, vp);
  float gren = (fract(52.9829189 * fract(dot(gl_FragCoord.xy + uGrenFaz, vec2(0.06711056, 0.00583715)))) - 0.5) * mix(0.009, 0.004, uGunduz);
  if (disc <= 0.0 || s <= 0.0) {
    float dNeg = max(-disc, 0.0), hKm = (s > 0.0) ? (R_KM * dNeg / (sqrt(1.0 + dNeg) + 1.0)) : 800.0;
    if (hKm > 145.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    vec3 atmo = atmoHesapla(hKm, D, normalize(uC + D * max(s, 0.0)), az) * vig;
    gl_FragColor = vec4(clamp(atmo + (max(atmo.r, max(atmo.g, atmo.b)) > 0.004 ? vec3(gren) : vec3(0.0)), 0.0, 1.0), 1.0);
    return;
  }
  vec3 n = normalize(uC + D * (s - sqrt(disc)));
  float lat = asin(clamp(n.z, -1.0, 1.0)) * RAD2DEG, lon = atan(n.y, n.x) * RAD2DEG;
  float cz = clamp(-dot(D, n), 0.02, 1.0), am = min(1.0 / cz, 16.0), shear = 1.0 + 0.14 * clamp((lat - 42.0) / 12.0, -1.0, 1.0);
  // Her karoyu kendi surekli clamp'li uv'siyle ornekle, sonra boylama gore sec
  float vLat = clamp((56.0 - lat) / 23.0, 0.0, 1.0);
  vec2 uv0 = vec2(clamp((lon - uKaroLon.x) * 0.05, 0.0, 1.0), vLat), uv1 = vec2(clamp((lon - uKaroLon.y) * 0.05, 0.0, 1.0), vLat), uv2 = vec2(clamp((lon - uKaroLon.z) * 0.05, 0.0, 1.0), vLat);
  float s0 = 1.0 - step(uKaroLon.y, lon), s2 = step(uKaroLon.z, lon), s1 = 1.0 - s0 - s2;
  vec3 zSrgb = texture2D(uZemin0, uv0).rgb * s0 + texture2D(uZemin1, uv1).rgb * s1 + texture2D(uZemin2, uv2).rgb * s2;
  // Eksik veya sinir disi karo icin yumusak deniz dususu
  float eL = smoothstep(uKaroLon.x, uKaroLon.x + 0.8, lon), eR = 1.0 - smoothstep(uKaroLon.z + 19.2, uKaroLon.z + 20.0, lon);
  float m0 = eL * (1.0 - smoothstep(uKaroLon.y - 0.8, uKaroLon.y, lon) * (1.0 - uKaroHazir.y));
  float m1 = (1.0 - (1.0 - smoothstep(uKaroLon.y, uKaroLon.y + 0.8, lon)) * (1.0 - uKaroHazir.x)) * (1.0 - smoothstep(uKaroLon.z - 0.8, uKaroLon.z, lon) * (1.0 - uKaroHazir.z));
  float m2 = (1.0 - (1.0 - smoothstep(uKaroLon.z, uKaroLon.z + 0.8, lon)) * (1.0 - uKaroHazir.y)) * eR;
  float gecerli = (s0 * uKaroHazir.x * m0 + s1 * uKaroHazir.y * m1 + s2 * uKaroHazir.z * m2) * smoothstep(33.0, 33.6, lat) * (1.0 - smoothstep(55.4, 56.0, lat));
  // Deniz maskesi: sRGB b-r, oran ve dusuk parlaklik (kar ve golgeyi dislar)
  float sParl = dot(zSrgb, vec3(0.299, 0.587, 0.114));
  float denizHam = smoothstep(0.012, 0.038, zSrgb.b - zSrgb.r) * smoothstep(1.15, 1.50, zSrgb.b / max(zSrgb.r, 0.005)) * smoothstep(0.85, 1.02, zSrgb.b / max(zSrgb.g, 0.005)) * (1.0 - smoothstep(0.15, 0.27, sParl)) * (1.0 - smoothstep(0.11, 0.20, zSrgb.r));
  float deniz = mix(1.0, denizHam, gecerli);
  vec3 alb = mix(vec3(0.003, 0.007, 0.018), srgb2lin(zSrgb) * 1.6129, gecerli);
  float bulutHam = bulutCift(lat, lon, shear, 0.0), bulutOp = clamp(bulutHam * 0.94, 0.0, 0.93);
  float nlHam = dot(n, uSun), nl = max(nlHam, 0.0), gunMaske = smoothstep(-0.045, 0.055, nlHam);
  float batimZ = exp(-sq((nlHam - 0.010) / 0.060)), batimB = exp(-sq((nlHam + 0.012) / 0.065)), golge = 0.0;
  if (uGunduz > 0.001) {
    vec3 eYer = normalize(vec3(-n.y, n.x, 0.0)), nYer = cross(n, eYer);
    float kay = 0.072 / max(nlHam, 0.16);
    golge = bulutCift(lat + kay * dot(uSun, nYer), lon + kay * dot(uSun, eYer) / max(cos(lat * DEG2RAD), 0.35), shear, 1.4);
  }
  // Gunduz: alcak gunes pozlamasi + denizde gumusi parilti yolu
  vec3 V = -D;
  float om = 1.0 - cz, fres = om * om * om, ndhG = max(dot(n, normalize(V + uSun)), 0.0001);
  float dalgaMod = 1.0 + 0.04 * sin(uDalga.z + lon * 0.25 + lat * 0.18) * cos(uDalga.w - lon * 0.19 + lat * 0.23);
  float gunParla = (pow(ndhG, 18.0) * 0.22 + pow(ndhG, 105.0) * 1.45 + pow(ndhG, 380.0) * 2.1) * deniz * dalgaMod * gunMaske * (1.0 - 0.85 * golge);
  vec3 gunIsik = vec3(1.0, 0.96, 0.90) * (5.1 * nl) * (1.0 - 0.72 * golge * gunMaske) * mix(vec3(1.0), vec3(1.0, 0.66, 0.42), batimZ * 0.65);
  vec3 gunZemin = alb * (gunIsik + vec3(0.11, 0.15, 0.22) * (0.65 + 0.35 * gunMaske) * gunMaske) + vec3(0.012, 0.022, 0.042) * fres * deniz * gunMaske + mix(vec3(1.0, 0.97, 0.93), vec3(1.0, 0.48, 0.16), batimZ) * gunParla;
  float bulutKab = clamp(0.68 + 0.45 * (bulutHam - golge * 0.85), 0.38, 1.08);
  vec3 gunBulut = vec3(0.98, 1.00, 1.03) * (4.9 * nl * bulutKab + 0.18) * (0.50 + 0.50 * bulutHam) * gunMaske + vec3(0.92, 0.38, 0.14) * batimB * (0.35 + 0.65 * bulutHam) * 0.55;
  // Gece: gri parlama yok; ay ile olceklenen karanlik yuzeyler
  float ayOl = mix(0.25, 1.0, uAy);
  vec3 gecKara = alb * (vec3(0.0046, 0.0056, 0.0078) * ayOl) + vec3(0.0008, 0.0010, 0.0014) * ayOl;
  vec3 gecDeniz = vec3(0.0005, 0.0008, 0.0015) * ayOl + vec3(0.005, 0.006, 0.009) * pow(max(dot(n, normalize(V + uAyYon)), 0.0001), 48.0) * uAy;
  vec3 gecZemin = mix(gecKara, gecDeniz, deniz), gecBulut = vec3(0.0038, 0.0046, 0.0064) * ayOl * (0.45 + 0.55 * bulutHam), isikKat = vec3(0.0);
  // Sehir isiklari: parlaklik sirasiyla acilma, ufukta kizarma/yumusama, bulut alt isimasi
  if (uGunduz < 0.999) {
    float iKes = texture2D(uIsik0, uv0, 0.35).r * s0 + texture2D(uIsik1, uv1, 0.35).r * s1 + texture2D(uIsik2, uv2, 0.35).r * s2;
    float iYayS = texture2D(uIsik0, uv0, 3.4).r * s0 + texture2D(uIsik1, uv1, 3.4).r * s1 + texture2D(uIsik2, uv2, 3.4).r * s2;
    float parl = srgb2lin1(iKes) * gecerli, yay = (iYayS > 0.001 ? pow(iYayS, 1.6) : 0.0) * gecerli;
    float acil = smoothstep(0.45 - 0.36 * parl, 0.85 - 0.36 * parl, 1.0 - gunMaske) * (1.0 - smoothstep(0.95, 1.0, uGunduz));
    vec3 cek = mix(vec3(1.0, 0.42, 0.09), vec3(1.0, 0.80, 0.48), smoothstep(0.18, 0.82, parl)) * mix(parl * 2.35, yay * 1.45, smoothstep(0.18, 0.88, om) * 0.60);
    vec3 Tgec = exp(-0.042 * am * vec3(0.45, 0.95, 1.95));
    isikKat = ((cek + vec3(1.0, 0.46, 0.12) * yay * 0.28) * (1.0 - 0.86 * bulutOp) + vec3(1.0, 0.48, 0.14) * yay * bulutOp * 0.11) * Tgec * acil;
  }
  vec3 Tyer = exp(-0.032 * am * vec3(0.45, 0.72, 1.15));
  vec3 yuzey = mix(mix(gecZemin, gunZemin, gunMaske), mix(gecBulut, gunBulut, gunMaske), mix(bulutOp * mix(0.45, 0.78, uAy), bulutOp, gunMaske));
  vec3 renk = mix(yuzey, yuzey * Tyer, gunMaske) + isikKat;
  float pus = pow(max(om, 0.0001), 4.2), sac = 1.0 + 0.22 * pow(max(dot(D, uSun), 0.0001), 3.0);
  renk += vec3(0.62, 0.82, 1.06) * pus * 0.95 * sac * gunMaske + (vec3(0.68, 0.26, 0.12) * 0.45 + vec3(0.06, 0.12, 0.28) * 0.35) * pus * batimZ + vec3(0.0014, 0.0024, 0.0046) * pus * ayOl * (1.0 - gunMaske);
  vec3 cikti = lin2srgb(1.0 - exp(-renk));
  float diskMask = smoothstep(0.0, uDiscPx, disc);
  if (diskMask < 0.999) cikti = mix(atmoHesapla(0.0, D, n, az), cikti, diskMask);
  gl_FragColor = vec4(clamp(cikti * vig + vec3(gren), 0.0, 1.0), 1.0);
}`;
  var VS_YILDIZ = PREC + `
attribute vec3 aDir; attribute float aMag; attribute vec3 aCol;
uniform vec3 uF, uRT, uU, uUp; uniform vec2 uOlcek; uniform float uDpr, uGunduz;
varying vec3 vRenk;
const float UFUK_ACI = ${UFUK_ACI.toFixed(8)}, SONME = ${(1.5 * RAD).toFixed(8)};
void main() {
  float vF = dot(aDir, uF), yuk = asin(clamp(dot(aDir, uUp), -1.0, 1.0)) + UFUK_ACI;
  if (vF <= 0.01 || yuk <= 0.0 || uGunduz > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vRenk = vec3(0.0); return; }
  gl_Position = vec4(vec2(dot(aDir, uRT), dot(aDir, uU)) / vF * uOlcek, 0.0, 1.0);
  float vNorm = clamp((aMag + 1.5) / 7.7, 0.0, 1.0), esik = mix(0.48, 0.20, vNorm);
  float gecis = smoothstep(esik, max(0.0, esik - 0.18), uGunduz) * smoothstep(0.0, SONME, yuk);
  vec3 lin = aCol * (0.95 * (1.0 - exp(-9.0 * pow(10.0, -0.4 * aMag))) * gecis);
  vRenk = mix(lin * 12.92, 1.055 * pow(max(lin, vec3(0.0001)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
  gl_PointSize = max(2.2, mix(2.0, 1.0, vNorm) * uDpr * 1.75);
}`;

  var FS_YILDIZ = PREC +
    'varying vec3 vRenk; void main(){ vec2 p=gl_PointCoord-0.5; float r2=dot(p,p); if(r2>0.25) discard; gl_FragColor=vec4(vRenk*(exp(-r2*10.5)*smoothstep(0.25,0.07,r2)),1.0); }';

  function ikiUssuMu(n) { return n > 0 && (n & (n - 1)) === 0; }
  function shaderDerle(gl, tur, kaynak) {
    var sh = gl.createShader(tur); gl.shaderSource(sh, kaynak); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { var m = gl.getShaderInfoLog(sh) || 'shader hatasi'; gl.deleteShader(sh); throw new Error(m); }
    return sh;
  }
  function programKur(gl, vsSrc, fsSrc, baglar) {
    var vs = shaderDerle(gl, gl.VERTEX_SHADER, vsSrc), fs = shaderDerle(gl, gl.FRAGMENT_SHADER, fsSrc), p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, fs);
    for (var i = 0; i < baglar.length; i++) gl.bindAttribLocation(p, i, baglar[i]);
    gl.linkProgram(p); gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { var m = gl.getProgramInfoLog(p) || 'program hatasi'; gl.deleteProgram(p); throw new Error(m); }
    return p;
  }
  function dokuYukle(gl, kaynak, afExt, maxAf) {
    var tex = gl.createTexture(), w = kaynak.naturalWidth || kaynak.width || 0, h = kaynak.naturalHeight || kaynak.height || 0;
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, kaynak);
    if (ikiUssuMu(w) && ikiUssuMu(h)) {
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (afExt) gl.texParameterf(gl.TEXTURE_2D, afExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAf);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return tex;
  }
  function tekPikselDoku(gl, r, g, b) {
    var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, 255]));
    return tex;
  }

  function kur(canvas, sec) {
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    sec = sec || {};
    var dokuGirdi = sec.doku || {}, zeminListe = Array.isArray(dokuGirdi.zemin) ? dokuGirdi.zemin : [], isikListe = Array.isArray(dokuGirdi.isik) ? dokuGirdi.isik : [];
    var karoSayi = Math.min(zeminListe.length, isikListe.length);
    var hataCb = typeof sec.hata === 'function' ? sec.hata : null, hazirCb = typeof sec.hazir === 'function' ? sec.hazir : null;
    var sonaCb = typeof sec.sonaGeldi === 'function' ? sec.sonaGeldi : null;
    var fps = (typeof sec.fps === 'number' && isFinite(sec.fps) && sec.fps >= 0) ? sec.fps : 0;
    var hedefAralik = fps > 0 ? 1000 / fps : 0, dprMax = Math.max(0.5, Number(sec.dprMax) || 1.5), gmst = gmstHesapla(sec.zaman);

    var glSec = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false };
    var gl = canvas.getContext('webgl', glSec) || canvas.getContext('experimental-webgl', glSec);
    if (!gl) return null;

    var progYer = null, progYil = null, quadBuf = null, starBuf = null, uY = null, uS = null, afExt = null, maxAf = 1;
    var dokuDenizBos = null, dokuSiyahBos = null, dokuBulut = null, imgBulut = null, bulutBitti = false;
    var yildizVeri = null, yildizSayi = 0, parlakYildiz = [], karolar = [];
    var calisiyor = false, yokEdildi = false, baglamKayip = false, ilkBoyut = false;
    var hazirDokular = false, hazirBildirildi = false, sonaBildirildi = false;
    var rafId = 0, sonCizim = 0, ucusSn = 0, bulutSn = 0, discPx = 0.001, gunduz = 1.0, ay = 0.5;
    var cssW = 300, cssH = 150, dpr = 1, odak = 206.4, pencereBas = 0;
    var kamUp = [0, 0, 1], kamE = [0, 1, 0], kamN = [0, 0, 1], kamC = [0, 0, RCAM];
    var kamF = [0, 0, 1], kamRT = [0, 1, 0], kamU = [0, 0, 1], kamLat = 30.8, kamLon = 34.5;
    var gokYon = [0, 0, 1], sunVec = [0, 0, 1], ayYon = [0, 0, 1];
    var sureHalka = new Float32Array(60), sureIdx = 0, sureAdet = 0, sureToplam = 0;

    for (var ki = 0; ki < karoSayi; ki++) karolar.push({ lon0: 10.0 + 20.0 * ki, imgZ: null, imgI: null, dZ: 0, dI: 0, texZ: null, texI: null, gerekli: false });

    function hataBildir(err) { dur(); if (hataCb) hataCb(err); }
    function sureSifirla() { sonCizim = 0; sureAdet = 0; sureIdx = 0; sureToplam = 0; }
    function gokNoktasi() { if (sec.gok) return { x: sec.gok.x * cssW, y: sec.gok.y * cssH }; var dar = (cssW / (cssH || 1)) < 0.6; return { x: (dar ? 0.78 : 0.80) * cssW, y: (dar ? 0.18 : 0.15) * cssH }; }

    function gunesGuncelle() {
      var g = gokNoktasi(), xK = (g.x - cssW * 0.5) / odak, yK = (cssH * 0.5 - g.y) / odak;
      gokYon = birim([kamF[0] + xK * kamRT[0] + yK * kamU[0], kamF[1] + xK * kamRT[1] + yK * kamU[1], kamF[2] + xK * kamRT[2] + yK * kamU[2]]);
      ayYon = gokYon;
      if (gunduz >= 0.9999) { sunVec = gokYon; return; }
      // gunduz 1->0: gunes batiya donup ufkun altina iner, terminator dogudan batiya supurur
      var s = 1.0 - gunduz, tAz = Math.min(1.0, s / 0.55); tAz = tAz * tAz * (3.0 - 2.0 * tAz);
      var az0 = Math.atan2(nokta(gokYon, kamE), nokta(gokYon, kamN)), el0 = Math.asin(Math.max(-1, Math.min(1, nokta(gokYon, kamUp))));
      var az = az0 + (-95.0 * RAD - az0) * tAz, el = el0 + (-42.0 * RAD - el0) * Math.pow(s, 1.5);
      var ce = Math.cos(el), se = Math.sin(el), sa = Math.sin(az), ca = Math.cos(az);
      sunVec = [kamUp[0] * se + (kamE[0] * sa + kamN[0] * ca) * ce, kamUp[1] * se + (kamE[1] * sa + kamN[1] * ca) * ce, kamUp[2] * se + (kamE[2] * sa + kamN[2] * ca) * ce];
    }

    function kameraGuncelle() {
      var tEf = ucusSn > T_SON ? T_SON : (ucusSn < 0 ? 0 : ucusSn);
      kamUp = upKonum(tEf);
      kamLat = Math.asin(Math.max(-1, Math.min(1, kamUp[2]))) / RAD;
      kamLon = boylamDerece(kamUp);
      var loR = kamLon * RAD;
      kamE = [-Math.sin(loR), Math.cos(loR), 0]; kamN = capraz(kamUp, kamE);
      kamF = [kamN[0] * C_EG + kamUp[0] * S_EG, kamN[1] * C_EG + kamUp[1] * S_EG, kamN[2] * C_EG + kamUp[2] * S_EG];
      kamRT = kamE; kamU = capraz(kamRT, kamF); kamC = [kamUp[0] * RCAM, kamUp[1] * RCAM, kamUp[2] * RCAM];
      gunesGuncelle();
      if (kamLon < 70.0) sonaBildirildi = false;
      else if (!sonaBildirildi) { sonaBildirildi = true; if (sonaCb) sonaCb(); }
    }

    function ufukDlonHesapla() {
      var xK = (cssW * 0.5) / odak;
      var yK = (-S_EG * C_EG - Math.sqrt(SIN_UFUK * SIN_UFUK * (COS2_UFUK + UFUK_A * xK * xK))) / UFUK_A;
      var invL = 1.0 / Math.sqrt(1.0 + xK * xK + yK * yK), laR = kamLat * RAD;
      var hE = S0 * xK * invL, hN = S0 * (C_EG - yK * S_EG) * invL, hU = RCAM + S0 * (S_EG + yK * C_EG) * invL;
      var sinLH = Math.max(-0.99, Math.min(0.99, hU * Math.sin(laR) + hN * Math.cos(laR)));
      return Math.asin(Math.min(1.0, hE / Math.max(0.2, Math.sqrt(1.0 - sinLH * sinLH)))) / RAD;
    }

    function hazirDenetle() {
      if (hazirDokular || yokEdildi || !bulutBitti || karoSayi === 0) return;
      for (var i = 0; i < karoSayi; i++) if (karolar[i].gerekli && (karolar[i].dZ !== 2 || karolar[i].dI !== 2)) return;
      hazirDokular = true;
      if (!document.hidden && !baglamKayip) ciz();
    }

    function karoGpuYukle(i) {
      if (yokEdildi || baglamKayip || i < pencereBas || i >= pencereBas + 3 || i >= karoSayi) return;
      var k = karolar[i];
      try {
        if (k.dZ === 2 && !k.texZ && k.imgZ) k.texZ = dokuYukle(gl, k.imgZ, afExt, maxAf);
        if (k.dI === 2 && !k.texI && k.imgI) k.texI = dokuYukle(gl, k.imgI, afExt, maxAf);
      } catch (e) { hataBildir(e); }
    }

    function resimIndir(kaynak, tamam, basarisiz) {
      var img = (typeof kaynak === 'string') ? new Image() : kaynak;
      if (typeof kaynak !== 'string') {
        if (img && img.complete && img.naturalWidth > 0) tamam(img);
        else if (img) { img.onload = function () { tamam(img); }; img.onerror = basarisiz; } else basarisiz();
        return img;
      }
      if (/^https?:\/\//i.test(kaynak) && global.location && kaynak.indexOf(global.location.origin) !== 0) img.crossOrigin = 'anonymous';
      img.onload = function () { tamam(img); }; img.onerror = basarisiz; img.src = kaynak;
      return img;
    }

    function karoIndir(i) {
      if (i < 0 || i >= karoSayi) return;
      var k = karolar[i];
      function tek(alanD, alanImg, kaynak, etiket) {
        if (k[alanD] !== 0) return;
        k[alanD] = 1;
        k[alanImg] = resimIndir(kaynak, function () {
          if (yokEdildi) return;
          k[alanD] = 2; karoGpuYukle(i); hazirDenetle();
          if (hazirDokular && !calisiyor && !document.hidden && !baglamKayip) ciz();
        }, function () {
          if (yokEdildi) return;
          k[alanD] = -1;
          if (k.gerekli && !hazirDokular) hataBildir(new Error(etiket + ' karo: ' + i));
        });
      }
      tek('dZ', 'imgZ', zeminListe[i], 'zemin'); tek('dI', 'imgI', isikListe[i], 'isik');
    }

    // GPU'da en cok 3 komsu karo; sonraki karoyu kadraja girmeden ~60 sn once indir
    function pencereGuncelle() {
      if (karoSayi === 0) return;
      var hedef = Math.max(0, Math.min(Math.max(0, karoSayi - 3), Math.floor((kamLon - 30.0) / 20.0)));
      if (hedef !== pencereBas) {
        for (var i = 0; i < karoSayi; i++) {
          if ((i < hedef || i >= hedef + 3) && !baglamKayip && gl && !gl.isContextLost()) {
            if (karolar[i].texZ) { gl.deleteTexture(karolar[i].texZ); karolar[i].texZ = null; }
            if (karolar[i].texI) { gl.deleteTexture(karolar[i].texI); karolar[i].texI = null; }
          }
        }
        pencereBas = hedef;
      }
      for (var s = 0; s < 3; s++) { var idx = pencereBas + s; if (idx < karoSayi) { karoIndir(idx); karoGpuYukle(idx); } }
      var sonraki = pencereBas + 3;
      if (sonraki < karoSayi && kamLon + 24.0 >= karolar[sonraki].lon0) karoIndir(sonraki);
    }

    function yildizTamponYukle() {
      if (!yildizVeri || !gl || baglamKayip) return;
      if (starBuf) gl.deleteBuffer(starBuf);
      starBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
      gl.bufferData(gl.ARRAY_BUFFER, yildizVeri, gl.STATIC_DRAW);
    }

    function yildizYukle(url) {
      if (!url || typeof global.fetch !== 'function') return;
      global.fetch(url).then(function (r) { if (!r.ok) throw new Error('yildiz'); return r.arrayBuffer(); }).then(function (buf) {
        if (yokEdildi) return;
        var dv = new DataView(buf), adet = Math.floor(buf.byteLength / 6), gecici = [], parlak = [];
        for (var i = 0; i < adet; i++) {
          var off = i * 6, mag = dv.getUint8(off + 4) / 25.0 - 2.0;
          if (mag > 6.2) continue;
          var ra = (dv.getUint16(off, true) / 65535.0) * IKI_PI, dec = (dv.getInt16(off + 2, true) / 32767.0) * (Math.PI * 0.5);
          var lonS = ra - gmst, cd = Math.cos(dec), sx = cd * Math.cos(lonS), sy = cd * Math.sin(lonS), sz = Math.sin(dec);
          var ren = bvRenk(dv.getUint8(off + 5) / 80.0 - 0.5);
          gecici.push(sx, sy, sz, mag, ren[0], ren[1], ren[2]);
          if (mag < 3.0) parlak.push({ sx: sx, sy: sy, sz: sz, out: { x: 0, y: 0, kadir: mag, r: 1.15 - 0.15 * mag, c: "#fff" } });
        }
        yildizVeri = new Float32Array(gecici); yildizSayi = gecici.length / 7; parlakYildiz = parlak;
        yildizTamponYukle();
        if (hazirDokular && !calisiyor && !document.hidden && !baglamKayip) ciz();
      }).catch(function () {});
    }

    function glKur() {
      afExt = gl.getExtension('EXT_texture_filter_anisotropic');
      maxAf = afExt ? Math.min(8, gl.getParameter(afExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
      progYer = programKur(gl, VS_YER, FS_YER, ['aPos']);
      progYil = programKur(gl, VS_YILDIZ, FS_YILDIZ, ['aDir', 'aMag', 'aCol']);
      quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      dokuDenizBos = tekPikselDoku(gl, 5, 13, 28); dokuSiyahBos = tekPikselDoku(gl, 0, 0, 0);
      gl.useProgram(progYer);
      var adY = function (k) { return gl.getUniformLocation(progYer, k); };
      uY = {
        gorus: adY('uGorus'), grenFaz: adY('uGrenFaz'), discPx: adY('uDiscPx'), gunduz: adY('uGunduz'), ay: adY('uAy'),
        c: adY('uC'), f: adY('uF'), rt: adY('uRT'), u: adY('uU'), sun: adY('uSun'), ayYon: adY('uAyYon'),
        karoLon: adY('uKaroLon'), karoHazir: adY('uKaroHazir'), bulutFaz: adY('uBulutFaz'), dalga: adY('uDalga')
      };
      gl.uniform1i(adY('uZemin0'), 0); gl.uniform1i(adY('uZemin1'), 1); gl.uniform1i(adY('uZemin2'), 2);
      gl.uniform1i(adY('uIsik0'), 3); gl.uniform1i(adY('uIsik1'), 4); gl.uniform1i(adY('uIsik2'), 5); gl.uniform1i(adY('uBulut'), 6);
      var adS = function (k) { return gl.getUniformLocation(progYil, k); };
      uS = { f: adS('uF'), rt: adS('uRT'), u: adS('uU'), up: adS('uUp'), olcek: adS('uOlcek'), dpr: adS('uDpr'), gunduz: adS('uGunduz') };
      gl.disable(gl.DEPTH_TEST);
    }

    function boyutGuncelle() {
      if (yokEdildi || baglamKayip) return;
      dpr = Math.min(global.devicePixelRatio || 1, dprMax);
      cssW = Math.max(1, canvas.clientWidth || (ilkBoyut ? cssW : (canvas.width || 300)));
      cssH = Math.max(1, canvas.clientHeight || (ilkBoyut ? cssH : (canvas.height || 150)));
      ilkBoyut = true; odak = Math.max(0.688 * cssW, 0.78 * cssH);
      var w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
      var degisti = canvas.width !== w || canvas.height !== h;
      if (degisti) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h); discPx = 2.5 * S0 / (odak * dpr); gunesGuncelle();
      if (degisti && hazirDokular && !document.hidden) ciz();
    }

    function ciz() {
      if (yokEdildi || baglamKayip || !hazirDokular) return;
      // 1. Gecis: Dunya, bulut, atmosfer ve sehir isiklari
      gl.disable(gl.BLEND); gl.useProgram(progYer); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      var l0 = 10.0 + 20.0 * pencereBas, haz = [0, 0, 0];
      for (var s = 0; s < 3; s++) {
        var idx = pencereBas + s, k = idx < karoSayi ? karolar[idx] : null;
        haz[s] = (k && k.texZ) ? 1 : 0;
        gl.activeTexture(gl.TEXTURE0 + s); gl.bindTexture(gl.TEXTURE_2D, (k && k.texZ) ? k.texZ : dokuDenizBos);
        gl.activeTexture(gl.TEXTURE3 + s); gl.bindTexture(gl.TEXTURE_2D, (k && k.texI) ? k.texI : dokuSiyahBos);
      }
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, dokuBulut || dokuSiyahBos);
      var pA = ((bulutSn / 360.0) + 0.5) % 1.0, pB = (bulutSn / 360.0) % 1.0, sA = Math.sin(Math.PI * pA), wA = sA * sA;
      gl.uniform4f(uY.bulutFaz, (pA - 0.5) * 0.90, (pB - 0.5) * 0.90, wA, 1.0 - wA);
      gl.uniform4f(uY.dalga, (bulutSn % 41) * (IKI_PI / 41), (bulutSn % 67) * (IKI_PI / 67), (bulutSn % 19) * (IKI_PI / 19), (bulutSn % 31) * (IKI_PI / 31));
      gl.uniform2f(uY.gorus, cssW / odak, cssH / odak); gl.uniform2f(uY.grenFaz, (bulutSn * 17.3) % 97.0, (bulutSn * 29.1) % 89.0);
      gl.uniform3f(uY.c, kamC[0], kamC[1], kamC[2]); gl.uniform3f(uY.f, kamF[0], kamF[1], kamF[2]);
      gl.uniform3f(uY.rt, kamRT[0], kamRT[1], kamRT[2]); gl.uniform3f(uY.u, kamU[0], kamU[1], kamU[2]);
      gl.uniform3f(uY.sun, sunVec[0], sunVec[1], sunVec[2]); gl.uniform3f(uY.ayYon, ayYon[0], ayYon[1], ayYon[2]);
      gl.uniform3f(uY.karoLon, l0, l0 + 20.0, l0 + 40.0); gl.uniform3f(uY.karoHazir, haz[0], haz[1], haz[2]);
      gl.uniform1f(uY.gunduz, gunduz); gl.uniform1f(uY.ay, ay); gl.uniform1f(uY.discPx, discPx);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // 2. Gecis: Gercek yildizlar (gl.POINTS, toplamali, gunduz<=0.5 iken)
      if (gunduz <= 0.5 && yildizSayi > 0 && starBuf) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(progYil); gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
        gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 28, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16);
        gl.uniform3f(uS.f, kamF[0], kamF[1], kamF[2]); gl.uniform3f(uS.rt, kamRT[0], kamRT[1], kamRT[2]);
        gl.uniform3f(uS.u, kamU[0], kamU[1], kamU[2]); gl.uniform3f(uS.up, kamUp[0], kamUp[1], kamUp[2]);
        gl.uniform2f(uS.olcek, 2.0 * odak / cssW, 2.0 * odak / cssH); gl.uniform1f(uS.dpr, dpr); gl.uniform1f(uS.gunduz, gunduz);
        gl.drawArrays(gl.POINTS, 0, yildizSayi);
      }
      if (!hazirBildirildi) { hazirBildirildi = true; if (hazirCb) hazirCb(); }
    }

    function sureIzle(aralikMs, islemMs) {
      if (aralikMs > 500) return false;
      var ornek = Math.min(Math.max(islemMs, aralikMs - Math.max(0, hedefAralik - 33.4)), 250);
      if (sureAdet < 60) { sureHalka[sureAdet++] = ornek; sureToplam += ornek; }
      else { sureToplam += ornek - sureHalka[sureIdx]; sureHalka[sureIdx] = ornek; sureIdx = (sureIdx + 1) % 60; }
      if (sureAdet === 60 && sureIdx % 20 === 0 && sureToplam / 60 > 45.0 &&
          Array.prototype.slice.call(sureHalka).sort(function (a, b) { return a - b; })[30] > 50.0) { hataBildir(new Error('yavas')); return true; }
      return false;
    }

    function dongu(simdi) {
      rafId = 0;
      if (!calisiyor || yokEdildi || baglamKayip || document.hidden) return;
      if (!hazirDokular) { sonCizim = 0; rafId = global.requestAnimationFrame(dongu); return; }
      if (sonCizim > 0) {
        var aralik = simdi - sonCizim;
        if (hedefAralik > 0 && aralik < hedefAralik - 1.5) { rafId = global.requestAnimationFrame(dongu); return; }
        var dt = Math.min(aralik * 0.001, 0.1);
        if (ucusSn < T_SON) { ucusSn = Math.min(T_SON, ucusSn + dt); bulutSn += dt; kameraGuncelle(); pencereGuncelle(); }
        var t0 = performance.now(); ciz(); var islemMs = performance.now() - t0;
        sonCizim = simdi;
        if (sureIzle(aralik, islemMs)) return;
      } else { sonCizim = simdi; ciz(); }
      if (calisiyor && !yokEdildi && !baglamKayip && !document.hidden) rafId = global.requestAnimationFrame(dongu);
    }

    function gorunurlukDegisti() {
      if (yokEdildi) return;
      if (document.hidden) { if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; } sureSifirla(); }
      else if (!baglamKayip) { if (!hazirBildirildi && hazirDokular) ciz(); if (calisiyor && !rafId) { sonCizim = 0; rafId = global.requestAnimationFrame(dongu); } }
    }
    function baglamKayboldu(ev) { ev.preventDefault(); baglamKayip = true; if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; } sureSifirla(); }
    function baglamGeriGeldi() {
      if (yokEdildi) return;
      baglamKayip = false; dokuBulut = null; starBuf = null;
      for (var i = 0; i < karoSayi; i++) { karolar[i].texZ = null; karolar[i].texI = null; }
      try {
        glKur(); boyutGuncelle();
        if (imgBulut && imgBulut.complete && imgBulut.naturalWidth > 0) dokuBulut = dokuYukle(gl, imgBulut, afExt, maxAf);
        for (var s = 0; s < 3; s++) karoGpuYukle(pencereBas + s);
        if (yildizVeri) yildizTamponYukle();
        if (hazirDokular && !document.hidden) ciz();
        if (calisiyor && !document.hidden && !rafId) { sonCizim = 0; rafId = global.requestAnimationFrame(dongu); }
      } catch (e) { hataBildir(e); }
    }

    try { glKur(); } catch (e) { if (hataCb) hataCb(e); return null; }
    boyutGuncelle(); kameraGuncelle();
    var gozlemci = (typeof global.ResizeObserver === 'function') ? new global.ResizeObserver(boyutGuncelle) : null;
    if (gozlemci) gozlemci.observe(canvas);
    document.addEventListener('visibilitychange', gorunurlukDegisti);
    canvas.addEventListener('webglcontextlost', baglamKayboldu, false);
    canvas.addEventListener('webglcontextrestored', baglamGeriGeldi, false);

    // Ilk karede yalnizca gorunen karolari bekle
    if (karoSayi === 0) { hataBildir(new Error('karo yok')); }
    else {
      var dlon = ufukDlonHesapla(), lonMin = kamLon - dlon, lonMax = kamLon + dlon, ger = 0;
      for (var i = 0; i < karoSayi; i++) if (karolar[i].lon0 + 20.0 > lonMin && karolar[i].lon0 < lonMax) { karolar[i].gerekli = true; ger++; }
      if (ger === 0) karolar[0].gerekli = true;
      pencereGuncelle();
    }
    if (dokuGirdi.bulut) {
      imgBulut = resimIndir(dokuGirdi.bulut, function (img) {
        if (yokEdildi) return;
        try { if (!baglamKayip) dokuBulut = dokuYukle(gl, img, afExt, maxAf); } catch (e) {}
        bulutBitti = true; hazirDenetle();
      }, function () { if (!yokEdildi) { bulutBitti = true; hazirDenetle(); } });
    } else { bulutBitti = true; hazirDenetle(); }
    if (dokuGirdi.yildiz) yildizYukle(dokuGirdi.yildiz);

    function durum(d) {
      if (yokEdildi || !d) return;
      if (typeof d.gunduz === 'number' && isFinite(d.gunduz)) { gunduz = d.gunduz < 0 ? 0 : (d.gunduz > 1 ? 1 : d.gunduz); gunesGuncelle(); }
      if (typeof d.ay === 'number' && isFinite(d.ay)) ay = d.ay < 0 ? 0 : (d.ay > 1 ? 1 : d.ay);
      if (!calisiyor && hazirDokular && !document.hidden && !baglamKayip) ciz();
    }
    function basla() {
      if (yokEdildi || calisiyor) return;
      calisiyor = true; sonCizim = 0;
      if (!document.hidden && !baglamKayip && !rafId) rafId = global.requestAnimationFrame(dongu);
    }
    function dur() { calisiyor = false; if (rafId) { global.cancelAnimationFrame(rafId); rafId = 0; } sonCizim = 0; }
    function basaSar() {
      if (yokEdildi) return;
      ucusSn = 0; bulutSn = 0; sonaBildirildi = false; kameraGuncelle(); pencereGuncelle();
      if (hazirDokular && !document.hidden && !baglamKayip) ciz();
    }
    function sar(sn) {
      if (yokEdildi) return;
      var s = Number(sn); ucusSn = (isFinite(s) && s > 0) ? s : 0; bulutSn = ucusSn; kameraGuncelle(); pencereGuncelle();
      if (hazirDokular && !baglamKayip) ciz();
    }
    function projekte(enlem, boylam) {
      var la = enlem * RAD, lo = boylam * RAD, ca = Math.cos(la), px = ca * Math.cos(lo), py = ca * Math.sin(lo), pz = Math.sin(la);
      var vx = px - kamC[0], vy = py - kamC[1], vz = pz - kamC[2], vF = vx * kamF[0] + vy * kamF[1] + vz * kamF[2];
      if (vF <= 1e-6) return { x: -9999, y: -9999, gorunur: false };
      var x = cssW * 0.5 + ((vx * kamRT[0] + vy * kamRT[1] + vz * kamRT[2]) / vF) * odak;
      var y = cssH * 0.5 - ((vx * kamU[0] + vy * kamU[1] + vz * kamU[2]) / vF) * odak;
      return { x: x, y: y, gorunur: (px * kamC[0] + py * kamC[1] + pz * kamC[2]) >= 1.0 && x >= 0 && x <= cssW && y >= 0 && y <= cssH };
    }
    function yildizlar() {
      var sonuc = [];
      for (var i = 0; i < parlakYildiz.length; i++) {
        var st = parlakYildiz[i], vF = st.sx * kamF[0] + st.sy * kamF[1] + st.sz * kamF[2];
        if (vF <= 1e-6 || st.sx * kamUp[0] + st.sy * kamUp[1] + st.sz * kamUp[2] <= -SIN_UFUK) continue;
        var x = cssW * 0.5 + ((st.sx * kamRT[0] + st.sy * kamRT[1] + st.sz * kamRT[2]) / vF) * odak;
        var y = cssH * 0.5 - ((st.sx * kamU[0] + st.sy * kamU[1] + st.sz * kamU[2]) / vF) * odak;
        if (x >= 0 && x <= cssW && y >= 0 && y <= cssH) { st.out.x = x; st.out.y = y; sonuc.push(st.out); }
      }
      return sonuc;
    }
    function ufukY(x) {
      var xK = (x - cssW * 0.5) / odak;
      return cssH * 0.5 - ((-S_EG * C_EG - Math.sqrt(SIN_UFUK * SIN_UFUK * (COS2_UFUK + UFUK_A * xK * xK))) / UFUK_A) * odak;
    }
    function sure() { return ucusSn; }

    function yok() {
      if (yokEdildi) return;
      yokEdildi = true; dur();
      if (gozlemci) { gozlemci.disconnect(); gozlemci = null; }
      document.removeEventListener('visibilitychange', gorunurlukDegisti);
      canvas.removeEventListener('webglcontextlost', baglamKayboldu, false);
      canvas.removeEventListener('webglcontextrestored', baglamGeriGeldi, false);
      if (gl && !gl.isContextLost()) {
        for (var i = 0; i < karoSayi; i++) { if (karolar[i].texZ) gl.deleteTexture(karolar[i].texZ); if (karolar[i].texI) gl.deleteTexture(karolar[i].texI); }
        if (dokuBulut) gl.deleteTexture(dokuBulut); if (dokuDenizBos) gl.deleteTexture(dokuDenizBos); if (dokuSiyahBos) gl.deleteTexture(dokuSiyahBos);
        if (quadBuf) gl.deleteBuffer(quadBuf); if (starBuf) gl.deleteBuffer(starBuf);
        if (progYer) gl.deleteProgram(progYer); if (progYil) gl.deleteProgram(progYil);
      }
      for (var j = 0; j < karoSayi; j++) {
        if (karolar[j].imgZ) { karolar[j].imgZ.onload = null; karolar[j].imgZ.onerror = null; karolar[j].imgZ = null; }
        if (karolar[j].imgI) { karolar[j].imgI.onload = null; karolar[j].imgI.onerror = null; karolar[j].imgI = null; }
        karolar[j].texZ = null; karolar[j].texI = null;
      }
      if (imgBulut) { imgBulut.onload = null; imgBulut.onerror = null; imgBulut = null; }
      dokuBulut = dokuDenizBos = dokuSiyahBos = quadBuf = starBuf = progYer = progYil = uY = uS = yildizVeri = gl = null; parlakYildiz = [];
    }

    return {
      durum: durum, basla: basla, dur: dur, yok: yok, basaSar: basaSar, sar: sar,
      projekte: projekte, gokNoktasi: gokNoktasi, yildizlar: yildizlar, ufukY: ufukY, sure: sure
    };
  }

  global.Sahne = { kur: kur };
})(typeof window !== 'undefined' ? window : this);
