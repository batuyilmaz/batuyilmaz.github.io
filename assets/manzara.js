(function () {
  'use strict';

  var root = document.documentElement;
  var canvas = null;
  var ctx = null;
  var reducedMotionQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  var reducedMotion = reducedMotionQuery ? reducedMotionQuery.matches : false;
  var isLite = root.classList.contains('lite');

  var state = {
    pix: 4,
    lw: 360,
    lh: 225,
    offsetY: 0,
    tick: 0,
    rafId: null,
    lastStepTime: 0,
    resizeTimer: null,
    clouds: [],
    fireflies: []
  };

  /* Dengeli ve tutarlı piksel dağılımı için tohumlu rastgele sayı üreteci */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Tema kontrolü: yalnızca data-theme="light" iken gündüz, aksi hâlde gece */
  function isDayTheme() {
    return root.dataset.theme === 'light';
  }

  /* Hareketin devam etmesine izin verilip verilmediğini kontrol eder */
  function canAnimate() {
    return !reducedMotion && !root.classList.contains('lite') && !document.hidden;
  }

  /* Tam sayı fiziksel piksel ölçeğiyle tek bir piksel bloğu çizer */
  function px(x, y, w, h, color) {
    var ix = Math.floor(x);
    var iy = Math.floor(y);
    var iw = Math.floor(w);
    var ih = Math.floor(h);
    if (iw <= 0 || ih <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(
      ix * state.pix,
      state.offsetY + iy * state.pix,
      iw * state.pix,
      ih * state.pix
    );
  }

  /* Güneş/ay için sol üst koruma alanı sınırları (%0-22 genişlik, %0-28 yükseklik) */
  function getSafeCorner() {
    return {
      x: Math.ceil(state.lw * 0.22),
      y: Math.ceil(state.lh * 0.28)
    };
  }

  /* =========================================================================
     1. VARLIK OLUŞTURMA (GÜNDÜZ BULUTLARI VE GECE ATEŞBÖCEKLERİ)
     ========================================================================= */
  function initEntities() {
    var lw = state.lw;
    var lh = state.lh;
    var safe = getSafeCorner();
    var rng = mulberry32(202607);
    var isNarrow = lw < 150;
    var fadeDist = isNarrow ? 10 : 14;

    /* Gündüz piksel bulutları — tümü gökyüzünün üst yarısında */
    var cloudSpecs = [
      { nx: 0.28, ny: 0.14, size: 1.0, speed: 0.22, bandA: true },
      { nx: 0.56, ny: 0.10, size: 0.85, speed: 0.14, bandA: true },
      { nx: 0.80, ny: 0.19, size: 1.15, speed: 0.28, bandA: true },
      { nx: 0.10, ny: 0.34, size: 0.75, speed: 0.16, bandA: false },
      { nx: 0.72, ny: 0.37, size: 0.90, speed: 0.20, bandA: false }
    ];

    state.clouds = [];
    var maxClouds = isNarrow ? 4 : 5;
    for (var c = 0; c < maxClouds; c++) {
      var cs = cloudSpecs[c];
      var size = isNarrow ? cs.size * 0.75 : cs.size;
      var ch = Math.max(5, Math.round(8 * size));
      var cy = Math.floor(cs.ny * lh);
      var cx = cs.nx * lw;

      if (cs.bandA) {
        /* Üst şeritteki bulutlar sol üst güneş/ay alanının sağında kalır */
        cy = Math.max(ch + 4, Math.min(safe.y - 2, cy));
        cx = Math.max(safe.x + fadeDist, cx);
      } else {
        /* Alt şeritteki bulutlar %28'in altında, gökyüzünün üst yarısında kalır */
        var minY = safe.y + ch + 2;
        var maxY = Math.floor(lh * 0.45);
        cy = Math.max(minY, Math.min(maxY, cy));
      }

      state.clouds.push({
        x: cx,
        y: cy,
        size: size,
        speed: cs.speed,
        bandA: cs.bandA
      });
    }

    /* Gece ön çayır üzerinde süzülen hafif ateşböcekleri */
    state.fireflies = [];
    var ffCount = isNarrow ? 3 : 5;
    for (var f = 0; f < ffCount; f++) {
      state.fireflies.push({
        nx: 0.12 + rng() * 0.76,
        dy: 4 + Math.floor(rng() * 10),
        phase: Math.floor(rng() * 16)
      });
    }
  }

  /* =========================================================================
     2. MANZARA ÖLÇÜLERİ VE TOPOGRAFYA YARDIMCILARI
     ========================================================================= */
  function getLandMetrics() {
    var lw = state.lw;
    var lh = state.lh;
    /* En yüksek uzak tepe zirvesi ekran yüksekliğinin en fazla ~%24'ünde kalır */
    var landH = Math.max(26, Math.min(62, Math.round(lh * 0.218)));
    var groundH = Math.max(10, Math.min(21, Math.round(landH * 0.36)));
    var waterY = lh - Math.max(groundH + 8, Math.round(landH * 0.50));

    return {
      lw: lw,
      lh: lh,
      landH: landH,
      groundH: groundH,
      groundY: lh - groundH,
      waterY: waterY
    };
  }

  /* Uzak vadi sırtı yüksekliği (nx: 0..1) */
  function farRidgeY(nx, m) {
    var valleyDip = Math.cos((nx - 0.46) * Math.PI * 1.55);
    var h = 0.86
      - 0.16 * valleyDip
      + 0.08 * Math.sin(nx * 7.2 + 0.6)
      + 0.05 * Math.sin(nx * 15.0 + 1.9)
      + 0.02 * Math.cos(nx * 24.0);
    return Math.round(m.lh - m.landH * h);
  }

  /* Orta sırt tepeleri: ortada gölet için alçalır, iki yanda yükselir */
  function midRidgeY(nx, m) {
    var leftHill = Math.exp(-Math.pow((nx - 0.12) / 0.22, 2)) * 0.30;
    var rightHill = Math.exp(-Math.pow((nx - 0.85) / 0.24, 2)) * 0.34;
    var undulate = 0.025 * Math.sin(nx * 17.0 + 0.4) + 0.015 * Math.cos(nx * 31.0);
    var lift = Math.max(leftHill, rightHill) + undulate;
    return Math.round(m.waterY + 3 - lift * m.landH);
  }

  /* Ön çayır tepecikleri: sol ve sağda yumuşak yükselti, ortada gölet açıklığı */
  function nearHillY(nx, m) {
    var leftKnoll = Math.exp(-Math.pow((nx - 0.11) / 0.21, 2)) * 0.22;
    var rightKnoll = Math.exp(-Math.pow((nx - 0.80) / 0.23, 2)) * 0.26;
    var ripple = 0.015 * Math.sin(nx * 22.0 + 1.2);
    var lift = Math.max(leftKnoll, rightKnoll) + ripple;
    var y = Math.round(m.groundY + 1 - lift * m.landH);
    return Math.min(m.groundY + 1, y);
  }

  /* =========================================================================
     3. ÇİZİM BİLEŞENLERİ (BULUT, KUŞ, ÇAM, KULÜBE)
     ========================================================================= */
  function drawPixelCloud(cx, cy, size, alpha, safe) {
    if (alpha <= 0) return;

    var w = Math.max(14, Math.round(30 * size));
    var h = Math.max(5, Math.round(8 * size));
    var x0 = Math.round(cx);
    var y0 = Math.round(cy);

    /* Düz tabanlı, üç yumuşak kümeden oluşan piksel bulut */
    var puffs = [
      { ox: 0.18, rx: 0.26, ry: 0.55 },
      { ox: 0.48, rx: 0.34, ry: 0.92 },
      { ox: 0.76, rx: 0.24, ry: 0.62 }
    ];

    var useAlpha = alpha < 1;
    if (useAlpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
    }

    for (var dy = -h; dy <= 0; dy++) {
      var gy = y0 + dy;
      if (gy < 0 || gy >= state.lh) continue;
      for (var dx = 0; dx <= w; dx++) {
        var gx = x0 + dx;
        if (gx < 0 || gx >= state.lw) continue;
        /* Sol üst güneş/ay koruma bölgesine kesinlikle piksel düşürme */
        if (gx < safe.x && gy < safe.y) continue;

        var inside = false;
        for (var p = 0; p < puffs.length; p++) {
          var pf = puffs[p];
          var pxNorm = (dx - w * pf.ox) / (w * pf.rx);
          var pyNorm = dy / (h * pf.ry);
          if (pxNorm * pxNorm + pyNorm * pyNorm <= 1.0) {
            inside = true;
            break;
          }
        }
        if (!inside && dy >= -2 && dx >= Math.round(w * 0.12) && dx <= Math.round(w * 0.88)) {
          inside = true;
        }
        if (inside) {
          var color = '#ffffff';
          if (dy === 0) {
            color = '#d5e5f6';
          } else if (dy === -1) {
            color = '#ebf3fc';
          }
          px(gx, gy, 1, 1, color);
        }
      }
    }

    if (useAlpha) {
      ctx.restore();
    }
  }

  function drawPixelBirds(m, tick, safe) {
    var step = Math.floor(tick / 3);
    var startX = Math.max(safe.x + 8, Math.floor(m.lw * 0.58));
    var travel = Math.max(24, m.lw - startX + 18);
    var initialOffset = Math.min(Math.floor(m.lw * 0.06), Math.max(8, travel - 16));
    var offset = (initialOffset + Math.floor(step * 0.45)) % travel;
    var baseX = startX + offset;
    var baseY = Math.floor(m.lh * 0.25);

    /* Sağ taraftan yeniden doğarken ani belirmeyi yumuşatan kademeli görünürlük */
    var alpha = offset < 8 ? Math.max(0.25, Math.ceil((offset + 1) / 2) / 4) : 1;

    var flock = [
      [0, 0, 0],
      [7, 3, 1],
      [13, -2, 0]
    ];
    var wingColor = '#7d9ab8';

    if (alpha < 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
    }

    for (var i = 0; i < flock.length; i++) {
      var bx = baseX + flock[i][0];
      var by = baseY + flock[i][1];
      if (bx < safe.x + 1 || bx >= m.lw + 1) continue;
      if (bx <= safe.x && by <= safe.y) continue;

      var flap = (step + flock[i][2]) % 2 === 0;
      px(bx, by, 1, 1, wingColor);
      if (flap) {
        px(bx - 1, by - 1, 1, 1, wingColor);
        px(bx + 1, by - 1, 1, 1, wingColor);
      } else {
        px(bx - 1, by, 1, 1, wingColor);
        px(bx + 1, by, 1, 1, wingColor);
      }
    }

    if (alpha < 1) {
      ctx.restore();
    }
  }

  function drawPine(x, baseY, height, isNight, distant) {
    var cx = Math.round(x);
    var by = Math.round(baseY);
    var h = Math.max(5, Math.round(height));

    if (distant) {
      var dCol = isNight ? '#0d172b' : '#739dae';
      for (var r = 0; r < h; r++) {
        var halfW = Math.floor((r / h) * (h * 0.34));
        px(cx - halfW, by - h + r, halfW * 2 + 1, 1, dCol);
      }
      return;
    }

    /* Gövde */
    var trunkCol = isNight ? '#070b14' : '#3d332d';
    px(cx, by - 2, 1, 3, trunkCol);

    /* Sol üstten ışık alan çok katmanlı piksel çam yaprakları */
    var litCol = isNight ? '#172742' : '#71a48a';
    var midCol = isNight ? '#0c1628' : '#4a7a6a';
    var darkCol = isNight ? '#070d18' : '#31574e';

    var foliageH = h - 2;
    for (var row = 0; row < foliageH; row++) {
      var progress = row / foliageH;
      var notch = (row % 3 === 0 && row > 2) ? -1 : 0;
      var hw = Math.max(0, Math.floor(progress * (h * 0.36)) + notch);
      var py = by - h + row;
      for (var dx = -hw; dx <= hw; dx++) {
        var col = midCol;
        if (dx === -hw && hw > 0) {
          col = litCol;
        } else if (dx > 0 && dx >= hw - 1) {
          col = darkCol;
        }
        px(cx + dx, py, 1, 1, col);
      }
    }

    /* Tepe ucu */
    px(cx, by - h - 1, 1, 1, litCol);
  }

  function drawCozyCabin(x, baseY, isNight, tick) {
    var cx = Math.round(x);
    var by = Math.round(baseY);

    /* Yamaca oturan temel */
    px(cx - 6, by, 13, 3, isNight ? '#060a13' : '#32544b');

    /* Kulübe duvarları (11 genişlik x 6 yükseklik) */
    var wallLit = isNight ? '#141d33' : '#f1e9d9';
    var wallMid = isNight ? '#0e1526' : '#e4dac6';
    var wallShade = isNight ? '#090e1a' : '#cec2ad';
    px(cx - 5, by - 5, 8, 6, wallLit);
    px(cx + 1, by - 5, 2, 6, wallMid);
    px(cx + 3, by - 5, 3, 6, wallShade);

    /* Sol çatı bacası */
    var chimCol = isNight ? '#19233b' : '#9c6f5e';
    px(cx - 4, by - 10, 2, 4, chimCol);

    /* Bacadan usulca tüten piksel duman */
    var puffStep = Math.floor(tick / 3) % 6;
    var smokeCol1 = isNight ? 'rgba(130, 148, 188, 0.24)' : 'rgba(255, 255, 255, 0.72)';
    var smokeCol2 = isNight ? 'rgba(110, 128, 168, 0.14)' : 'rgba(235, 244, 252, 0.48)';
    px(cx - 4 + (puffStep % 2), by - 12 - (puffStep % 2), 1, 1, smokeCol1);
    px(cx - 3 + Math.floor(puffStep / 2), by - 14 - Math.floor(puffStep / 3), 2, 1, smokeCol2);
    px(cx - 1 + Math.floor(puffStep / 2), by - 16, 1, 1, smokeCol2);

    /* 1 piksel saçaklı üçgen piksel çatı */
    var roofLit = isNight ? '#1f2c4a' : '#c97859';
    var roofMid = isNight ? '#162038' : '#b26246';
    var roofDark = isNight ? '#0f1629' : '#944d37';
    for (var r = 0; r < 5; r++) {
      var half = 6 - r;
      var ry = by - 5 - r;
      px(cx - half, ry, half, 1, roofLit);
      px(cx, ry, 1, 1, roofMid);
      px(cx + 1, ry, half, 1, roofDark);
    }
    /* Çatı mahya vurgusu */
    px(cx - 1, by - 9, 2, 1, isNight ? '#2b3d63' : '#db8c6c');

    /* Kapı */
    px(cx + 1, by - 3, 2, 4, isNight ? '#0b101c' : '#7a5846');

    /* Ön 2x2 pencere ve gece kehribar parıltısı */
    if (isNight) {
      var flicker = Math.floor(tick / 5) % 2;
      px(cx - 4, by - 4, 4, 4, 'rgba(255, 198, 92, 0.22)');
      px(cx - 4, by + 1, 4, 1, 'rgba(255, 194, 88, 0.16)');
      px(cx - 3, by - 3, 2, 2, flicker === 0 ? '#ffc95e' : '#ffd57a');
      px(cx - 3, by - 3, 1, 1, '#fff3c4');
      px(cx + 4, by - 3, 1, 2, '#f2b852');
    } else {
      px(cx - 3, by - 3, 2, 2, '#6d9cb0');
      px(cx - 3, by - 3, 1, 1, '#9fc7d8');
      px(cx + 4, by - 3, 1, 2, '#5a8396');
    }

    /* Kulübe yanındaki küçük ahşap fener direği */
    var lx = cx - 9;
    px(lx, by - 3, 1, 4, isNight ? '#0c1220' : '#5e4b3c');
    px(lx - 1, by - 4, 2, 1, isNight ? '#151e33' : '#755e4c');
    if (isNight) {
      px(lx - 1, by - 3, 1, 1, '#ffd478');
      px(lx - 2, by - 3, 3, 2, 'rgba(255, 206, 102, 0.2)');
    } else {
      px(lx - 1, by - 3, 1, 1, '#d9d2be');
    }
  }

  /* =========================================================================
     4. ANA SAHNE ÇİZİMİ (SAYDAM GÖKYÜZÜ + MANZARA KATMANLARI)
     ========================================================================= */
  function drawScene() {
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    var m = getLandMetrics();
    var lw = m.lw;
    var lh = m.lh;
    var isNight = !isDayTheme();
    var tick = state.tick;
    var safe = getSafeCorner();
    var fadeDist = lw < 150 ? 10 : 14;

    /* Gündüz gökyüzü öğeleri: bulutlar ve uzak kuşlar (gece çizilmez) */
    if (!isNight) {
      for (var c = 0; c < state.clouds.length; c++) {
        var cl = state.clouds[c];
        if (cl.bandA) {
          var alpha = cl.x < safe.x + fadeDist
            ? Math.max(0, Math.floor(((cl.x - safe.x) / fadeDist) * 4) / 4)
            : 1;
          drawPixelCloud(cl.x, cl.y, cl.size, alpha, safe);
        } else {
          drawPixelCloud(cl.x, cl.y, cl.size, 1, safe);
          if (cl.x > lw - 38) {
            drawPixelCloud(cl.x - (lw + 42), cl.y, cl.size, 1, safe);
          }
        }
      }
      drawPixelBirds(m, tick, safe);
    }

    /* Manzara Katmanı 1: Uzak sisli dağ sırtı */
    var farCol = isNight ? '#0e1628' : '#c2d8ee';
    var farLit = isNight ? '#1c2b4a' : '#d8e8f8';
    var farRim = isNight ? '#152038' : '#cfe2f4';
    var prevFy = farRidgeY(0, m);
    for (var x1 = 0; x1 < lw; x1++) {
      var fy = farRidgeY(x1 / lw, m);
      px(x1, fy, 1, lh - fy, farCol);
      if (fy < prevFy) {
        px(x1, fy, 1, 2, farLit);
      } else {
        px(x1, fy, 1, 1, farRim);
      }
      prevFy = fy;
    }

    /* Manzara Katmanı 2: Durgun vadi göleti */
    var waterBase = isNight ? '#081020' : '#b2d5ef';
    var waterDeep = isNight ? '#060c18' : '#a0c8e6';
    px(0, m.waterY, lw, lh - m.waterY, waterBase);
    px(0, m.waterY + 4, lw, lh - (m.waterY + 4), waterDeep);

    /* Gölette gündüz parıltısı veya gece ay yansıması */
    var shimmerStep = Math.floor(tick / 3);
    var centerWaterX = Math.floor(lw * 0.46);
    var shimmerRows = isNight
      ? [
          { dy: 1, w: 12, col: '#6d87b8' },
          { dy: 3, w: 9, col: '#4f6899' },
          { dy: 5, w: 6, col: '#384c75' },
          { dy: 7, w: 4, col: '#2a3a5c' }
        ]
      : [
          { dy: 1, w: 10, col: '#eef8ff' },
          { dy: 3, w: 7, col: '#dfeffb' },
          { dy: 5, w: 9, col: '#e8f5fe' }
        ];
    for (var sr = 0; sr < shimmerRows.length; sr++) {
      var row = shimmerRows[sr];
      var drift = ((shimmerStep + sr) % 3) - 1;
      px(centerWaterX - Math.floor(row.w / 2) + drift, m.waterY + row.dy, row.w, 1, row.col);
    }

    /* Manzara Katmanı 3: Orta sırt tepeleri ve uzak çam kümeleri */
    var midCol = isNight ? '#0a1222' : '#86aebd';
    var midLit = isNight ? '#162440' : '#a3c6d2';
    var prevMy = midRidgeY(0, m);
    for (var x2 = 0; x2 < lw; x2++) {
      var my = midRidgeY(x2 / lw, m);
      if (my < m.waterY + 2) {
        px(x2, my, 1, lh - my, midCol);
        if (my <= prevMy) {
          px(x2, my, 1, 1, midLit);
        }
      }
      prevMy = my;
    }

    var distTrees = [0.05, 0.09, 0.14, 0.19, 0.24, 0.72, 0.89, 0.94];
    for (var dt = 0; dt < distTrees.length; dt++) {
      var dtx = Math.round(distTrees[dt] * lw);
      var dty = midRidgeY(distTrees[dt], m);
      if (dty < m.waterY - 1) {
        drawPine(dtx, dty + 1, 5 + (dt % 3), isNight, true);
      }
    }

    /* Manzara Katmanı 4: Yakın çayır tepeleri */
    var nearCol = isNight ? '#070d18' : '#538271';
    var nearLit = isNight ? '#121f38' : '#6c9d89';
    var nearRim = isNight ? '#0d172b' : '#619280';
    var nearShade = isNight ? '#050912' : '#406a5d';
    var prevNy = nearHillY(0, m);
    for (var x3 = 0; x3 < lw; x3++) {
      var ny = nearHillY(x3 / lw, m);
      px(x3, ny, 1, lh - ny, nearCol);
      if (ny < prevNy) {
        px(x3, ny, 1, 2, nearLit);
      } else {
        px(x3, ny, 1, 1, nearRim);
      }
      if (m.groundY - ny > 5) {
        px(x3, ny + 5, 1, lh - (ny + 5), nearShade);
      }
      prevNy = ny;
    }

    /* Sol tepe ve kulübe çevresindeki yakın çam ağaçları */
    var nearTrees = [
      { nx: 0.06, h: 13 },
      { nx: 0.11, h: 16 },
      { nx: 0.16, h: 11 },
      { nx: 0.22, h: 9 },
      { nx: 0.62, h: 10 },
      { nx: 0.88, h: 15 },
      { nx: 0.93, h: 12 }
    ];
    for (var nt = 0; nt < nearTrees.length; nt++) {
      var tSpec = nearTrees[nt];
      var tx = Math.round(tSpec.nx * lw);
      var ty = nearHillY(tSpec.nx, m) + 2;
      var scaledH = lw < 150 ? Math.max(7, Math.round(tSpec.h * 0.78)) : tSpec.h;
      drawPine(tx, ty, scaledH, isNight, false);
    }

    /* Sağ yamaçtaki dumanı tüten küçük kulübe */
    var cabinNx = lw < 150 ? 0.77 : 0.78;
    var cabinX = Math.round(cabinNx * lw);
    var cabinY = nearHillY(cabinNx, m) + 1;
    drawCozyCabin(cabinX, cabinY, isNight, tick);
    if (window.placeHut) window.placeHut(cabinX * state.pix / canvas.width,
      ((cabinY - 4) * state.pix + state.offsetY) / canvas.height);

    /* Manzara Katmanı 5: Alt bilgi yazısı için en alttaki koyu ön toprak bandı */
    var fgRim = isNight ? '#0e172a' : '#355c54';
    var fgMain = isNight ? '#05080f' : '#233f3d';
    var fgDeep = isNight ? '#04060b' : '#1b3230';
    var tuftCol = isNight ? '#111d33' : '#4a7a6a';

    for (var x4 = 0; x4 < lw; x4++) {
      var wave = Math.round(Math.sin(x4 * 0.06) * 1.0);
      var gy = m.groundY + wave;
      px(x4, gy, 1, 1, fgRim);
      px(x4, gy + 1, 1, 5, fgMain);
      px(x4, gy + 6, 1, lh - (gy + 6), fgDeep);

      /* Ön çayır üst kenarında çim tutamları ve gündüz kır çiçekleri */
      if (x4 % 11 === 3) {
        px(x4, gy - 1, 1, 1, tuftCol);
      }
      if (!isNight && (x4 % 29 === 7 || x4 % 41 === 19)) {
        px(x4, gy - 1, 1, 1, x4 % 2 === 0 ? '#f4e4a2' : '#e8a89d');
      }
    }

    /* Gece ön çayır üzerinde hafifçe süzülen ateşböcekleri */
    if (isNight) {
      for (var f = 0; f < state.fireflies.length; f++) {
        var ff = state.fireflies[f];
        var fStep = Math.floor((tick + ff.phase) / 3);
        var fx = Math.round(ff.nx * lw) + ((fStep % 5) - 2);
        var fy = m.groundY - ff.dy + ((fStep % 3) - 1);
        if ((fStep % 4) !== 3) {
          px(fx, fy, 1, 1, '#f7e08a');
        }
      }
    }
  }

  /* =========================================================================
     5. ÖLÇEKLEME, ADIMLI ANİMASYON DÖNGÜSÜ VE OLAY DİNLEYİCİLERİ
     ========================================================================= */
  function resize() {
    if (!canvas || !ctx) return;

    var vw = Math.max(1, window.innerWidth || root.clientWidth || 360);
    var vh = Math.max(1, window.innerHeight || root.clientHeight || 640);
    var dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 4);

    /* Masaüstünde 4, mobilde/tablette 3 tam sayı piksel ölçeği (dpr ile bulanıksız) */
    var cssScale = vw >= 960 ? 4 : 3;
    var physW = Math.max(1, Math.round(vw * dpr));
    var physH = Math.max(1, Math.round(vh * dpr));
    var pix = Math.max(1, Math.round(cssScale * dpr));
    var lw = Math.ceil(physW / pix);
    var lh = Math.ceil(physH / pix);

    state.pix = pix;
    state.lw = lw;
    state.lh = lh;
    /* Alt kenarı ekran tabanına tam hizala ki alt koyu bantta boşluk kalmasın */
    state.offsetY = physH - lh * pix;

    canvas.width = physW;
    canvas.height = physH;
    ctx.imageSmoothingEnabled = false;

    initEntities();
    drawScene();
  }

  function stepAnimation() {
    state.tick += 1;

    /* Gündüz bulutlarını yavaşça sağa kaydır */
    if (isDayTheme()) {
      var safe = getSafeCorner();
      for (var i = 0; i < state.clouds.length; i++) {
        var cl = state.clouds[i];
        cl.x += cl.speed;
        if (cl.x > state.lw + 4) {
          cl.x = cl.bandA ? safe.x : -38;
        }
      }
    }

    drawScene();
  }

  /* Sakin piksel ritmi için ~4.5 fps (220 ms adımlı) requestAnimationFrame döngüsü */
  function loop(now) {
    if (!canAnimate()) {
      state.rafId = null;
      return;
    }
    if (!state.lastStepTime) {
      state.lastStepTime = now;
    }
    if (now - state.lastStepTime >= 220) {
      state.lastStepTime = now;
      stepAnimation();
    }
    state.rafId = window.requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (state.rafId !== null) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function syncLoop() {
    if (canAnimate()) {
      if (state.rafId === null) {
        state.lastStepTime = 0;
        state.rafId = window.requestAnimationFrame(loop);
      }
    } else {
      stopLoop();
    }
  }

  function onResize() {
    if (state.resizeTimer !== null) {
      window.clearTimeout(state.resizeTimer);
    }
    state.resizeTimer = window.setTimeout(function () {
      state.resizeTimer = null;
      resize();
    }, 120);
  }

  function onThemeChange() {
    drawScene();
  }

  function onVisibilityChange() {
    syncLoop();
  }

  function onMotionChange(e) {
    reducedMotion = Boolean(e.matches);
    syncLoop();
    if (reducedMotion) {
      drawScene();
    }
  }

  function observeRootAttributes() {
    if (typeof MutationObserver !== 'function') return;

    var observer = new MutationObserver(function (mutations) {
      var checkLite = false;
      var checkTheme = false;
      for (var i = 0; i < mutations.length; i++) {
        var attr = mutations[i].attributeName;
        if (attr === 'class') checkLite = true;
        if (attr === 'data-theme') checkTheme = true;
      }

      if (checkLite) {
        var nextLite = root.classList.contains('lite');
        if (nextLite !== isLite) {
          isLite = nextLite;
          syncLoop();
          if (isLite) {
            drawScene();
          }
        }
      }

      if (checkTheme) {
        drawScene();
      }
    });

    observer.observe(root, {
      attributes: true,
      attributeFilter: ['class', 'data-theme']
    });
  }

  /* =========================================================================
     6. TUVAL OLUŞTURMA VE BAŞLATMA
     ========================================================================= */
  function mountCanvas() {
    var existing = document.getElementById('manzara');
    if (existing && existing.tagName === 'CANVAS') {
      canvas = existing;
    } else {
      canvas = document.createElement('canvas');
      canvas.id = 'manzara';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;image-rendering:pixelated;';

      var netEl = document.getElementById('net');
      if (netEl && netEl.parentNode) {
        netEl.parentNode.insertBefore(canvas, netEl.nextSibling);
      } else if (document.body) {
        document.body.insertBefore(canvas, document.body.firstChild);
      }
    }

    ctx = canvas.getContext('2d');
    if (!ctx) return false;
    return true;
  }

  function init() {
    if (!mountCanvas()) return;

    isLite = root.classList.contains('lite');
    resize();

    window.addEventListener('btylmz:theme', onThemeChange);
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (reducedMotionQuery) {
      if (typeof reducedMotionQuery.addEventListener === 'function') {
        reducedMotionQuery.addEventListener('change', onMotionChange);
      } else if (typeof reducedMotionQuery.addListener === 'function') {
        reducedMotionQuery.addListener(onMotionChange);
      }
    }

    observeRootAttributes();
    syncLoop();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
