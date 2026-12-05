/* =========================================================
   Birk Rounge – interaksjon
   ========================================================= */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Årstall i bunnteksten ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Tema (lyst / mørkt) ---------- */
  const themeBtn = document.getElementById('theme-toggle');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  const currentTheme = () =>
    root.dataset.theme || (systemDark.matches ? 'dark' : 'light');

  const syncThemeColor = () => {
    const bg = getComputedStyle(root).getPropertyValue('--paper').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', bg));
  };

  themeBtn?.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    syncThemeColor();
  });
  if (root.dataset.theme) syncThemeColor();

  /* ---------- Mobilmeny ---------- */
  const menuBtn = document.getElementById('menu-toggle');
  const nav = document.getElementById('nav');

  const setMenu = open => {
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Lukk meny' : 'Åpne meny');
  };
  menuBtn?.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      menuBtn.focus();
    }
  });

  /* ---------- Hero-navnet: bokstaver som reagerer på markøren ---------- */
  const heroName = document.getElementById('hero-name');
  const letters = [];
  if (heroName) {
    let i = 0;
    heroName.querySelectorAll('.hero-line').forEach(line => {
      const text = line.textContent;
      line.textContent = '';
      line.setAttribute('aria-hidden', 'true');
      for (const char of text) {
        const span = document.createElement('span');
        span.className = 'ch';
        span.textContent = char;
        span.style.setProperty('--i', i++);
        line.appendChild(span);
        letters.push(span);
      }
    });
  }

  if (finePointer && !reduceMotion && letters.length) {
    const hero = document.querySelector('.hero');
    const RADIUS = 240;
    let px = 0, py = 0, ticking = false;

    const update = () => {
      ticking = false;
      letters.forEach(l => {
        const r = l.getBoundingClientRect();
        const dx = px - (r.left + r.width / 2);
        const dy = py - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy);
        const k = Math.max(0, 1 - d / RADIUS);   // 1 nær markøren, 0 langt unna
        const e = k * k * (3 - 2 * k);           // myk overgang
        // Nær markøren blir bokstaven tynnere og bredere
        l.style.setProperty('--w', Math.round(760 - e * 520));
        l.style.setProperty('--wd', Math.round(85 + e * 15));
        l.classList.toggle('is-hot', e > 0.55);
      });
    };

    hero.addEventListener('pointermove', e => {
      px = e.clientX; py = e.clientY;
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    });
    hero.addEventListener('pointerleave', () => {
      letters.forEach(l => {
        l.style.removeProperty('--w');
        l.style.removeProperty('--wd');
        l.classList.remove('is-hot');
      });
    });
  }

  /* ---------- Karakterer: søyler og snitt ----------
     data-dist i index.html: tall for A,B,C,D,E,F i den rekkefølgen.
     Du kan bruke prosent eller antall studenter, prosentene regnes ut her.
     Gir du bare fem tall (A–E), vises F som «ingen data». */
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const POINTS = { A: 5, B: 4, C: 3, D: 2, E: 1 };   // F teller ikke i snittet
  const nb = (v, d = 2) => v.toLocaleString('nb-NO', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (v, total) => {
    if (v == null) return 'ingen data';
    const p = v / total * 100;
    return p > 0 && p < 1 ? 'under 1 %' : `${Math.round(p)} %`;
  };

  const gradeRows = [...document.querySelectorAll('.grades-table tr[data-sp]')];
  if (gradeRows.length) {
    let credits = 0, myPts = 0, mySp = 0, courseSum = 0, courseSp = 0;

    gradeRows.forEach(tr => {
      const sp = parseFloat(tr.dataset.sp) || 0;
      const grade = tr.dataset.grade;
      if (grade !== 'F') credits += sp;                 // stryk gir ikke studiepoeng
      if (POINTS[grade]) { myPts += POINTS[grade] * sp; mySp += sp; }

      if (!tr.dataset.dist) return;
      const raw = tr.dataset.dist.split(',').map(v => v.trim() === '' ? NaN : Number(v));
      // Seks plasser, A–F. Manglende verdier blir null (= ingen data).
      const dist = LETTERS.map((_, i) => Number.isFinite(raw[i]) ? raw[i] : null);
      const vals = dist.map(v => v ?? 0);
      const total = vals.reduce((a, b) => a + b, 0) || 1;
      const max = Math.max(...vals) || 1;

      // Snittet for alle som besto emnet (A–E), samme regel som for mitt snitt
      const passed = vals.slice(0, 5).reduce((a, b) => a + b, 0);
      if (passed) {
        const mean = vals.slice(0, 5).reduce((a, p, i) => a + p * (5 - i), 0) / passed;
        courseSum += mean * sp; courseSp += sp;
      }

      const wrap = document.createElement('div');
      wrap.className = 'bars is-waiting';
      wrap.setAttribute('role', 'img');
      wrap.setAttribute('aria-label',
        'Karakterfordeling: ' + LETTERS.map((l, i) => `${l} ${pct(dist[i], total)}`).join(', ') + `. Min karakter: ${grade}.`);

      LETTERS.forEach((l, i) => {
        const bar = document.createElement('span');
        bar.className = 'bar' + (l === 'F' ? ' bar--fail' : '') + (l === grade ? ' is-mine' : '') + (dist[i] == null ? ' is-empty' : '');
        bar.dataset.p = `${l}: ${pct(dist[i], total)}`;
        const fill = document.createElement('i');
        fill.style.setProperty('--h', (vals[i] / max).toFixed(3));
        fill.style.setProperty('--n', i);
        bar.appendChild(fill);
        wrap.appendChild(bar);
      });
      LETTERS.forEach((l, i) => {
        const lab = document.createElement('span');
        lab.className = 'bar-label' + (l === grade ? ' is-mine' : '') + (dist[i] == null ? ' is-empty' : '');
        lab.textContent = l;
        lab.setAttribute('aria-hidden', 'true');
        wrap.appendChild(lab);
      });
      tr.querySelector('.dist').appendChild(wrap);
    });

    const set = (key, text) => {
      const el = document.querySelector(`[data-g="${key}"]`);
      if (el) el.textContent = text;
    };
    const myMean = mySp ? myPts / mySp : 0;
    const letter = myMean ? LETTERS[5 - Math.round(myMean)] : '';
    set('credits', nb(credits, credits % 1 ? 1 : 0));
    const meanEl = document.querySelector('[data-g="mean"]');
    if (meanEl) meanEl.innerHTML = `${nb(myMean)}<small>${letter}</small>`;
    // Snittet øverst på siden: samme tall og bokstav, og teller opp som de andre nøkkeltallene
    const heroMean = document.querySelector('[data-g="hero-mean"]');
    if (heroMean && myMean) {
      heroMean.dataset.count = myMean;
      heroMean.dataset.letter = letter;
      heroMean.innerHTML = `${nb(myMean)}<small>${letter}</small>`;
    }
    set('course-mean', courseSp ? nb(courseSum / courseSp) : '–');

    // Søylene vokser frem første gang tabellen kommer til syne
    const charts = document.querySelectorAll('.bars');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      charts.forEach(c => c.classList.remove('is-waiting'));
    } else {
      const bio = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            e.target.classList.remove('is-waiting');
            bio.unobserve(e.target);
          }
        });
      }, { threshold: 0.8 });
      charts.forEach(c => bio.observe(c));
    }
  }

  /* ---------- Sammenleggbar karakterliste ----------
     Når det er minst MIN_ROWS emner, vises bare de første PREVIEW_ROWS
     (den siste toner ut). Knappen åpner hele listen, og når den er åpen
     følger «Skjul»-knappen bunnen av skjermen (position: sticky i CSS). */
  const setupCollapse = gradesBox => {
    const gradesClip = gradesBox.querySelector('.grades-clip');
    const gradesToggle = gradesBox.querySelector('.grades-toggle');
    if (!gradesClip || !gradesToggle) return;
    // data-preview: antall rader som vises når listen er lukket (0 = alt skjult)
    const PREVIEW_ROWS = parseInt(gradesBox.dataset.preview ?? '4', 10);
    const MIN_ROWS = PREVIEW_ROWS === 0 ? 1 : 7;
    const unit = gradesBox.dataset.unit || 'emner';
    const labelOpen = gradesBox.dataset.labelOpen || 'Skjul karakterer';
    const labelClosed = gradesBox.dataset.labelClosed || 'Vis alle karakterer';
    const courseRows = [...gradesClip.querySelectorAll('tbody tr:not(.term)')];
    if (courseRows.length < MIN_ROWS) return;

    const label = gradesToggle.querySelector('.grades-toggle-label');
    const count = gradesToggle.querySelector('.grades-toggle-count');
    const terms = gradesClip.querySelectorAll('tbody').length;
    const countHTML = `${courseRows.length} ${unit}<span class="grades-toggle-terms"> · ${terms} ${terms === 1 ? 'semester' : 'semester'}</span>`;
    let open = true;

    // Radene toner inn én etter én når en helt skjult liste åpnes
    if (PREVIEW_ROWS === 0) {
      gradesClip.querySelectorAll('tbody tr').forEach((tr, i) => tr.style.setProperty('--i', Math.min(i, 14)));
    }

    // Høyden som vises når listen er lukket: til bunnen av rad nr. PREVIEW_ROWS
    const previewHeight = () => {
      if (PREVIEW_ROWS === 0) return 0;
      const last = courseRows[PREVIEW_ROWS - 1];
      const top = gradesClip.getBoundingClientRect().top;
      const r = last.getBoundingClientRect();
      gradesBox.style.setProperty('--fade', `${Math.round(r.height * 1.1)}px`);
      return Math.round(r.bottom - top);
    };

    const apply = (nextOpen, animate) => {
      open = nextOpen;
      const from = gradesClip.getBoundingClientRect().height;
      const to = open ? gradesClip.scrollHeight : previewHeight();

      gradesBox.classList.toggle('is-collapsed', !open);
      gradesBox.classList.toggle('is-expanded', open);
      gradesBox.classList.add('is-clipped');
      gradesToggle.setAttribute('aria-expanded', String(open));
      label.textContent = open ? labelOpen : labelClosed;
      count.innerHTML = open ? '' : countHTML;
      gradesClip.inert = !open;   // skjulte rader skal ikke kunne nås med tab

      if (!animate || reduceMotion) {
        gradesClip.style.maxHeight = open ? 'none' : `${to}px`;
        if (open) gradesBox.classList.remove('is-clipped');
        return;
      }
      gradesClip.style.maxHeight = `${from}px`;
      gradesClip.offsetHeight;    // tving reflow, så overgangen starter fra riktig høyde
      gradesClip.style.maxHeight = `${to}px`;
    };

    gradesClip.addEventListener('transitionend', e => {
      if (e.target !== gradesClip || e.propertyName !== 'max-height') return;
      if (open) {
        gradesClip.style.maxHeight = 'none';
        gradesBox.classList.remove('is-clipped');
      }
    });

    gradesToggle.addEventListener('click', () => {
      if (open) {
        // Lukker du langt nede i listen, scroller vi opp til karakterene
        // så du ikke blir stående midt i neste seksjon.
        const bar = document.querySelector('.topbar');
        const headerH = bar ? bar.offsetHeight : 0;
        if (gradesBox.getBoundingClientRect().top < headerH) {
          const anchor = gradesBox.closest('.grades') || gradesBox;
          const target = window.scrollY + anchor.getBoundingClientRect().top - headerH - 16;
          window.scrollTo({ top: target, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
        apply(false, true);
      } else {
        apply(true, true);
      }
    });

    // Radhøydene endrer seg med skjermbredde og når fonten lastes
    const refit = () => { if (!open) gradesClip.style.maxHeight = `${previewHeight()}px`; };
    if ('ResizeObserver' in window) new ResizeObserver(refit).observe(gradesClip.querySelector('table'));
    else window.addEventListener('resize', refit);

    gradesBox.querySelector('.grades-toggle-bar').hidden = false;
    apply(false, false);
    requestAnimationFrame(() => requestAnimationFrame(() => gradesBox.classList.add('is-ready')));
  };
  document.querySelectorAll('.grades-collapse').forEach(setupCollapse);

  /* ---------- Prosesslinjen ---------- */
  const page = document.querySelector('.page');
  const flow = document.querySelector('.flow');
  const source = document.querySelector('.node--source');
  const sink = document.querySelector('.node--sink');
  const nodes = [...document.querySelectorAll('.node:not(.node--empty)')];
  const topbar = document.querySelector('.topbar');
  const navLinks = [...document.querySelectorAll('.nav a')];
  // Bare lenker til seksjoner på denne siden (ikke index.html#… fra referansesiden)
  const sections = navLinks
    .filter(a => a.getAttribute('href').startsWith('#'))
    .map(a => document.getElementById(a.getAttribute('href').slice(1)))
    .filter(Boolean);

  let geo = { top: 0, len: 0, pageTop: 0, nodeY: [] };

  // Posisjon i forhold til .page, uavhengig av scroll
  const yIn = (el, pageRect) => {
    const r = el.getBoundingClientRect();
    return r.top + r.height / 2 - pageRect.top;
  };

  const measure = () => {
    if (!page || !source || !sink) return;
    const pr = page.getBoundingClientRect();
    const top = yIn(source, pr);
    const bottom = yIn(sink, pr);
    geo = {
      top,
      len: Math.max(0, bottom - top),
      pageTop: pr.top + window.scrollY,
      nodeY: nodes.map(n => yIn(n, pr) - top)
    };
    flow.style.setProperty('--flow-top', `${top}px`);
    flow.style.setProperty('--flow-len', `${geo.len}px`);
    nodes.forEach((n, i) => {
      const t = geo.len ? Math.min(1, Math.max(0, geo.nodeY[i] / geo.len)) : 0;
      n.style.setProperty('--t', t.toFixed(3));
    });
    onScroll();
  };

  let scrollTicking = false;
  const onScroll = () => {
    scrollTicking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;

    // Linjen fylles frem til 60 % ned i vinduet
    const anchor = y + vh * 0.6 - geo.pageTop - geo.top;
    const atBottom = y + vh >= document.documentElement.scrollHeight - 4;
    const fill = atBottom ? geo.len : Math.min(geo.len, Math.max(0, anchor));
    flow?.style.setProperty('--flow-fill', `${fill}px`);

    nodes.forEach((n, i) => n.classList.toggle('is-lit', geo.nodeY[i] <= fill + 1));

    topbar?.classList.toggle('is-scrolled', y > 8);

    // Aktiv lenke i menyen
    let active = null;
    sections.forEach(s => {
      if (s.getBoundingClientRect().top <= vh * 0.35) active = s.id;
    });
    if (atBottom && sections.length) active = sections[sections.length - 1].id;
    navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === `#${active}`));
  };

  window.addEventListener('scroll', () => {
    if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });

  window.addEventListener('resize', measure);
  if ('ResizeObserver' in window && page) new ResizeObserver(measure).observe(page);
  document.fonts?.ready.then(measure);
  window.addEventListener('load', measure);
  measure();

  /* ---------- Nøkkeltall som teller opp ---------- */
  const fmt = (v, dec) =>
    v.toLocaleString('nb-NO', { minimumFractionDigits: dec, maximumFractionDigits: dec });

  const countUp = el => {
    const end = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const letter = el.dataset.letter ? `<small>${el.dataset.letter}</small>` : '';
    if (reduceMotion) return;
    const dur = 1400;
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 4);
      el.innerHTML = fmt(end * eased, dec) + suffix + letter;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const counters = document.querySelectorAll('[data-count]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          countUp(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.6 });
    counters.forEach(c => io.observe(c));
  }

  /* ---------- Kopier e-post ---------- */
  const toast = document.getElementById('toast');
  let toastTimer;
  const showToast = msg => {
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  };

  const copyBtn = document.getElementById('copy-email');
  copyBtn?.addEventListener('click', async () => {
    const email = copyBtn.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
    } catch (e) {
      // Reserveløsning for eldre nettlesere
      const ta = document.createElement('textarea');
      ta.value = email;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    const original = copyBtn.textContent;
    copyBtn.textContent = 'Kopiert';
    showToast('E-post kopiert til utklippstavlen');
    setTimeout(() => (copyBtn.textContent = original), 2000);
  });

  /* ---------- Liten hilsen til de som åpner konsollen ---------- */
  console.log(
    '%cHei! 👋%c\nSiden er bygget fra bunnen med HTML, CSS og JavaScript.\nbirk.ballestad.rounge@gmail.com',
    'font: 700 20px system-ui; color: #E39B0B;',
    'font: 13px system-ui; color: inherit;'
  );
})();
