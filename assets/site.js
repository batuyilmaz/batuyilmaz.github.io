/* btylmz — ortak betik: Google Analytics (varsayılan açık, kapatılabilir), hafif mod */
(() => {
'use strict';

const GA_ID = 'G-B5N7JLQ6DZ';
const KEY = 'btylmz.consent';
const root = document.documentElement;
const ROOT_URL = (() => { try { return new URL('../', document.currentScript.src).href; } catch { return '/'; } })();

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* özel mod vb. */ } }
};

/* ==========================================================================
   Hafif mod: zayıf cihaz, veri tasarrufu ya da düşük kare hızında ağır efektleri kapatır.
   Deneme için adrese ?lite=1 (zorla aç) veya ?lite=0 (otomatik algılamayı kapat) eklenebilir.
   ========================================================================== */
(() => {
  const forced = new URLSearchParams(location.search).get('lite');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conn = navigator.connection || {};
  const weak = conn.saveData === true || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  if (forced === '1' || (forced !== '0' && weak)) { root.classList.add('lite'); return; }
  if (forced === '0' || reduce) return;

  // İlk 1,5 sn'yi atla, sonraki 90 karenin ortalamasına bak (28 ms ≈ 36 fps altı → hafif mod)
  const t0 = performance.now();
  let last = 0, sum = 0, n = 0;
  const tick = t => {
    if (document.hidden) { last = 0; requestAnimationFrame(tick); return; }
    if (last && t - t0 > 1500) { sum += t - last; n++; }
    last = t;
    if (n >= 90) { if (sum / n > 28 && !window.Sahne) root.classList.add('lite'); return; }   // canlı Dünya kendi hızını izler (canli.js)
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();

/* ==========================================================================
   Google Analytics: varsayılan açık, kullanıcı kapatabilir
   ========================================================================== */
window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }
window.gtag = gtag;
gtag('consent', 'default', {
  ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied'
});

let loaded = false;
let state = null; // 'granted' | 'denied' | null (henüz seçilmedi)

function clearGaCookies() {
  const names = document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => n === '_ga' || n.startsWith('_ga_'));
  if (!names.length) return;
  const parts = location.hostname.split('.');
  const scopes = [''];
  for (let i = 0; i < parts.length - 1; i++) {
    const d = parts.slice(i).join('.');
    scopes.push('; domain=' + d, '; domain=.' + d);
  }
  names.forEach(n => scopes.forEach(s => {
    document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + s + '; SameSite=Lax';
  }));
}

function startGA() {
  window['ga-disable-' + GA_ID] = false;
  gtag('consent', 'update', { analytics_storage: 'granted' });
  if (loaded) return;
  loaded = true;
  gtag('js', new Date());
  gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  // Analytics betiği sayfa yüklendikten ve tarayıcı boşa çıktıktan sonra iner: ilk açılışı yavaşlatmasın.
  // O ana kadarki olaylar dataLayer'da bekler, kaybolmaz.
  const inject = () => {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
  };
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(inject, { timeout: 3000 }) : setTimeout(inject, 1200));
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
}

function stopGA() {
  window['ga-disable-' + GA_ID] = true;
  if (loaded) gtag('consent', 'update', { analytics_storage: 'denied' });
  clearGaCookies();
}

/* Titreşim (yalnızca Android/Chrome, kullanıcı sayfaya dokunduktan sonra, hareket azaltma kapalıysa) */
window.buzz = p => {
  try {
    if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive && !matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(p);
  } catch { /* desteklenmiyor */ }
};

/* Olay gönderimi: kapalıysa sessizce hiçbir şey yapmaz */
window.track = (name, params) => {
  if (state === 'granted' && loaded) gtag('event', name, params || {});
};

/* ==========================================================================
   İzin bandı
   ========================================================================== */
let el = null;

function build() {
  el = document.createElement('section');
  el.className = 'cc';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'İstatistik tercihi');
  el.innerHTML =
    '<p class="cc-title">İstatistik tercihi</p>' +
    '<p>Bu sayfada ziyaretçi sayısını anlamak için Google Analytics kullanılıyor. İstersen kapatabilirsin; kapattığında Google\'a istek gönderilmez. Seçimini istediğin zaman buradan değiştirebilirsin. ' +
    '<a href="' + ROOT_URL + 'gizlilik">Aydınlatma metni</a></p>' +
    '<div class="cc-actions">' +
    '<button type="button" class="cc-btn" data-v="denied">Kapat</button>' +
    '<button type="button" class="cc-btn" data-v="granted">Açık kalsın</button>' +
    '</div>';
  el.addEventListener('click', e => {
    const b = e.target.closest('.cc-btn');
    if (b) choose(b.dataset.v);
  });
  document.body.appendChild(el);
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => root.style.setProperty('--cc-h', el.offsetHeight + 'px')).observe(el);
  }
}

function show(focus) {
  if (!el) build();
  el.querySelectorAll('.cc-btn').forEach(b => {
    if (state) b.setAttribute('aria-pressed', String(b.dataset.v === state));
    else b.removeAttribute('aria-pressed');
  });
  root.style.setProperty('--cc-h', el.offsetHeight + 'px');
  root.classList.add('consent-open');
  requestAnimationFrame(() => el.classList.add('show'));
  if (focus) el.querySelector('.cc-btn').focus({ preventScroll: true });
}

function hide() {
  if (!el) return;
  el.classList.remove('show');
  root.classList.remove('consent-open');
}

function choose(v) {
  state = v;
  store.set(KEY, v);
  if (v === 'granted') startGA(); else stopGA();
  hide();
}

/* Başlangıç durumu: kayıtlı seçim → GPC/DNT sinyali (kapalı) → varsayılan olarak açık.
   Bant kendiliğinden açılmaz; alttaki "Çerez tercihleri" bağlantısıyla çağrılır. */
const saved = store.get(KEY);
const optOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
state = saved === 'granted' || saved === 'denied' ? saved : (optOut ? 'denied' : 'granted');
if (state === 'granted') startGA();

document.addEventListener('click', e => {
  const opener = e.target.closest('[data-consent-open]');
  if (opener) { e.preventDefault(); show(true); return; }

  const t = e.target.closest('[data-track]');
  if (!t) return;
  const p = {};
  if (t.dataset.label) p.label = t.dataset.label;
  if (t.dataset.track === 'outbound_click' && t.href) p.link_url = t.href;
  window.track(t.dataset.track, p);
});

/* ==========================================================================
   Arka plan imlece çok hafif ve gecikmeli kayar (yalnızca fare; dokunmatik, hafif mod ve hareket azaltmada kapalı)
   ========================================================================== */
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let qx = 0, qy = 0, queued = false;
  addEventListener('pointermove', e => {
    qx = e.clientX / innerWidth - .5; qy = e.clientY / innerHeight - .5;
    if (queued || root.classList.contains('lite')) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      root.style.setProperty('--px', (qx * -18).toFixed(1) + 'px');
      root.style.setProperty('--py', (qy * -14).toFixed(1) + 'px');
    });
  }, { passive: true });
}

/* ==========================================================================
   Gündüz / gece: profil yuvarlağına (güneş/ay) kısa dokunuş temayı değiştirir.
   Seçim btylmz.theme'de tutulur; seçim yoksa cihaz temasını izler.
   Tema değişince "btylmz:theme" olayı yayınlanır (arka plan canvas'ları dinler).
   ========================================================================== */
const PIKSEL = root.dataset.tasarim === 'piksel';   // iki tasarım var: uzay (/) ve piksel (/piksel/)
const THEME_KEY = 'btylmz.theme';
const lightMQ = matchMedia('(prefers-color-scheme: light)');
const curTheme = () => root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
function setTheme(t, animate) {
  if (root.hasAttribute('data-sabit')) return;   // Ben, 404 ve gizlilik: hep karanlık uzay
  const apply = () => {
    root.setAttribute('data-theme', t);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', !PIKSEL ? '#000000' : t === 'light' ? '#fbfbfd' : '#050507');
    window.dispatchEvent(new CustomEvent('btylmz:theme', { detail: t }));
  };
  if (animate && window.gecis && window.gecis(t, apply)) return;   // canlı Dünya varsa güneş/ay geçişi (canli.js)
  if (animate && document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // geçiş iptal olursa (sekme gizlendi vb.) konsola hata düşmesin
    const vt = document.startViewTransition(apply);
    [vt.ready, vt.finished, vt.updateCallbackDone].forEach(pr => pr && pr.catch(() => {}));
  } else apply();
}

function toggleTheme() {
  const t = curTheme() === 'light' ? 'dark' : 'light';
  store.set(THEME_KEY, t);
  setTheme(t, true);
  window.track('theme_toggle', { theme: t });
  if (window.buzz) window.buzz(8);
}
window.toggleTheme = toggleTheme;
// Tasarım simgesi: seçim hatırlanır, bağlantı öbür tasarımı açar
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('[data-tasarim-sec]');
  if (!a) return;
  store.set('btylmz.tasarim', a.dataset.tasarimSec);
  window.track('design_toggle', { design: a.dataset.tasarimSec });
});
// Avatar sonradan da oluşabilir: olay belgeye bağlı.
// Uzun basış (gizli cümle) sonrası gelen tıklama aşağıdaki yakalama dinleyicisinde yutulur.
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('#avatar')) toggleTheme();
});

// "Geri" ile bellekten açılan sayfa eski seçimlerle kalmasın: tercihleri yeniden oku
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  const izin = store.get(KEY);
  if ((izin === 'granted' || izin === 'denied') && izin !== state) { state = izin; if (izin === 'granted') startGA(); else stopGA(); }
  const tema = store.get(THEME_KEY);
  if ((tema === 'light' || tema === 'dark') && tema !== curTheme()) setTheme(tema, false);
  // Ana sayfalarda görünen tasarım geçerli seçimdir
  const sec = store.get('btylmz.tasarim'), bu = PIKSEL ? 'piksel' : 'uzay';
  if (sec && sec !== bu && document.querySelector('[data-tasarim-sec]')) store.set('btylmz.tasarim', bu);
});

// Kullanıcı seçmediyse cihaz teması değişince uy
lightMQ.addEventListener && lightMQ.addEventListener('change', e => {
  const saved = store.get(THEME_KEY);
  if (saved !== 'light' && saved !== 'dark') setTheme(e.matches ? 'light' : 'dark', true);
});

/* ==========================================================================
   Gerçek gökyüzü: gece ay bugünkü evresini gösterir, gündüz güneşin sıcaklığı
   41°K (İstanbul) enleminde yılın gününe ve saate göre hesaplanır.
   Test için adrese ?gun=2026-06-21T07:30 eklenebilir; tema otomatik değişmez.
   ========================================================================== */
const SYNODIC = 29.530588853;                       // kavuşum ayı (gün)
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);      // bilinen bir yeni ay
const LAT_RAD = 41 * Math.PI / 180;                 // İstanbul enlemi (41°K)
const SOLAR_NOON = 12 + (45 - 29) / 15;             // UTC+3 (45°D) − İstanbul (29°D) ≈ 13:04
const isReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function skyNow() {
  const raw = new URLSearchParams(location.search).get('gun');
  if (raw) {
    const s = raw.trim().replace(' ', 'T');
    const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T12:00') : new Date(s);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}
function moonPhase(d = Date.now()) {               // 0 yeni ay, .5 dolunay
  const p = ((d - NEW_MOON) / 864e5 / SYNODIC) % 1;
  return p < 0 ? p + 1 : p;
}
function phaseName(p) {
  if (p < .03 || p > .97) return 'yeni ay';
  if (p < .22) return 'hilal';
  if (p < .28) return 'ilk dördün';
  if (p < .47) return 'şişkin ay';
  if (p < .53) return 'dolunay';
  if (p < .72) return 'şişkin ay';
  if (p < .78) return 'son dördün';
  return 'hilal';
}
// Ayın karanlık kısmının yolu. Görselde ay diski (240,240) merkezli, 192 yarıçaplı; görsel 40×40 piksel
// ızgaradan büyütüldüğü için (hücre 12px) gölge de aynı ızgarada basamak basamak çizilir.
// Büyüyen ayda (p<.5) terminatörün solu, küçülende sağı karanlık: k = cos(2πp).
// Piksel tasarımda gölge 12px'lik ızgarada basamak basamak
function shadePathPiksel(p, cx = 240, cy = 240, r = 192, cell = 12) {
  const k = Math.cos(p * 2 * Math.PI), n = Math.round(2 * cx / cell);
  let d = '';
  for (let j = 0; j < n; j++) {
    const y = (j + .5) * cell - cy, w = Math.sqrt(Math.max(0, r * r - y * y));
    let a = -1, b = -1;
    for (let i = 0; i < n; i++) {
      const x = (i + .5) * cell - cx;
      if (Math.hypot(x, y) > r) continue;
      if (p < .5 ? x < k * w : x > -k * w) { if (a < 0) a = i; b = i; }
    }
    if (a >= 0) d += `M${a * cell},${j * cell}h${(b - a + 1) * cell}v${cell}h${-(b - a + 1) * cell}Z`;
  }
  return d;
}
function shadePath(p, cx = 240, cy = 240, r = 193) {
  const k = Math.cos(p * 2 * Math.PI), wax = p < .5, rx = Math.abs(k) * r;
  // Karanlık kenar yarım daire, terminatör yarım elips (büyüyende sol, küçülende sağ taraf karanlık)
  const q = r + 40;   // dış kenar diskten taşar, kırpma keser: bulanıklık yalnızca terminatörde kalır
  return `M${cx},${cy - q}A${q},${q} 0 0 ${wax ? 0 : 1} ${cx},${cy + q}L${cx},${cy + r}A${rx},${r} 0 0 ${(k > 0) === wax ? 0 : 1} ${cx},${cy - r}Z`;
}
// 41°K (İstanbul) için gün doğumu, gün batımı ve öğlen güneş yüksekliği
function sunTimes(d) {
  const day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 864e5) + 1;
  const decl = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (day + 10) / 365);
  // Kırılma ve güneş yarıçapı için -0.833° (sin ≈ -0.01454)
  const cosH = Math.max(-1, Math.min(1, (-0.01454 - Math.sin(LAT_RAD) * Math.sin(decl)) / (Math.cos(LAT_RAD) * Math.cos(decl))));
  const halfDay = (Math.acos(cosH) * 180 / Math.PI) / 15;
  const noonAlt = 90 - 41 + decl * 180 / Math.PI;
  return { rise: SOLAR_NOON - halfDay, set: SOLAR_NOON + halfDay, noonAlt };
}
// Güneş sıcaklığı (0–1): doğum/batım ve gece 1, yaz öğleni 0, kış öğleni en az ~0.25
function sunWarmth(d) {
  const { rise, set, noonAlt } = sunTimes(d);
  const h = d.getHours() + d.getMinutes() / 60;
  if (h <= rise || h >= set) return 1;
  const u = (h - rise) / (set - rise);
  const dayWarm = 1 - Math.sin(Math.PI * u);
  const season = Math.max(0, Math.min(1, (72.44 - noonAlt) / (72.44 - 25.56)));
  const minWarm = season * 0.26;
  return minWarm + (1 - minWarm) * dayWarm;
}
function ensureArc(av) {
  let svg = av.querySelector('.av-arc');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'av-arc');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML =
      '<circle class="av-arc-moon" cx="50" cy="50" r="42" vector-effect="non-scaling-stroke"/>' +
      '<circle class="av-arc-sun" cx="50" cy="50" r="34" vector-effect="non-scaling-stroke"/>';
    av.appendChild(svg);
  }
  return svg;
}
function ensureWhisper(av) {
  let w = av.querySelector('.av-whisper');
  if (!w) {
    w = document.createElement('span');
    w.className = 'av-whisper';
    w.setAttribute('aria-live', 'polite');
    w.setAttribute('aria-atomic', 'true');
    av.appendChild(w);
  }
  return w;
}
function paintSky() {
  const now = skyNow();
  const p = window.ayEvre = moonPhase(now.getTime());
  document.querySelectorAll('#avatar').forEach(av => {
    ensureArc(av);
    ensureWhisper(av);
    const moon = av.querySelector('.av-moon');
    if (!moon) return;
    let svg = av.querySelector('.moon-shade');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'moon-shade');
      svg.setAttribute('viewBox', '0 0 480 480');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = PIKSEL ? '<path shape-rendering="crispEdges"/>' : '<defs><filter id="ayf" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter><clipPath id="ayk"><circle cx="240" cy="240" r="196"/></clipPath></defs><g clip-path="url(#ayk)"><path filter="url(#ayf)"/></g>';
      moon.after(svg);
    }
    // dolunaya yakınken gölge çizilmez
    svg.querySelector('path').setAttribute('d', Math.abs(p - .5) < .02 ? '' : (PIKSEL ? shadePathPiksel : shadePath)(p));
    av.title = 'Gündüz / gece · bu gece: ' + phaseName(p);
  });
  root.style.setProperty('--sun-warm', sunWarmth(now).toFixed(2));
}

/* ==========================================================================
   Tutulma anı: yeni aya ±12 saatte (gündüz) güneş tutulması, dolunaya ±12 saatte (gece) ay tutulması.
   Sayfa açılışından 8 sn sonra başlar, 6 sn sürer (2 sn giriş, 2 sn tam, 2 sn çıkış), oturumda bir kez.
   Test için: ?tutulma=gunes veya ?tutulma=ay (1 sn sonra, evreden bağımsız)
   ========================================================================== */
const ECLIPSE_KEY = 'btylmz.eclipse';
const ECLIPSE_WIN = 0.5 / SYNODIC; // ±12 saat
const sstore = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* özel mod vb. */ } }
};

function playEclipse(type) {
  const avatars = document.querySelectorAll('#avatar');
  if (!avatars.length) return false;
  const reduced = isReduced();
  const cls = type === 'sun' ? 'eclipse-sun' : 'eclipse-moon';
  const dur = reduced ? 2600 : 6100;

  avatars.forEach(av => {
    av.classList.remove('eclipse-sun', 'eclipse-moon', 'eclipse-still');
    av.querySelectorAll('.av-ecl-stage, .av-ecl-corona').forEach(n => n.remove());

    if (type === 'sun' && !reduced) {
      const st = document.createElement('span');
      st.className = 'av-ecl-stage';
      st.setAttribute('aria-hidden', 'true');
      st.innerHTML = '<span class="av-ecl-disc"></span>';
      av.appendChild(st);
    }
    const cor = document.createElement('span');
    cor.className = 'av-ecl-corona';
    cor.setAttribute('aria-hidden', 'true');
    av.appendChild(cor);

    void av.offsetWidth;
    av.classList.add(cls);
    if (reduced) av.classList.add('eclipse-still');

    setTimeout(() => {
      av.classList.remove(cls, 'eclipse-still');
      av.querySelectorAll('.av-ecl-stage, .av-ecl-corona').forEach(n => n.remove());
    }, dur);
  });
  return true;
}

function initEclipse() {
  const param = (new URLSearchParams(location.search).get('tutulma') || '').toLowerCase();
  const forced = param === 'gunes' || param === 'güneş' ? 'sun' : (param === 'ay' ? 'moon' : null);
  if (forced) {
    setTimeout(() => playEclipse(forced), 1000);
    return;
  }
  if (sstore.get(ECLIPSE_KEY) === '1') return;
  setTimeout(() => {
    if (sstore.get(ECLIPSE_KEY) === '1') return;
    if (!document.querySelector('#avatar')) return;
    const p = moonPhase(skyNow().getTime());
    const theme = curTheme();
    const nearNew = p <= ECLIPSE_WIN || p >= 1 - ECLIPSE_WIN;
    const nearFull = Math.abs(p - 0.5) <= ECLIPSE_WIN;
    const type = nearNew && theme === 'light' ? 'sun' : (nearFull && theme === 'dark' ? 'moon' : null);
    if (!type) return;
    if (playEclipse(type)) sstore.set(ECLIPSE_KEY, '1');
  }, 8000);
}

function bootSky() {
  paintSky();
  initEclipse();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootSky); else bootSky();
setInterval(paintSky, 10 * 60 * 1000);

/* ==========================================================================
   Gizli cümle: avatara uzun basınca (≈0,55 sn) güneşin/ayın içinde kısa bir cümle belirir.
   8 sn sonra, avatara ya da başka yere dokununca, ya da Esc ile kaybolur.
   Avatar sonradan da oluşabileceği için olaylar belgeye bağlı.
   ========================================================================== */
const BACK_LINES = [
  'gördüğün ışık çoktan yola çıkmıştı.',
  'uzun bakılan şey, bir süre sonra bakanı tanır.',
  'bekleyene gösterir. bakana değil.',
  'parladığı için değil, söneceği için görünür.',
  'buradayım. sen fark edene kadar da buradaydım.',
  'bazı mesafeler, yaklaştıkça kararır.',
  'tutunca durur gibi görünür. durmaz.'
];
let pressT = 0, pressed = false, holdingAv = null, swallowClick = false, swallowT = 0, backT = 0, clearT = 0, lastLine = -1, activeAv = null;

function startArc(av) {
  if (isReduced()) return;
  ensureArc(av);
  if (holdingAv && holdingAv !== av) holdingAv.classList.remove('holding');
  holdingAv = av;
  av.classList.remove('holding');
  av.classList.add('arc-reset');
  void av.offsetWidth;
  av.classList.remove('arc-reset');
  av.classList.add('holding');
}
function stopArc(av) {
  const target = av || holdingAv;
  if (!target) return;
  target.classList.remove('holding');
  if (holdingAv === target) holdingAv = null;
}

function armSwallow() {
  swallowClick = true;
  clearTimeout(swallowT);
}
function releaseSwallowSoon() {
  if (!swallowClick) return;
  clearTimeout(swallowT);
  swallowT = setTimeout(() => { swallowClick = false; }, 400);
}

function hideWhisper(av) {
  const target = av || activeAv;
  if (!target) return;
  clearTimeout(backT);
  clearTimeout(clearT);
  target.classList.remove('whisper');
  if (activeAv === target) activeAv = null;
  const w = target.querySelector('.av-whisper');
  if (w) {
    if (isReduced()) w.textContent = '';
    else clearT = setTimeout(() => { if (!target.classList.contains('whisper')) w.textContent = ''; }, 400);
  }
}

function showWhisper(av) {
  if (activeAv && activeAv !== av) hideWhisper(activeAv);
  clearTimeout(backT);
  clearTimeout(clearT);
  const existed = !!av.querySelector('.av-whisper');
  const w = ensureWhisper(av);
  let i;
  do { i = Math.floor(Math.random() * BACK_LINES.length); } while (i === lastLine && BACK_LINES.length > 1);
  lastLine = i;
  const line = BACK_LINES[i];
  if (existed) w.textContent = line;
  else requestAnimationFrame(() => { if (av.classList.contains('whisper')) w.textContent = line; });
  av.classList.add('whisper');
  activeAv = av;
  backT = setTimeout(() => hideWhisper(av), 8000);
}

document.addEventListener('pointerdown', e => {
  const av = e.target.closest && e.target.closest('#avatar');
  if (activeAv) {
    if (av === activeAv) {
      // Açık cümleyi kapatırken tema değişmesin
      armSwallow();
      hideWhisper(activeAv);
      return;
    }
    hideWhisper(activeAv);
    if (!av) return;
  }
  if (!av || e.button > 0) return;
  pressed = { x: e.clientX, y: e.clientY };
  startArc(av);
  clearTimeout(pressT);
  pressT = setTimeout(() => {
    if (!pressed) return;
    pressed = false;
    armSwallow();
    if (window.buzz) window.buzz([10, 40, 18]);
    window.track('card_flip');
    showWhisper(av);
    stopArc(av);
  }, 550);
});
const unpress = () => {
  pressed = false;
  clearTimeout(pressT);
  stopArc();
  releaseSwallowSoon();
};
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, unpress, true));
window.addEventListener('blur', unpress);
// parmak kayarsa uzun basış sayılmaz
document.addEventListener('pointermove', e => {
  if (pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 12) unpress();
}, { passive: true });
// Uzun basıştan ya da cümleyi kapatmaktan sonra gelen tıklama temayı değiştirmesin
document.addEventListener('click', e => {
  if (swallowClick) {
    swallowClick = false;
    clearTimeout(swallowT);
    if (e.target.closest && e.target.closest('#avatar')) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
  }
  if (activeAv) {
    const onAv = e.target.closest && e.target.closest('#avatar') === activeAv;
    hideWhisper(activeAv);
    if (onAv) {
      e.stopPropagation();
      e.preventDefault();
    }
  }
}, true);
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('#avatar')) e.preventDefault(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !activeAv) return;
  e.stopPropagation();
  hideWhisper(activeAv);
}, true);

/* ==========================================================================
   Konsola bakana
   ========================================================================== */
window.ben = () => {
  const R = ['ben.', 'yine ben.', 'başka kim olacaktı?', 'çağırınca gelmiyorum. zaten buradaydım.', 'sen beni yazdın. ben de seni okudum.'];
  window.ben.n = (window.ben.n || 0) + 1;
  return R[Math.min(window.ben.n, R.length) - 1];
};
console.log(
  '%cbtylmz%c\nburada ne arıyorsun?\n\nkaynak koduna bakan, bir şey saklandığını sanır.\nsaklanan yok. sadece daha sessiz bir oda.\n\n%cben()%c yaz.',
  'font:800 22px system-ui;color:#a99bff', 'font:500 12px/1.6 system-ui;color:#94a3b8',
  'font:600 12px ui-monospace,monospace;color:#f8fafc;background:#1e293b;padding:1px 6px;border-radius:4px', 'font:500 12px system-ui;color:#94a3b8'
);
})();
