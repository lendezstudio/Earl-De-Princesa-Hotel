/* Earl De Princesa Hotel - site script (no dependencies) */
(() => {
  'use strict';

  /* ------------------------------------------------------------------
     SITE SETTINGS - edit these two lines
     showRates:        true = show room/package prices, false = "Ask us for today's rate"
     showPlaceholders: true = show the small "TBC" tags for facts still to confirm
     ------------------------------------------------------------------ */
  const SITE = {
    showRates: true,
    showPlaceholders: true,
    whatsapp: '639201125424',
    email: 'management@earldeprincesa.com'
  };

  const root = document.documentElement;
  root.dataset.rates = SITE.showRates ? 'show' : 'hide';
  root.dataset.placeholders = SITE.showPlaceholders ? 'show' : 'hide';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- header: solid on scroll ---------- */
  const header = $('.header');
  const hero = $('.hero');
  const onScroll = () => {
    const limit = hero ? hero.offsetHeight - 90 : 40;
    header.classList.toggle('is-solid', window.scrollY > limit);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- menu overlay ---------- */
  const menu = $('#menu');
  const openBtn = $('[data-menu-open]');
  const setMenu = (open) => {
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 450); }
    document.body.classList.toggle('menu-open', open);
    openBtn.setAttribute('aria-expanded', String(open));
    if (open) $('[data-menu-close]').focus(); else openBtn.focus({ preventScroll: true });
  };
  openBtn.addEventListener('click', () => setMenu(true));
  $('[data-menu-close]').addEventListener('click', () => setMenu(false));
  $$('.menu a[href^="#"]').forEach(a => a.addEventListener('click', () => setMenu(false)));

  /* ---------- hero slideshow ---------- */
  const slides = $$('.hero__slide');
  const dotsWrap = $('.hero__dots');
  const current = $('[data-hero-current]');
  const pauseBtn = $('[data-hero-pause]');
  let idx = 0, timer = null, paused = reduceMotion;
  const dots = slides.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', `Show slide ${i + 1}`);
    b.addEventListener('click', () => { go(i); restart(); });
    dotsWrap.appendChild(b); return b;
  });
  // slides 2+ load after the page has loaded, so the first photo paints first
  const wake = (el) => el.querySelectorAll('picture[data-defer] [data-srcset], picture[data-defer] [data-src]').forEach(n => {
    if (n.dataset.srcset) { n.srcset = n.dataset.srcset; n.removeAttribute('data-srcset'); }
    if (n.dataset.src) { n.src = n.dataset.src; n.removeAttribute('data-src'); }
  });
  const wakeAll = () => setTimeout(() => slides.forEach(wake), 300);
  if (document.readyState === 'complete') wakeAll(); else window.addEventListener('load', wakeAll, { once: true });
  const go = (i) => {
    wake(slides[(i + slides.length) % slides.length]);
    slides[idx].classList.remove('is-active');
    idx = (i + slides.length) % slides.length;
    slides[idx].classList.add('is-active');
    dots.forEach((d, k) => d.setAttribute('aria-current', String(k === idx)));
    current.textContent = idx + 1;
  };
  const restart = () => { clearInterval(timer); if (!paused) timer = setInterval(() => go(idx + 1), 6500); };
  const setPaused = (p) => {
    paused = p;
    pauseBtn.innerHTML = `<svg aria-hidden="true"><use href="#i-${p ? 'play' : 'pause'}"/></svg>`;
    pauseBtn.setAttribute('aria-label', p ? 'Play slideshow' : 'Pause slideshow');
    restart();
  };
  pauseBtn.addEventListener('click', () => setPaused(!paused));
  go(0); setPaused(paused);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInterval(timer); else restart(); });
  // swipe on hero
  let hx = null;
  hero.addEventListener('touchstart', e => { hx = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener('touchend', e => {
    if (hx === null) return;
    const dx = e.changedTouches[0].clientX - hx; hx = null;
    if (Math.abs(dx) > 50) { go(idx + (dx < 0 ? 1 : -1)); restart(); }
  });

  /* ---------- carousels ---------- */
  $$('[data-carousel]').forEach(car => {
    const track = $('[data-track]', car);
    const prev = $('[data-prev]', car), next = $('[data-next]', car);
    const count = $('[data-count]', car);
    const items = () => [...track.children].filter(el => !el.hidden);
    const step = () => { const it = items()[0]; if (!it) return track.clientWidth; const gap = parseFloat(getComputedStyle(track).columnGap) || 0; return it.getBoundingClientRect().width + gap; };
    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max;
      if (count) {
        const n = items().length;
        const i = Math.min(n, Math.round(track.scrollLeft / step()) + 1);
        count.textContent = `${track.scrollLeft >= max ? n : i} / ${n}`;
      }
    };
    prev && prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: reduceMotion ? 'auto' : 'smooth' }));
    next && next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: reduceMotion ? 'auto' : 'smooth' }));
    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    window.addEventListener('resize', update);
    car._update = update;
    // first measure only when the carousel nears the screen (avoids a forced layout at load)
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); update(); } }, { rootMargin: '200px 0px' });
      io.observe(car);
    } else update();
  });

  /* ---------- generic tabs helper ---------- */
  const tabGroup = (buttons, onSelect) => {
    buttons.forEach((b, i) => {
      b.addEventListener('click', () => select(i));
      b.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
          buttons[j].focus(); select(j);
        }
      });
    });
    const select = (i) => {
      buttons.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      onSelect(buttons[i], i);
    };
    buttons.forEach((b, k) => { b.tabIndex = b.getAttribute('aria-selected') === 'true' ? 0 : -1; });
  };

  // eat & drink tabs
  tabGroup($$('#cafe .tab'), (b) => {
    $$('#cafe .dine__panel').forEach(p => { p.hidden = p.id !== b.getAttribute('aria-controls'); if (!p.hidden) p.classList.add('is-in'); });
  });

  // room filter
  const roomCar = $('#rooms [data-carousel]');
  tabGroup($$('[data-room-filter]'), (b) => {
    const f = b.dataset.roomFilter;
    $$('#rooms .room').forEach(r => { r.hidden = f !== 'all' && r.dataset.group !== f; });
    $('[data-track]', roomCar).scrollLeft = 0;
    roomCar._update && roomCar._update();
  });

  /* ---------- room details dialog ---------- */
  const ROOMS = {
    single: { label: 'For solo travellers', title: 'Single Room', text: 'A quiet, simple room for one: everything you need to rest well between days out exploring.', list: ['1 twin bed', '1 guest', 'Private bathroom', 'Air-conditioning', 'TV and work desk', 'Free Wi-Fi', 'Breakfast included'] },
    standard: { label: 'For two on a budget', title: 'Standard Double Room', text: 'A cozy double with warm wood furniture, a work desk and a private bathroom. Good value for two.', list: ['1 full bed', '2 guests', 'Private bathroom', 'Air-conditioning', 'TV and work desk', 'Free Wi-Fi', 'Breakfast for two'] },
    deluxe: { label: 'For two who like more space', title: 'Deluxe Double Room', text: 'Our roomier double, with a wardrobe, desk and soft gold linens for a slower stay.', list: ['1 full bed', '2 guests', 'Private bathroom', 'Air-conditioning', 'TV and work desk', 'Free Wi-Fi', 'Breakfast for two'] },
    triple: { label: 'For a group of three', title: 'Triple Room', text: 'A double and a single bed: easy for friends, or a couple travelling with a child.', list: ['1 full bed + 1 twin bed', '3 guests', 'Private bathroom', 'Air-conditioning', 'TV and work desk', 'Free Wi-Fi', 'Breakfast for three'] },
    quad: { label: 'For a group of four', title: 'Quad Room', text: 'A double bed and a bunk bed, made for small families and barkadas.', list: ['1 full bed + 1 bunk bed', '4 guests', 'Private bathroom', 'Air-conditioning', 'TV and work desk', 'Free Wi-Fi', 'Breakfast for four'] },
    family: { label: 'For a group of six', title: 'Family Room with Terrace', text: 'Our largest room, with two double beds, two bunk beds and a private terrace: room for the whole family.', list: ['2 full beds + 2 bunk beds', '6 guests', 'Private terrace', 'Private bathroom', 'Air-conditioning', 'Free Wi-Fi', 'Breakfast for six'] }
  };
  const dlg = $('#room-dialog');
  $$('[data-room-details]').forEach(btn => btn.addEventListener('click', () => {
    const key = btn.dataset.roomDetails, data = ROOMS[key];
    const card = btn.closest('.room');
    const cardImg = $('.room__img', card);
    const inner = cardImg.innerHTML.replace(/loading="lazy"/g, '');
    $('[data-dlg-img]', dlg).innerHTML = cardImg.classList.contains('room__img--none')
      ? `<div class="room__img room__img--none">${inner}</div>` : inner;
    $('[data-dlg-label]', dlg).textContent = data.label;
    $('[data-dlg-title]', dlg).textContent = data.title;
    $('[data-dlg-text]', dlg).textContent = data.text;
    $('[data-dlg-list]', dlg).innerHTML = data.list.map(x => `<li>${x}</li>`).join('');
    $('[data-dlg-rate]', dlg).innerHTML = $('.room__rate', card).innerHTML;
    const book = $('[data-dlg-book]', dlg);
    book.dataset.bookRoom = $('[data-book-room]', card).dataset.bookRoom;
    dlg.showModal();
  }));
  $('[data-dialog-close]', dlg).addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $('[data-dlg-book]', dlg).addEventListener('click', () => dlg.close());

  /* ---------- prefill room in form ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-book-room]');
    if (!a) return;
    const sel = $('#f-room');
    const val = a.dataset.bookRoom;
    if ([...sel.options].some(o => (o.value || o.text) === val)) sel.value = val;
  });

  /* ---------- gallery filter + lightbox ---------- */
  const gal = $('[data-gallery]');
  const galBtns = $$('button', gal);
  tabGroup($$('[data-gal-filter]'), (b) => {
    const f = b.dataset.galFilter;
    galBtns.forEach(g => { g.hidden = f !== 'all' && g.dataset.cat !== f; });
  });

  const lb = $('#lightbox');
  const stage = $('[data-lb-stage]', lb);
  let lbList = [], lbIdx = 0, lastFocus = null;
  const lbShow = (i) => {
    lbIdx = (i + lbList.length) % lbList.length;
    const src = lbList[lbIdx];
    $('picture', stage) && $('picture', stage).remove();
    const pic = $('picture', src).cloneNode(true);
    const img = $('img', pic);
    img.removeAttribute('loading');
    $$('source', pic).forEach(s => s.setAttribute('sizes', '100vw'));
    stage.prepend(pic);
    $('[data-lb-cap]', lb).textContent = src.dataset.caption || '';
    $('[data-lb-count]', lb).textContent = `${lbIdx + 1} / ${lbList.length}`;
  };
  const lbOpen = (key) => {
    lbList = galBtns.filter(g => !g.hidden);
    if (!lbList.length) lbList = galBtns;
    let i = lbList.findIndex(g => g.dataset.key === key);
    if (i < 0) { lbList = galBtns; i = Math.max(0, galBtns.findIndex(g => g.dataset.key === key)); }
    lastFocus = document.activeElement;
    lb.hidden = false; requestAnimationFrame(() => lb.classList.add('is-open'));
    document.body.classList.add('menu-open');
    lbShow(i);
    $('[data-lb-close]', lb).focus();
  };
  const lbClose = () => {
    lb.classList.remove('is-open');
    document.body.classList.remove('menu-open');
    setTimeout(() => { lb.hidden = true; }, 350);
    lastFocus && lastFocus.focus({ preventScroll: true });
  };
  galBtns.forEach(g => g.addEventListener('click', () => lbOpen(g.dataset.key)));
  $$('[data-open-gallery]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.openGallery;
    lbOpen(k === 'first' ? galBtns[0].dataset.key : k);
  }));
  $('[data-lb-close]', lb).addEventListener('click', lbClose);
  $('[data-lb-prev]', lb).addEventListener('click', () => lbShow(lbIdx - 1));
  $('[data-lb-next]', lb).addEventListener('click', () => lbShow(lbIdx + 1));
  let sx = null;
  stage.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 45) lbShow(lbIdx + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('click', e => { if (e.target === stage) lbClose(); });

  /* ---------- keyboard: Esc closes overlays, arrows in lightbox ---------- */
  document.addEventListener('keydown', e => {
    if (lb.classList.contains('is-open')) {
      if (e.key === 'Escape') lbClose();
      if (e.key === 'ArrowRight') lbShow(lbIdx + 1);
      if (e.key === 'ArrowLeft') lbShow(lbIdx - 1);
    } else if (menu.classList.contains('is-open') && e.key === 'Escape') setMenu(false);
  });

  /* ---------- map: load on request (keeps the page fast) ---------- */
  const mapBtn = $('[data-map-load]');
  const loadMap = () => {
    const box = $('[data-map]');
    if (box.querySelector('iframe')) return;
    const f = document.createElement('iframe');
    f.title = 'Map showing Earl De Princesa Hotel in Puerto Princesa';
    f.loading = 'lazy';
    f.referrerPolicy = 'no-referrer-when-downgrade';
    f.src = 'https://www.google.com/maps?q=Earl+De+Princesa+Hotel,+Bunkhouse+Road,+Sta.+Monica,+Puerto+Princesa&output=embed';
    box.innerHTML = ''; box.appendChild(f);
  };
  mapBtn && mapBtn.addEventListener('click', loadMap);
  if ('IntersectionObserver' in window && mapBtn) {
    new IntersectionObserver((ents, obs) => { if (ents[0].isIntersecting) { loadMap(); obs.disconnect(); } }, { rootMargin: '200px' }).observe($('[data-map]'));
  }

  /* ---------- booking form -> WhatsApp / email ---------- */
  const form = $('#booking-form');
  const fin = $('#f-in'), fout = $('#f-out'), err = $('[data-form-error]');
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const today = new Date();
  fin.min = iso(today);
  fout.min = iso(new Date(today.getTime() + 864e5));
  fin.addEventListener('change', () => {
    if (!fin.value) return;
    const next = new Date(fin.value + 'T00:00'); next.setDate(next.getDate() + 1);
    fout.min = iso(next);
    if (!fout.value || fout.value <= fin.value) fout.value = iso(next);
  });
  const nice = v => v ? new Date(v + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';
  let via = 'whatsapp';
  $$('[data-send]', form).forEach(b => b.addEventListener('click', () => { via = b.dataset.send; }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const bad = [];
    [fin, fout, $('#f-name')].forEach(i => i.removeAttribute('aria-invalid'));
    if (!d.checkin) bad.push(fin);
    if (!d.checkout || (d.checkin && d.checkout <= d.checkin)) bad.push(fout);
    if (!d.name.trim()) bad.push($('#f-name'));
    if (bad.length) {
      bad.forEach(i => i.setAttribute('aria-invalid', 'true'));
      err.textContent = bad.includes(fout) && d.checkout && d.checkout <= d.checkin
        ? 'Please choose a check-out date after your check-in date.'
        : 'Please add your dates and your name so we can check availability.';
      bad[0].focus();
      return;
    }
    err.textContent = '';
    const nights = Math.round((new Date(d.checkout) - new Date(d.checkin)) / 864e5);
    const lines = [
      'Hello Earl De Princesa Hotel! I would like to book a stay.',
      '',
      `Name: ${d.name.trim()}`,
      `Check-in: ${nice(d.checkin)}`,
      `Check-out: ${nice(d.checkout)} (${nights} night${nights === 1 ? '' : 's'})`,
      `Guests: ${d.adults} adult${d.adults === '1' ? '' : 's'}${d.children !== '0' ? `, ${d.children} child${d.children === '1' ? '' : 'ren'}` : ''}`,
      `Room: ${d.room}`
    ];
    if (d.message.trim()) lines.push('', d.message.trim());
    lines.push('', 'Thank you!');
    const text = lines.join('\n');
    if (via === 'email') {
      window.location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(`Booking inquiry: ${nice(d.checkin)} to ${nice(d.checkout)}`)}&body=${encodeURIComponent(text)}`;
    } else {
      window.open(`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  });

  /* ---------- mobile book bar: hide when the form is on screen ---------- */
  const bar = $('[data-bookbar]');
  const wa = $('.wa-float');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(ents => {
      const vis = ents.some(en => en.isIntersecting);
      bar.classList.toggle('is-hidden', vis);
      wa.classList.toggle('bar-hidden', vis);
    }, { threshold: 0.05 }).observe($('#book'));
  }

  /* ---------- scroll reveal ---------- */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((ents) => {
      ents.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(r => io.observe(r));
  } else {
    reveals.forEach(r => r.classList.add('is-in'));
  }

  /* ---------- year ---------- */
  $$('[data-year]').forEach(y => { y.textContent = new Date().getFullYear(); });
})();
