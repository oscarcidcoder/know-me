  // Blog pages: theme toggle, sticky nav, reveal, language persistence.
  (function () {
    var root = document.documentElement;
    var btn = document.getElementById('theme');
    var meta = document.querySelector('meta[name="theme-color"]');

    function syncTheme() {
      var dark = root.dataset.theme === 'dark';
      if (btn) {
        btn.setAttribute('aria-pressed', dark);
        btn.setAttribute('aria-label', dark ? 'Activar tema claro' : 'Activar tema oscuro');
      }
      if (meta) meta.setAttribute('content', dark ? '#081520' : '#0b2239');
    }
    if (btn) {
      btn.addEventListener('click', function () {
        var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
        root.dataset.theme = next;
        try { localStorage.setItem('theme', next); } catch (e) {}
        syncTheme();
      });
    }
    syncTheme();

    // Persist the language of this page so the home opens in the same one.
    try { localStorage.setItem('lang', root.lang); } catch (e) {}

    // Remember the language so the home page opens in the same one.
    document.querySelectorAll('[data-lang-nav]').forEach(function (a) {
      a.addEventListener('click', function () {
        try { localStorage.setItem('lang', a.getAttribute('data-lang-nav')); } catch (e) {}
      });
    });

    // Sticky nav border
    var nav = document.getElementById('nav');
    if (nav) {
      var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 8); };
      onScroll();
      addEventListener('scroll', onScroll, { passive: true });
    }

    // Reveal on scroll
    var items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window) ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach(function (el) { el.classList.add('in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      items.forEach(function (el) { io.observe(el); });
    }

    var year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
  })();
