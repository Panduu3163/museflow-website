// MuseFlow website behaviour. No libraries. Everything here is extra: the page reads and works without it.
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  let still = reduced.matches;

  /* ---------- the download button for this device stands out ---------- */
  const ua = navigator.userAgent;
  const os = /Android/i.test(ua) ? 'android' : /Windows/i.test(ua) ? 'windows' : /Linux/i.test(ua) && !/iPhone|iPad/.test(ua) ? 'linux' : '';
  if (os) $$(`.get-btn[data-os="${os}"], .dl-menu a[data-os="${os}"]`).forEach((a) => a.classList.add('is-yours'));

  /* ---------- navigation ---------- */
  const nav = $('.nav');
  const links = $('.nav-links');
  const menu = $('.menu-btn');
  const closeMenu = () => {
    if (!menu) return;
    menu.setAttribute('aria-expanded', 'false');
    links.classList.remove('is-open');
  };
  menu?.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    links.classList.toggle('is-open', open);
  });
  links?.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') { closeMenu(); menu.focus(); }
  });
  nav?.addEventListener('focusin', () => nav.classList.remove('is-hidden'));
  // the download menu closes on a choice, on Escape or on a click anywhere else; only one menu is open at a time
  const dl = $('.dl');
  document.addEventListener('click', (e) => {
    if (dl?.open && (!dl.contains(e.target) || e.target.closest('.dl-menu a'))) dl.open = false;
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dl?.open) { dl.open = false; $('summary', dl).focus(); }
  });
  dl?.addEventListener('toggle', () => { if (dl.open) closeMenu(); });
  menu?.addEventListener('click', () => { if (dl) dl.open = false; });

  /* ---------- reveal ---------- */
  const seen = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  $$('.chapter-phone').forEach((el) => el.classList.add('reveal'));
  $$('.reveal').forEach((el) => seen.observe(el));

  /* ---------- pictures that move sideways or swap in place are fetched before they are needed ---------- */
  const early = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      $$('img[loading="lazy"]', e.target).forEach((img) => { if (img.offsetParent) img.loading = 'eager'; });
      early.unobserve(e.target);
    });
  }, { rootMargin: '900px 0px' });
  $$('.story, .wrapped, .screens, .pair').forEach((el) => early.observe(el));

  /* ---------- the nav link of the section in view ---------- */
  const navFor = new Map($$('.nav-links a[href^="#"]').map((a) => [a.getAttribute('href').slice(1), a]));
  const current = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const a = navFor.get(e.target.id);
      if (a) a.classList.toggle('is-current', e.isIntersecting);
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  navFor.forEach((_, id) => { const s = document.getElementById(id); if (s) current.observe(s); });

  /* ---------- videos play only while on screen ---------- */
  const videos = $$('video:not(#film-video)');
  const onScreen = new Set();
  const sync = (v) => {
    const shown = v.offsetParent !== null && (!v.closest('.story-stage') || v.classList.contains('on'));
    if (onScreen.has(v) && shown && !still && v.dataset.paused !== '1') v.play().catch(() => {});
    else v.pause();
  };
  const watch = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) onScreen.add(e.target); else onScreen.delete(e.target);
      sync(e.target);
    });
  }, { threshold: .2 });
  videos.forEach((v) => watch.observe(v));

  /* ---------- the video: plays when asked, stops when scrolled away ---------- */
  const film = $('#film-video');
  if (film) {
    const cover = $('.film-play');
    film.controls = false;
    const start = (at) => {
      cover.hidden = true;
      film.controls = true;
      if (at !== undefined) film.currentTime = at;
      film.play().catch(() => {});
    };
    cover.addEventListener('click', () => { start(); film.focus(); });
    $$('.film-chapters button').forEach((b) => b.addEventListener('click', () => start(Number(b.dataset.at))));
    $$('[data-film]').forEach((a) => a.addEventListener('click', () => start()));
    film.addEventListener('ended', () => { film.controls = false; cover.hidden = false; film.load(); });
    new IntersectionObserver((e) => { if (!e[0].isIntersecting) film.pause(); }, { threshold: .2 }).observe(film);
  }

  /* ---------- scrubbed statement: words light up like sung lyrics ---------- */
  const scrub = $('.scrub');
  let words = [];
  if (scrub) {
    const text = scrub.textContent.trim().split(/\s+/);
    scrub.textContent = '';
    words = text.map((t) => {
      const s = document.createElement('span');
      s.className = 'w';
      s.textContent = t;
      scrub.append(s, ' ');
      return s;
    });
  }

  /* ---------- marquees ---------- */
  const marquees = $$('.marquee').map((m, i) => {
    const track = $('.marquee-track', m);
    const list = $('ul', track);
    for (let n = 0; n < 3; n++) {
      const copy = list.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      track.append(copy);
    }
    return { el: m, track, list, x: i ? -400 : 0, dir: i ? 1 : -1 };
  });

  /* ---------- Wrapped: sideways while scrolling down ---------- */
  const wrapped = $('.wrapped');
  const wTrack = $('.wrapped-track');
  let distance = 0;
  const measure = () => {
    if (!wrapped) return;
    const pin = innerHeight >= 560 && !reduced.matches;
    wrapped.classList.toggle('is-pinned', pin);
    wrapped.style.height = '';
    wTrack.style.setProperty('--x', '0px');
    if (pin) {
      $('.wrapped-pin', wrapped).scrollLeft = 0;
      distance = Math.max(0, wTrack.scrollWidth - root.clientWidth);
      wrapped.style.height = `${distance + innerHeight}px`;
    } else distance = 0;
  };
  // keyboard users: bring the focused picture into view by scrolling the page to it
  wTrack?.addEventListener('focusin', (e) => {
    if (!wrapped.classList.contains('is-pinned')) return;
    const li = e.target.closest('li');
    const want = clamp(li.offsetLeft + li.offsetWidth / 2 - root.clientWidth / 2, 0, distance);
    scrollTo({ top: wrapped.offsetTop + want, behavior: 'instant' });
  });

  /* ---------- what's new: the pinned phone follows the chapter ---------- */
  const story = $('.story');
  const chapters = $$('.chapter');
  const screens = $$('.story-stage .phone > *');
  const storyPhone = $('.story-stage .phone');
  const show = (i) => {
    chapters.forEach((c, n) => c.classList.toggle('is-active', n === i));
    screens.forEach((s, n) => { s.classList.toggle('on', n === i); if (s.tagName === 'VIDEO') sync(s); });
    story.style.setProperty('--tint', chapters[i].dataset.tint);
    storyPhone?.style.setProperty('--tilt', `${i % 2 ? 2.5 : -2.5}deg`);
  };
  if (story) {
    const which = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) show(chapters.indexOf(e.target)); });
    }, { rootMargin: '-48% 0px -48% 0px' });
    chapters.forEach((c) => which.observe(c));
    show(0);
  }

  /* ---------- side by side: both screens change with the chapter ---------- */
  const steps = $$('.pair-step');
  if (steps.length) {
    const layers = $$('.pair-stage [data-i]');
    const pick = (i) => {
      layers.forEach((l) => l.classList.toggle('on', +l.dataset.i === i));
      steps.forEach((s, n) => s.classList.toggle('is-active', n === i));
    };
    const at = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) pick(steps.indexOf(e.target)); });
    }, { rootMargin: '-48% 0px -48% 0px' });
    steps.forEach((s) => at.observe(s));
    pick(0);
  }

  /* ---------- hero: waves and tilt ---------- */
  const hero = $('.hero');
  const stage = $('.stage');
  const canvas = $('.hero-wave');
  const ctx = canvas?.getContext('2d');
  let w = 0, h = 0, heroShown = true, mx = 0, my = .5;
  const size = () => {
    if (!ctx) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const wave = (t) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const colours = ['255,194,75', '255,98,36', '255,61,113', '138,107,255'];
    for (let n = 0; n < 9; n++) {
      ctx.beginPath();
      const base = h * (.6 + n * .032);
      const amp = 26 + n * 7 + Math.abs(my - .5) * 50;
      for (let x = 0; x <= w + 12; x += 12) {
        const y = base + Math.sin(x * .0052 + t * .0007 + n * .55) * amp * Math.sin(x * .0016 + t * .0003 + n)
          + Math.sin(x * .013 - t * .0011 + n) * 7;
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = `rgba(${colours[n % 4]},${.34 - n * .022})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  };
  if (hero) {
    new IntersectionObserver((e) => { heroShown = e[0].isIntersecting; }).observe(hero);
    if (fine.matches) hero.addEventListener('pointermove', (e) => {
      if (still) return;
      mx = e.clientX / innerWidth * 2 - 1;
      my = e.clientY / innerHeight;
      stage.style.setProperty('--mx', mx.toFixed(3));
    });
  }

  /* ---------- everything tied to the scroll position ---------- */
  let last = scrollY;
  const onScroll = () => {
    const y = scrollY;
    const max = root.scrollHeight - innerHeight;
    const bar = $('.progress');
    if (bar) bar.style.transform = `scaleX(${max > 0 ? clamp(y / max) : 0})`;
    nav?.classList.toggle('is-scrolled', y > 8);
    if (nav && menu?.getAttribute('aria-expanded') !== 'true' && !dl?.open) {
      if (y > 500 && y > last + 4) nav.classList.add('is-hidden');
      else if (y < last - 4 || y <= 500) nav.classList.remove('is-hidden');
    }
    last = y;
    if (stage && !reduced.matches) stage.style.setProperty('--sp', clamp(y / (innerHeight * .8)).toFixed(3));
    if (scrub && words.length) {
      const r = scrub.getBoundingClientRect();
      const p = clamp((innerHeight * .86 - r.top) / (r.height + innerHeight * .36));
      const n = reduced.matches ? words.length : Math.round(p * words.length);
      words.forEach((s, i) => s.classList.toggle('on', i < n));
    }
    if (distance) {
      const p = clamp((y - wrapped.offsetTop) / distance);
      wTrack.style.setProperty('--x', `${-p * distance}px`);
      $('.wrapped-word', wrapped).style.setProperty('--shift', `${-p * distance * .45}px`);
    }
  };
  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { onScroll(); queued = false; });
  }, { passive: true });

  /* ---------- one animation loop ---------- */
  let prev = 0, lastY = scrollY, boost = 0;
  const loop = (t) => {
    const dt = Math.min(48, t - prev || 16);
    prev = t;
    boost += (Math.min(14, Math.abs(scrollY - lastY) * .25) - boost) * .1;
    lastY = scrollY;
    if (!still) {
      if (heroShown) wave(t);
      if (heroShown && stage && !fine.matches) stage.style.setProperty('--mx', (Math.sin(t * .0007) * .7).toFixed(3));
      marquees.forEach((m) => {
        const one = m.list.offsetWidth;
        if (!one) return;
        m.x = (m.x + m.dir * (.045 * dt + boost)) % one;
        if (m.x > 0) m.x -= one;
        m.track.style.transform = `translate3d(${m.x}px,0,0)`;
      });
    }
    requestAnimationFrame(loop);
  };

  /* ---------- feature clips ---------- */
  const reel = $('.reel');
  const clipButtons = $$('.clips button');
  const player = $('#reel-video');
  const pickClip = (i) => {
    const b = clipButtons[i];
    clipButtons.forEach((c, n) => { c.setAttribute('aria-pressed', String(n === i)); c.style.setProperty('--p', 0); });
    player.poster = b.dataset.poster;
    player.src = b.dataset.src;
    player.setAttribute('aria-label', `Recording of MuseFlow: ${$('strong', b).textContent}`);
    reel.style.setProperty('--glow', b.dataset.glow);
    player.load();
    sync(player);
  };
  if (player) {
    clipButtons.forEach((b, i) => b.addEventListener('click', () => { player.dataset.paused = ''; label(); pickClip(i); }));
    const active = () => clipButtons.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    player.addEventListener('timeupdate', () => {
      if (player.duration) clipButtons[active()].style.setProperty('--p', player.currentTime / player.duration);
    });
    // no loop attribute: when one recording ends the next begins
    player.addEventListener('ended', () => { if (!still) pickClip((active() + 1) % clipButtons.length); });
  }
  const toggle = $('#reel-toggle');
  const label = () => {
    if (toggle) toggle.textContent = player.paused && (still || player.dataset.paused === '1') ? '▶  Play' : '❚❚  Pause';
  };
  toggle?.addEventListener('click', () => {
    if (player.paused) { player.dataset.paused = ''; player.play().catch(() => {}); toggle.textContent = '❚❚  Pause'; }
    else { player.dataset.paused = '1'; player.pause(); toggle.textContent = '▶  Play'; }
  });

  /* ---------- player backgrounds ---------- */
  const bgVideo = $('#bg-video');
  $$('.chips button').forEach((b) => b.addEventListener('click', () => {
    $$('.chips button').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    bgVideo.poster = b.dataset.poster;
    bgVideo.src = b.dataset.src;
    bgVideo.load();
    sync(bgVideo);
    b.closest('.styles').style.setProperty('--glow', b.dataset.glow);
  }));

  /* ---------- screenshot rows drift ---------- */
  const drifts = $$('.drift');
  const setDrift = () => {
    const move = !reduced.matches;
    drifts.forEach((d) => {
      const list = $('ul', d);
      if (move && !d.classList.contains('is-moving')) {
        [...list.children].forEach((li) => {
          const copy = li.cloneNode(true);
          copy.dataset.copy = '1';
          copy.setAttribute('aria-hidden', 'true');
          $('button', copy).tabIndex = -1;
          list.append(copy);
        });
        d.classList.add('is-moving');
        d.scrollLeft = 0;
      } else if (!move && d.classList.contains('is-moving')) {
        $$('[data-copy]', list).forEach((c) => c.remove());
        d.classList.remove('is-moving');
      }
    });
  };

  /* ---------- picture viewer ---------- */
  const viewer = $('dialog.viewer');
  if (viewer?.showModal) {
    const caption = $('p', viewer);
    let set = [], at = 0;
    const open = (i) => {
      at = (i + set.length) % set.length;
      const src = $('img', set[at]);
      // a fresh node each time replays the entrance animation
      const old = $('img', viewer);
      const next = old.cloneNode();
      next.src = src.getAttribute('src');
      next.alt = src.alt;
      next.width = src.getAttribute('width');
      next.height = src.getAttribute('height');
      next.classList.toggle('wide', +src.getAttribute('width') > +src.getAttribute('height'));
      old.replaceWith(next);
      caption.textContent = set[at].closest('li').querySelector('strong').textContent;
    };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.shot-btn');
      if (!b) return;
      set = $$('li:not([data-copy]) .shot-btn', b.closest('[data-gallery]'));
      const i = set.findIndex((x) => $('img', x).getAttribute('src') === $('img', b).getAttribute('src'));
      if (!viewer.open) viewer.showModal();
      open(i);
    });
    const step = (d) => open(at + d);
    viewer.addEventListener('click', (e) => {
      if (e.target.closest('[data-prev]')) step(-1);
      else if (e.target.closest('[data-next]')) step(1);
      else if (e.target.closest('[data-close]') || e.target === viewer) viewer.close();
    });
    viewer.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    let sx = null;
    viewer.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    viewer.addEventListener('pointerup', (e) => {
      if (sx !== null && Math.abs(e.clientX - sx) > 60) step(e.clientX < sx ? 1 : -1);
      sx = null;
    });
  }

  /* ---------- pointer flourishes ---------- */
  if (fine.matches && !reduced.matches) {
    $$('.tile').forEach((t) => t.addEventListener('pointermove', (e) => {
      const r = t.getBoundingClientRect();
      t.style.setProperty('--mx', `${e.clientX - r.left}px`);
      t.style.setProperty('--my', `${e.clientY - r.top}px`);
    }));
    $$('[data-magnetic]').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--tx', `${(e.clientX - r.left - r.width / 2) * .18}px`);
        b.style.setProperty('--ty', `${(e.clientY - r.top - r.height / 2) * .28}px`);
      });
      b.addEventListener('pointerleave', () => { b.style.setProperty('--tx', '0px'); b.style.setProperty('--ty', '0px'); });
    });
  }

  // without a mouse, the card being read lights up
  if (!fine.matches) {
    const lit = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.classList.toggle('is-lit', e.isIntersecting));
    }, { rootMargin: '-32% 0px -40% 0px' });
    $$('.tile').forEach((t) => lit.observe(t));
  }

  /* ---------- pause all motion ---------- */
  const pause = $('#motion-toggle');
  const apply = () => {
    root.classList.toggle('still', still);
    videos.forEach(sync);
    if (pause) {
      pause.textContent = still ? '▶' : '❚❚';
      pause.title = still ? 'Play motion' : 'Pause motion';
      pause.setAttribute('aria-label', pause.title);
    }
    if (player) label();
  };
  pause?.addEventListener('click', () => {
    still = !still;
    if (!still && player) player.dataset.paused = '';
    apply();
  });

  /* ---------- start ---------- */
  let width = innerWidth, height = innerHeight;
  const layout = () => { measure(); size(); setDrift(); onScroll(); if (still) wave(0); videos.forEach(sync); };
  addEventListener('resize', () => {
    // phones fire resize when the address bar hides; only a real change is worth a re-layout
    if (innerWidth === width && Math.abs(innerHeight - height) < 140) return;
    width = innerWidth; height = innerHeight;
    layout();
  });
  addEventListener('load', layout);
  document.fonts?.ready.then(layout);
  reduced.addEventListener?.('change', () => { still = reduced.matches; apply(); layout(); });
  apply();
  layout();
  requestAnimationFrame(loop);
})();
