(function () {
  'use strict';
  var d = document;
  d.documentElement.classList.remove('js-off');

  /* Sticky header shadow + back to top */
  var header = d.querySelector('.site-header');
  var toTop = d.querySelector('.to-top');
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('scrolled', y > 8);
    if (toTop) toTop.classList.toggle('show', y > 600);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (toTop) toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    var s = d.getElementById('top'); if (s) s.focus({ preventScroll: true });
  });

  /* Mobile menu */
  var toggle = d.querySelector('.menu-toggle');
  var nav = d.getElementById('main-nav');
  function setMenu(open) {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('open', open);
    d.body.style.overflow = open ? 'hidden' : '';
  }
  if (toggle && nav) {
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setMenu(false); toggle.focus(); } });
    window.matchMedia('(min-width:901px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  }

  /* FAQ accordion */
  d.querySelectorAll('.faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
    });
  });

  /* Project filter */
  var filterWrap = d.querySelector('.filters');
  if (filterWrap) {
    var buttons = filterWrap.querySelectorAll('.filter-btn');
    var projects = d.querySelectorAll('.project');
    var live = d.getElementById('filter-live');
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        var cat = b.getAttribute('data-filter');
        var count = 0;
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        projects.forEach(function (p) {
          var show = cat === 'all' || p.getAttribute('data-category') === cat;
          p.hidden = !show;
          if (show) count++;
        });
        if (live) live.textContent = 'Showing ' + count + (count === 1 ? ' project' : ' projects');
      });
    });
  }

  /* Reveal on scroll */
  var reveals = d.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (r) { io.observe(r); });
  } else {
    reveals.forEach(function (r) { r.classList.add('in'); });
  }

  /* Demo forms: validation and safe simulated submit. Nothing is sent anywhere. */
  var rules = {
    name: function (v) { return v.trim().length >= 2 || 'Enter your full name.'; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || 'Enter a valid email address.'; },
    phone: function (v) { var n = v.replace(/[\s()-]/g, ''); return /^(\+44|0)\d{9,10}$/.test(n) || 'Enter a valid UK phone number.'; },
    service: function (v) { return v !== '' || 'Choose a service.'; },
    postcode: function (v) { return /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/.test(v.trim()) || 'Enter a valid UK postcode, for example M1 1AA.'; },
    message: function (v) { return v.trim().length >= 10 || 'Write at least 10 characters.'; }
  };

  function check(field) {
    var input = field.querySelector('input,select,textarea');
    if (!input) return true;
    var rule = rules[input.getAttribute('data-rule')];
    if (!rule) return true;
    var res = rule(input.value);
    var ok = res === true;
    field.classList.toggle('invalid', !ok);
    input.setAttribute('aria-invalid', String(!ok));
    var err = field.querySelector('.err');
    if (err) err.textContent = ok ? '' : res;
    return ok;
  }

  d.querySelectorAll('form[data-demo-form]').forEach(function (form) {
    var status = form.querySelector('.form-status');
    var btn = form.querySelector('button[type="submit"]');
    var label = btn ? btn.querySelector('.label') : null;
    var original = label ? label.textContent : '';
    form.querySelectorAll('.field').forEach(function (f) {
      var input = f.querySelector('input,select,textarea');
      if (!input) return;
      input.addEventListener('blur', function () { check(f); });
      input.addEventListener('input', function () { if (f.classList.contains('invalid')) check(f); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var first = null, bad = 0;
      form.querySelectorAll('.field').forEach(function (f) {
        if (!check(f)) { bad++; if (!first) first = f.querySelector('input,select,textarea'); }
      });
      if (status) { status.className = 'form-status'; }
      if (bad) {
        if (status) {
          status.textContent = 'Please fix ' + bad + (bad === 1 ? ' field' : ' fields') + ' and try again.';
          status.classList.add('show', 'bad');
        }
        if (first) first.focus();
        return;
      }
      btn.disabled = true; btn.classList.add('loading');
      if (label) label.textContent = 'Sending...';
      setTimeout(function () {
        btn.disabled = false; btn.classList.remove('loading');
        if (label) label.textContent = original;
        form.reset();
        form.querySelectorAll('input,select,textarea').forEach(function (i) { i.removeAttribute('aria-invalid'); });
        if (status) {
          status.textContent = 'Demo request received. This is a portfolio demonstration, so no message was sent and no data was stored.';
          status.classList.add('show', 'ok');
          status.setAttribute('tabindex', '-1');
          status.focus();
        }
      }, 1100);
    });
  });
})();
