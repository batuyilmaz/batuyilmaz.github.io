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
   Gündüz / gece düğmesi. Seçim btylmz.theme'de tutulur; seçim yoksa cihaz temasını izler.
   Tema değişince "btylmz:theme" olayı yayınlanır (ana sayfadaki yıldızlar dinler).
   ========================================================================== */
const THEME_KEY = 'btylmz.theme';
const lightMQ = matchMedia('(prefers-color-scheme: light)');
const ICON = {
  // güneş: gündüze geç
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>',
  // ay: geceye geç
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>'
};
const curTheme = () => root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
let themeBtn = null;

function paintThemeBtn() {
  if (!themeBtn) return;
  const light = curTheme() === 'light';
  themeBtn.innerHTML = light ? ICON.moon : ICON.sun;
  themeBtn.setAttribute('aria-label', light ? 'Gece temasına geç' : 'Gündüz temasına geç');
  themeBtn.title = light ? 'Gece' : 'Gündüz';
}

function setTheme(t, animate) {
  const apply = () => {
    root.setAttribute('data-theme', t);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'light' ? '#fbfbfd' : '#050507');
    paintThemeBtn();
    window.dispatchEvent(new CustomEvent('btylmz:theme', { detail: t }));
  };
  if (animate && document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // geçiş iptal olursa (sekme gizlendi vb.) konsola hata düşmesin
    const vt = document.startViewTransition(apply);
    [vt.ready, vt.finished, vt.updateCallbackDone].forEach(pr => pr && pr.catch(() => {}));
  } else apply();
}

function buildThemeBtn() {
  themeBtn = document.createElement('button');
  themeBtn.type = 'button';
  themeBtn.className = 'theme-btn';
  themeBtn.addEventListener('click', () => {
    const t = curTheme() === 'light' ? 'dark' : 'light';
    store.set(THEME_KEY, t);
    setTheme(t, true);
    window.track('theme_toggle', { theme: t });
    if (window.buzz) window.buzz(8);
  });
  document.body.appendChild(themeBtn);
  paintThemeBtn();
  // Ben sayfasında "geç →" düğmesinin genişliği kadar sola kay
  const skip = document.getElementById('skip');
  if (skip) root.style.setProperty('--skip-w', (skip.offsetWidth || 84) + 'px');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildThemeBtn); else buildThemeBtn();

// Kullanıcı seçmediyse cihaz teması değişince uy
lightMQ.addEventListener && lightMQ.addEventListener('change', e => {
  const saved = store.get(THEME_KEY);
  if (saved !== 'light' && saved !== 'dark') setTheme(e.matches ? 'light' : 'dark', true);
});

/* ==========================================================================
   Kartın arka yüzü: avatara uzun basınca (≈0,55 sn) kart döner, arkada kısa bir cümle.
   Arka yüze dokununca, Esc'ye basınca ya da 9 sn sonra geri döner.
   Avatar sonradan da oluşabileceği için (ben son ekranı) olaylar belgeye bağlı.
   ========================================================================== */
const BACK_LINES = [
  'ön yüz bir isim taşır. arka yüz, ismin unuttuklarını.',
  'buraya bakmak için durman gerekti.',
  'ters dönen kart mıydı, sen mi?',
  'arkası boş değil. yalnızca sessiz.',
  'her yüzün bir arkası var. bu, onun arkası.',
  'burada yazan, ön yüzün susturduğu.',
  'bir şeyi çevirmek, ona ilk kez bakmaktır.'
];
let pressT = 0, pressed = false, swallowClick = false, backT = 0, lastLine = -1, flipping = false;
const reduceFlip = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function flipCard(card, toBack) {
  if (flipping) return;
  flipping = true;
  clearTimeout(backT);
  const swap = () => {
    if (toBack) {
      let face = card.querySelector('.back-face');
      if (!face) {
        face = document.createElement('button');
        face.type = 'button';
        face.className = 'back-face';
        face.addEventListener('click', () => flipCard(card, false));
        card.appendChild(face);
      }
      let i; do { i = Math.floor(Math.random() * BACK_LINES.length); } while (i === lastLine && BACK_LINES.length > 1);
      lastLine = i;
      face.innerHTML = '<q></q><small>dokun: geri çevir</small>';
      face.querySelector('q').textContent = BACK_LINES[i];
      face.setAttribute('aria-label', BACK_LINES[i] + ' Kartı geri çevir');
      card.classList.add('flipped');
      face.focus({ preventScroll: true });
      backT = setTimeout(() => flipCard(card, false), 9000);
    } else {
      card.classList.remove('flipped');
      const av = card.querySelector('#avatar');
      if (av && document.activeElement && document.activeElement.classList.contains('back-face')) av.focus({ preventScroll: true });
    }
  };
  if (reduceFlip()) { swap(); flipping = false; return; }
  card.classList.add('flipping', 'flip-out');
  setTimeout(() => {
    swap();
    // diğer yandan gelir
    card.classList.remove('flipping');
    card.style.rotate = 'y -90deg';
    card.classList.remove('flip-out');
    void card.offsetWidth;
    card.classList.add('flip-in');
    card.style.rotate = '';
    setTimeout(() => { card.classList.remove('flip-in'); flipping = false; }, 520);
  }, 280);
}

document.addEventListener('pointerdown', e => {
  const av = e.target.closest && e.target.closest('#avatar');
  if (!av || e.button > 0) return;
  const card = av.closest('.card');
  if (!card || card.classList.contains('flipped')) return;
  pressed = { x: e.clientX, y: e.clientY };
  clearTimeout(pressT);
  pressT = setTimeout(() => {
    if (!pressed) return;
    swallowClick = true;
    if (window.buzz) window.buzz([10, 40, 18]);
    window.track('card_flip');
    flipCard(card, true);
  }, 550);
});
const unpress = () => { pressed = false; clearTimeout(pressT); };
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, unpress, true));
// parmak kayarsa uzun basış sayılmaz
document.addEventListener('pointermove', e => { if (pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 12) unpress(); }, { passive: true });
// Uzun basıştan sonra gelen tıklama kimliği değiştirmesin
document.addEventListener('click', e => {
  if (swallowClick && e.target.closest && e.target.closest('#avatar')) { e.stopPropagation(); e.preventDefault(); }
  swallowClick = false;
}, true);
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('#avatar')) e.preventDefault(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const card = document.querySelector('.card.flipped');
  if (card) { e.stopPropagation(); flipCard(card, false); }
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
