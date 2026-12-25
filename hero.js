/* Pahlawan pixel asli Babeh Cell: berjubah perak, baju baja, visor terang. */
(function () {
  'use strict';
  var cv = document.getElementById('stage');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  var C = { sky1: '#07090c', sky2: '#2a323c', far: '#1c232c', near: '#0e1217', win: '#f1f4f8',
            suit: '#8f9ba8', suitD: '#5b6673', red: '#c4ccd6', redD: '#8c97a4', gold: '#f1f4f8', dark: '#0e1217', white: '#ffffff', rope: '#dfe5ec', helm: '#e8edf2' };

  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  var bg = document.createElement('canvas'); bg.width = W; bg.height = H;
  (function () {
    var b = bg.getContext('2d');
    var g = b.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.sky1); g.addColorStop(1, C.sky2);
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    var seed = 11; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    b.fillStyle = '#d5dbe3';
    for (var i = 0; i < 24; i++) b.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * 22), 1, 1);
    b.fillStyle = '#ffe9b8'; b.fillRect(W - 24, 5, 6, 6); b.fillStyle = C.sky1; b.fillRect(W - 22, 5, 5, 5);
    function skyline(col, minH, maxH, wMin, wMax, lit) {
      var x = 0;
      while (x < W) {
        var w = wMin + Math.floor(rnd() * (wMax - wMin)), h = minH + Math.floor(rnd() * (maxH - minH));
        b.fillStyle = col; b.fillRect(x, H - h, w, h);
        if (lit) for (var wy = H - h + 2; wy < H - 2; wy += 3) for (var wx = x + 1; wx < x + w - 1; wx += 3) if (rnd() > 0.72) { b.fillStyle = rnd() > 0.7 ? '#9fb3c8' : C.win; b.fillRect(wx, wy, 1, 1); }
        x += w;
      }
    }
    skyline(C.far, 8, 20, 8, 15, false);
    skyline(C.near, 5, 13, 9, 17, true);
  })();

  function line(x0, y0, x1, y1) {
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

  function hero(hx, hy, swing) {
    var ls = Math.round(swing * 3), fl = 3 + Math.round(Math.abs(swing) * 3);
    // jubah (di belakang badan), berkibar mengikuti ayunan
    rect(hx - 8 - fl, hy + 8, fl + 1, 9, C.red);
    rect(hx - 8 - fl, hy + 15, fl + 1, 2, C.redD);
    rect(hx - 9, hy + 7, 2, 2, C.redD);
    // tangan bebas
    rect(hx - 10 - ls, hy + 9, 2, 4, C.suit); rect(hx - 10 - ls, hy + 13, 2, 1, C.gold);
    // kaki
    rect(hx - 8 + ls, hy + 14, 3, 4, C.suitD); rect(hx - 8 + ls, hy + 18, 3, 1, C.gold);
    rect(hx - 5 - ls, hy + 14, 3, 4, C.suitD); rect(hx - 5 - ls, hy + 18, 3, 1, C.gold);
    // badan
    rect(hx - 8, hy + 8, 7, 6, C.suit);
    rect(hx - 8, hy + 12, 7, 1, C.gold);
    rect(hx - 6, hy + 9, 3, 2, C.white);
    // lengan memegang tali
    rect(hx - 1, hy + 2, 2, 7, C.suit);
    rect(hx - 1, hy, 2, 2, C.gold);
    // kepala + visor emas
    rect(hx - 8, hy + 2, 7, 6, C.helm);
    rect(hx - 7, hy + 4, 5, 2, C.gold);
    rect(hx - 6, hy + 4, 1, 1, C.dark); rect(hx - 3, hy + 4, 1, 1, C.dark);
    rect(hx - 7, hy + 1, 5, 1, C.helm); rect(hx - 5, hy, 1, 1, C.red);   // jambul helm
  }

  var GL = { B: '110101110101110', A: '010101111101101', E: '111100110100111', H: '101101111101101', C: '011100100100011', L: '100100100100111' };
  var TEXT = 'BABEH CELL', TW = TEXT.length * 4 - 1;
  function label(x, y) {
    for (var i = 0; i < TEXT.length; i++) {
      var g = GL[TEXT[i]]; if (!g) continue;
      for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) {
        if (g[r * 3 + c] === '1') {
          ctx.fillStyle = C.red; ctx.fillRect(Math.round(x) + i * 4 + c + 1, Math.round(y) + r + 1, 1, 1);
          ctx.fillStyle = C.white; ctx.fillRect(Math.round(x) + i * 4 + c, Math.round(y) + r, 1, 1);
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
    label(hx - 22 - TW, hy + 6);
    hero(hx, hy, Math.sin(Math.PI * u * 2 - Math.PI / 2));
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { frame(PERIOD * 3.3); return; }
  var t0 = performance.now(), raf;
  function loop(now) { frame(now - t0); raf = requestAnimationFrame(loop); }
  raf = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(loop);
  });
})();
