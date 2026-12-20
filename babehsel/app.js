/* Babeh Cell - Buku Kas Rupiah & Pound
   Data: db (server) kalau tersedia, kalau tidak jatuh ke localStorage. */
(function () {
  'use strict';

  /* ---------- util ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var num = function (x) { var n = Number(x); return isFinite(n) ? n : 0; };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var nf0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  var nf2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var fIDR = function (n) { return (n < 0 ? '-' : '') + 'Rp ' + nf0.format(Math.abs(Math.round(n))); };
  var fEGP = function (n) { return (n < 0 ? '-' : '') + nf2.format(Math.abs(n)) + ' EGP'; };
  var fmt = function (cur, n) { return cur === 'IDR' ? fIDR(n) : fEGP(n); };
  var fDate = function (d) {
    if (!d) return '';
    var p = d.split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0].slice(2) : d;
  };
  var EPS = 0.005;

  /* ---------- state ---------- */
  var COLS = ['sales', 'convs', 'outs', 'cash'];
  var JT = 1000000, DEF_JT = 2850;
  var S = { sales: [], convs: [], outs: [], cash: [], kurs: JT / DEF_JT, kursJt: DEF_JT, klot: 1 };
  function jtOf(k) { return k > 0 ? JT / k : 0; }
  function setJt(jt) { S.kursJt = jt; S.kurs = jt > 0 ? JT / jt : 0; }
  var db = null;
  var mode = 'loading'; // loading | db | local
  var TAB = 'ringkasan';
  var F = { period: 'month', q: '', status: 'all', prod: 'all', kl: 'all', kr: 'cur' };
  var DEFAULT_PRODUCTS = ['Pulsa', 'Shofi', 'Idhofi WiFi', 'Tajdid WiFi', 'Fawry Pay', 'Vodafone Cash', 'Khot Ardi', 'Pembayaran Rusum', 'Pembayaran Syahadah'];

  var LS = 'babehsel-v1';
  function loadLocal() {
    try {
      var j = JSON.parse(localStorage.getItem(LS) || 'null');
      if (j) COLS.forEach(function (c) { S[c] = j[c] || []; }), setJt(j.kursJt != null ? num(j.kursJt) : (num(j.kurs) ? jtOf(num(j.kurs)) : DEF_JT)); S.klot = num(j.klot) || 1;
    } catch (e) { /* ignore */ }
  }
  function saveLocal() {
    try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { /* ignore */ }
  }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function failMsg(e) {
    if (e && e.code === 'invalid_argument') return 'Gagal: kamu belum punya izin menyimpan data.';
    return 'Gagal menyimpan, coba lagi.';
  }

  async function put(col, obj) {
    var id = obj.id;
    var data = Object.assign({}, obj); delete data.id;
    try {
      if (db) {
        var ref = id ? db.collection(col).doc(id) : db.collection(col).doc();
        await ref.set(data);
      } else {
        id = id || newId();
        var arr = S[col], i = arr.findIndex(function (x) { return x.id === id; });
        var rec = Object.assign({ id: id }, data);
        if (i >= 0) arr[i] = rec; else arr.push(rec);
        saveLocal(); render();
      }
      return true;
    } catch (e) { toast(failMsg(e)); return false; }
  }
  async function del(col, id) {
    try {
      if (db) await db.collection(col).doc(id).delete();
      else { S[col] = S[col].filter(function (x) { return x.id !== id; }); saveLocal(); render(); }
      toast('Dihapus');
    } catch (e) { toast(failMsg(e)); }
  }
  async function saveKurs(v) {
    setJt(v);
    try {
      if (db) await db.doc('settings/main').set({ kursJt: v, kurs: S.kurs, klot: S.klot });
      else saveLocal();
      render();
    } catch (e) { toast(failMsg(e)); }
  }

  async function saveKlot(n) {
    S.klot = n;
    try {
      if (db) await db.doc('settings/main').set({ kursJt: S.kursJt, kurs: S.kurs, klot: n });
      else { saveLocal(); render(); }
    } catch (e) { toast(failMsg(e)); }
  }

  /* ---------- daftar harga pulsa: nominal -> [modal mesin (EGP), harga LE, harga K] ---------- */
  var MESIN_CAP = 2500;
  var PRICES = { 5: [7.2, 15, 5], 7: [10, 20, 7], 10: [14.3, 25, 9], 15: [21.5, 33, 12], 20: [28.6, 40, 15], 25: [35.8, 48, 17], 29: [41.43],
    30: [42.9, 55, 20], 35: [50, 63, 23], 40: [57.2, 70, 25], 45: [null, 78, 28], 50: [71.5, 85, 31], 58: [82.86], 60: [85.8, 100, 36],
    65: [null, 108, 39], 70: [100, 115, 42], 75: [null, 123, 45], 80: [114.3, 130, 47], 90: [128.7, 145, 53], 100: [143, 160, 58],
    105: [150, 168, 61], 110: [157.2, 175, 64], 120: [172, 190, 69], 130: [185.9, 205, 75], 150: [214.3, 235, 85], 200: [285.8, 315, 115],
    250: [357.5], 260: [null, 407, 148], 300: [428.6], 675: [964.31] };
  function isPulsaType(s) { return /pulsa|shofi/i.test(String(s || '')); }
  function priceRow(n) {
    if (!(n > 0)) return null;
    var r = PRICES[n];
    return { modal: r && r[0] != null ? r[0] : Math.round(n / 0.7 * 100) / 100, le: r ? (r[1] || 0) : 0, k: r ? (r[2] || 0) : 0, listed: !!r };
  }
  function mesinStats() {
    var used = 0;
    S.sales.forEach(function (s) { if ((num(s.klot) || 1) === (S.klot || 1) && isPulsaType(s.product)) used += num(s.modal); });
    return { used: used, cap: MESIN_CAP, sisa: MESIN_CAP - used };
  }

  /* ---------- perhitungan ---------- */
  function paidOf(s) { return (s.payments || []).reduce(function (a, p) { return a + num(p.amount); }, 0); }
  function remOf(s) { return Math.max(0, num(s.price) - paidOf(s)); }
  function statusOf(s) {
    if (remOf(s) <= EPS) return 'lunas';
    return paidOf(s) > EPS ? 'sebagian' : 'belum';
  }
  function kursOf(s) { return s.cur === 'EGP' ? 1 : (num(s.kurs) || num(S.kurs) || 0); }
  function toEGP(s, amt) {
    if (s.cur === 'EGP') return amt;
    var k = kursOf(s);
    return k ? amt / k : null;
  }
  function profitOf(s) { var p = toEGP(s, num(s.price)); return p == null ? null : p - num(s.modal); }
  function realizedOf(s) {
    var p = toEGP(s, paidOf(s));
    return p == null ? 0 : Math.max(0, p - num(s.modal));
  }

  function totals() {
    var c = { recvIDR: 0, recvEGP: 0, modalOut: 0, convIDR: 0, convEGP: 0, outIDR: 0, outEGP: 0, cashIDR: 0, cashEGP: 0, piuIDR: 0, piuEGP: 0, noKurs: 0 };
    S.sales.forEach(function (s) {
      var pd = paidOf(s), rm = remOf(s);
      if (s.cur === 'IDR') { c.recvIDR += pd; c.piuIDR += rm; if (!kursOf(s)) c.noKurs++; }
      else { c.recvEGP += pd; c.piuEGP += rm; }
      c.modalOut += num(s.modal);
    });
    S.convs.forEach(function (x) { c.convIDR += num(x.idr); c.convEGP += num(x.egp); });
    S.outs.forEach(function (x) { if (x.cur === 'IDR') c.outIDR += num(x.amount); else c.outEGP += num(x.amount); });
    S.cash.forEach(function (x) {
      var a = (x.dir === 'in' ? 1 : -1) * num(x.amount);
      if (x.cur === 'IDR') c.cashIDR += a; else c.cashEGP += a;
    });
    c.kasIDR = c.recvIDR - c.convIDR - c.outIDR + c.cashIDR;
    c.kasEGP = c.recvEGP - c.modalOut + c.convEGP - c.outEGP + c.cashEGP;
    return c;
  }
  function inPeriod(d) {
    if (F.period === 'all') return true;
    var t = today();
    return F.period === 'today' ? d === t : (d || '').slice(0, 7) === t.slice(0, 7);
  }
  function profitStats() {
    var r = { n: 0, est: 0, real: 0, omzetIDR: 0, omzetEGP: 0, prod: {} };
    S.sales.forEach(function (s) {
      if (!inPeriod(s.date)) return;
      r.n++;
      var p = profitOf(s) || 0;
      r.est += p; r.real += realizedOf(s);
      if (s.cur === 'IDR') r.omzetIDR += num(s.price); else r.omzetEGP += num(s.price);
      var key = (s.product || 'Lainnya');
      r.prod[key] = (r.prod[key] || 0) + p;
    });
    return r;
  }
  function allRealized() {
    return S.sales.reduce(function (a, s) { return a + realizedOf(s); }, 0);
  }

  /* ---------- dialog ---------- */
  function openDlg(id) { $(id).hidden = false; }
  function closeDlgs() { document.querySelectorAll('.overlay').forEach(function (o) { o.hidden = true; }); }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) { closeDlgs(); return; }
    if (e.target.classList && e.target.classList.contains('overlay')) closeDlgs();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDlgs(); });

  var confirmFn = null;
  function ask(title, text, fn) {
    $('cf-title').textContent = title; $('cf-text').textContent = text;
    confirmFn = fn; openDlg('dlg-confirm');
  }
  $('cf-ok').addEventListener('click', function () {
    var f = confirmFn; confirmFn = null; closeDlgs(); if (f) f();
  });

  function showText(title, text) {
    $('tx-title').textContent = title; $('tx-area').value = text; openDlg('dlg-text');
  }
  $('tx-copy').addEventListener('click', async function () {
    var a = $('tx-area');
    try { await navigator.clipboard.writeText(a.value); toast('Tersalin'); }
    catch (e) { a.removeAttribute('readonly'); a.focus(); a.select(); toast('Tekan Salin dari menu browser'); }
  });

  /* ---------- form penjualan ---------- */
  var editSale = null;
  function productList() {
    var set = DEFAULT_PRODUCTS.slice();
    S.sales.forEach(function (s) { if (s.product && set.indexOf(s.product) < 0) set.push(s.product); });
    return set;
  }
  function syncSaleForm() {
    var idr = $('s-cur').value === 'IDR';
    $('s-kurs-wrap').hidden = !idr;
    $('s-paid-wrap').hidden = !!editSale;
    var price = num($('s-price').value), modal = num($('s-modal').value);
    var k = idr ? (num($('s-kurs').value) ? JT / num($('s-kurs').value) : num(S.kurs)) : 1;
    var pv = $('s-preview');
    if (!price) { pv.textContent = ''; return; }
    if (idr && !k) { pv.textContent = 'Isi kurs dulu supaya untung bisa dihitung.'; return; }
    var egp = idr ? price / k : price;
    var profit = egp - modal;
    var parts = ['Harga jual ' + (idr ? fIDR(price) + ' = ' + fEGP(egp) : fEGP(price))];
    parts.push('Untung ' + fEGP(profit) + (idr ? ' (sekitar ' + fIDR(profit * k) + ')' : ''));
    if (egp > 0) parts.push('Margin ' + (profit / egp * 100).toFixed(1).replace('.', ',') + '%');
    pv.textContent = parts.join('  |  ');
  }
  ['s-price', 's-modal', 's-kurs', 's-cur'].forEach(function (id) {
    $(id).addEventListener('input', syncSaleForm);
    $(id).addEventListener('change', syncSaleForm);
  });
  $('s-lunas').addEventListener('click', function () { $('s-paid').value = $('s-price').value; });

  function renderChips() {
    $('prod-chips').innerHTML = productList().map(function (p) {
      return '<button type="button" data-prod="' + esc(p) + '">' + esc(p) + '</button>';
    }).join('');
  }
  $('prod-chips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-prod]'); if (!b) return;
    $('s-product').value = b.getAttribute('data-prod');
    $('s-product').dispatchEvent(new Event('input', { bubbles: true }));
  });

  function openSale(s) {
    editSale = s || null;
    $('sale-title').textContent = s ? 'Edit penjualan' : 'Catat penjualan';
    $('s-date').value = s ? s.date : today();
    $('s-customer').value = s ? s.customer : '';
    $('s-product').value = s ? s.product : '';
    $('s-price').value = s ? s.price : '';
    $('s-cur').value = s ? s.cur : 'IDR';
    $('s-modal').value = s ? s.modal : '';
    $('s-kurs').value = s ? (jtOf(s.kurs) ? Math.round(jtOf(s.kurs) * 100) / 100 : '') : (S.kursJt || '');
    $('s-paid').value = '';
    $('s-note').value = s ? (s.note || '') : '';
    $('s-status').value = s ? (s.status || 'selesai') : 'selesai';
    $('s-sim').value = s ? (s.sim || '') : ''; $('s-method').value = s ? (s.method || '') : ''; $('s-phone').value = s ? (s.phone || '') : '';
    $('s-repeat').value = s && s.repeat ? s.repeat : '';
    renderChips(); syncSaleForm(); openDlg('dlg-sale');
    setTimeout(function () { (s ? $('s-price') : $('s-customer')).focus(); }, 50);
  }
  $('fab').addEventListener('click', function () { openQuick(); });

  $('f-sale').addEventListener('submit', async function (e) {
    e.preventDefault();
    var cur = $('s-cur').value, price = num($('s-price').value);
    if (price <= 0) { toast('Harga jual harus lebih dari 0'); return; }
    var rec = {
      date: $('s-date').value || today(),
      customer: $('s-customer').value.trim(),
      product: $('s-product').value.trim(),
      note: $('s-note').value.trim(),
      cur: cur, price: price, modal: num($('s-modal').value),
      kurs: cur === 'IDR' ? (num($('s-kurs').value) ? JT / num($('s-kurs').value) : (num(S.kurs) || 0)) : 0,
      sim: $('s-sim').value, method: $('s-method').value, phone: $('s-phone').value.trim(),
      status: $('s-status').value || 'selesai',
      repeat: Math.max(0, Math.round(num($('s-repeat').value)))
    };
    if (editSale) { rec.id = editSale.id; rec.payments = editSale.payments || []; }
    else {
      var paid = Math.min(num($('s-paid').value), price);
      rec.payments = paid > 0 ? [{ date: rec.date, amount: paid }] : [];
    }
    if (await put('sales', rec)) { closeDlgs(); toast('Tersimpan'); }
  });

  /* ---------- catat cepat ---------- */
  var SIMS = ['WE', 'Vodafone', 'Etisalat', 'Orange'];
  var Q = { sim: '', svc: '', method: 'tf', paid: true, cur: 'IDR', priceAuto: true, type: 'pulsa' };
  var qLast = 'pulsa';
  var TYPES = {
    pulsa: { svcs: ['Pulsa', 'Shofi'], sim: true, other: false, phone: 'Nomor tujuan', buy: 'Nominal pulsa', buyPh: 'Contoh: 150', modal: 'Modal mesin (EGP), isi kalau beda', modalPh: 'Kosong = ikut daftar harga' },
    wifi: { svcs: ['Idhofi WiFi', 'Tajdid WiFi'], sim: false, other: false, phone: 'Nomor WiFi', buy: 'Paket (GB)', buyPh: 'Contoh: 400', modal: 'Modal paket (EGP)', modalPh: 'Contoh: 500' },
    lain: { svcs: ['Fawry Pay', 'Vodafone Cash', 'Khot Ardi', 'Pembayaran Rusum', 'Pembayaran Syahadah'], sim: false, other: true, phone: 'Nomor / keterangan', buy: 'Jumlah yang dibayarkan (EGP)', buyPh: 'Contoh: 500', modal: 'Modal (EGP), isi kalau beda dari jumlah', modalPh: 'Kosong = sama dengan jumlah' }
  };
  function kindOf(s) { return s.kind || (isPulsaType(s.product) ? 'pulsa' : /wifi|idhofi|idofi|tajdid/i.test(s.product || '') ? 'wifi' : 'lain'); }
  var KIND_LABEL = { pulsa: 'Pulsa', wifi: 'WiFi', lain: 'Layanan lain' };
  function lastWifi(svc, gb) {
    var best = null;
    S.sales.forEach(function (s) {
      if (kindOf(s) !== 'wifi' || s.product !== svc) return;
      if (String(s.buy || '').replace(/\D/g, '') !== String(gb)) return;
      if (!best || (num(s.ts) || 0) > (num(best.ts) || 0)) best = s;
    });
    return best;
  }
  function chipRow(el, items, key) {
    el.innerHTML = items.map(function (x) { return '<button type="button" data-v="' + esc(x) + '" class="' + (Q[key] === x ? 'on' : '') + '">' + esc(x) + '</button>'; }).join('');
  }
  function parseMoney(str, cur) {
    var s = String(str || '').toLowerCase().replace(/\s+/g, '').replace(/^rp\.?/, '');
    if (!s) return 0;
    var m = s.match(/^([\d.,]+)(k|rb|ribu|jt|juta)?$/);
    if (!m) return NaN;
    var n = m[1], mult = !m[2] ? 1 : (m[2] === 'jt' || m[2] === 'juta') ? 1000000 : 1000;
    if (cur === 'IDR' && !m[2]) n = n.replace(/\./g, '').replace(',', '.');
    else n = n.replace(',', '.');
    var v = parseFloat(n) * mult;
    return isFinite(v) ? v : NaN;
  }
  function setQCur(c) {
    Q.cur = c;
    document.querySelectorAll('#q-cur button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === c); });
    $('q-price-label').textContent = c === 'IDR' ? 'Dibayar pelanggan (Rp)' : 'Dibayar pelanggan (EGP)';
    $('q-price').placeholder = c === 'IDR' ? 'Contoh: 85k' : 'Contoh: 200';
  }
  function curSvc() { return $('q-svc-other').value.trim() || Q.svc; }
  function applyList() {
    var el = $('q-list'), n = buyNum();
    el.textContent = '';
    if (n == null) return;
    if (Q.type === 'pulsa') {
      var r = priceRow(n);
      el.textContent = (r.listed && (r.le || r.k) ? 'Harga list: ' + (r.le ? r.le + ' LE' : '-') + ' / ' + (r.k ? r.k + 'K' : '-') + '  |  ' : 'Belum ada di daftar harga  |  ') + 'Mesin berkurang ' + fEGP(r.modal).replace(' EGP', '');
      if (Q.priceAuto) {
        if (Q.cur === 'IDR' && r.k) $('q-price').value = r.k + 'k';
        else if (Q.cur === 'EGP' && r.le) $('q-price').value = String(r.le);
      }
    } else if (Q.type === 'wifi') {
      var lw = lastWifi(curSvc(), n);
      if (lw) {
        el.textContent = 'Order terakhir paket ini: ' + fmt(lw.cur, num(lw.price)) + ', modal ' + fEGP(num(lw.modal));
        if (Q.priceAuto && lw.cur === Q.cur) $('q-price').value = Q.cur === 'IDR' && num(lw.price) % 1000 === 0 ? (num(lw.price) / 1000) + 'k' : String(num(lw.price));
      }
    }
  }
  function buyNum() { var t = $('q-buy').value.trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : null; }
  function modalFor(egp) {
    var mi = $('q-modal').value.trim();
    if (mi !== '') return { v: num(mi.replace(',', '.')), known: true };
    var bn = buyNum();
    if (Q.type === 'pulsa' && bn != null) return { v: priceRow(bn).modal, known: true };
    if (Q.type === 'wifi' && bn != null) { var lw = lastWifi(curSvc(), bn); if (lw) return { v: num(lw.modal), known: true }; }
    if (Q.type === 'lain' && bn != null) return { v: bn, known: true };
    return { v: egp, known: false };
  }
  function syncQuick() {
    var price = parseMoney($('q-price').value, Q.cur), pv = $('q-preview'), pp = $('q-parsed');
    pp.textContent = $('q-price').value.trim() && price > 0 ? '= ' + fmt(Q.cur, price) : (isNaN(price) ? 'Angka belum terbaca. Contoh: 85k, 85.000, 1jt' : '');
    if (!(price > 0)) { pv.textContent = ''; return; }
    var egp = Q.cur === 'EGP' ? price : (S.kurs ? price / S.kurs : null);
    if (egp == null) { pv.textContent = 'Isi kurs di pojok atas supaya nilai pound terhitung.'; return; }
    var m = modalFor(egp), profit = egp - m.v;
    var eq = S.kurs ? ' (sekitar ' + fIDR(profit * S.kurs) + ')' : '';
    pv.textContent = (Q.cur === 'IDR' ? fIDR(price) + ' = ' + fEGP(egp) : fEGP(price)) + '  |  ' +
      (m.known ? 'Untung ' + fEGP(profit) + (Q.cur === 'IDR' ? eq : '') : 'Isi modal (EGP) supaya untung terhitung');
  }
  function setQType(t) {
    Q.type = t; qLast = t;
    var T = TYPES[t];
    document.querySelectorAll('#q-type button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === t); });
    $('g-sim').hidden = !T.sim;
    $('q-phone-label').textContent = T.phone;
    $('q-buy-label').textContent = T.buy; $('q-buy').placeholder = T.buyPh;
    $('q-modal-label').textContent = T.modal; $('q-modal').placeholder = T.modalPh;
    $('q-svc-other').hidden = !T.other;
    Q.svc = T.svcs[0]; Q.sim = '';
    chipRow($('q-svcs'), T.svcs, 'svc'); chipRow($('q-sims'), SIMS, 'sim');
  }
  function openQuick(t) {
    Q = { sim: '', svc: '', method: 'tf', paid: true, cur: 'IDR', priceAuto: true, type: t || qLast };
    setQCur('IDR');
    $('q-name').value = ''; $('q-phone').value = ''; $('q-price').value = ''; $('q-modal').value = ''; $('q-buy').value = ''; $('q-svc-other').value = '';
    $('q-kl').textContent = S.klot || 1;
    setQType(Q.type);
    applyList();
    document.querySelectorAll('#q-method button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === 'tf'); });
    document.querySelectorAll('#q-paid button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === '1'); });
    syncQuick(); openDlg('dlg-quick');
    setTimeout(function () { $('q-name').focus(); }, 50);
  }
  $('q-type').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b || b.dataset.v === Q.type) return;
    Q.priceAuto = true; $('q-price').value = ''; $('q-modal').value = ''; $('q-buy').value = ''; $('q-svc-other').value = '';
    setQType(b.dataset.v); applyList(); syncQuick();
  });
  $('q-sims').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return;
    Q.sim = Q.sim === b.dataset.v ? '' : b.dataset.v; chipRow($('q-sims'), SIMS, 'sim');
  });
  $('q-svcs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return;
    Q.svc = b.dataset.v; $('q-svc-other').value = ''; chipRow($('q-svcs'), productList(), 'svc'); applyList(); syncQuick();
  });
  $('q-method').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return; Q.method = b.dataset.v;
    document.querySelectorAll('#q-method button').forEach(function (x) { x.classList.toggle('on', x === b); });
  });
  $('q-paid').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-v]'); if (!b) return; Q.paid = b.dataset.v === '1';
    document.querySelectorAll('#q-paid button').forEach(function (x) { x.classList.toggle('on', x === b); });
  });
  $('q-price').addEventListener('input', function () { Q.priceAuto = false; syncQuick(); });
  ['q-modal'].forEach(function (id) { $(id).addEventListener('input', syncQuick); });
  ['q-buy', 'q-svc-other'].forEach(function (id) { $(id).addEventListener('input', function () { applyList(); syncQuick(); }); });
  $('q-klnew').addEventListener('click', function () { saveKlot((S.klot || 1) + 1); $('q-kl').textContent = S.klot; toast('Kloter ' + S.klot + ' dimulai'); });
  $('q-cur').addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (b) { setQCur(b.dataset.v); Q.priceAuto = true; $('q-price').value = ''; applyList(); syncQuick(); } });
  async function saveQuick(again) {
    var name = $('q-name').value.trim(), price = parseMoney($('q-price').value, Q.cur);
    var svc = (Q.type === 'lain' && $('q-svc-other').value.trim()) || Q.svc;
    if (!name) { toast('Isi nama dulu'); return; }
    if (!svc) { toast('Pilih layanan'); return; }
    if (!(price > 0)) { toast('Isi jumlah yang dibayar, contoh 85k'); return; }
    var egp = Q.cur === 'EGP' ? price : (S.kurs ? price / S.kurs : 0);
    var m = modalFor(egp), bnum = buyNum();
    if (Q.type === 'pulsa' && bnum == null) { toast('Isi nominal pulsa'); return; }
    if (Q.type === 'wifi' && bnum == null) { toast('Isi paket GB'); return; }
    if (Q.type === 'wifi' && !m.known) { toast('Isi modal paket (EGP)'); return; }
    if (Q.type === 'lain' && !m.known) { toast('Isi jumlah yang dibayarkan (EGP)'); return; }
    var rec = { date: today(), ts: Date.now(), customer: name, product: svc, buy: Q.type === 'wifi' ? String(bnum) + 'gb' : $('q-buy').value.trim(), kind: Q.type, note: '', cur: Q.cur, price: price, modal: Math.round(m.v * 100) / 100,
      kurs: Q.cur === 'IDR' ? (S.kurs || 0) : 0, sim: Q.type === 'pulsa' ? Q.sim : '', phone: $('q-phone').value.trim(), method: Q.method, klot: S.klot || 1,
      payments: Q.paid ? [{ date: today(), amount: price }] : [], status: 'selesai', repeat: 0 };
    if (await put('sales', rec)) {
      toast('Tersimpan');
      if (again) { openQuick(); } else closeDlgs();
    }
  }
  $('f-quick').addEventListener('submit', function (e) { e.preventDefault(); saveQuick(false); });
  $('q-again').addEventListener('click', function () { saveQuick(true); });

  /* ---------- form bayar ---------- */
  var payTarget = null;
  function openPay(s) {
    payTarget = s;
    $('pay-info').textContent = s.customer + ' - ' + (s.product || 'Penjualan') + '. Sisa tagihan ' + fmt(s.cur, remOf(s)) + '.';
    $('p-date').value = today();
    $('p-amount').value = remOf(s);
    openDlg('dlg-pay');
    setTimeout(function () { $('p-amount').focus(); $('p-amount').select(); }, 50);
  }
  $('p-all').addEventListener('click', function () { $('p-amount').value = remOf(payTarget); });
  $('f-pay').addEventListener('submit', async function (e) {
    e.preventDefault();
    var amt = num($('p-amount').value);
    if (amt <= 0) { toast('Jumlah harus lebih dari 0'); return; }
    var s = Object.assign({}, payTarget);
    s.payments = (s.payments || []).concat([{ date: $('p-date').value || today(), amount: amt }]);
    if (await put('sales', s)) { closeDlgs(); toast('Pembayaran dicatat'); }
  });

  /* ---------- form cairin ---------- */
  function syncConv() {
    var idr = num($('c-idr').value), egp = num($('c-egp').value), pv = $('c-preview');
    if (idr > 0 && egp > 0) {
      var jt = egp / idr * JT, txt = 'Kurs asli: Rp 1 jt = ' + nf0.format(Math.round(jt)) + ' EGP';
      if (S.kursJt) {
        var d = jt - S.kursJt;
        txt += '  |  kurs hari ini ' + nf0.format(S.kursJt) + ' EGP (' + (d >= 0 ? '+' : '') + nf0.format(Math.round(d)) + ' EGP per 1 jt)';
      }
      pv.textContent = txt;
    } else pv.textContent = '';
  }
  ['c-idr', 'c-egp'].forEach(function (id) { $(id).addEventListener('input', syncConv); });
  function openConv() {
    $('c-date').value = today(); $('c-idr').value = ''; $('c-egp').value = ''; $('c-note').value = '';
    syncConv(); openDlg('dlg-conv');
  }
  $('f-conv').addEventListener('submit', async function (e) {
    e.preventDefault();
    var idr = num($('c-idr').value), egp = num($('c-egp').value);
    if (idr <= 0 || egp <= 0) { toast('Isi rupiah dan pound dengan benar'); return; }
    if (await put('convs', { date: $('c-date').value || today(), idr: idr, egp: egp, note: $('c-note').value.trim() })) {
      closeDlgs(); toast('Pencairan dicatat');
    }
  });

  /* ---------- form ambil untung ---------- */
  function syncOut() {
    var a = num($('w-amount').value), cur = $('w-cur').value, k = num(S.kurs), pv = $('w-preview');
    if (a > 0 && k) pv.textContent = cur === 'IDR' ? 'Sekitar ' + fEGP(a / k) + ' (kurs hari ini)' : 'Sekitar ' + fIDR(a * k) + ' (kurs hari ini)';
    else pv.textContent = '';
  }
  ['w-amount', 'w-cur'].forEach(function (id) { $(id).addEventListener('input', syncOut); $(id).addEventListener('change', syncOut); });
  function openOut() {
    $('w-date').value = today(); $('w-cur').value = 'IDR'; $('w-amount').value = ''; $('w-note').value = '';
    syncOut(); openDlg('dlg-out');
  }
  $('f-out').addEventListener('submit', async function (e) {
    e.preventDefault();
    var a = num($('w-amount').value);
    if (a <= 0) { toast('Jumlah harus lebih dari 0'); return; }
    if (await put('outs', { date: $('w-date').value || today(), cur: $('w-cur').value, amount: a, note: $('w-note').value.trim() })) {
      closeDlgs(); toast('Pengambilan untung dicatat');
    }
  });

  /* ---------- form kas lain ---------- */
  function openCash() {
    $('k-date').value = today(); $('k-dir').value = 'in'; $('k-cur').value = 'EGP'; $('k-amount').value = ''; $('k-note').value = '';
    openDlg('dlg-cash');
  }
  $('f-cash').addEventListener('submit', async function (e) {
    e.preventDefault();
    var a = num($('k-amount').value);
    if (a <= 0) { toast('Jumlah harus lebih dari 0'); return; }
    if (await put('cash', { date: $('k-date').value || today(), dir: $('k-dir').value, cur: $('k-cur').value, amount: a, note: $('k-note').value.trim() })) {
      closeDlgs(); toast('Tersimpan');
    }
  });

  /* ---------- kurs header ---------- */
  var kursEl = $('kurs-input');
  kursEl.addEventListener('change', function () { saveKurs(num(kursEl.value)); });

  /* ---------- tab skeleton ---------- */
  var SKEL = {
    ringkasan: '<div class="tools"><select id="kr" aria-label="Pilih kloter"></select></div><div id="r-body"></div>',
    jual: '<div class="tools"><input id="j-q" type="search" placeholder="Cari pelanggan / produk"><select id="j-st"><option value="all">Semua status</option><option value="belum">Belum bayar</option><option value="sebagian">Sebagian</option><option value="lunas">Lunas</option></select><select id="j-pr"><option value="all">Semua produk</option></select><select id="j-kl"><option value="all">Semua kloter</option></select><button class="mini pri" id="j-copy" type="button">Salin daftar kloter</button></div><div id="j-body"></div>',
    tagihan: '<div id="t-body"></div>',
    kloter: '<div id="k-body"></div>'
  };
  function switchTab(t) {
    TAB = t;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
    $('view').innerHTML = SKEL[t];
    if (t === 'ringkasan') { $('kr').addEventListener('change', function () { F.kr = this.value; render(); }); }
    if (t === 'jual') {
      $('j-q').value = F.q; $('j-st').value = F.status;
      $('j-q').addEventListener('input', function () { F.q = this.value; render(); });
      $('j-st').addEventListener('change', function () { F.status = this.value; render(); });
      $('j-pr').addEventListener('change', function () { F.prod = this.value; render(); });
      $('j-kl').addEventListener('change', function () { F.kl = this.value; render(); });
      $('j-copy').addEventListener('click', function () { var k = F.kl && F.kl !== 'all' ? num(F.kl) : (S.klot || 1); showText('Daftar kloter ' + k, listText(k)); });
    }
    render();
    window.scrollTo(0, 0);
  }
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]'); if (b) switchTab(b.dataset.tab);
  });

  /* ---------- render ---------- */
  function stat(label, value, sub, cls) {
    return '<div class="card stat"><div class="l">' + esc(label) + '</div><div class="n ' + (cls || '') + '">' + value + '</div>' +
      (sub ? '<div class="s">' + sub + '</div>' : '') + '</div>';
  }
  function eqIDR(egp) { return S.kurs ? ' <span class="muted">(sekitar ' + fIDR(egp * S.kurs) + ')</span>' : ''; }

  function renderKloter() {
    var cur = S.klot || 1;
    var ids = Array.from(new Set(S.sales.map(function (s) { return num(s.klot) || 1; }).concat([cur]))).sort(function (x, y) { return y - x; });
    var h = '<div class="section" style="margin-top:14px"><h2>Riwayat kloter <button class="mini pri" data-act="new-klot">Mulai kloter baru</button></h2>';
    ids.forEach(function (k) {
      var st = kloStat(k), piu = st.piuIDR > EPS || st.piuEGP > EPS;
      h += '<div class="row"><div class="head"><div><div class="who">Kloter ' + k + (k === cur ? ' <span class="chip lunas">Sekarang</span>' : '') + '</div><div class="meta">' + st.n + ' order</div></div>' +
        '<div class="amt ' + (st.real < 0 ? 'neg' : 'pos') + '">' + esc(fEGP(st.real)) + '<small>untung masuk' + (S.kurs ? ', sekitar ' + esc(fIDR(st.real * S.kurs)) : '') + '</small></div></div>' +
        '<div class="klm"><span>Uang masuk Rupiah: <b>' + esc(fIDR(st.inIDR)) + '</b></span><span>Uang masuk Pound: <b>' + esc(fEGP(st.inEGP)) + '</b></span>' +
        (piu ? '<span class="warn">Belum dibayar: ' + esc((st.piuIDR > EPS ? fIDR(st.piuIDR) : '') + (st.piuIDR > EPS && st.piuEGP > EPS ? ' + ' : '') + (st.piuEGP > EPS ? fEGP(st.piuEGP) : '')) + '</span>' : '') + '</div>' +
        '<div class="foot"><span style="flex:1"></span><button class="mini" data-act="copy-klot" data-k="' + k + '">Salin daftar</button></div></div>';
    });
    h += '</div><div class="section"><h2>Data</h2><div class="card"><button class="mini" data-act="export">Unduh data penjualan (CSV)</button></div></div>';
    $('k-body').innerHTML = h;
  }
  function renderRingkasan() {
    var cur = S.klot || 1;
    var ids = Array.from(new Set(S.sales.map(function (s) { return num(s.klot) || 1; }).concat([cur]))).sort(function (x, y) { return y - x; });
    var sel = $('kr'), key = ids.join('|') + '|' + cur;
    if (sel.dataset.k !== key) {
      sel.innerHTML = ids.map(function (k) { return '<option value="' + (k === cur ? 'cur' : k) + '">Kloter ' + k + (k === cur ? ' (sekarang)' : '') + '</option>'; }).join('') + '<option value="all">Semua kloter</option>';
      sel.value = F.kr; if (sel.value !== F.kr) { sel.value = 'cur'; F.kr = 'cur'; }
      sel.dataset.k = key;
    }
    var k = F.kr === 'all' ? 'all' : (F.kr === 'cur' ? cur : num(F.kr));
    var st = kloStat(k), kr = num(S.kurs);
    var h = '';
    if (!kr) h += '<div class="banner" style="margin:0 0 10px">Isi <b>Kurs hari ini</b> di pojok atas supaya untung penjualan rupiah bisa dihitung.</div>';
    h += '<div class="grid">' +
      stat('Uang masuk Rupiah', fIDR(st.inIDR), st.n + ' order') +
      stat('Uang masuk Pound', fEGP(st.inEGP), '') +
      stat('Untung yang sudah masuk', fEGP(st.real) , (kr ? 'Sekitar ' + fIDR(st.real * kr) : ''), st.real < 0 ? 'neg' : 'pos') +
      stat('Belum dibayar pelanggan', (st.piuIDR > EPS ? fIDR(st.piuIDR) : '') + (st.piuIDR > EPS && st.piuEGP > EPS ? '<br>' : '') + (st.piuEGP > EPS ? fEGP(st.piuEGP) : '') + (st.piuIDR <= EPS && st.piuEGP <= EPS ? 'Nol' : ''), 'Lihat tab Tagihan', (st.piuIDR > EPS || st.piuEGP > EPS) ? 'warn' : 'pos') +
      '</div>';
    h += '<div class="card" style="margin-top:10px"><div class="stat"><div class="l">Untung kalau semua order lunas</div><div class="n ' + (st.est < 0 ? 'neg' : 'pos') + '">' + fEGP(st.est) + '</div>' + (kr ? '<div class="s">Sekitar ' + fIDR(st.est * kr) + '</div>' : '') + '</div></div>';
    if (k === cur) {
      var ms = mesinStats(), mp = Math.max(0, Math.min(100, ms.sisa / ms.cap * 100));
      h += '<div class="card mesin" style="margin-top:10px"><div class="kt"><span>Saldo mesin | Kloter ' + cur + '</span><span class="' + (ms.sisa < 0 ? 'neg' : '') + '">' + nf0.format(Math.round(ms.sisa)) + ' sisa</span></div>' +
        '<div class="kb' + (mp < 12 ? ' low' : '') + '"><i style="width:' + mp + '%"></i></div>' +
        '<div class="km"><span>Terpakai ' + nf0.format(Math.round(ms.used)) + ' dari ' + nf0.format(ms.cap) + '</span><span style="flex:1"></span>' +
        '<button class="mini' + (mp < 12 ? ' pri' : '') + '" data-act="new-klot">Isi lagi (kloter baru)</button></div>' +
        (mp < 12 ? '<p class="warn" style="margin-top:6px;font-size:13px;font-weight:600">Saldo mesin hampir habis. Isi lagi ya.</p>' : '') + '</div>';
    }
    var keys = Object.keys(st.prod).sort(function (x, y) { return st.prod[y] - st.prod[x]; });
    h += '<div class="section"><h2>Untung per jenis</h2><div class="card bars">';
    if (!keys.length) h += '<div class="muted">Belum ada order di kloter ini.</div>';
    else {
      var mx = Math.max.apply(null, keys.map(function (x) { return Math.abs(st.prod[x]); })) || 1;
      keys.forEach(function (x) {
        h += '<div class="b"><span>' + esc(x) + '</span><span class="t"><i style="width:' + Math.max(3, Math.abs(st.prod[x]) / mx * 100) + '%"></i></span><b class="' + (st.prod[x] < 0 ? 'neg' : '') + '">' + fEGP(st.prod[x]) + '</b></div>';
      });
    }
    h += '</div></div>';
    $('r-body').innerHTML = h;
  }

  function priceTxt(s) {
    if (s.cur === 'IDR') { var p = num(s.price); return p % 1000 === 0 ? (p / 1000) + 'k' : fIDR(p); }
    return nf0.format(num(s.price)) + 'le';
  }
  function listText(k) {
    var items = S.sales.filter(function (s) { return (num(s.klot) || 1) === k; })
      .sort(function (x, y) { return (num(x.ts) || 0) - (num(y.ts) || 0) || (x.date || '').localeCompare(y.date || '') || (x.id > y.id ? 1 : -1); });
    var out = 'List order pulsa (kloter ' + k + ')\n';
    [['IDR', 'Rupiah'], ['EGP', 'Pound']].forEach(function (c) {
      var arr = items.filter(function (s) { return s.cur === c[0]; });
      if (!arr.length) return;
      out += '\n' + c[1] + '\n';
      arr.forEach(function (s, i) {
        out += (i + 1) + '. ' + s.customer + ' ' + (s.buy ? s.buy + ' ' : '') + String(s.product || '').toLowerCase() + ' : ' + priceTxt(s) + (statusOf(s) === 'lunas' ? '\u2705' : '') + '\n';
      });
    });
    if (!items.length) out += '\n(belum ada order)\n';
    return out;
  }
  function methChip(s) { return s.method === 'tf' ? '<span class="chip m-tf">Transfer</span>' : s.method === 'cash' ? '<span class="chip m-cash">Cash</span>' : ''; }
  function saleRow(s) {
    var st = statusOf(s), p = profitOf(s);
    var chip = st === 'lunas' ? '<span class="chip lunas">Lunas</span>'
      : st === 'sebagian' ? '<span class="chip sebagian">Sebagian, sisa ' + esc(fmt(s.cur, remOf(s))) + '</span>'
      : '<span class="chip belum">Belum bayar</span>';
    var pr = p == null ? '<span class="muted">untung: isi kurs</span>'
      : '<span class="' + (p < 0 ? 'neg' : 'pos') + '" style="font-size:13px;font-weight:600">Untung ' + esc(fEGP(p)) + '</span>';
    var os = s.status || 'selesai';
    var ordChip = os === 'selesai' ? '' : '<span class="chip o-' + os + '">Order ' + os + '</span>';
    var nextBtn = os === 'diterima' ? '<button class="mini" data-act="advance" data-id="' + esc(s.id) + '">Mulai proses</button>'
      : os === 'diproses' ? '<button class="mini" data-act="advance" data-id="' + esc(s.id) + '">Tandai selesai</button>' : '';
    return '<div class="row st-' + st + '"><div class="head"><div><div class="who">' + esc(s.customer) + '</div>' +
      '<div class="meta">' + esc(fDate(s.date)) + ' | Kloter ' + esc(s.klot || 1) + ' | ' + esc((s.buy ? s.buy + ' ' : '') + (s.product || '-')) + (s.sim ? ' | ' + esc(s.sim) : '') + (s.phone ? ' | ' + esc(s.phone) : '') + (s.note ? ' | ' + esc(s.note) : '') + '</div></div>' +
      '<div class="amt">' + esc(fmt(s.cur, num(s.price))) + '<small>modal ' + esc(fEGP(num(s.modal))) + '</small></div></div>' +
      '<div class="foot">' + chip + methChip(s) + ordChip + pr + '<span style="flex:1"></span>' + nextBtn +
      (st !== 'lunas' ? '<button class="mini pri" data-act="paid-all" data-id="' + esc(s.id) + '">Lunas</button><button class="mini" data-act="pay" data-id="' + esc(s.id) + '">Cicil</button>' : '') +
      '<button class="mini" data-act="edit" data-id="' + esc(s.id) + '">Edit</button>' +
      '<button class="mini del" data-act="del-sale" data-id="' + esc(s.id) + '">Hapus</button></div></div>';
  }

  function renderJual() {
    var sel = $('j-pr'), prods = productList().join('|');
    if (sel.dataset.k !== prods) {
      var cur = sel.value;
      sel.innerHTML = '<option value="all">Semua produk</option>' + productList().map(function (p) { return '<option>' + esc(p) + '</option>'; }).join('');
      sel.value = cur || F.prod; if (sel.value !== (cur || F.prod)) sel.value = 'all';
      sel.dataset.k = prods;
    }
    var kls = Array.from(new Set(S.sales.map(function (s) { return num(s.klot) || 1; }).concat([S.klot || 1]))).sort(function (x, y) { return y - x; });
    var ksel = $('j-kl'), kkey = kls.join('|');
    if (ksel.dataset.k !== kkey) {
      ksel.innerHTML = '<option value="all">Semua kloter</option>' + kls.map(function (k) { return '<option value="' + k + '">Kloter ' + k + '</option>'; }).join('');
      ksel.value = F.kl; if (ksel.value !== F.kl) { ksel.value = 'all'; F.kl = 'all'; }
      ksel.dataset.k = kkey;
    }
    var q = F.q.trim().toLowerCase();
    var list = S.sales.filter(function (s) {
      if (F.kl !== 'all' && (num(s.klot) || 1) !== num(F.kl)) return false;
      if (F.status !== 'all' && statusOf(s) !== F.status) return false;
      if (F.prod !== 'all' && s.product !== F.prod) return false;
      if (q && (s.customer + ' ' + s.product + ' ' + (s.note || '') + ' ' + (s.phone || '') + ' ' + (s.sim || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || (b.id > a.id ? 1 : -1); });
    $('j-body').innerHTML = list.length ? list.map(saleRow).join('')
      : '<div class="empty">' + (S.sales.length ? 'Tidak ada yang cocok.' : 'Belum ada penjualan. Tekan tombol <b>+ Jual</b> buat mulai nyatet.') + '</div>';
  }

  function parseD(d) { var p = String(d || today()).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function addDays(d, n) { var x = parseD(d); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); }
  function diffDays(a, b) { return Math.round((parseD(b) - parseD(a)) / 86400000); }
  function dueList() {
    var latest = {}, t = today();
    S.sales.forEach(function (s) {
      if (num(s.repeat) > 0) {
        var k = (s.customer || '').trim().toLowerCase() + '|' + (s.product || '').trim().toLowerCase();
        if (!latest[k] || (s.date || '') > (latest[k].date || '')) latest[k] = s;
      }
    });
    return Object.keys(latest).map(function (k) {
      var s = latest[k], due = addDays(s.date, num(s.repeat));
      return { s: s, due: due, left: diffDays(t, due) };
    }).filter(function (x) { return x.left <= 7; }).sort(function (a, b) { return a.left - b.left; });
  }
  function dueHtml() {
    var list = dueList();
    var h = '<div class="section" style="margin-top:14px"><h2>Jatuh tempo langganan</h2>';
    if (!list.length) return h + '<div class="empty">Belum ada langganan yang jatuh tempo dalam 7 hari. Isi kolom "Ulangi tiap (hari)" saat catat penjualan WiFi atau layanan berulang.</div></div>';
    list.forEach(function (x) {
      var cls = x.left < 0 ? 'belum' : x.left === 0 ? 'sebagian' : 'sebagian';
      var lbl = x.left < 0 ? 'Terlambat ' + (-x.left) + ' hari' : x.left === 0 ? 'Jatuh tempo hari ini' : x.left + ' hari lagi';
      h += '<div class="row st-' + (x.left < 0 ? 'belum' : 'sebagian') + '"><div class="head"><div><div class="who">' + esc(x.s.customer) + '</div>' +
        '<div class="meta">' + esc(x.s.product || '-') + ' | tiap ' + num(x.s.repeat) + ' hari | tempo ' + esc(fDate(x.due)) + '</div></div>' +
        '<div class="amt"><span class="chip ' + cls + '">' + esc(lbl) + '</span></div></div>' +
        '<div class="foot"><span style="flex:1"></span><button class="mini" data-act="due-remind" data-id="' + esc(x.s.id) + '">Salin pengingat</button>' +
        '<button class="mini pri" data-act="renew" data-id="' + esc(x.s.id) + '">Perpanjang</button></div></div>';
    });
    return h + '</div>';
  }
  function dueText(s) {
    var due = addDays(s.date, num(s.repeat));
    return 'Halo kak ' + s.customer + ', layanan ' + (s.product || 'langganan') + ' kakak jatuh tempo pada ' + fDate(due) + '. Mau diperpanjang? Kabari Babeh Cell ya. Terima kasih!';
  }
  function openRenew(s) {
    openSale(null);
    $('s-customer').value = s.customer; $('s-product').value = s.product || '';
    $('s-price').value = s.price; $('s-cur').value = s.cur; $('s-modal').value = s.modal;
    $('s-kurs').value = jtOf(s.kurs) ? Math.round(jtOf(s.kurs) * 100) / 100 : (S.kursJt || ''); $('s-repeat').value = s.repeat || '';
    $('s-sim').value = s.sim || ''; $('s-method').value = s.method || ''; $('s-phone').value = s.phone || '';
    $('s-status').value = 'selesai'; syncSaleForm();
  }

  function renderTagihan() {
    var groups = {};
    S.sales.forEach(function (s) {
      if (statusOf(s) === 'lunas') return;
      var key = (s.customer || '').trim() || '(tanpa nama)';
      (groups[key] = groups[key] || []).push(s);
    });
    var names = Object.keys(groups);
    var dueBlock = dueHtml();
    if (!names.length) { $('t-body').innerHTML = dueBlock + '<div class="section"><h2>Tagihan belum lunas</h2><div class="empty">Mantap, semua pelanggan sudah lunas.</div></div>'; return; }
    var rows = names.map(function (n) {
      var it = groups[n], t = { IDR: 0, EGP: 0 };
      it.forEach(function (s) { t[s.cur] += remOf(s); });
      return { n: n, it: it.sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); }), t: t };
    }).sort(function (a, b) { return (b.t.IDR / (num(S.kurs) || 1) + b.t.EGP) - (a.t.IDR / (num(S.kurs) || 1) + a.t.EGP); });
    var h = '';
    rows.forEach(function (g) {
      var tot = (g.t.IDR > EPS ? fIDR(g.t.IDR) : '') + (g.t.IDR > EPS && g.t.EGP > EPS ? ' + ' : '') + (g.t.EGP > EPS ? fEGP(g.t.EGP) : '');
      h += '<div class="row cust"><div class="head"><div><div class="who">' + esc(g.n) + '</div><div class="meta">' + g.it.length + ' tagihan</div></div>' +
        '<div class="amt warn">' + esc(tot) + '</div></div><div class="items">';
      g.it.forEach(function (s) {
        h += '<div class="it"><span>' + esc(fDate(s.date)) + ' | ' + esc(s.product || '-') + '</span><span><b>' + esc(fmt(s.cur, remOf(s))) + '</b> <button class="mini pri" data-act="paid-all" data-id="' + esc(s.id) + '">Lunas</button> <button class="mini" data-act="pay" data-id="' + esc(s.id) + '">Cicil</button></span></div>';
      });
      h += '</div><div class="foot"><button class="mini" data-act="remind" data-name="' + esc(g.n) + '">Salin pesan tagih</button></div></div>';
    });
    $('t-body').innerHTML = dueBlock + '<div class="section"><h2>Tagihan belum lunas</h2>' + h + '</div>';
  }

  function simpleRow(title, meta, amt, delAct, id) {
    return '<div class="row"><div class="head"><div><div class="who">' + title + '</div><div class="meta">' + meta + '</div></div><div class="amt">' + amt + '</div></div>' +
      '<div class="foot"><span style="flex:1"></span><button class="mini del" data-act="' + delAct + '" data-id="' + esc(id) + '">Hapus</button></div></div>';
  }
  function byDate(a, b) { return (b.date || '').localeCompare(a.date || '') || (b.id > a.id ? 1 : -1); }

  function renderKas() {
    var c = totals(), h = '';
    h += '<div class="grid">' + stat('Kas Rupiah', fIDR(c.kasIDR), '', c.kasIDR < 0 ? 'neg' : '') + stat('Kas Pound', fEGP(c.kasEGP), '', c.kasEGP < 0 ? 'neg' : '') + '</div>';
    h += '<div class="section"><h2>Rincian kas</h2><div class="card muted" style="line-height:1.9">' +
      '<b>Rupiah</b><br>+ Diterima dari pelanggan: ' + fIDR(c.recvIDR) + '<br>- Dicairin ke pound: ' + fIDR(c.convIDR) + '<br>- Untung diambil: ' + fIDR(c.outIDR) + '<br>' + (c.cashIDR >= 0 ? '+' : '-') + ' Kas lain: ' + fIDR(Math.abs(c.cashIDR)) +
      '<br><br><b>Pound</b><br>+ Diterima dari pelanggan: ' + fEGP(c.recvEGP) + '<br>- Modal dari semua penjualan: ' + fEGP(c.modalOut) + '<br>+ Hasil cairin: ' + fEGP(c.convEGP) + '<br>- Untung diambil: ' + fEGP(c.outEGP) + '<br>' + (c.cashEGP >= 0 ? '+' : '-') + ' Kas lain: ' + fEGP(Math.abs(c.cashEGP)) +
      '</div></div>';

    h += '<div class="section"><h2>Pencairan Rupiah ke Pound <button class="mini pri" data-act="add-conv">+ Cairin</button></h2>';
    var cv = S.convs.slice().sort(byDate);
    h += cv.length ? cv.map(function (x) {
      return simpleRow(esc(fIDR(num(x.idr))) + ' &rarr; ' + esc(fEGP(num(x.egp))), esc(fDate(x.date)) + (x.note ? ' | ' + esc(x.note) : ''),
        nf0.format(Math.round(num(x.egp) / (num(x.idr) || 1) * JT)) + ' EGP<small>per Rp 1 jt</small>', 'del-conv', x.id);
    }).join('') : '<div class="empty">Belum ada pencairan.</div>';
    h += '</div>';

    h += '<div class="section"><h2>Untung yang diambil <button class="mini pri" data-act="add-out">+ Ambil untung</button></h2>';
    var ot = S.outs.slice().sort(byDate);
    h += ot.length ? ot.map(function (x) {
      return simpleRow(esc(fmt(x.cur, num(x.amount))), esc(fDate(x.date)) + (x.note ? ' | ' + esc(x.note) : ''), '', 'del-out', x.id);
    }).join('') : '<div class="empty">Belum ada pengambilan.</div>';
    h += '</div>';

    h += '<div class="section"><h2>Kas lain <button class="mini pri" data-act="add-cash">+ Kas lain</button></h2>';
    var ch = S.cash.slice().sort(byDate);
    h += ch.length ? ch.map(function (x) {
      return simpleRow(esc(x.note || '-'), esc(fDate(x.date)), '<span class="' + (x.dir === 'in' ? 'pos' : 'neg') + '">' + (x.dir === 'in' ? '+' : '-') + esc(fmt(x.cur, num(x.amount))) + '</span>', 'del-cash', x.id);
    }).join('') : '<div class="empty">Isi saldo awal kas lu di sini supaya angka kas pas.</div>';
    h += '</div>';

    h += '<div class="section"><h2>Data</h2><div class="card"><button class="mini" data-act="export">Unduh data penjualan (CSV)</button></div></div>';
    $('k-body').innerHTML = h;
  }

  var lastCust = '', lastProd = '';
  function refreshLists() {
    var cs = Array.from(new Set(S.sales.map(function (s) { return s.customer; }).filter(Boolean))).sort();
    var ck = cs.join('|');
    if (ck !== lastCust) { lastCust = ck; $('dl-customers').innerHTML = cs.map(function (n) { return '<option value="' + esc(n) + '">'; }).join(''); }
    var ps = productList(), pk = ps.join('|');
    if (pk !== lastProd) { lastProd = pk; $('dl-products').innerHTML = ps.map(function (n) { return '<option value="' + esc(n) + '">'; }).join(''); }
  }

  var DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  function kloStat(k) {
    var st = { n: 0, inIDR: 0, inEGP: 0, est: 0, real: 0, piuIDR: 0, piuEGP: 0, prod: {} };
    S.sales.forEach(function (s) {
      if (k !== 'all' && (num(s.klot) || 1) !== k) return;
      st.n++;
      var pd = paidOf(s), rm = remOf(s);
      if (s.cur === 'IDR') { st.inIDR += pd; st.piuIDR += rm; } else { st.inEGP += pd; st.piuEGP += rm; }
      var p = profitOf(s) || 0;
      st.est += p; st.real += realizedOf(s);
      var key = KIND_LABEL[kindOf(s)];
      st.prod[key] = (st.prod[key] || 0) + p;
    });
    return st;
  }
  function eqRp(egp) { return S.kurs ? ' (sekitar ' + fIDR(egp * S.kurs) + ')' : ''; }
  function updateHero() {
    var k = S.klot || 1, st = kloStat(k), hr = new Date().getHours();
    var sap = hr < 11 ? 'pagi' : hr < 15 ? 'siang' : hr < 18 ? 'sore' : 'malam';
    $('h-hello').textContent = 'Selamat ' + sap + ', Babeehh | Kloter ' + k;
    $('h-idr').textContent = fIDR(st.inIDR); $('h-idr').className = '';
    $('h-egp').textContent = fEGP(st.inEGP); $('h-egp').className = '';
    var has = st.piuIDR > EPS || st.piuEGP > EPS;
    $('h-dot').className = 'dot' + (has ? '' : ' ok');
    $('h-piu').textContent = 'Untung kloter ' + k + ': ' + fEGP(st.real) + eqRp(st.real) + (has ? '  |  Belum dibayar: ' + (st.piuIDR > EPS ? fIDR(st.piuIDR) : '') + (st.piuIDR > EPS && st.piuEGP > EPS ? ' + ' : '') + (st.piuEGP > EPS ? fEGP(st.piuEGP) : '') : '');
  }
  function weekChart() {
    var days = [], t = new Date();
    for (var k = 6; k >= 0; k--) {
      var d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - k);
      days.push({ key: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), lbl: DAYS[d.getDay()], v: 0, now: k === 0 });
    }
    S.sales.forEach(function (s) {
      var x = days.find(function (y) { return y.key === s.date; });
      if (x) x.v += profitOf(s) || 0;
    });
    var mx = Math.max.apply(null, days.map(function (y) { return Math.abs(y.v); })) || 1;
    var nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
    return '<div class="week">' + days.map(function (y) {
      var hgt = y.v ? Math.max(4, Math.abs(y.v) / mx * 84) : 3;
      return '<div class="d' + (y.now ? ' today' : '') + '"><span class="v">' + (y.v ? nf1.format(y.v) : '') + '</span><div class="bar' + (y.v < 0 ? ' neg' : '') + '" style="height:' + hgt + 'px"></div><span class="x">' + y.lbl + '</span></div>';
    }).join('') + '</div>';
  }

  function render() {
    refreshLists(); updateHero();
    if (document.activeElement !== kursEl) kursEl.value = S.kursJt || '';
    if (TAB === 'ringkasan') renderRingkasan();
    else if (TAB === 'jual') renderJual();
    else if (TAB === 'tagihan') renderTagihan();
    else if (TAB === 'kloter') renderKloter();
  }

  /* ---------- aksi ---------- */
  function findSale(id) { return S.sales.find(function (s) { return s.id === id; }); }
  function csvCell(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
  function buildCsv() {
    var head = ['Tanggal', 'Pelanggan', 'Produk', 'Catatan', 'Mata uang', 'Harga jual', 'Modal EGP', 'EGP per 1 jt', 'Dibayar', 'Sisa', 'Status', 'Untung EGP'];
    var rows = S.sales.slice().sort(byDate).map(function (s) {
      var p = profitOf(s);
      return [s.date, s.customer, s.product, s.note, s.cur, s.price, s.modal, s.cur === 'IDR' ? Math.round(jtOf(kursOf(s))) : '', paidOf(s), remOf(s), statusOf(s), p == null ? '' : p.toFixed(2)];
    });
    return [head].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\n');
  }
  async function exportCsv() {
    var csv = buildCsv();
    try {
      var dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
      if (dl) { await dl.save({ filename: 'babeh-cell-penjualan.csv', data: csv }); toast('Siap diunduh'); return; }
    } catch (e) { if (e && e.code === 'declined') return; }
    showText('Data penjualan (CSV)', csv);
  }
  function remindText(name) {
    var items = S.sales.filter(function (s) { return statusOf(s) !== 'lunas' && ((s.customer || '').trim() || '(tanpa nama)') === name; })
      .sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); });
    var t = { IDR: 0, EGP: 0 };
    var lines = items.map(function (s) { t[s.cur] += remOf(s); return '- ' + fDate(s.date) + ' ' + (s.product || 'Pembelian') + ': ' + fmt(s.cur, remOf(s)); });
    var total = (t.IDR > EPS ? fIDR(t.IDR) : '') + (t.IDR > EPS && t.EGP > EPS ? ' + ' : '') + (t.EGP > EPS ? fEGP(t.EGP) : '');
    return 'Halo kak ' + name + ', mengingatkan tagihan dari Babeh Cell ya:\n' + lines.join('\n') + '\nTotal: ' + total + '\nMohon konfirmasi pembayarannya ya kak. Terima kasih!';
  }

  $('view').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.dataset.act, id = b.dataset.id;
    if (act === 'pay') { var s = findSale(id); if (s) openPay(s); }
    else if (act === 'paid-all') {
      var pa = findSale(id);
      if (pa && remOf(pa) > EPS) { var np = Object.assign({}, pa); np.payments = (pa.payments || []).concat([{ date: today(), amount: remOf(pa) }]); put('sales', np).then(function (ok) { if (ok) toast('Ditandai lunas'); }); }
    }
    else if (act === 'advance') {
      var a1 = findSale(id);
      if (a1) { var n1 = Object.assign({}, a1); n1.status = (a1.status || 'selesai') === 'diterima' ? 'diproses' : 'selesai'; put('sales', n1).then(function (ok) { if (ok) toast('Status: ' + n1.status); }); }
    }
    else if (act === 'due-remind') { var d1 = findSale(id); if (d1) showText('Pengingat: ' + d1.customer, dueText(d1)); }
    else if (act === 'renew') { var d2 = findSale(id); if (d2) openRenew(d2); }
    else if (act === 'edit') { var s2 = findSale(id); if (s2) openSale(s2); }
    else if (act === 'del-sale') ask('Hapus penjualan?', 'Penjualan dan semua pembayarannya ikut terhapus.', function () { del('sales', id); });
    else if (act === 'del-conv') ask('Hapus pencairan?', 'Kas rupiah dan pound akan ikut berubah.', function () { del('convs', id); });
    else if (act === 'del-out') ask('Hapus catatan ambil untung?', 'Saldo kas akan ikut berubah.', function () { del('outs', id); });
    else if (act === 'del-cash') ask('Hapus kas lain?', 'Saldo kas akan ikut berubah.', function () { del('cash', id); });
    else if (act === 'copy-klot') showText('Daftar kloter ' + b.dataset.k, listText(num(b.dataset.k)));
    else if (act === 'add-conv') openConv();
    else if (act === 'new-klot') ask('Mulai kloter ' + ((S.klot || 1) + 1) + '?', 'Saldo mesin kembali penuh (' + nf0.format(MESIN_CAP) + ') untuk kloter baru. Order lama tetap di kloter sebelumnya.', function () { saveKlot((S.klot || 1) + 1).then(function () { toast('Kloter ' + S.klot + ' dimulai'); render(); }); });
    else if (act === 'add-out') openOut();
    else if (act === 'add-cash') openCash();
    else if (act === 'export') exportCsv();
    else if (act === 'remind') showText('Pesan tagih: ' + b.dataset.name, remindText(b.dataset.name));
  });

  /* ---------- koneksi data ---------- */
  function banner(msg) { var b = $('banner'); b.hidden = !msg; b.textContent = msg || ''; }

  async function init() {
    switchTab('ringkasan');
    try { db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch (e) { db = null; }
    if (!db) {
      mode = 'local'; loadLocal(); render();
      banner('Mode lokal: data cuma tersimpan di browser ini. Buka lewat akun Claude lu supaya tersimpan permanen.');
      return;
    }
    mode = 'db';
    var got = {}, total = COLS.length + 1;
    var timer = setTimeout(function () { banner('Data belum bisa dijangkau. Cek koneksi internet, angka bisa jadi belum terbaru.'); }, 10000);
    function mark(k, snap) {
      if (!snap.metadata.fromCache) { got[k] = 1; if (Object.keys(got).length >= total) { clearTimeout(timer); banner(''); } }
    }
    function onErr(e) { clearTimeout(timer); banner(e && e.code === 'revoked' ? 'Akses ke data terputus. Muat ulang halaman.' : 'Data tidak bisa dibaca.'); }
    COLS.forEach(function (col) {
      db.collection(col).onSnapshot(function (snap) {
        S[col] = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
        mark(col, snap); render();
      }, onErr);
    });
    db.doc('settings/main').onSnapshot(function (snap) {
      var d = snap.exists ? snap.data() : null;
      setJt(d ? (d.kursJt != null ? num(d.kursJt) : (num(d.kurs) ? jtOf(num(d.kurs)) : DEF_JT)) : DEF_JT);
      S.klot = d && num(d.klot) ? num(d.klot) : 1;
      mark('settings', snap); render();
    }, onErr);
  }

  init();
})();
