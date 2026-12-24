/* Uzay sahnesi: Dünya'daki küçük ışıktan kulübeye iniş ve "Sadece manzara". Sahne yalnız istenince indirilir. */
(() => {
'use strict';
const $ = id => document.getElementById(id), root = document.documentElement;
const isik = $('isik'), kulube = $('kulube'), resim = $('kulubeResim'), not = $('kulubeNot'), yalin = $('yalin');
const NOTLAR = ['ışığı açık bıraktım. belki yolun düşer diye.', 'dışarıdan bakınca ben de küçük bir ışığım.', 'pencerenin öbür tarafında az önce sen vardın.'];
const INIS = 1500;
let n = 0, iniyor = false;
const bekle = ms => new Promise(r => setTimeout(r, ms));
const sade = () => root.classList.contains('lite') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Görseli yükler; gelmezse iniş iptal olur, boş ekran açılmaz */
function hazirla() {
  const ad = root.dataset.theme === 'light' ? resim.dataset.gunduz : resim.dataset.gece;
  if (!resim.src.endsWith(ad) || (resim.complete && !resim.naturalWidth)) resim.src = ad;   // yüklenemediyse yeniden dene
  resim.alt = root.dataset.theme === 'light' ? 'Gündüz, dağ gölünün kıyısında penceresi yanan küçük bir ahşap kulübe' : 'Gece, dağ gölünün kıyısında penceresi yanan küçük bir ahşap kulübe';
  return resim.decode().then(() => true, () => false);
}
isik.addEventListener('pointerenter', hazirla, { passive: true });

isik.addEventListener('click', async () => {
  if (iniyor || typeof kulube.showModal !== 'function') return;
  iniyor = true;
  const yuk = hazirla();
  if (!sade()) { root.classList.add('inis'); await bekle(INIS); }
  if (await Promise.race([yuk, bekle(8000)])) {
    not.textContent = NOTLAR[n];
    kulube.showModal();
    window.sahne && window.sahne.dur();   // kulübe ekranı kaplar: arkada boşuna çizme
    window.track && window.track('cabin_open');
  } else root.classList.remove('inis');
  iniyor = false;
});
$('kulubeBaska').addEventListener('click', () => { not.textContent = NOTLAR[n = (n + 1) % NOTLAR.length]; });
$('kulubeCik').addEventListener('click', () => kulube.close());
kulube.addEventListener('close', () => { root.classList.remove('inis'); window.sahne && window.sahne.basla(); (isik.classList.contains('uzak') ? $('kulubeBag') : isik).focus({ preventScroll: true }); });

function sadece(on) {
  root.classList.toggle('yalin', on);
  yalin.setAttribute('aria-pressed', on);
  yalin.title = on ? 'Yazıları geri getir' : 'Sadece manzara';
}
yalin.addEventListener('click', () => sadece(!root.classList.contains('yalin')));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && root.classList.contains('yalin') && !document.querySelector('dialog[open]')) sadece(false);
});
})();
