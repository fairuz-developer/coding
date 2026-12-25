/* Panel admin: hanya muncul untuk pemilik/editor. Simpan kurs dengan menerbitkan versi baru halaman ini. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  if (!(window.claude && window.claude.use)) return;

  var busy = false;
  function msg(t, bad) { var m = $('ad-msg'); m.textContent = t; m.style.color = bad ? '#ffb3bb' : ''; }
  function num(v) { var n = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) && n >= 0 ? n : NaN; }

  async function init() {
    var user = await window.claude.use('user');
    var can = false;
    try { can = user ? await user.canEdit() : false; } catch (e) { can = false; }
    if (!can) return;
    var cfg = window.BABEH_CFG || {};
    $('admin-link').hidden = false;
    function route() {
      var on = location.hash === '#admin';
      document.body.classList.toggle('admin-mode', on);
      $('adminpage').hidden = !on;
      if (on) window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', route);
    $('admin-back').addEventListener('click', function (e) { e.preventDefault(); location.hash = ''; route(); });
    route();
    $('ad-kurs').value = cfg.kursJt || '';
    $('ad-fee').value = cfg.fee || '';
    if (cfg.updatedAt) msg('Terakhir diperbarui: ' + new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(cfg.updatedAt)));

    $('ad-save').addEventListener('click', async function () {
      if (busy) return;
      var kurs = num($('ad-kurs').value), fee = $('ad-fee').value.trim() === '' ? 0 : num($('ad-fee').value);
      if (!(kurs > 0)) { msg('Isi kurs dengan angka lebih dari 0.', true); return; }
      if (isNaN(fee)) { msg('Biaya admin harus berupa angka.', true); return; }
      busy = true; $('ad-save').disabled = true; msg('Menyimpan...');
      try {
        var art = await window.claude.use('artifact');
        if (!art) throw { code: 'not_granted' };
        var res = await fetch('index.html', { cache: 'no-store' });
        var html = await res.text();
        var re = /(<script id="cfg" type="application\/json">)[\s\S]*?(<\/script>)/;
        if (!/^\s*<!doctype html/i.test(html) || !re.test(html)) throw { code: 'invalid_content' };
        var next = { kursJt: kurs, fee: fee, updatedAt: new Date().toISOString(), wa: cfg.wa || '6285219662235' };
        var json = JSON.stringify(next).replace(/</g, '\\u003c');
        html = html.replace(re, function (m, a, b) { return a + json + b; });
        await art.publish(html);
        msg('Tersimpan. Halaman dimuat ulang dengan kurs baru.');
      } catch (e) {
        var c = e && e.code;
        msg(c === 'conflict' ? 'Ada perubahan lain yang masuk lebih dulu. Halaman dimuat ulang, coba simpan lagi.'
          : (c === 'not_writer' || c === 'not_granted' || c === 'capability_disabled') ? 'Akun ini belum bisa menyimpan perubahan halaman.'
          : 'Gagal menyimpan. Coba lagi sebentar.', true);
      } finally { busy = false; $('ad-save').disabled = false; }
    });
  }
  init();
})();
