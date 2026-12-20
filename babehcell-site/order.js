(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var CFG = window.BABEH_CONFIG || {};
  var WA = CFG.wa || '6285219662235';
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
    $('result').hidden = false;
    $('result').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  $('f-pulsa').addEventListener('submit', function (e) {
    e.preventDefault(); $('pu-err').hidden = true;
    var nama = $('pu-nama').value.trim(), no = $('pu-nomor').value.trim(), nom = $('pu-nominal').value.trim();
    if (!nama) return fail('pu', 'Isi nama dulu ya.');
    if (digits(no).length < 8) return fail('pu', 'Nomor tujuan belum lengkap. Cek lagi ya.');
    if (!nom) return fail('pu', 'Isi nominal pulsa yang mau dibeli.');
    if (!checkPay('pu')) return;
    showResult('Halo Babeh Cell, saya mau order Pulsa.\nNama: ' + nama + '\nNomor tujuan: ' + no + '\nNominal: ' + nom + '\nPembayaran: ' + payText('pu'));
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
  var kurs = Number(CFG.kursIdrPerEgp) || 0, fee = Number(CFG.feeIdr) || 0;
  if (kurs > 0) {
    $('calc-on').hidden = false; $('calc-off').hidden = true;
    var nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
    var calc = function () {
      var egp = parseFloat(String($('k-egp').value).replace(',', '.')) || 0;
      var sub = egp * kurs, total = egp > 0 ? sub + fee : 0;
      $('k-total').textContent = 'Rp ' + nf.format(Math.round(total));
      $('k-detail').textContent = egp > 0 ? 'Kurs Rp ' + nf.format(kurs) + ' per 1 EGP' + (fee ? ' + biaya admin Rp ' + nf.format(fee) : '') : '';
      var txt = 'Halo Babeh Cell, saya mau ' + $('k-svc').value + ' sebesar ' + egp + ' EGP (total Rp ' + nf.format(Math.round(total)) + ').';
      $('k-order').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(txt);
    };
    $('k-egp').addEventListener('input', calc); $('k-svc').addEventListener('change', calc); calc();
  }
})();
