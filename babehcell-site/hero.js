/* Babeh Hero - animasi pixel pahlawan mengayun di antara gedung (karakter asli). */
(function () {
  'use strict';
  var cv = document.getElementById('stage');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  var C = { sky1: '#0b1a24', sky2: '#17394a', far: '#12303f', near: '#0a1d28', win: '#f5c842',
            teal: '#17b890', tealD: '#0f7a5c', gold: '#f5c842', dark: '#0a1d28', white: '#ffffff', rope: '#d8e6e1' };

  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  /* langit + bintang + gedung statis, digambar sekali ke canvas tersembunyi */
  var bg = document.createElement('canvas'); bg.width = W; bg.height = H;
  (function () {
    var b = bg.getContext('2d');
    var g = b.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.sky1); g.addColorStop(1, C.sky2);
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    var seed = 7; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    b.fillStyle = '#c9e7df';
    for (var i = 0; i < 22; i++) b.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * 22), 1, 1);
    b.fillStyle = '#f3e9b5'; b.fillRect(W - 24, 5, 6, 6); b.fillStyle = C.sky2; b.fillRect(W - 22, 5, 5, 5); // bulan sabit
    function skyline(col, minH, maxH, wMin, wMax, lit) {
      var x = 0;
      while (x < W) {
        var w = wMin + Math.floor(rnd() * (wMax - wMin)), h = minH + Math.floor(rnd() * (maxH - minH));
        b.fillStyle = col; b.fillRect(x, H - h, w, h);
        if (lit) for (var wy = H - h + 2; wy < H - 2; wy += 3) for (var wx = x + 1; wx < x + w - 1; wx += 3) if (rnd() > 0.72) { b.fillStyle = C.win; b.fillRect(wx, wy, 1, 1); }
        x += w;
      }
    }
    skyline(C.far, 8, 20, 8, 15, false);
    skyline(C.near, 5, 13, 9, 17, true);
  })();

  function line(x0, y0, x1, y1) { // Bresenham, 1 pixel
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
    for (;;) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }

  /* hx,hy = posisi tangan yang memegang tali. swing = -1..1 untuk gerak kaki */
  function hero(hx, hy, swing) {
    var ls = Math.round(swing * 3);
    // tangan kiri (bebas) ikut mengayun
    rect(hx - 10 - ls, hy + 9, 2, 4, C.teal); rect(hx - 10 - ls, hy + 13, 2, 1, C.gold);
    // kaki
    rect(hx - 8 + ls, hy + 14, 3, 4, C.tealD); rect(hx - 8 + ls, hy + 18, 3, 1, C.gold);
    rect(hx - 5 - ls, hy + 14, 3, 4, C.tealD); rect(hx - 5 - ls, hy + 18, 3, 1, C.gold);
    // badan
    rect(hx - 8, hy + 8, 7, 6, C.teal);
    rect(hx - 8, hy + 12, 7, 1, C.gold);          // sabuk
    rect(hx - 6, hy + 9, 3, 2, C.gold);           // lambang dada
    // lengan yang memegang tali
    rect(hx - 1, hy + 2, 2, 7, C.teal);
    rect(hx - 1, hy, 2, 2, C.gold);               // sarung tangan
    // kepala
    rect(hx - 8, hy + 2, 7, 6, C.gold);
    rect(hx - 7, hy + 4, 5, 2, C.dark);           // visor
    rect(hx - 6, hy + 4, 1, 1, C.white); rect(hx - 3, hy + 4, 1, 1, C.white);
    rect(hx - 9, hy + 3, 1, 3, C.tealD);          // jambul / syal kecil
  }

  var GL = { B: '110101110101110', A: '010101111101101', E: '111100110100111', H: '101101111101101', C: '011100100100011', L: '100100100100111' };
  var TEXT = 'BABEH CELL';
  var TW = TEXT.length * 4 - 1;
  function label(x, y) {
    for (var i = 0; i < TEXT.length; i++) {
      var g = GL[TEXT[i]]; if (!g) continue;
      for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) {
        if (g[r * 3 + c] === '1') {
          ctx.fillStyle = C.dark; ctx.fillRect(Math.round(x) + i * 4 + c + 1, Math.round(y) + r + 1, 1, 1);
          ctx.fillStyle = C.gold; ctx.fillRect(Math.round(x) + i * 4 + c, Math.round(y) + r, 1, 1);
        }
      }
    }
  }

  var L = 21, A = 0.9, PERIOD = 1700, hx0 = -14;
  function frame(t) {
    ctx.drawImage(bg, 0, 0);
    var cycle = Math.floor(t / PERIOD), u = (t % PERIOD) / PERIOD;
    var span = 2 * L * Math.sin(A), total = W + 40;
    var startHand = hx0 + ((cycle * span) % total);
    var th = -A * Math.cos(Math.PI * u);
    var ax = startHand + L * Math.sin(A);
    var hx = ax + L * Math.sin(th), hy = L * Math.cos(th) + 1;
    ctx.fillStyle = C.rope; line(ax, 0, hx, hy);
    label(hx - 16 - TW, hy + 6);
    hero(hx, hy, Math.sin(Math.PI * u * 2 - Math.PI / 2));
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { frame(PERIOD * 3.3); return; }
  var t0 = performance.now(), raf;
  function loop(now) { frame(now - t0); raf = requestAnimationFrame(loop); }
  raf = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) cancelAnimationFrame(raf);
    else { t0 = performance.now() - (t0 ? 0 : 0); raf = requestAnimationFrame(loop); }
  });
})();
