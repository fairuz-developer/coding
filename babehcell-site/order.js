(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var CFG = {};
  try { CFG = JSON.parse($('cfg').textContent) || {}; } catch (e) { CFG = {}; }
  window.BABEH_CFG = CFG;
  var WA = CFG.wa || '6285219662235', WA2 = CFG.wa2 || '201554332398';
  var PR = window.BABEH_PRICES || [];
  var priceOf = function (n) { for (var i = 0; i < PR.length; i++) if (PR[i][0] === n) return PR[i]; return null; };
  var fmtStamp = function (iso) {
    if (!iso) return '';
    try { return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)); } catch (e) { return ''; }
  };
  var kinds = { pulsa: 'f-pulsa', wifi: 'f-wifi', lain: 'f-lain' };
  var pre = { pulsa: 'pu', wifi: 'wi', lain: 'la' };
  var current = 'pulsa';

  /* tab */
  function showTab(t) {
    current = t;
    Object.keys(kinds).forEach(function (k) {
      $(kinds[k]).hidden = k !== t;
      $('tab-' + k).setAttribute('aria-selected', k === t ? 'true' : 'false');
    });
    $('result').hidden = true;
  }
  $('otabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-t]'); if (b) showTab(b.dataset.t);
  });

  /* metode bayar */
  Object.keys(pre).forEach(function (k) {
    var p = pre[k];
    function sync() {
      var cash = $(p + '-pay-cash').checked;
      $(p + '-tf-box').hidden = cash;
      $(p + '-cash-box').hidden = !cash;
    }
    $(p + '-pay-tf').addEventListener('change', sync);
    $(p + '-pay-cash').addEventListener('change', sync);
    sync();
  });

  /* rekening pembayaran */
  var PAY = window.BABEH_PAY || [];
  function copyText(btn, text) {
    var label = btn.textContent;
    function ok() { btn.textContent = 'Tersalin'; setTimeout(function () { btn.textContent = label; }, 1500); }
    try { navigator.clipboard.writeText(text).then(ok, function () { btn.textContent = 'Salin manual'; }); } catch (e) { btn.textContent = 'Salin manual'; }
  }
  (function () {
    var box = $('accts');
    PAY.forEach(function (a) {
      var d = document.createElement('div'); d.className = 'acct';
      var bk = document.createElement('span'); bk.className = 'bk'; bk.textContent = a.label || a.bank;
      var no = document.createElement('span'); no.className = 'no'; no.textContent = a.no;
      var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = 'a.n. ' + a.name;
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Salin nomor';
      b.addEventListener('click', function () { copyText(b, a.no); });
      [bk, no, nm, b].forEach(function (x) { d.appendChild(x); }); box.appendChild(d);
    });
  })();
  function acctFor(p) {
    if ($(p + '-pay-cash').checked) return null;
    var bank = $(p + '-bank').value, r = null;
    PAY.forEach(function (a) { if (a.bank === bank) r = a; });
    return r;
  }

  /* daftar harga + pilihan nominal */
  (function () {
    var sel = $('pu-nominal'), t = $('ptable');
    PR.forEach(function (r) {
      var o2 = document.createElement('option'); o2.value = r[0]; o2.textContent = 'Pulsa ' + r[0] + '  (' + r[1] + ' LE / ' + r[2] + 'K)'; sel.appendChild(o2);
      var b = document.createElement('button'); b.type = 'button'; b.dataset.n = r[0];
      var n = document.createElement('b'); n.textContent = r[0];
      var sp = document.createElement('span'); sp.textContent = r[1] + ' LE / ' + r[2] + 'K';
      b.appendChild(n); b.appendChild(sp); t.appendChild(b);
    });
    t.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-n]'); if (!b) return;
      showTab('pulsa'); sel.value = b.dataset.n; priceHint();
      $('pesan').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  })();
  function priceHint() {
    var r = priceOf(Number($('pu-nominal').value)), h = $('pu-price');
    if (!r) { h.textContent = ''; return; }
    h.textContent = $('pu-cur-egp').checked ? 'Harga: ' + r[1] + ' LE' : 'Harga: Rp ' + r[2] + '.000 (' + r[2] + 'K)';
  }
  $('pu-nominal').addEventListener('change', priceHint);
  $('pu-cur-idr').addEventListener('change', priceHint);
  $('pu-cur-egp').addEventListener('change', priceHint);

  /* pilihan kartu */
  var sim = '';
  var PREFIX = { '010': 'Vodafone', '011': 'Etisalat', '012': 'Orange', '015': 'WE' };
  $('sim').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-sim]'); if (!b) return;
    sim = b.dataset.sim;
    document.querySelectorAll('#sim button').forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
    prefixHint();
  });
  function prefixHint() {
    var d = String($('pu-nomor').value).replace(/\D/g, '');
    if (d.indexOf('20') === 0 && d.length > 10) d = '0' + d.slice(2);
    var guess = PREFIX[d.slice(0, 3)], h = $('pu-hint');
    if (guess && sim && guess !== sim) { h.textContent = 'Nomor ' + d.slice(0, 3) + ' biasanya kartu ' + guess + '. Pastikan pilihan kartunya sudah benar.'; h.hidden = false; }
    else h.hidden = true;
  }
  $('pu-nomor').addEventListener('input', prefixHint);

  /* pilihan GB */
  $('gbs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-gb]'); if (!b) return;
    $('wi-gb').value = b.dataset.gb; markGb();
  });
  function markGb() {
    document.querySelectorAll('#gbs button').forEach(function (b) { b.classList.toggle('on', b.dataset.gb === $('wi-gb').value.trim()); });
  }
  $('wi-gb').addEventListener('input', markGb);

  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function fail(p, msg) { var e = $(p + '-err'); e.textContent = msg; e.hidden = false; return false; }
  function payText(p) {
    if ($(p + '-pay-cash').checked) return 'Cash (warga Asyir)';
    return 'Transfer ' + $(p + '-bank').value;
  }
  function checkPay(p) {
    if ($(p + '-pay-cash').checked && !$(p + '-asyir').checked) return fail(p, 'Cash khusus warga Asyir. Centang kalau kamu warga Asyir, atau pilih Transfer.');
    return true;
  }

  var lastText = '';
  function showResult(text) {
    lastText = text;
    $('r-text').textContent = text;
    $('r-send').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text);
    $('r-send2').href = 'https://wa.me/' + WA2 + '?text=' + encodeURIComponent(text);
    var acct = $('r-acct'), cur = current === 'pulsa' ? 'pu' : current === 'wifi' ? 'wi' : 'la', a = acctFor(cur);
    acct.innerHTML = '';
    if (a) {
      var t1 = document.createElement('span'); t1.textContent = 'Transfer ke ' + (a.label || a.bank);
      var t2 = document.createElement('b'); t2.textContent = a.no;
      var t3 = document.createElement('span'); t3.textContent = 'a.n. ' + a.name;
      var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'btn ghost'; cb.style.alignSelf = 'flex-start'; cb.style.marginTop = '6px'; cb.textContent = 'Salin nomor';
      cb.addEventListener('click', function () { copyText(cb, a.no); });
      [t1, t2, t3, cb].forEach(function (x) { acct.appendChild(x); }); acct.hidden = false;
    } else acct.hidden = true;
    $('result').hidden = false;
    $('result').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  $('f-pulsa').addEventListener('submit', function (e) {
    e.preventDefault(); $('pu-err').hidden = true;
    var nama = $('pu-nama').value.trim(), no = $('pu-nomor').value.trim(), nom = Number($('pu-nominal').value);
    if (!nama) return fail('pu', 'Isi nama dulu ya.');
    if (!sim) return fail('pu', 'Pilih dulu kartunya: WE, Vodafone, Etisalat, atau Orange.');
    if (digits(no).length < 8) return fail('pu', 'Nomor tujuan belum lengkap. Cek lagi ya.');
    if (!nom) return fail('pu', 'Pilih nominal pulsa yang mau dibeli.');
    if (!checkPay('pu')) return;
    showResult('Halo Babeh Cell, saya mau order Pulsa.\nNama: ' + nama + '\nKartu: ' + sim + '\nNomor tujuan: ' + no + '\nNominal: Pulsa ' + nom + '\nHarga: ' + (priceOf(nom) ? ($('pu-cur-egp').checked ? priceOf(nom)[1] + ' LE' : priceOf(nom)[2] + 'K') : '-') + '\nPembayaran: ' + payText('pu'));
  });

  $('f-wifi').addEventListener('submit', function (e) {
    e.preventDefault(); $('wi-err').hidden = true;
    var nama = $('wi-nama').value.trim(), no = $('wi-nomor').value.trim(), gb = digits($('wi-gb').value);
    if (!nama) return fail('wi', 'Isi nama dulu ya.');
    if (!no) return fail('wi', 'Isi nomor WiFi kamu.');
    if (!gb || +gb <= 0) return fail('wi', 'Pilih atau ketik berapa GB yang mau diisi.');
    if (!checkPay('wi')) return;
    showResult('Halo Babeh Cell, saya mau isi WiFi.\nNama: ' + nama + '\nNomor WiFi: ' + no + '\nIsi: ' + gb + ' GB\nPembayaran: ' + payText('wi'));
  });

  $('f-lain').addEventListener('submit', function (e) {
    e.preventDefault(); $('la-err').hidden = true;
    var nama = $('la-nama').value.trim(), ket = $('la-ket').value.trim();
    if (!nama) return fail('la', 'Isi nama dulu ya.');
    if (!ket) return fail('la', 'Tulis keterangan pesanan, misalnya nomor atau jumlahnya.');
    if (!checkPay('la')) return;
    showResult('Halo Babeh Cell, saya mau order ' + $('la-layanan').value + '.\nNama: ' + nama + '\nKeterangan: ' + ket + '\nPembayaran: ' + payText('la'));
  });

  $('r-edit').addEventListener('click', function () { $('result').hidden = true; });
  $('r-copy').addEventListener('click', function () {
    var b = this;
    function ok() { b.textContent = 'Tersalin'; setTimeout(function () { b.textContent = 'Salin pesan'; }, 1600); }
    try { navigator.clipboard.writeText(lastText).then(ok, function () { b.textContent = 'Tahan teks lalu salin'; }); }
    catch (e) { b.textContent = 'Tahan teks lalu salin'; }
  });

  /* kalkulator kurs */
  var kursJt = Number(CFG.kursJt) || 0, kurs = kursJt > 0 ? 1000000 / kursJt : 0, fee = Number(CFG.fee) || 0;
  if (CFG.updatedAt && kursJt > 0) $('k-stamp').textContent = 'Kurs diperbarui ' + fmtStamp(CFG.updatedAt) + '.';
  if (kurs > 0) {
    $('calc-on').hidden = false; $('calc-off').hidden = true;
    var nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
    var calc = function () {
      var egp = parseFloat(String($('k-egp').value).replace(',', '.')) || 0;
      var sub = egp * kurs, total = egp > 0 ? sub + fee : 0;
      $('k-total').textContent = 'Rp ' + nf.format(Math.round(total));
      $('k-detail').textContent = egp > 0 ? 'Kurs: Rp 1 juta = ' + nf.format(kursJt) + ' EGP' + (fee ? ' + biaya admin Rp ' + nf.format(fee) : '') : '';
      var txt = 'Halo Babeh Cell, saya mau ' + $('k-svc').value + ' sebesar ' + egp + ' EGP (total Rp ' + nf.format(Math.round(total)) + ').';
      $('k-order').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(txt);
    };
    $('k-egp').addEventListener('input', calc); $('k-svc').addEventListener('change', calc); calc();
  }
})();
