/* ==========================================================
   青澄美術館 — script.js (Vanilla JS)
   1. Motion Typography  2. Hamburger Menu  3. Parallax
   4. Slideshow          5. Modal           6. Accordion
   7. News Category Filter
   ========================================================== */
(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Image placeholder fallback ----------
     画像ファイルが無い場合、ファイル名入りの仮画像を表示します。
     images/ フォルダに同名ファイルを置く、または src を書き換えるだけで差し替え可能です。 */
  const placeholderFor = (img) => {
    const label = (img.getAttribute('src') || '').split('/').pop();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6edf7"/><stop offset="1" stop-color="#c9d6e8"/></linearGradient></defs>
      <rect width="1200" height="800" fill="url(#g)"/>
      <g fill="none" stroke="#1f3a5f" stroke-opacity=".35" stroke-width="3"><path d="M520 470V390c0-45 35-80 80-80s80 35 80 80v80"/><path d="M550 470v-75c0-28 22-48 50-48s50 20 50 48v75"/></g>
      <text x="600" y="540" text-anchor="middle" font-family="sans-serif" font-size="30" fill="#1f3a5f" fill-opacity=".6" letter-spacing="3">${label}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  const applyFallback = (img) => {
    if (img.dataset.fallback) return;
    img.dataset.fallback = '1';
    img.classList.add('is-placeholder');
    img.src = placeholderFor(img);
  };
  $$('img').forEach((img) => {
    img.addEventListener('error', () => applyFallback(img));
    if (img.complete && img.naturalWidth === 0) applyFallback(img);
  });

  /* ==========================================================
     1. MOTION TYPOGRAPHY — 文字ごとに分割して順番に出現
     ========================================================== */
  const splitText = (el) => {
    const text = el.textContent;
    el.setAttribute('aria-label', text.trim());
    el.textContent = '';
    [...text].forEach((ch, i) => {
      const span = document.createElement('span');
      span.className = 'char';
      span.setAttribute('aria-hidden', 'true');
      span.style.setProperty('--i', i);
      span.textContent = ch;
      el.appendChild(span);
    });
    if (el.dataset.splitDelay) el.style.setProperty('--d', el.dataset.splitDelay + 'ms');
    if (el.dataset.splitStep)  el.style.setProperty('--step', el.dataset.splitStep + 'ms');
  };
  const splitTargets = $$('[data-split]');
  splitTargets.forEach(splitText);

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.25, rootMargin: '0px 0px -8% 0px' });

  // Hero text: start right after load. Others: on scroll into view.
  const heroEls = new Set($$('.hero [data-split]'));
  window.addEventListener('load', () => requestAnimationFrame(() => heroEls.forEach((el) => el.classList.add('is-in'))));
  splitTargets.filter((el) => !heroEls.has(el)).forEach((el) => io.observe(el));
  $$('.reveal').forEach((el) => io.observe(el));

  /* ==========================================================
     2. HAMBURGER MENU
     ========================================================== */
  const header = $('#siteHeader');
  const burger = $('#hamburger');
  const drawer = $('#drawer');

  const setMenu = (open) => {
    if (!burger || !drawer) return;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    drawer.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('is-locked', open);
  };
  burger?.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', drawer || document).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer?.classList.contains('is-open')) { setMenu(false); burger?.focus(); }
  });
  window.matchMedia('(min-width: 1181px)').addEventListener('change', (m) => { if (m.matches) setMenu(false); });

  /* ==========================================================
     3. PARALLAX — 親要素の中心とビューポート中心の差で移動
     ========================================================== */
  const parallaxEls = $$('[data-parallax]');
  let ticking = false;

  const updateParallax = () => {
    const vh = window.innerHeight;
    parallaxEls.forEach((img) => {
      const box = img.parentElement.getBoundingClientRect();
      if (box.bottom < -100 || box.top > vh + 100) return;
      const speed = parseFloat(img.dataset.parallax) || 0.1;
      const limit = box.height * 0.11;                       // 画像のはみ出し分(12%)に収める
      let offset = (box.top + box.height / 2 - vh / 2) * speed;
      offset = Math.max(-limit, Math.min(limit, offset));
      img.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    });
    ticking = false;
  };
  const onScroll = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 40);
    if (!reduceMotion && !ticking) { ticking = true; requestAnimationFrame(updateParallax); }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('load', onScroll);
  onScroll();

  /* ==========================================================
     4. SLIDESHOW — フェード / 自動再生 / ドット / 矢印 / スワイプ
     ========================================================== */
  (() => {
    const root = $('#hero');
    if (!root) return;
    const slides = $$('.slide', root);
    const dotsWrap = $('#heroDots');
    const bar = $('#heroProgress');
    const INTERVAL = 6000;
    let index = 0, playing = !reduceMotion, startTime = 0, elapsedBefore = 0;

    const dots = slides.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', `スライド ${i + 1}`);
      b.addEventListener('click', () => { go(i); restart(); });
      dotsWrap?.appendChild(b);
      return b;
    });

    function render() {
      slides.forEach((s, i) => s.classList.toggle('is-active', i === index));
      dots.forEach((d, i) => d.setAttribute('aria-selected', String(i === index)));
    }
    function go(i) { index = (i + slides.length) % slides.length; render(); }

    // progress bar + autoplay via rAF
    let raf = null;
    function tick(now) {
      const t = elapsedBefore + (now - startTime);
      if (bar) bar.style.width = Math.min(100, (t / INTERVAL) * 100) + '%';
      if (t >= INTERVAL) { go(index + 1); elapsedBefore = 0; startTime = now; }
      raf = requestAnimationFrame(tick);
    }
    function play() { if (raf) return; startTime = performance.now(); raf = requestAnimationFrame(tick); }
    function pause() {
      if (!raf) return;
      cancelAnimationFrame(raf); raf = null;
      elapsedBefore += performance.now() - startTime;
    }
    function restart() { elapsedBefore = 0; if (bar) bar.style.width = '0%'; if (playing) { pause(); play(); } }

    $('#heroPrev')?.addEventListener('click', () => { go(index - 1); restart(); });
    $('#heroNext')?.addEventListener('click', () => { go(index + 1); restart(); });

    const pauseBtn = $('#heroPause');
    const syncPauseBtn = () => {
      if (!pauseBtn) return;
      pauseBtn.textContent = playing ? 'Ⅱ' : '▶';
      pauseBtn.setAttribute('aria-label', playing ? '自動再生を停止' : '自動再生を開始');
    };
    pauseBtn?.addEventListener('click', () => { playing = !playing; playing ? play() : pause(); syncPauseBtn(); });

    // swipe
    let sx = 0, dragging = false;
    root.addEventListener('pointerdown', (e) => { if (e.target.closest('button, a')) return; sx = e.clientX; dragging = true; });
    root.addEventListener('pointerup', (e) => {
      if (!dragging) return; dragging = false;
      const dx = e.clientX - sx;
      if (Math.abs(dx) > 50) { go(index + (dx < 0 ? 1 : -1)); restart(); }
    });
    root.addEventListener('pointercancel', () => { dragging = false; });

    // pause when tab hidden / hero off-screen
    document.addEventListener('visibilitychange', () => { if (!playing) return; document.hidden ? pause() : play(); });
    new IntersectionObserver(([e]) => { if (!playing) return; e.isIntersecting ? play() : pause(); }, { threshold: 0.2 }).observe(root);

    render(); syncPauseBtn();
    if (playing) play();
  })();

  /* ==========================================================
     5. MODAL WINDOW — フォーカストラップ / Esc / 背景クリック
     ========================================================== */
  (() => {
    const modal = $('#modal');
    if (!modal) return;
    const imgEl = $('#modalImg');
    let lastFocus = null;

    const open = (trigger) => {
      const d = trigger.dataset;
      const srcImg = (d.img && $(d.img)) || $('img:not([hidden])', trigger);
      if (srcImg && imgEl) {
        imgEl.src = srcImg.currentSrc || srcImg.src;
        imgEl.alt = srcImg.alt || d.title || '';
        imgEl.parentElement.hidden = false;
      } else if (imgEl) {
        imgEl.parentElement.hidden = true;
      }
      $('#modalEyebrow').textContent = d.eyebrow || '';
      $('#modalTitle').textContent   = d.title || '';
      $('#modalMeta').textContent    = d.meta || '';
      $('#modalDesc').textContent    = d.desc || '';

      lastFocus = document.activeElement;
      modal.hidden = false;
      document.body.classList.add('is-locked');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        modal.classList.add('is-open');
        $('.modal__close', modal)?.focus();
      }));
    };
    const close = () => {
      modal.classList.remove('is-open');
      document.body.classList.remove('is-locked');
      setTimeout(() => { modal.hidden = true; }, reduceMotion ? 0 : 450);
      if (lastFocus) lastFocus.focus();
    };

    $$('.js-modal').forEach((btn) => btn.addEventListener('click', () => open(btn)));
    $$('[data-modal-close]', modal).forEach((el) => el.addEventListener('click', close));

    document.addEventListener('keydown', (e) => {
      if (modal.hidden) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'Tab') {            // focus trap
        const f = $$('button, [href], [tabindex]:not([tabindex="-1"])', modal).filter((el) => !el.hidden);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  })();

  /* ==========================================================
     6. ACCORDION — data-accordion="single" で1つだけ開く
     ========================================================== */
  $$('.accordion').forEach((acc) => {
    const single = acc.dataset.accordion === 'single';
    const triggers = $$('.accordion__trigger', acc);

    const setState = (btn, open) => {
      btn.setAttribute('aria-expanded', String(open));
      $('#' + btn.getAttribute('aria-controls'))?.classList.toggle('is-open', open);
    };
    triggers.forEach((btn) => {
      setState(btn, btn.getAttribute('aria-expanded') === 'true');   // 初期状態を反映
      btn.addEventListener('click', () => {
        const willOpen = btn.getAttribute('aria-expanded') !== 'true';
        if (single && willOpen) triggers.forEach((o) => o !== btn && setState(o, false));
        setState(btn, willOpen);
      });
      btn.addEventListener('keydown', (e) => {   // ↑↓ Home End で移動
        const i = triggers.indexOf(btn);
        const map = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: triggers.length - 1 };
        if (e.key in map) { e.preventDefault(); triggers[(map[e.key] + triggers.length) % triggers.length].focus(); }
      });
    });
  });

  /* ==========================================================
     7. NEWS CATEGORY FILTER (news.html)
     ========================================================== */
  (() => {
    const list = $('#newsArchiveList');
    if (!list) return;
    const buttons = $$('.news-filter__btn');
    const items = $$('.archive-item', list);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.filter;
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        items.forEach((item) => {
          const match = cat === 'all' || item.dataset.cat === cat;
          item.hidden = !match;
          if (match) item.classList.add('is-in');
        });
      });
    });
  })();

  /* ==========================================================
     8. COLLECTION FILTER & SEARCH (collection.html)
     ========================================================== */
  (() => {
    const grid = $('#colArchiveGrid');
    if (!grid) return;
    const buttons = $$('[data-col-filter]');
    const cards   = $$('.col-card', grid);
    const search  = $('#colSearch');
    const countEl = $('#colCount');
    const emptyEl = $('#colEmpty');
    let currentCat = 'all';

    const applyFilter = () => {
      const q = (search?.value || '').trim().toLowerCase();
      let visible = 0;

      cards.forEach((card) => {
        const catMatch = currentCat === 'all' || card.dataset.cat === currentCat;
        const text = (card.dataset.keywords || card.textContent).toLowerCase();
        const wordMatch = !q || text.includes(q);
        const show = catMatch && wordMatch;

        card.hidden = !show;
        if (show) {
          card.classList.add('is-in');
          visible++;
        }
      });

      if (countEl) countEl.textContent = `全 ${visible} 点の作品を表示中`;
      if (emptyEl) emptyEl.hidden = visible > 0;
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentCat = btn.dataset.colFilter;
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        applyFilter();
      });
    });

    search?.addEventListener('input', applyFilter);
  })();

  /* ==========================================================
     9. PROGRAMS CATEGORY FILTER (programs.html)
     ========================================================== */
  (() => {
    const grid = $('#progArchiveGrid');
    if (!grid) return;
    const buttons = $$('[data-prog-filter]');
    const cards   = $$('.prog-card', grid);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.progFilter;
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        cards.forEach((card) => {
          const match = cat === 'all' || card.dataset.cat === cat;
          card.hidden = !match;
          if (match) card.classList.add('is-in');
        });
      });
    });
  })();
  /* ==========================================================
     10. GROUP CONTACT FORM VALIDATION (group-contact.html)
     ========================================================== */
  (() => {
    const form = $('#groupContactForm');
    if (!form) return;
    const thanks = $('#groupContactThanks');
    const summary = $('#groupContactSummary');

    const rules = [
      { id: 'orgName',    msg: '学校名または団体名を入力してください。' },
      { id: 'personName', msg: 'ご担当者名を入力してください。' },
      { id: 'personKana', msg: 'ふりがなを入力してください。' },
      { id: 'email',      msg: '正しいメールアドレスを入力してください。', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
      { id: 'tel',        msg: 'お電話番号を入力してください。' },
      { id: 'message',    msg: 'ご質問・ご要望を入力してください。' },
    ];

    const validateField = (rule) => {
      const input = $('#' + rule.id, form);
      const errEl = $('#err-' + rule.id, form);
      if (!input || !errEl) return true;
      const val = input.value.trim();
      const ok = val.length > 0 && (!rule.pattern || rule.pattern.test(val));
      input.classList.toggle('is-invalid', !ok);
      errEl.textContent = ok ? '' : rule.msg;
      errEl.hidden = ok;
      return ok;
    };

    rules.forEach((rule) => {
      $('#' + rule.id, form)?.addEventListener('blur', () => validateField(rule));
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let firstInvalid = null;
      rules.forEach((rule) => {
        if (!validateField(rule) && !firstInvalid) {
          firstInvalid = $('#' + rule.id, form);
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      const fd = new FormData(form);
      const rows = [
        ['お問い合わせ種別', fd.get('inquiryType')],
        ['学校名・団体名',   fd.get('orgName')],
        ['ご担当者名',       `${fd.get('personName')}（${fd.get('personKana')}）`],
        ['メールアドレス',   fd.get('email')],
        ['お電話番号',       fd.get('tel')],
        ['来館・参加希望日', fd.get('visitDate') || '未指定'],
        ['希望プログラム',   fd.get('programSelect') || '未指定'],
      ];

      if (summary) {
        summary.innerHTML = rows
          .map(([k, v]) => `<div><strong>${k}：</strong>${String(v).replace(/[<>&"]/g, '')}</div>`)
          .join('');
      }

      form.hidden = true;
      if (thanks) {
        thanks.hidden = false;
        thanks.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    });
  })();
  /* ==========================================================
     11. GENERAL CONTACT FORM VALIDATION (contact.html)
     ========================================================== */
  (() => {
    const form = $('#generalContactForm');
    if (!form) return;
    const thanks = $('#generalContactThanks');
    const summary = $('#generalContactSummary');

    const rules = [
      { id: 'ctName',    msg: 'お名前を入力してください。' },
      { id: 'ctKana',    msg: 'ふりがなを入力してください。' },
      { id: 'ctEmail',   msg: '正しいメールアドレスを入力してください。', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
      { id: 'ctMessage', msg: 'お問い合わせ内容を入力してください。' },
    ];

    const validateField = (rule) => {
      const input = $('#' + rule.id, form);
      const errEl = $('#err-' + rule.id, form);
      if (!input || !errEl) return true;
      const val = input.value.trim();
      const ok = val.length > 0 && (!rule.pattern || rule.pattern.test(val));
      input.classList.toggle('is-invalid', !ok);
      errEl.textContent = ok ? '' : rule.msg;
      errEl.hidden = ok;
      return ok;
    };

    const validateAgree = () => {
      const box = $('#ctAgree', form);
      const errEl = $('#err-ctAgree', form);
      if (!box || !errEl) return true;
      const ok = box.checked;
      errEl.textContent = ok ? '' : '個人情報の取り扱いへの同意にチェックを入れてください。';
      errEl.hidden = ok;
      return ok;
    };

    rules.forEach((rule) => {
      $('#' + rule.id, form)?.addEventListener('blur', () => validateField(rule));
    });
    $('#ctAgree', form)?.addEventListener('change', validateAgree);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let firstInvalid = null;
      rules.forEach((rule) => {
        if (!validateField(rule) && !firstInvalid) {
          firstInvalid = $('#' + rule.id, form);
        }
      });
      if (!validateAgree() && !firstInvalid) {
        firstInvalid = $('#ctAgree', form);
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      const fd = new FormData(form);
      const rows = [
        ['お問い合わせ項目', fd.get('topic')],
        ['お名前',           `${fd.get('ctName')}（${fd.get('ctKana')}）`],
        ['メールアドレス',   fd.get('ctEmail')],
        ['お電話番号',       fd.get('ctTel') || '未記入'],
      ];

      if (summary) {
        summary.innerHTML = rows
          .map(([k, v]) => `<div><strong>${k}：</strong>${String(v).replace(/[<>&"]/g, '')}</div>`)
          .join('');
      }

      form.hidden = true;
      if (thanks) {
        thanks.hidden = false;
        thanks.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    });
  })();

  /* ==========================================================
     12. SHOP CATEGORY FILTER (shop.html)
     ========================================================== */
  (() => {
    const grid = $('#shopGrid');
    if (!grid) return;
    const buttons = $$('[data-shop-filter]');
    const cards   = $$('.shop-card', grid);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.shopFilter;
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        cards.forEach((card) => {
          const match = cat === 'all' || card.dataset.cat === cat;
          card.hidden = !match;
          if (match) card.classList.add('is-in');
        });
      });
    });
  })();

  /* ==========================================================
     13. EXHIBITION STATUS FILTER (exhibitions.html)
     ========================================================== */
  (() => {
    const grid = $('#exArchiveGrid');
    if (!grid) return;
    const buttons = $$('[data-ex-filter]');
    const cards   = $$('.prog-card', grid);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.exFilter;
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        cards.forEach((card) => {
          const match = cat === 'all' || card.dataset.cat === cat;
          card.hidden = !match;
          if (match) card.classList.add('is-in');
        });
      });
    });
  })();
})();
