/* Yörünge sahnesini (sahne.js, WebGL) sayfaya bağlar: gündüz/gece geçişi, yerle birlikte kayan Samsun ışığı, yıldızlar.
   WebGL yoksa, hafif modda, hareket azaltmada ya da cihaz yavaşsa aynı kadrajın sabit fotoğrafı kalır. */
(() => {
'use strict';
const root = document.documentElement, isik = document.getElementById('isik'), bag = document.getElementById('kulubeBag'), av = document.getElementById('avatar');
const azalt = matchMedia('(prefers-reduced-motion: reduce)'), dar = matchMedia('(max-width:599px)');
const SAMSUN = [41.29, 36.33], SURUM = '?v=2', GECIS = 3500;
let s = null, dusuk = false, k = 1, gecRaf = 0, isikRaf = 0;
const hedef = () => root.dataset.theme === 'light' ? 1 : 0;
const ayOrani = () => (1 - Math.cos((window.ayEvre == null ? .5 : window.ayEvre) * 2 * Math.PI)) / 2;
const uygula = () => s && s.durum({ gunduz: k, ay: ayOrani() });

function kapat() {
  cancelAnimationFrame(isikRaf); cancelAnimationFrame(gecRaf); gecRaf = 0;
  if (s) { s.yok(); s = null; }
  window.sahne = null;
  root.classList.remove('canli', 'gecis', 'sariliyor');
  isik.style.transform = ''; isik.classList.remove('uzak'); bag.hidden = true;
}
function kur() {
  kapat();
  if (!window.Sahne || azalt.matches || root.classList.contains('lite')) return;
  // yok() bağlamı tuvale bağlı bırakır; yeniden kurarken temiz tuval gerekir
  const eski = document.getElementById('yorunge'), c = eski.cloneNode(false); eski.replaceWith(c);
  const yol = ad => 'assets/sahne/' + ad + SURUM, dort = ad => [0, 1, 2, 3].map(i => yol(ad + '-' + i + '.webp'));
  k = hedef();
  s = window.Sahne.kur(c, {
    doku: { zemin: dort('zemin'), isik: dort('isik'), bulut: yol(dar.matches ? 'bulut-tel.webp' : 'bulut.webp'), yildiz: yol('yildiz.bin') },
    zaman: new Date(), fps: 0, dprMax: dusuk ? .75 : dar.matches ? 2 : 1.5,
    hazir: () => { window.sahne = s; root.classList.add('canli'); isikRaf = requestAnimationFrame(isikTasi); },
    // Yavaşsa önce çözünürlük düşer; yine yavaşsa sabit fotoğraf kalır
    hata: e => setTimeout(() => { if (e && e.message === 'yavas' && !dusuk) { dusuk = true; kur(); } else { if (e && e.message === 'yavas') root.classList.add('lite'); kapat(); } }, 0),
    sonaGeldi: basaDon
  });
  if (s) { uygula(); s.basla(); }
  // Ekran kartı bağlamı düşerse sabit fotoğraf görünsün, geri gelince sahne yeniden kurulsun
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); if (c.isConnected) kapat(); });
  c.addEventListener('webglcontextrestored', () => { if (c.isConnected) kur(); });
}

/* Samsun ışığı yerle birlikte kayar; kadrajdan çıkınca alt bilgide küçük bağlantı belirir */
function isikTasi() {
  if (!s) return;
  const p = s.projekte(SAMSUN[0], SAMSUN[1]), var_ = p.gorunur && p.x > 12 && p.x < innerWidth - 12;
  if (var_) isik.style.transform = `translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px)`;
  if (isik.classList.contains('uzak') === var_) { isik.classList.toggle('uzak', !var_); bag.hidden = var_; }
  isikRaf = requestAnimationFrame(isikTasi);
}
/* Harita verisi biter: sahne yumuşakça kararır, uçuş Türkiye'den yeniden başlar */
function basaDon() {
  root.classList.add('sariliyor');
  setTimeout(() => { if (s) s.basaSar(); root.classList.remove('sariliyor'); }, 2200);
}
// Kulübeye iniş ışığın o anki yerinden büyür
isik.addEventListener('click', () => {
  const r = isik.getBoundingClientRect(), uzak = isik.classList.contains('uzak');
  root.style.setProperty('--ix', uzak ? '50%' : r.x + r.width / 2 + 'px');
  root.style.setProperty('--iy', uzak ? '75%' : r.y + r.height / 2 + 'px');
}, true);
bag.addEventListener('click', () => isik.click());

/* ---- Gündüz/gece geçişi: güneş ve ay düğmesi CSS'te, yer ve yıldızlar sahnede aynı sürede değişir ---- */
function bitir() { cancelAnimationFrame(gecRaf); gecRaf = 0; k = hedef(); uygula(); root.classList.remove('gecis'); }
window.gecis = (tema, uygulaTema) => {
  if (!s || !root.classList.contains('canli') || document.hidden || azalt.matches) return false;
  const bas = k, son = tema === 'light' ? 1 : 0; let t0 = 0;
  cancelAnimationFrame(gecRaf);
  root.classList.add('gecis');
  uygulaTema();
  const adim = t => {
    t0 = t0 || t;
    const u = Math.min(1, (t - t0) / GECIS);
    k = bas + (son - bas) * u; uygula();
    if (u < 1) gecRaf = requestAnimationFrame(adim); else bitir();
  };
  gecRaf = requestAnimationFrame(adim);
  return true;
};
// Geçiş sürerken gök cismine dokunmak onu atlatır, temayı yeniden değiştirmez
document.addEventListener('click', e => {
  if (gecRaf && e.isTrusted && e.target.closest && e.target.closest('#avatar')) { e.stopPropagation(); e.preventDefault(); bitir(); }
}, true);
document.addEventListener('visibilitychange', () => { if (document.hidden && gecRaf) bitir(); });
window.addEventListener('btylmz:theme', () => { if (!root.classList.contains('gecis')) { k = hedef(); uygula(); } });

/* Bir kez beliren vizör halkası: küçük güneşin/ayın düğme olduğunu gösterir */
try {
  if (!sessionStorage.getItem('btylmz.odak')) setTimeout(() => {
    if (document.hidden) return;
    try { sessionStorage.setItem('btylmz.odak', '1'); } catch { /* özel mod vb. */ }
    av.classList.add('odakta'); setTimeout(() => av.classList.remove('odakta'), 2200);
  }, 1500);
} catch { /* özel mod vb. */ }

dar.addEventListener('change', kur); azalt.addEventListener('change', kur);
new MutationObserver(() => { if (s && root.classList.contains('lite')) kapat(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
// Önce yazılar ve sabit fotoğraf gelsin; ağır kısım yüklemeden sonra
const sonra = () => (window.requestIdleCallback || (f => setTimeout(f, 300)))(kur, { timeout: 1500 });
if (document.readyState === 'complete') sonra(); else addEventListener('load', sonra, { once: true });
})();
