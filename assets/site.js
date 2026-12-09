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
    if (n >= 90) { if (sum / n > 28) root.classList.add('lite'); return; }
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
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
  document.head.appendChild(s);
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
   "Şu an" satırı: metni yalnızca buradan değiştir (ana sayfa ve ben son ekranı).
   Boş bırakırsan satır görünmez.
   ========================================================================== */
const NOW = 'bunu okuyorsun.';

window.btNow = (scope = document) => {
  scope.querySelectorAll('[data-now]').forEach(el => {
    const t = el.querySelector('[data-now-text]');
    if (!NOW || !t) return;
    t.textContent = NOW;
    el.hidden = false;
  });
};

/* ==========================================================================
   Üretilen avatar: güne göre desen, saate göre ibre, renkler o anki ruh halinden (--o1..3).
   img'den data-gen kaldırılırsa (ör. gerçek fotoğraf) dokunulmaz.
   ========================================================================== */
const BY = 'M69.87 134.27L40.89 134.27L40.89 65.73L69.87 65.73Q76.95 65.73 82.01 68.12Q87.07 70.51 89.74 74.98Q92.41 79.44 92.41 85.79Q92.41 90.29 89.93 94.39Q87.44 98.48 81.74 101.24L81.74 94.25Q87.17 96.37 90.11 99.31Q93.05 102.25 94.16 105.70Q95.26 109.15 95.26 112.93Q95.26 123.05 88.55 128.66Q81.83 134.27 69.87 134.27M55.15 103.91L55.15 121.85L71.53 121.85Q75.85 121.85 78.43 119.37Q81 116.88 81 112.93Q81 108.88 78.43 106.39Q75.85 103.91 71.53 103.91L55.15 103.91M55.15 77.69L55.15 91.49L70.88 91.49Q74.19 91.49 76.17 89.60Q78.15 87.72 78.15 84.59Q78.15 81.46 76.17 79.58Q74.19 77.69 70.88 77.69M136.39 134.27L122.13 134.27L122.13 104.37L99.31 65.73L115.59 65.73L132.15 94.80L126.36 94.80L142.83 65.73L159.11 65.73L136.39 104.28';

function avatarSVG() {
  const d = new Date();
  const day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  const h = d.getHours(), night = h < 6 || h >= 21;
  let s = (d.getFullYear() * 1000 + day) % 2147483647 || 1;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const f = n => n.toFixed(1);

  let rings = '';
  for (let i = 0; i < 5; i++) {
    const r = 30 + i * 14, c = 2 * Math.PI * r, k = 2 + Math.floor(rnd() * 5);
    let dash = '';
    for (let j = 0; j < k; j++) { const seg = c / k; const on = seg * (.25 + rnd() * .55); dash += f(on) + ' ' + f(seg - on) + ' '; }
    rings += `<circle class="r" cx="100" cy="100" r="${r}" fill="none" stroke="var(--o${i % 3 + 1})" stroke-width="${f(1.2 + rnd() * 2.2)}" stroke-linecap="round" stroke-dasharray="${dash.trim()}" opacity="${f(.28 + rnd() * .3)}" transform="rotate(${f(rnd() * 360)} 100 100)"/>`;
  }
  // Saat ibresi: kadranın kenarında bir nokta
  const a = ((h % 12) + d.getMinutes() / 60) / 12 * 2 * Math.PI - Math.PI / 2;
  const hand = `<circle cx="${f(100 + Math.cos(a) * 88)}" cy="${f(100 + Math.sin(a) * 88)}" r="3.2" fill="#f8fafc" opacity=".85"/>`;
  // Gece: birkaç yıldız
  let stars = '';
  if (night) for (let i = 0; i < 9; i++) stars += `<circle cx="${f(20 + rnd() * 160)}" cy="${f(20 + rnd() * 160)}" r="${f(.5 + rnd() * .9)}" fill="#fff" opacity="${f(.25 + rnd() * .5)}"/>`;

  return `<svg class="gen" viewBox="0 0 200 200" aria-hidden="true" focusable="false">` +
    `<defs><radialGradient id="genBg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#18284f"/><stop offset="1" stop-color="#0b1226"/></radialGradient>` +
    `<linearGradient id="genFg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--o1)"/><stop offset="1" style="stop-color:var(--o2)"/></linearGradient></defs>` +
    `<rect width="200" height="200" fill="url(#genBg)"/>${stars}<g class="rings">${rings}</g>${hand}` +
    `<path d="${BY}" fill="url(#genFg)"/></svg>`;
}

window.btAvatar = (scope = document) => {
  scope.querySelectorAll('.avatar img[data-gen]').forEach(img => {
    img.insertAdjacentHTML('afterend', avatarSVG());
    img.remove();
  });
};

const ready = () => { window.btNow(); window.btAvatar(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();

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
  'font:800 22px system-ui;color:#38bdf8', 'font:500 12px/1.6 system-ui;color:#94a3b8',
  'font:600 12px ui-monospace,monospace;color:#f8fafc;background:#1e293b;padding:1px 6px;border-radius:4px', 'font:500 12px system-ui;color:#94a3b8'
);
})();
