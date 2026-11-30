(function () {
  'use strict';

  // ---------- state ----------
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
  };
  var S = { lang: store.get('bl_lang') === 'ar' ? 'ar' : 'en', token: '', user: null, dict: { en: {}, ar: {} } };
  try { S.token = window.sessionStorage.getItem('bl_token') || ''; } catch (e) { S.token = ''; }
  var app = document.getElementById('app');

  // ---------- helpers ----------
  function t(key, vars) {
    var s = S.dict[S.lang][key] || S.dict.en[key] || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }
  function h(tag, props) {
    var el = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function fill(el) {
    el.textContent = '';
    for (var i = 1; i < arguments.length; i++) append(el, arguments[i]);
  }
  function nm(o, f) { return o[(f || 'name') + '_' + S.lang] || o[(f || 'name') + '_en'] || ''; }
  function egp(n) { return S.lang === 'ar' ? n + ' ج.م' : 'EGP ' + n; }
  function locale() { return S.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB'; }
  function when(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s || '');
    if (!m) return s || '';
    var d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    return d.toLocaleString(locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  }
  function dayLabel(s) {
    var p = s.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function clock(hhmm) {
    var p = hhmm.split(':');
    return new Date(2000, 0, 1, +p[0], +p[1]).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
  }

  function api(method, path, body) {
    var headers = { 'Content-Type': 'application/json' };
    if (S.token) headers.Authorization = 'Bearer ' + S.token;
    return fetch('/api' + path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok) {
            if (r.status === 401 && S.token && path !== '/auth/login') { signOut(true); }
            var e = new Error(data.message || 'Error');
            e.code = data.error || 'error';
            throw e;
          }
          return data;
        });
      });
  }
  function errText(e) {
    var key = 'err.' + (e && e.code);
    return S.dict[S.lang][key] || (e && e.message) || t('err.generic');
  }
  function notice(kind, text) { return h('div', { class: 'notice ' + kind, role: kind === 'error' ? 'alert' : 'status', text: text }); }
  function show() {
    app.replaceChildren.apply(app, Array.prototype.slice.call(arguments).filter(Boolean));
    app.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function loading() { show(h('p', { class: 'sub', text: t('common.loading') })); }
  function field(label, input, id) {
    return h('div', null, h('label', { for: id, text: label }), input);
  }
  function statusPill(s) { return h('span', { class: 'status ' + s, text: t('status.' + s) }); }
  function tile(label, value) {
    return h('div', { class: 'tile' }, h('div', { class: 'label', text: label }), h('div', { class: 'value', text: String(value) }));
  }
  function tabs(items, current, onPick) {
    return h('div', { class: 'tabs', role: 'tablist' }, items.map(function (it) {
      return h('button', { type: 'button', role: 'tab', 'aria-selected': it[0] === current ? 'true' : 'false', onclick: function () { onPick(it[0]); }, text: it[1] });
    }));
  }

  // ---------- auth and chrome ----------
  function signOut(silent) {
    var done = function () {
      S.token = ''; S.user = null;
      try { window.sessionStorage.removeItem('bl_token'); } catch (e) { /* ignore */ }
      if (!silent) location.hash = '#/';
      renderChrome(); route();
    };
    if (S.token && !silent) api('POST', '/auth/logout', {}).then(done, done); else done();
  }
  function isManager() { return S.user && ['staff', 'owner', 'admin'].indexOf(S.user.role) >= 0; }

  function renderChrome() {
    document.documentElement.lang = S.lang;
    document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('demoTag').textContent = t('tag.demo');
    var lb = document.getElementById('langBtn');
    lb.textContent = S.lang === 'ar' ? 'EN' : 'العربية';
    lb.setAttribute('aria-label', t('lang.aria'));
    var cur = location.hash || '#/';
    var links = [['#/', t('nav.home')], ['#/track', t('nav.track')]];
    if (isManager()) links.push(['#/work', t('nav.work')]);
    if (S.user && S.user.role === 'admin') links.push(['#/admin', t('nav.admin')]);
    var nav = document.getElementById('nav');
    nav.replaceChildren();
    links.forEach(function (l) {
      nav.appendChild(h('a', { href: l[0], 'aria-current': cur === l[0] ? 'page' : null, text: l[1] }));
    });
    if (S.user) nav.appendChild(h('button', { type: 'button', onclick: function () { signOut(false); }, text: t('nav.logout') }));
    else nav.appendChild(h('a', { href: '#/login', 'aria-current': cur === '#/login' ? 'page' : null, text: t('nav.login') }));
    document.getElementById('foot').textContent = t('foot.note');
    document.title = 'BARBER LINK';
  }

  // ---------- customer: home ----------
  function viewHome() {
    loading();
    Promise.all([api('GET', '/salons?area=madinaty'), api('GET', '/areas')]).then(function (res) {
      var salons = res[0], areas = res[1];
      var soon = areas.filter(function (a) { return !a.active; }).map(function (a) { return nm(a); });
      show(
        h('div', { class: 'stack hero' },
          h('div', { class: 'row' }, h('span', { class: 'tag', text: t('home.area') })),
          h('h1', { text: t('home.title') }),
          h('p', { class: 'sub', text: t('home.sub') })),
        salons.length ? h('div', { class: 'grid' }, salons.map(salonCard)) : notice('info', t('home.empty')),
        soon.length ? h('p', { class: 'sub', text: t('home.soon', { list: soon.join(S.lang === 'ar' ? '، ' : ', ') }) }) : null
      );
    }, function (e) { show(notice('error', errText(e))); });
  }
  function ratingText(s) { return (s.rating_x10 / 10).toFixed(1) + ' (' + s.review_count + ')'; }
  function salonCard(s) {
    return h('a', { class: 'card link', href: '#/salon/' + s.id },
      h('div', { class: 'row' },
        h('div', { class: 'mono', 'aria-hidden': 'true', text: nm(s).charAt(0) }),
        h('div', null, h('h3', { text: nm(s) }), h('div', { class: 'sub', text: nm(s, 'address') }))),
      h('div', { class: 'row between' },
        h('span', { text: '★ ' + ratingText(s) }),
        h('strong', { text: t('home.from') + ' ' + egp(s.from_price_egp || 0) })));
  }

  // ---------- customer: salon and booking ----------
  function viewSalon(id) {
    loading();
    Promise.all([api('GET', '/salons/' + id), api('GET', '/time')]).then(function (res) {
      buildBooking(res[0], res[1].now);
    }, function (e) { show(notice('error', errText(e))); });
  }
  function buildBooking(salon, nowStr) {
    var pick = { service: null, date: null, time: null, payment: 'cash_at_salon' };
    var days = [];
    var base = nowStr.slice(0, 10).split('-');
    for (var i = 0; i < 8; i++) {
      var d = new Date(+base[0], +base[1] - 1, +base[2] + i);
      days.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
    }
    var errBox = h('div', { 'aria-live': 'polite' });
    var servicesBox = h('div', { class: 'stack', role: 'group', 'aria-label': t('salon.services') });
    var daysBox = h('div', { class: 'chips', role: 'group', 'aria-label': t('salon.date') });
    var slotsBox = h('div', { class: 'chips', role: 'group', 'aria-label': t('salon.time') }, h('span', { class: 'sub', text: t('salon.pickDate') }));
    var submit = h('button', { type: 'submit', class: 'btn', text: t('salon.send') });

    function paintServices() {
      servicesBox.replaceChildren.apply(servicesBox, salon.services.map(function (sv) {
        return h('button', {
          type: 'button', class: 'choice', 'aria-pressed': pick.service === sv.id ? 'true' : 'false',
          onclick: function () { pick.service = sv.id; paintServices(); }
        }, h('span', null, nm(sv), h('small', { text: t('salon.minutes', { n: sv.minutes }) })), h('strong', { text: egp(sv.price_egp) }));
      }));
    }
    function paintDays() {
      daysBox.replaceChildren.apply(daysBox, days.map(function (day) {
        return h('button', {
          type: 'button', class: 'chip', 'aria-pressed': pick.date === day ? 'true' : 'false',
          onclick: function () { pick.date = day; pick.time = null; paintDays(); loadSlots(); }, text: dayLabel(day)
        });
      }));
    }
    function loadSlots() {
      fill(slotsBox, h('span', { class: 'sub', text: t('common.loading') }));
      api('GET', '/slots?salon_id=' + salon.id + '&date=' + pick.date).then(function (slots) {
        var any = slots.some(function (s) { return s.available; });
        if (!any) { fill(slotsBox, h('span', { class: 'sub', text: t('salon.noSlots') })); return; }
        slotsBox.replaceChildren.apply(slotsBox, slots.map(function (s) {
          return h('button', {
            type: 'button', class: 'chip', disabled: !s.available, 'aria-pressed': pick.time === s.time ? 'true' : 'false',
            onclick: function () { pick.time = s.time; loadSlotsPaint(slots); }, text: clock(s.time)
          });
        }));
      }, function (e) { fill(slotsBox, notice('error', errText(e))); });
    }
    function loadSlotsPaint(slots) {
      Array.prototype.forEach.call(slotsBox.children, function (btn, i) {
        btn.setAttribute('aria-pressed', slots[i].time === pick.time ? 'true' : 'false');
      });
    }

    var name = h('input', { type: 'text', id: 'f-name', autocomplete: 'name', maxlength: '60', required: true });
    var phone = h('input', { type: 'tel', id: 'f-phone', autocomplete: 'tel', inputmode: 'tel', placeholder: '01012345678', required: true });
    var note = h('textarea', { id: 'f-note', maxlength: '300' });
    var consent = h('input', { type: 'checkbox', id: 'f-consent' });
    var payBox = h('div', { class: 'stack', role: 'group', 'aria-label': t('salon.payment') });
    function paintPay() {
      payBox.replaceChildren.apply(payBox, ['cash_at_salon', 'mobile_wallet', 'card'].map(function (m) {
        return h('button', {
          type: 'button', class: 'choice', 'aria-pressed': pick.payment === m ? 'true' : 'false',
          onclick: function () { pick.payment = m; paintPay(); }
        }, h('span', null, t('pay.' + m)));
      }));
    }

    var form = h('form', { class: 'stack', novalidate: true, onsubmit: function (ev) {
      ev.preventDefault();
      errBox.replaceChildren();
      if (!pick.service || !pick.date || !pick.time) { errBox.appendChild(notice('error', t('salon.pickAll'))); return; }
      if (!consent.checked) { errBox.appendChild(notice('error', t('err.consent_required'))); return; }
      submit.disabled = true;
      api('POST', '/leads', {
        salon_id: salon.id, service_id: pick.service, scheduled_at: pick.date + 'T' + pick.time,
        name: name.value, phone: phone.value, payment_method: pick.payment, consent: true, note: note.value
      }).then(function (res) { viewDone(res.code, phone.value); }, function (e) {
        submit.disabled = false;
        errBox.appendChild(notice('error', errText(e)));
        if (e.code === 'slot_unavailable' && pick.date) loadSlots();
      });
    } },
      h('h2', { text: t('salon.services') }), servicesBox,
      h('h2', { text: t('salon.date') }), daysBox,
      h('h2', { text: t('salon.time') }), slotsBox,
      h('h2', { text: t('salon.details') }),
      field(t('salon.name'), name, 'f-name'),
      field(t('salon.phone'), phone, 'f-phone'),
      h('h3', { text: t('salon.payment') }), payBox,
      h('p', { class: 'sub', text: t('pay.hint') }),
      field(t('salon.note'), note, 'f-note'),
      h('div', { class: 'check' }, consent, h('label', { for: 'f-consent', text: t('salon.consent') })),
      errBox, h('div', { class: 'row' }, submit));

    paintServices(); paintDays(); paintPay();
    show(
      h('a', { href: '#/', class: 'sub', text: t('common.back') }),
      h('div', { class: 'row salon-head' },
        h('div', { class: 'mono', 'aria-hidden': 'true', text: nm(salon).charAt(0) }),
        h('div', null, h('h1', { text: nm(salon) }), h('div', { class: 'sub', text: nm(salon, 'address') + ' · ★ ' + ratingText(salon) }))),
      form);
  }
  function viewDone(code, phoneValue) {
    show(
      h('div', { class: 'card stack' },
        h('h1', { text: t('done.title') }),
        h('p', { class: 'sub', text: t('done.sub') }),
        h('div', { class: 'tile' }, h('div', { class: 'label', text: t('done.code') }), h('div', { class: 'value', text: code })),
        h('div', { class: 'row' },
          h('a', { class: 'btn', href: '#/track', text: t('done.track') }),
          h('a', { class: 'btn ghost', href: '#/', text: t('nav.home') }))));
  }

  // ---------- customer: track ----------
  function viewTrack() {
    var out = h('div', { 'aria-live': 'polite' });
    var code = h('input', { type: 'text', id: 't-code', autocapitalize: 'characters', required: true, placeholder: 'BL-XXXXX' });
    var phone = h('input', { type: 'tel', id: 't-phone', inputmode: 'tel', required: true, placeholder: '01012345678' });
    show(
      h('h1', { text: t('track.title') }),
      h('p', { class: 'sub', text: t('track.sub') }),
      h('form', { class: 'stack', style: null, onsubmit: function (ev) {
        ev.preventDefault();
        fill(out);
        api('POST', '/leads/track', { code: code.value, phone: phone.value }).then(function (r) {
          fill(out, h('div', { class: 'card stack' },
            h('div', { class: 'row between' }, h('h2', { text: r.code }), statusPill(r.status)),
            h('div', { class: 'kv' },
              kv(t('work.service'), nm(r, 'service_name')), kv(t('work.when'), when(r.scheduled_at)),
              kv(t('done.where'), nm(r, 'salon_name') + ', ' + nm(r, 'salon_address')),
              kv(t('work.barber'), r.barber_name_en ? nm(r, 'barber_name') : t('work.unassigned')),
              kv(t('work.payment'), t('pay.' + r.payment_method) + ' · ' + egp(r.price_egp)))));
        }, function (e) { fill(out, notice('error', errText(e))); });
      } },
        field(t('track.code'), code, 't-code'), field(t('track.phone'), phone, 't-phone'),
        h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn', text: t('track.find') }))),
      out);
  }
  function kv(label, value) { return h('div', null, h('span', { text: label }), h('strong', { text: value })); }

  // ---------- login ----------
  function viewLogin() {
    var out = h('div', { 'aria-live': 'polite' });
    var email = h('input', { type: 'email', id: 'l-email', autocomplete: 'username', required: true });
    var pass = h('input', { type: 'password', id: 'l-pass', autocomplete: 'current-password', required: true });
    show(
      h('h1', { text: t('login.title') }),
      h('form', { class: 'stack', onsubmit: function (ev) {
        ev.preventDefault();
        fill(out);
        api('POST', '/auth/login', { email: email.value, password: pass.value }).then(function (r) {
          S.token = r.token; S.user = r.user;
          try { window.sessionStorage.setItem('bl_token', r.token); } catch (e) { /* ignore */ }
          location.hash = r.user.role === 'admin' ? '#/admin' : (isManager() ? '#/work' : '#/');
          renderChrome(); route();
        }, function (e) { fill(out, notice('error', errText(e))); });
      } }, field(t('login.email'), email, 'l-email'), field(t('login.password'), pass, 'l-pass'),
      out, h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn', text: t('login.submit') }))));
  }

  // ---------- salon dashboard ----------
  var work = { tab: 'leads', filter: 'open', openId: null };

  function viewWork() {
    if (!isManager()) { location.hash = '#/login'; return; }
    loading();
    Promise.all([api('GET', '/summary'), api('GET', '/leads?status=' + work.filter), api('GET', '/follow-ups')]).then(function (res) {
      var sum = res[0], leads = res[1], fups = res[2];
      var items = [['leads', t('work.tab.leads')], ['followups', t('work.tab.followups') + ' (' + sum.follow_ups_due + ')'], ['team', t('work.tab.team')]];
      var body;
      if (work.tab === 'leads') body = leadsPanel(leads);
      else if (work.tab === 'followups') body = followUpsPanel(fups);
      else body = h('div', { id: 'team-root' });
      show(
        h('h1', { text: t('work.title') }),
        h('div', { class: 'tiles' },
          tile(t('work.new'), sum.counts['new']), tile(t('work.assigned'), sum.counts.assigned + sum.counts.confirmed),
          tile(t('work.followDue'), sum.follow_ups_due), tile(t('work.expected'), egp(sum.expected_today_egp))),
        tabs(items, work.tab, function (k) { work.tab = k; viewWork(); }),
        body);
      if (work.tab === 'team') teamPanel(document.getElementById('team-root'));
    }, function (e) { show(notice('error', errText(e))); });
  }

  function leadsPanel(leads) {
    var sel = h('select', { id: 'flt', 'aria-label': t('work.filter'), onchange: function () { work.filter = sel.value; viewWork(); } },
      ['open', 'new', 'assigned', 'confirmed', 'done', 'cancelled', 'no_show'].map(function (k) {
        return h('option', { value: k, selected: work.filter === k, text: k === 'open' ? t('work.filter.open') : t('status.' + k) });
      }));
    return h('div', { class: 'stack' }, h('div', { class: 'row' }, sel),
      leads.length ? leads.map(function (l) { return leadCard(l); }) : notice('info', t('work.none')));
  }

  function leadCard(l) {
    var box = h('div', { class: 'card lead ' + l.status });
    var detail = h('div', { class: 'stack' });
    function paint() {
      fill(box, 
        h('div', { class: 'row between' }, h('h3', { text: when(l.scheduled_at) + ' · ' + l.customer_name }), statusPill(l.status)),
        h('div', { class: 'kv' },
          kv(t('work.service'), nm(l, 'service_name') + ' · ' + egp(l.price_egp)),
          kv(t('work.payment'), t('pay.' + l.payment_method)),
          kv(t('work.barber'), l.barber_name_en ? nm(l, 'barber_name') : t('work.unassigned')),
          kv(t('track.code'), l.code), kv(t('salon.phone'), l.customer_phone)),
        h('div', { class: 'row' }, h('button', {
          type: 'button', class: 'btn small ghost', 'aria-expanded': work.openId === l.id ? 'true' : 'false',
          onclick: function () { work.openId = work.openId === l.id ? null : l.id; paint(); }, text: work.openId === l.id ? t('work.close') : t('work.open')
        })),
        work.openId === l.id ? detail : null);
      if (work.openId === l.id) loadDetail();
    }
    function loadDetail() {
      fill(detail, h('span', { class: 'sub', text: t('common.loading') }));
      Promise.all([api('GET', '/leads/' + l.id), api('GET', '/team?salon_id=' + l.salon_id)]).then(function (res) {
        drawDetail(res[0], res[1].barbers.filter(function (b) { return b.active; }));
      }, function (e) { fill(detail, notice('error', errText(e))); });
    }
    function after(data) { l = data; paint(); }
    function drawDetail(d, barbers) {
      var msg = h('div', { 'aria-live': 'polite' });
      function run(p) { fill(msg); p.then(function (data) { after(data); }, function (e) { fill(msg, notice('error', errText(e))); }); }
      var open = ['new', 'assigned', 'confirmed'].indexOf(d.status) >= 0;
      var barberSel = h('select', { id: 'bs-' + d.id, 'aria-label': t('work.assignTo') },
        barbers.map(function (b) { return h('option', { value: b.id, selected: d.assigned_barber_id === b.id, text: nm(b) }); }));
      var noteIn = h('input', { type: 'text', id: 'nt-' + d.id, maxlength: '300', placeholder: t('work.notePh'), 'aria-label': t('work.notePh') });
      var dueIn = h('input', { type: 'datetime-local', id: 'du-' + d.id, 'aria-label': t('work.dueAt') });
      var fnote = h('input', { type: 'text', id: 'fn-' + d.id, maxlength: '200', placeholder: t('work.followNote'), 'aria-label': t('work.followNote') });
      var acts = [];
      if (open) {
        acts.push(h('div', { class: 'row' }, barberSel, h('button', { type: 'button', class: 'btn small gold', onclick: function () {
          run(api('POST', '/leads/' + d.id + '/assign', { barber_id: +barberSel.value }));
        }, text: t('work.assign') })));
        var next = d.status === 'assigned' ? ['confirmed', 'done', 'no_show', 'cancelled'] : d.status === 'confirmed' ? ['done', 'no_show', 'cancelled'] : ['cancelled'];
        acts.push(h('div', { class: 'row' }, next.map(function (s) {
          return h('button', { type: 'button', class: 'btn small ghost', onclick: function () {
            run(api('POST', '/leads/' + d.id + '/status', { status: s }));
          }, text: t('action.' + s) });
        })));
      }
      fill(detail, 
        d.note ? notice('info', d.note) : null,
        acts,
        h('div', { class: 'row' }, h('div', { style: null }, noteIn), h('button', { type: 'button', class: 'btn small ghost', onclick: function () {
          if (!noteIn.value.trim()) return; run(api('POST', '/leads/' + d.id + '/notes', { note: noteIn.value }));
        }, text: t('work.noteAdd') })),
        h('div', { class: 'row' }, dueIn, fnote, h('button', { type: 'button', class: 'btn small ghost', onclick: function () {
          if (!dueIn.value || !fnote.value.trim()) return; run(api('POST', '/leads/' + d.id + '/follow-ups', { due_at: dueIn.value, note: fnote.value }));
        }, text: t('work.followAdd') })),
        msg,
        h('h3', { text: t('work.tab.followups') }),
        h('ul', { class: 'events' }, d.follow_ups.map(function (f) {
          return h('li', { text: (f.done_at ? '✓ ' : '• ') + when(f.due_at) + ' · ' + t('kind.' + f.kind) + (f.note ? ' · ' + f.note : '') });
        })),
        h('h3', { text: t('work.events') }),
        h('ul', { class: 'events' }, d.events.slice().reverse().map(function (ev) {
          return h('li', { text: ev.created_at.replace('T', ' ').slice(0, 16) + ' · ' + t('ev.' + ev.type) + (ev.detail ? ' · ' + ev.detail : '') + (ev.actor ? ' (' + ev.actor + ')' : '') });
        })));
    }
    paint();
    return box;
  }

  function followUpsPanel(list) {
    if (!list.length) return notice('info', t('work.none'));
    return h('div', { class: 'stack' }, list.map(function (f) {
      var row = h('div', { class: 'card row between' },
        h('div', null,
          h('strong', { text: f.customer_name + ' · ' + f.code }),
          h('div', { class: f.due ? 'overdue' : 'sub', text: (f.due ? t('work.overdue') + ' · ' : '') + when(f.due_at) + ' · ' + t('kind.' + f.kind) }),
          f.note ? h('div', { class: 'sub', text: f.note }) : null),
        h('button', { type: 'button', class: 'btn small', onclick: function () {
          api('POST', '/follow-ups/' + f.id + '/done', {}).then(viewWork, function (e) { row.appendChild(notice('error', errText(e))); });
        }, text: t('work.done') }));
      return row;
    }));
  }

  function teamPanel(root) {
    var salonId = S.user.role === 'admin' ? null : S.user.salon_id;
    function draw(sid, salons) {
      api('GET', '/team?salon_id=' + (sid || 0)).then(function (team) {
        var out = h('div', { 'aria-live': 'polite' });
        var bEn = h('input', { type: 'text', id: 'b-en', maxlength: '60', required: true });
        var bAr = h('input', { type: 'text', id: 'b-ar', maxlength: '60', required: true, dir: 'rtl' });
        var sEn = h('input', { type: 'text', id: 's-en', maxlength: '60', required: true });
        var sAr = h('input', { type: 'text', id: 's-ar', maxlength: '60', required: true, dir: 'rtl' });
        var sPrice = h('input', { type: 'text', id: 's-price', inputmode: 'numeric', required: true });
        var sMin = h('input', { type: 'text', id: 's-min', inputmode: 'numeric', required: true });
        var canEdit = S.user.role === 'owner' || S.user.role === 'admin';
        var salonSel = salons ? h('select', { id: 'tm-salon', 'aria-label': t('team.salon'), onchange: function () { draw(+salonSel.value, salons); } },
          salons.map(function (s) { return h('option', { value: s.id, selected: s.id === sid, text: nm(s) }); })) : null;
        function post(path, body) {
          fill(out);
          if (S.user.role === 'admin') body.salon_id = sid;
          api('POST', path, body).then(function () { draw(sid, salons); }, function (e) { fill(out, notice('error', errText(e))); });
        }
        fill(root, h('div', { class: 'stack' },
          salonSel ? field(t('team.salon'), salonSel, 'tm-salon') : null,
          h('h2', { text: t('team.barbers') }),
          h('div', { class: 'chips' }, team.barbers.map(function (b) { return h('span', { class: 'status', text: nm(b) }); })),
          canEdit ? h('form', { class: 'stack', onsubmit: function (ev) { ev.preventDefault(); post('/team/barbers', { name_en: bEn.value, name_ar: bAr.value }); } },
            field(t('team.nameEn'), bEn, 'b-en'), field(t('team.nameAr'), bAr, 'b-ar'),
            h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn small', text: t('team.addBarber') }))) : null,
          h('h2', { text: t('team.services') }),
          h('div', { class: 'table-wrap' }, h('table', null,
            h('tbody', null, team.services.map(function (s) {
              return h('tr', null, h('td', { text: nm(s) }), h('td', { text: t('salon.minutes', { n: s.minutes }) }), h('td', { text: egp(s.price_egp) }));
            })))),
          canEdit ? h('form', { class: 'stack', onsubmit: function (ev) {
            ev.preventDefault();
            post('/team/services', { name_en: sEn.value, name_ar: sAr.value, price_egp: parseInt(sPrice.value, 10), minutes: parseInt(sMin.value, 10) });
          } }, field(t('team.nameEn'), sEn, 's-en'), field(t('team.nameAr'), sAr, 's-ar'),
            field(t('team.price'), sPrice, 's-price'), field(t('team.minutes'), sMin, 's-min'),
            h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn small', text: t('team.addService') }))) : null,
          out));
      }, function (e) { fill(root, notice('error', errText(e))); });
    }
    if (salonId) draw(salonId, null);
    else api('GET', '/admin/salons').then(function (salons) {
      if (!salons.length) { fill(root, notice('info', t('work.none'))); return; }
      draw(salons[0].id, salons);
    }, function (e) { fill(root, notice('error', errText(e))); });
  }

  // ---------- admin ----------
  var admin = { tab: 'overview' };
  function viewAdmin() {
    if (!S.user || S.user.role !== 'admin') { location.hash = '#/login'; return; }
    var items = [['overview', t('admin.overview')], ['leads', t('work.tab.leads')], ['salons', t('admin.salons')], ['users', t('admin.users')], ['audit', t('admin.audit')]];
    var root = h('div', { class: 'stack' }, h('span', { class: 'sub', text: t('common.loading') }));
    show(h('h1', { text: t('admin.title') }), tabs(items, admin.tab, function (k) { admin.tab = k; viewAdmin(); }), root);
    var fail = function (e) { fill(root, notice('error', errText(e))); };
    if (admin.tab === 'overview') adminOverview(root, fail);
    else if (admin.tab === 'leads') api('GET', '/leads?status=open').then(function (l) { fill(root, l.length ? h('div', { class: 'stack' }, l.map(leadCard)) : notice('info', t('work.none'))); }, fail);
    else if (admin.tab === 'salons') adminSalons(root, fail);
    else if (admin.tab === 'users') adminUsers(root, fail);
    else api('GET', '/admin/audit').then(function (rows) {
      fill(root, h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, [t('admin.when'), t('admin.actor'), t('admin.action'), t('admin.detail')].map(function (x) { return h('th', { text: x }); }))),
        h('tbody', null, rows.map(function (r) {
          return h('tr', null, h('td', { text: r.created_at.replace('T', ' ').slice(0, 16) }), h('td', { text: r.actor || '-' }),
            h('td', { text: r.action }), h('td', { text: (r.entity ? r.entity + ' ' + (r.entity_id || '') + ' ' : '') + r.detail }));
        })))));
    }, fail);
  }

  function adminOverview(root, fail) {
    api('GET', '/admin/overview').then(function (o) {
      var c = o.summary.counts;
      var slug = h('input', { type: 'text', id: 'a-slug', required: true, maxlength: '40', placeholder: 'new-area' });
      var en = h('input', { type: 'text', id: 'a-en', required: true, maxlength: '60' });
      var ar = h('input', { type: 'text', id: 'a-ar', required: true, maxlength: '60', dir: 'rtl' });
      var out = h('div', { 'aria-live': 'polite' });
      fill(root, 
        h('div', { class: 'tiles' }, tile(t('work.new'), c['new']), tile(t('work.assigned'), c.assigned + c.confirmed), tile(t('status.done'), c.done), tile(t('work.followDue'), o.summary.follow_ups_due)),
        h('h2', { text: t('admin.areas') }),
        h('div', { class: 'table-wrap' }, h('table', null,
          h('thead', null, h('tr', null, [t('admin.area'), t('admin.salonsCount'), t('admin.leads'), t('admin.status')].map(function (x) { return h('th', { text: x }); }))),
          h('tbody', null, o.areas.map(function (a) {
            return h('tr', null, h('td', { text: nm(a) }), h('td', { text: a.salons }), h('td', { text: a.leads }),
              h('td', null, h('button', { type: 'button', class: 'btn small ghost', onclick: function () {
                api('POST', '/admin/areas/' + a.id + '/active', { active: !a.active }).then(viewAdmin, fail);
              }, text: a.active ? t('admin.deactivate') : t('admin.activate') })));
          })))),
        h('form', { class: 'stack card', onsubmit: function (ev) {
          ev.preventDefault();
          api('POST', '/admin/areas', { slug: slug.value, name_en: en.value, name_ar: ar.value }).then(viewAdmin, function (e) { fill(out, notice('error', errText(e))); });
        } }, h('h3', { text: t('admin.addArea') }), field(t('admin.slug'), slug, 'a-slug'), field(t('team.nameEn'), en, 'a-en'), field(t('team.nameAr'), ar, 'a-ar'),
          out, h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn small', text: t('admin.addArea') }))));
    }, fail);
  }

  function adminSalons(root, fail) {
    Promise.all([api('GET', '/admin/salons'), api('GET', '/areas')]).then(function (res) {
      var salons = res[0], areas = res[1];
      var area = h('select', { id: 'n-area' }, areas.map(function (a) { return h('option', { value: a.id, text: nm(a) }); }));
      var en = h('input', { type: 'text', id: 'n-en', required: true, maxlength: '80' });
      var ar = h('input', { type: 'text', id: 'n-ar', required: true, maxlength: '80', dir: 'rtl' });
      var aen = h('input', { type: 'text', id: 'n-aen', maxlength: '120' });
      var aar = h('input', { type: 'text', id: 'n-aar', maxlength: '120', dir: 'rtl' });
      var ph = h('input', { type: 'tel', id: 'n-ph', inputmode: 'tel' });
      var out = h('div', { 'aria-live': 'polite' });
      fill(root, 
        h('div', { class: 'table-wrap' }, h('table', null,
          h('thead', null, h('tr', null, [t('admin.salons'), t('admin.area'), t('admin.leads'), t('admin.status')].map(function (x) { return h('th', { text: x }); }))),
          h('tbody', null, salons.map(function (s) {
            return h('tr', null, h('td', { text: nm(s) }), h('td', { text: s.area_slug }), h('td', { text: s.leads }),
              h('td', null, h('button', { type: 'button', class: 'btn small ghost', onclick: function () {
                api('POST', '/admin/salons/' + s.id + '/active', { active: !s.active }).then(viewAdmin, fail);
              }, text: s.active ? t('admin.deactivate') : t('admin.activate') })));
          })))),
        h('form', { class: 'stack card', onsubmit: function (ev) {
          ev.preventDefault();
          api('POST', '/admin/salons', { area_id: +area.value, name_en: en.value, name_ar: ar.value, address_en: aen.value, address_ar: aar.value, phone: ph.value })
            .then(viewAdmin, function (e) { fill(out, notice('error', errText(e))); });
        } }, h('h3', { text: t('admin.addSalon') }), field(t('admin.area'), area, 'n-area'),
          field(t('team.nameEn'), en, 'n-en'), field(t('team.nameAr'), ar, 'n-ar'),
          field(t('admin.addressEn'), aen, 'n-aen'), field(t('admin.addressAr'), aar, 'n-aar'), field(t('salon.phone'), ph, 'n-ph'),
          out, h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn small', text: t('admin.addSalon') }))));
    }, fail);
  }

  function adminUsers(root, fail) {
    Promise.all([api('GET', '/admin/users'), api('GET', '/admin/salons')]).then(function (res) {
      var users = res[0], salons = res[1];
      var role = h('select', { id: 'u-role' }, ['staff', 'owner', 'admin'].map(function (r) { return h('option', { value: r, text: t('role.' + r) }); }));
      var salon = h('select', { id: 'u-salon' }, salons.map(function (s) { return h('option', { value: s.id, text: nm(s) }); }));
      var name = h('input', { type: 'text', id: 'u-name', required: true, maxlength: '60' });
      var email = h('input', { type: 'email', id: 'u-email', required: true, autocomplete: 'off' });
      var pass = h('input', { type: 'password', id: 'u-pass', required: true, autocomplete: 'new-password', minlength: '10' });
      var out = h('div', { 'aria-live': 'polite' });
      fill(root, 
        h('div', { class: 'table-wrap' }, h('table', null,
          h('thead', null, h('tr', null, [t('admin.name'), t('login.email'), t('admin.role'), t('admin.salons')].map(function (x) { return h('th', { text: x }); }))),
          h('tbody', null, users.map(function (u) {
            return h('tr', null, h('td', { text: u.name }), h('td', { text: u.email }), h('td', { text: t('role.' + u.role) }), h('td', { text: u.salon_id || '-' }));
          })))),
        h('form', { class: 'stack card', onsubmit: function (ev) {
          ev.preventDefault();
          var body = { role: role.value, name: name.value, email: email.value, password: pass.value };
          if (role.value !== 'admin') body.salon_id = +salon.value;
          api('POST', '/admin/users', body).then(viewAdmin, function (e) { fill(out, notice('error', errText(e))); });
        } }, h('h3', { text: t('admin.addUser') }), field(t('admin.role'), role, 'u-role'), field(t('admin.salons'), salon, 'u-salon'),
          field(t('admin.name'), name, 'u-name'), field(t('login.email'), email, 'u-email'), field(t('login.password'), pass, 'u-pass'),
          h('p', { class: 'sub', text: t('admin.passHint') }),
          out, h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn small', text: t('admin.addUser') }))));
    }, fail);
  }

  // ---------- router ----------
  function route() {
    var hash = location.hash || '#/';
    renderChrome();
    var m;
    if (hash === '#/' || hash === '') viewHome();
    else if ((m = /^#\/salon\/(\d+)$/.exec(hash))) viewSalon(m[1]);
    else if (hash === '#/track') viewTrack();
    else if (hash === '#/login') viewLogin();
    else if (hash === '#/work') viewWork();
    else if (hash === '#/admin') viewAdmin();
    else show(notice('info', t('err.not_found')), h('a', { href: '#/', class: 'btn', text: t('nav.home') }));
  }

  document.getElementById('langBtn').addEventListener('click', function () {
    S.lang = S.lang === 'ar' ? 'en' : 'ar';
    store.set('bl_lang', S.lang);
    route();
  });
  window.addEventListener('hashchange', route);

  function boot() {
    Promise.all([fetch('/i18n/en.json').then(function (r) { return r.json(); }), fetch('/i18n/ar.json').then(function (r) { return r.json(); })])
      .then(function (d) {
        S.dict.en = d[0]; S.dict.ar = d[1];
        if (!S.token) return null;
        return api('GET', '/me').then(function (u) { S.user = u; }, function () { S.token = ''; });
      })
      .then(route)
      .catch(function () { app.textContent = 'Could not load the app. Reload the page.'; });
  }
  boot();
})();
