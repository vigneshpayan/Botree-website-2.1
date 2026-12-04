/* Botree homepage — interactions (no dependencies) */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Hello bar ---------- */
  const hello = $('#hello');
  try { if (sessionStorage.getItem('botree-hello-closed') === '1') hello.hidden = true; } catch (e) {}
  $('.hello-close', hello).addEventListener('click', () => {
    hello.hidden = true;
    try { sessionStorage.setItem('botree-hello-closed', '1'); } catch (e) {}
  });

  /* ---------- Header on scroll ---------- */
  const header = $('#header');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Smart nav: hide on scroll down, reveal on scroll up ---------- */
  (function smartNav() {
    let lastY = window.scrollY, ticking = false;
    const SHOW_ZONE = 160;   // always visible near the top
    const DELTA = 6;         // ignore tiny jitters
    function update() {
      ticking = false;
      const y = window.scrollY;
      const menuOpen = !!document.querySelector('.mega.open') || document.getElementById('drawer')?.classList.contains('open');
      if (y < SHOW_ZONE || menuOpen) {
        header.classList.remove('nav-hidden');
      } else if (y > lastY + DELTA) {
        header.classList.add('nav-hidden');
      } else if (y < lastY - DELTA) {
        header.classList.remove('nav-hidden');
      }
      if (Math.abs(y - lastY) > DELTA) lastY = y;
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    // Keyboard users: reveal the nav whenever focus moves into it
    header.addEventListener('focusin', () => header.classList.remove('nav-hidden'));
  })();

  /* ---------- Mega menus ---------- */
  const scrim = $('#scrim');
  const triggers = $$('.nav-trigger');
  let openId = null, hoverTimer = null;
  const canHover = () => window.matchMedia('(hover: hover)').matches;
  function openMega(id) {
    if (openId === id) return;
    closeMega(true);
    const panel = document.getElementById(id);
    if (!panel) return;
    panel.classList.add('open');
    triggers.forEach(t => t.setAttribute('aria-expanded', String(t.getAttribute('aria-controls') === id)));
    scrim.classList.add('show');
    openId = id;
  }
  function closeMega(silent) {
    if (!openId) return;
    document.getElementById(openId).classList.remove('open');
    triggers.forEach(t => t.setAttribute('aria-expanded', 'false'));
    if (!silent) scrim.classList.remove('show');
    openId = null;
  }
  triggers.forEach(t => {
    const id = t.getAttribute('aria-controls');
    t.addEventListener('click', () => (openId === id ? closeMega() : openMega(id)));
    t.addEventListener('mouseenter', () => { if (!canHover()) return; clearTimeout(hoverTimer); hoverTimer = setTimeout(() => openMega(id), 120); });
    t.addEventListener('mouseleave', () => clearTimeout(hoverTimer));
  });
  header.addEventListener('mouseleave', () => { if (!canHover()) return; clearTimeout(hoverTimer); hoverTimer = setTimeout(() => closeMega(), 220); });
  header.addEventListener('mouseenter', () => clearTimeout(hoverTimer));
  scrim.addEventListener('click', () => closeMega());
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && openId) {
      const trig = triggers.find(t => t.getAttribute('aria-controls') === openId);
      closeMega(); trig && trig.focus();
    }
  });
  document.addEventListener('click', e => { if (openId && !header.contains(e.target)) closeMega(); });

  /* ---------- Generic tabs (roving tabindex, arrow keys) ---------- */
  function setupTabs(tablist, onSelect) {
    const tabs = $$('[role="tab"]', tablist);
    function select(tab, focus) {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const id = t.getAttribute('aria-controls');
        const panel = id && document.getElementById(id);
        if (panel) {
          panel.hidden = !on;
          if (on && !reduceMotion) { panel.classList.remove('j-anim'); void panel.offsetWidth; panel.classList.add('j-anim'); }
        }
      });
      if (focus) tab.focus();
      if (tablist.scrollWidth > tablist.clientWidth) tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      onSelect && onSelect(tabs.indexOf(tab));
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', e => {
        let j = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
    return { select: (i, focus) => select(tabs[(i + tabs.length) % tabs.length], focus), count: tabs.length };
  }
  setupTabs($('.mega-tabs'));
  $$('[data-tabs]').forEach(tl => setupTabs(tl));

  /* ---------- Three people: metrics count up when a panel appears ---------- */
  (function () {
    const panels = $$('.tp-panel');
    if (!panels.length) return;
    function countUp(panel) {
      $$('[data-tp-count]', panel).forEach(el => {
        const to = +el.dataset.tpCount, suf = el.dataset.suffix || '';
        if (reduceMotion) { el.textContent = to + suf; return; }
        const t0 = performance.now(), dur = 900;
        (function tick(now) {
          const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(to * e) + suf;
          if (p < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }
    // Re-run when a panel is un-hidden by the tabs
    const mo = new MutationObserver(muts => muts.forEach(m => { if (!m.target.hidden) countUp(m.target); }));
    panels.forEach(p => mo.observe(p, { attributes: true, attributeFilter: ['hidden'] }));
    // First run when the section scrolls into view
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) { countUp(panels.find(p => !p.hidden)); io.disconnect(); }
      }), { threshold: 0.4 });
      io.observe($('.tp-stage'));
    }
  })();

  /* ---------- Testimonials: logo tabs + arrows ---------- */
  let tIndex = 0;
  const tTabs = setupTabs($('#t-logos'), i => { tIndex = i; });
  $('[data-t-prev]').addEventListener('click', () => tTabs.select(tIndex - 1));
  $('[data-t-next]').addEventListener('click', () => tTabs.select(tIndex + 1));

  /* ---------- Carton journey (immersive player) ---------- */
  (function journey() {
    // DUMMY COPY: stops 3–8 are draft content written (stop 1 is client copy, stop 2 is from the site PDF)
    // for layout. It must be confirmed or replaced by the client before launch.
    const STOPS = [
      // Stop 1: client-supplied copy (from the client's layout)
      { rider: 'truck', phase: 'morning', time: '6:00 am', step: 'Stop 1 of 8 · Brand and sales leadership',
        tip: 'The month’s plan is approved and goes out to the market.',
        h: 'The plan is made. Now it has to reach 5 million shelves.',
        p: 'National targets, price lists and schemes are set at headquarters and pushed to the market through your ERP.',
        wrong: 'The plan is national, but growth is won outlet by outlet. Targets and schemes lose their shape on the way down.',
        prod: ['ERP connectors', 'RnA'],
        ticks: ['Two-way sync with SAP, Tally and your ERP, so the plan reaches the market as set', 'Schemes defined once and carried to every distributor, rep and retailer'],
        prism: 'Target Disaggregation breaks national targets down to every rep and outlet, and Scheme Simulation tests a scheme before spend is committed.',
        outcome: 'Targets reach every rep and outlet the way the plan intended' },
      { rider: 'truck', phase: 'morning', time: '8:30 am', step: 'Stop 2 of 8 · The distributor',
        tip: 'Cartons leave the depot for the distributor’s warehouse.',
        h: 'The distributor decides how much of your brand to carry.',
        p: 'The distributor places a primary order and stock is dispatched from your depot.',
        wrong: 'He orders on instinct and last month’s numbers, and holds back while claims are pending. Fast lines run short midweek.',
        prod: 'Botree DMS',
        ticks: ['Primary orders suggested from real secondary sales', 'Claims and schemes settled on time, so he orders for real demand', 'Stock visibility across every distributor'],
        prism: 'Auto Replenishment suggests the next order before fast lines run out.',
        stat: '32%', statLabel: 'improvement in fill rates' },
      { rider: 'truck', phase: 'morning', time: '11:00 am', step: 'Stop 3 of 8 · The distributor',
        tip: 'Cartons are received, billed and stored for the beat.',
        h: 'Every case is billed, stored and claimed.',
        p: 'The distributor receives stock, bills retailers and files claims for the schemes he ran.',
        wrong: 'Billing is keyed in by hand, claims sit in paperwork for weeks, and slow stock ages unseen.',
        prod: 'Botree DMS',
        ticks: ['E-invoice and e-way bill built into billing', 'Claims calculated from actual scheme sales', 'Stock ageing visible before it expires'],
        prism: 'Fraudulent distributor analysis flags claims that don’t match real sales.',
        stat: '85%', statLabel: 'faster order-to-billing' },
      { rider: 'rep', phase: 'field', time: '1:30 pm', step: 'Stop 4 of 8 · The salesperson',
        tip: 'The rep starts the beat with the day’s plan on the phone.',
        h: 'The salesperson decides where your growth goes.',
        p: 'The rep visits outlets on the beat, takes orders and checks what’s on the shelf.',
        wrong: 'The same route every week. Slipping outlets get missed, and orders depend on memory.',
        prod: 'Botree SFA',
        ticks: ['Beat planned around the outlets that need a visit', 'A suggested order ready at every outlet', 'Visits verified with GPS and time stamps'],
        prism: 'Route Optimization reshapes the beat, and Product Recommender suggests the order.',
        stat: '12%', statLabel: 'increase in product assortment' },
      { rider: 'store', phase: 'field', time: '3:00 pm', step: 'Stop 5 of 8 · The retailer',
        tip: 'Your carton reaches the store counter.',
        h: 'The retailer decides who earns the shelf.',
        p: 'The retailer chooses what to stock, how much, and which schemes are worth it.',
        wrong: 'He orders what the rep remembers to mention, and rarely hears about the latest scheme.',
        prod: 'Botree Retailer App',
        ticks: ['Live schemes and offers on his own phone', 'Past orders ready to repeat in one tap', 'Delivery status he can track'],
        prism: 'AI Ordering prepares the order from buying patterns and live schemes.',
        stat: 'One tap', statLabel: 'to confirm a suggested order' },
      { rider: 'store', phase: 'field', time: '4:30 pm', step: 'Stop 6 of 8 · Rep and retailer',
        tip: 'Your brand goes on the shelf.',
        h: 'Your brand shows up the way it was planned.',
        p: 'The rep checks shelf placement, displays and range against the plan.',
        wrong: 'Displays go up late or not at all, and nobody at HQ knows until the month ends.',
        prod: 'Botree SFA',
        ticks: ['Photo audits of shelves and displays', 'Range gaps listed outlet by outlet', 'Merchandising tasks assigned to the beat'],
        prism: 'AI Nudges prompt the rep on range gaps and low stock while still in the store.',
        stat: 'Same day', statLabel: 'range gaps closed' },
      { rider: 'store', phase: 'night', time: '9:00 pm', step: 'Stop 7 of 8 · The retailer',
        tip: 'The store closes. The shelf keeps telling you what sold.',
        h: 'The shelf reorders itself after closing.',
        p: 'After closing, the retailer checks what sold and tops up for tomorrow.',
        wrong: 'Reorders wait for the next rep visit, so fast lines sit empty for days.',
        prod: 'Botree Retailer App',
        ticks: ['Reorder anytime, not only on visit days', 'Suggested quantities from what actually sold', 'The order goes straight to the distributor'],
        prism: 'Product Recommender suggests what to reorder before the shelf runs dry.',
        stat: 'Before morning', statLabel: 'reorders reach the distributor' },
      { rider: 'signal', phase: 'night', time: '11:00 pm', step: 'Stop 8 of 8 · Your HQ',
        tip: 'The day’s sales travel back to HQ.',
        h: 'Every sale comes back as tomorrow’s decision.',
        p: 'Orders, visits and sales from the day flow back to HQ overnight.',
        wrong: 'Secondary sales arrive weeks late in spreadsheets, so decisions run on old numbers.',
        prod: 'Botree Prism',
        ticks: ['Secondary sales visible by distributor, beat and outlet', 'Channel performance tracked every day', 'Tomorrow’s targets and beats adjusted from today’s sales'],
        prism: 'Outletpulse and the Channel Performance Dashboard show what to fix tomorrow.',
        stat: '100%', statLabel: 'visibility into secondary sales' }
    ];

    const section = $('#journey');
    const player = $('#jx-player');
    const timeline = $('#timeline');
    if (!section || !timeline) return;
    const items = $$('.tl-stop', timeline);
    const buttons = items.map(li => $('.tl-btn', li));
    const segs = $$('.jx-prog i', player);
    const detail = $('#j-detail');
    const fillEl = $('#tl-fill');
    const rider = $('#tl-truck');
    const lineEl = $('.tl-line', timeline);
    const playBtn = $('[data-j-play]');
    const ring = $('.jx-ring circle', player);
    let idx = 1, playing = !reduceMotion, hold = false, visible = false, rmTimer = null;
    const SKY = ['dawn', 'morning', 'morning', 'day', 'day', 'dusk', 'night', 'night'];
    const caption = $('#j-tip'), sun = $('#jr-sun');

    const set = (id, v) => { $(id).textContent = v; };

    function position() {
      const dot = $('.dot', buttons[idx]);
      const t = timeline.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      const l = lineEl.getBoundingClientRect();
      const x = d.left + d.width / 2;
      fillEl.style.width = Math.max(0, x - l.left) + 'px';
      rider.style.left = (x - t.left) + 'px';
      if (caption) {
        const half = Math.min(caption.offsetWidth / 2, t.width / 2);
        caption.style.left = Math.min(Math.max(x - t.left, half + 16), t.width - half - 16) + 'px';
      }
      if (sun) {
        const p = idx / (STOPS.length - 1);
        sun.style.left = (6 + p * 88) + '%';
        sun.style.top = (54 - Math.sin(Math.PI * Math.min(p, .85) / .85) * 34) + 'px';
      }
    }

    function render(animate) {
      const s = STOPS[idx];
      items.forEach((li, i) => {
        li.classList.toggle('active', i === idx);
        li.classList.toggle('past', i < idx);
        buttons[i].setAttribute('aria-expanded', String(i === idx));
      });
      set('#j-time', s.time); var rt = document.getElementById('jr-rider-time'); if (rt) rt.textContent = s.time; set('#j-step', s.step); set('#j-tip', s.tip);
      set('#j-h', s.h); set('#j-p', s.p); set('#j-wrong', s.wrong); set('#j-prism-t', s.prism);
      const tags = $('#j-prod'); tags.textContent = '';
      [].concat(s.prod).forEach(p => { const t = document.createElement('span'); t.textContent = p; tags.append(t); });
      const ticks = $('#j-ticks'); ticks.textContent = '';
      s.ticks.forEach(t => { const li = document.createElement('li'); li.textContent = t; ticks.append(li); });
      const out = $('#j-fill'); out.textContent = '';
      out.classList.toggle('is-text', !!s.outcome);
      if (s.outcome) {
        const b = document.createElement('b'); b.textContent = 'OUTCOME';
        const o = document.createElement('span'); o.textContent = s.outcome;
        out.append(b, o);
      } else {
        const fs = document.createElement('strong'); fs.textContent = s.stat;
        const fl = document.createElement('span'); fl.textContent = s.statLabel;
        out.append(fs, fl);
      }
      section.dataset.phase = s.phase;
      section.dataset.sky = SKY[idx];
      if (rider.dataset.rider !== s.rider) rider.dataset.rider = s.rider;
      if (animate && !reduceMotion) {
        detail.classList.remove('j-anim'); caption.classList.remove('pop');
        void detail.offsetWidth;
        detail.classList.add('j-anim'); caption.classList.add('pop');
        timeline.classList.add('driving');
        clearTimeout(render.t); render.t = setTimeout(() => timeline.classList.remove('driving'), 1200);
      }
      requestAnimationFrame(position);
    }

    function updatePaused() { player.classList.toggle('paused', hold || !visible || document.hidden); }
    function restartCount() {
      player.classList.remove('counting');
      void player.offsetWidth;
      if (playing && !reduceMotion) player.classList.add('counting');
    }
    function go(i, focus) {
      idx = (i + STOPS.length) % STOPS.length;
      render(true);
      restartCount();
      if (focus) buttons[idx].focus();
    }
    function setPlaying(on) {
      playing = on;
      player.classList.toggle('is-playing', on);
      playBtn.setAttribute('aria-label', on ? 'Pause journey' : 'Play journey');
      clearInterval(rmTimer);
      if (reduceMotion && on) rmTimer = setInterval(() => { if (!hold && visible && !document.hidden) go(idx + 1); }, 6500);
      restartCount();
    }

    // The countdown ring drives autoplay: when it completes, advance.
    ring.addEventListener('animationend', () => { if (playing) go(idx + 1); });

    buttons.forEach((b, i) => {
      b.addEventListener('click', () => go(i));
      // Hover drives the journey too: rest on a stop briefly and the vehicle drives there
      let hoverT = null;
      b.addEventListener('mouseenter', () => { clearTimeout(hoverT); hoverT = setTimeout(() => { if (i !== idx) go(i); }, 140); });
      b.addEventListener('mouseleave', () => clearTimeout(hoverT));
      b.addEventListener('keydown', e => {
        let j = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = i + 1;
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = i - 1;
        else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = STOPS.length - 1;
        if (j !== null) { e.preventDefault(); setPlaying(false); go(j, true); }
      });
    });
    $('[data-j-prev]').addEventListener('click', () => go(idx - 1));
    $('[data-j-next]').addEventListener('click', () => go(idx + 1));
    // Only the Pause button stops the loop for good; hovering the road just holds it
    let userPaused = false;
    playBtn.addEventListener('click', () => { userPaused = playing; setPlaying(!playing); });
    timeline.addEventListener('mouseenter', () => { hold = true; updatePaused(); });
    timeline.addEventListener('mouseleave', () => { hold = false; updatePaused(); if (!userPaused && !reduceMotion && !playing) setPlaying(true); });
    timeline.addEventListener('focusin', () => { hold = true; updatePaused(); });
    timeline.addEventListener('focusout', () => { hold = false; updatePaused(); });
    document.addEventListener('visibilitychange', updatePaused);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; updatePaused(); }, { threshold: 0.35 }).observe(player);
    } else visible = true;
    window.addEventListener('resize', position);
    window.addEventListener('load', position);
    if ('ResizeObserver' in window) new ResizeObserver(position).observe(timeline);

    updatePaused();
    render(false);
    setPlaying(playing);
  })();

  /* ---------- Flow diagram: hover/focus highlights a path; idle auto-cycle ---------- */
  (function flowDiagram() {
    const fd = $('#fd');
    if (!fd) return;
    const ins = $$('[data-i]', fd), outs = $$('[data-o]', fd);
    const inPaths = $$('.fd-lines .in path', fd), outPaths = $$('.fd-lines .out path', fd);
    let auto = -1, timer = null, user = false;

    function setActive(i, o) {
      const any = i !== null || o !== null;
      fd.classList.toggle('focus', any);
      ins.forEach((b, j) => b.classList.toggle('on', j === i));
      inPaths.forEach((p, j) => p.classList.toggle('on', j === i));
      outs.forEach((b, j) => b.classList.toggle('on', o === 'all' || j === o));
      outPaths.forEach((p, j) => p.classList.toggle('on', o === 'all' || j === o));
    }

    // Source → Prism → every outcome
    ins.forEach((b, j) => {
      const on = () => { user = true; setActive(j, 'all'); };
      const off = () => { user = false; setActive(null, null); };
      b.addEventListener('mouseenter', on); b.addEventListener('focus', on);
      b.addEventListener('mouseleave', off); b.addEventListener('blur', off);
    });
    // Outcome → its own line (all sources feed it)
    outs.forEach((b, j) => {
      const on = () => { user = true; setActive(null, j); inPaths.forEach(p => p.classList.add('on')); };
      const off = () => { user = false; setActive(null, null); };
      b.addEventListener('mouseenter', on); b.addEventListener('focus', on);
      b.addEventListener('mouseleave', off); b.addEventListener('blur', off);
    });

  })();

  /* ---------- Mobile drawer ---------- */
  const drawer = $('#drawer');
  const menuBtn = $('.nav-shell .menu-toggle');
  let lastFocus = null;
  function openDrawer() {
    lastFocus = document.activeElement;
    drawer.classList.add('open');
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('[data-close-drawer]', drawer).focus(), 50);
  }
  function closeDrawer() {
    drawer.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    (lastFocus || menuBtn).focus();
  }
  menuBtn.addEventListener('click', openDrawer);
  $('[data-close-drawer]', drawer).addEventListener('click', closeDrawer);
  drawer.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDrawer();
    if (e.key !== 'Tab') return;
    const f = $$('a, button, summary', drawer).filter(el => el.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  $$('details', drawer).forEach(d => d.addEventListener('toggle', () => {
    if (d.open) $$('details', drawer).forEach(o => { if (o !== d) o.open = false; });
  }));
  window.addEventListener('resize', () => { if (window.innerWidth > 1023 && drawer.classList.contains('open')) closeDrawer(); });

  /* ---------- Video modal ---------- */
  const modal = $('#video-modal');
  const frame = $('#video-frame');
  $$('[data-video]').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-video');
    frame.textContent = '';
    const iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
    iframe.title = 'Customer story video';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    frame.appendChild(iframe);
    if (typeof modal.showModal === 'function') modal.showModal();
    else window.open('https://youtu.be/' + id, '_blank', 'noopener');
  }));
  $('[data-close-video]').addEventListener('click', () => modal.close());
  modal.addEventListener('close', () => { frame.textContent = ''; });
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });

  /* ---------- Count-up (final text always equals the source copy) ---------- */
  function countUp(el) {
    const finalText = el.textContent.trim();
    const m = finalText.match(/^(\D*)([\d.,]+)(.*)$/);
    if (!m || reduceMotion) return;
    const [, prefix, numStr, suffix] = m;
    const decimals = (numStr.split('.')[1] || '').length;
    const target = parseFloat(numStr.replace(/,/g, ''));
    const start = performance.now(), dur = 1300;
    el.setAttribute('aria-label', finalText);
    (function frameFn(now) {
      const t = Math.min(1, (now - start) / dur);
      el.textContent = prefix + (target * (1 - Math.pow(1 - t, 3))).toFixed(decimals) + suffix;
      if (t < 1) requestAnimationFrame(frameFn); else el.textContent = finalText;
    })(start);
  }

  /* ---------- Reveal + sticky mobile CTA ---------- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        $$('[data-count]', en.target).forEach(countUp);
        io.unobserve(en.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    $$('.reveal').forEach((el, i) => { el.style.transitionDelay = reduceMotion ? '0ms' : ((i % 4) * 70) + 'ms'; io.observe(el); });

    const sticky = $('#sticky-cta');
    let heroOut = false, footIn = false;
    const update = () => sticky.classList.toggle('show', heroOut && !footIn);
    new IntersectionObserver(([e]) => { heroOut = !e.isIntersecting; update(); }).observe($('.hero'));
    new IntersectionObserver(([e]) => { footIn = e.isIntersecting; update(); }).observe($('.site-footer'));
  } else {
    $$('.reveal').forEach(el => el.classList.add('in'));
  }
})();

/* Three people: headline icons select the matching person (mouse shortcut; the tabs stay the keyboard path) */
(function () {
  var tabs = document.querySelectorAll('.tw-list [role="tab"]');
  document.querySelectorAll('.tw-faces i').forEach(function (f) {
    f.addEventListener('click', function () { var t = tabs[+f.dataset.i]; if (t) t.click(); });
  });
})();

/* Integration orbit: hovering a card lights its connection to Botree */
(function () {
  var stage = document.getElementById('ox');
  if (!stage) return;
  stage.querySelectorAll('.ox-node').forEach(function (n) {
    n.addEventListener('mouseenter', function () { stage.dataset.hot = n.dataset.s; });
    n.addEventListener('mouseleave', function () { delete stage.dataset.hot; });
  });
})();

/* Testimonials: split a leading number in each story headline into a big stat + label (text unchanged) */
(function () {
  document.querySelectorAll('.t-copy .tag').forEach(function (h) {
    var text = h.textContent.trim();
    var m = text.match(/^(\d[\d.,]*\s*[%+xX]?)\s+(.+)$/);
    if (!m) { h.classList.add('t-word'); return; }
    h.textContent = '';
    var n = document.createElement('span'); n.className = 't-num'; n.textContent = m[1];
    n.style.setProperty('--chars', m[1].replace(/\s/g, '').length);
    var l = document.createElement('span'); l.className = 't-lbl'; l.textContent = ' ' + m[2];
    h.append(n, l);
  });
})();

/* Footer wordmark (first version, aligned): a liquid-edged gradient spot follows the cursor; star sparkles trail it */
(function () {
  var wm = document.querySelector('.wm');
  if (!wm || !window.matchMedia('(hover: hover)').matches) return;
  var svg = wm.querySelector('.wm-svg'), spot = wm.querySelector('#wmSpot'), sparks = wm.querySelector('.wm-sparks');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS = ['#FF7A3D', '#FF4F7B', '#D63BE0', '#FFB27A'];
  var R = 260, cur = { x: -500, y: -500 }, tgt = { x: -500, y: -500 }, r = 0, want = 0, running = false, lastSpark = 0;

  function toSvg(e) { var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
  function frame() {
    var k = still ? 1 : 0.18;
    cur.x += (tgt.x - cur.x) * k; cur.y += (tgt.y - cur.y) * k;
    r += (want - r) * (still ? 1 : 0.1);
    spot.setAttribute('cx', cur.x.toFixed(1)); spot.setAttribute('cy', cur.y.toFixed(1)); spot.setAttribute('r', (R * r).toFixed(1));
    if (r > 0.005 || want) requestAnimationFrame(frame); else running = false;
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

  wm.addEventListener('pointerenter', function (e) { var p = toSvg(e); tgt = { x: p.x, y: p.y }; cur = { x: p.x, y: p.y }; want = 1; wm.classList.add('on'); kick(); });
  wm.addEventListener('pointerleave', function () { want = 0; wm.classList.remove('on'); kick(); });
  wm.addEventListener('pointermove', function (e) {
    var p = toSvg(e); tgt = { x: p.x, y: p.y }; kick();
    if (still) return;
    var now = performance.now();
    if (now - lastSpark < 45 || sparks.childElementCount > 28) return;
    lastSpark = now;
    var w = wm.getBoundingClientRect(), s = document.createElement('i'), size = 6 + Math.random() * 12;
    s.className = 'wm-spark v1';
    s.style.cssText = 'left:' + (e.clientX - w.left + (Math.random() - .5) * 60) + 'px;top:' + (e.clientY - w.top + (Math.random() - .5) * 60) +
      'px;width:' + size + 'px;height:' + size + 'px;--c:' + COLORS[(Math.random() * COLORS.length) | 0] + ';--dx:' + ((Math.random() - .5) * 40) + 'px;--dy:' + (-20 - Math.random() * 40) + 'px';
    s.addEventListener('animationend', function () { s.remove(); });
    sparks.appendChild(s);
  });
})();

/* Ask Prism chat: tap a 'Try asking' chip (or type, if a compose box exists); Prism answers with a matching sample reply.
   Replies reuse copy already on this page (sample, not a live model). */
(function () {
  var form = document.getElementById('agx-form'), thread = document.getElementById('agx-thread');
  if (!thread) return;
  var input = document.getElementById('agx-input');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var REPLIES = [
    [/stock|reorder|replenish|run out|refill|inventory/i, 'Auto Replenishment: restock suggested from real secondary sales before fast lines run out.'],
    [/visit|beat|route|rep\b|salesperson|outlet/i, 'The outlet to visit first, the order to suggest, the target each rep should carry.'],
    [/scheme|trade|promo|offer|spend/i, 'Timely prompts on schemes, range gaps and low stock, inside the app each person already uses.'],
    [/recommend|assortment|product|sku|order/i, 'The right products and quantities for each outlet, with a suggested order ready on screen.'],
    [/claim|bill|invoice/i, 'Claims settle on time. Restocks before the shelf runs out. Orders from real secondary sales.'],
    [/sales|down|drop|why|madurai|decline/i, 'Three distributors are under 3 days of stock on fast lines, and 142 outlets on Beat 9 were not visited in two weeks. Reorders and a revised beat are ready for review.']
  ];
  var FALLBACK = 'Prism learns from the transactions Botree already runs, not from a data lake assembled after the fact.';
  function bubble(cls, text) {
    var p = document.createElement('p'); p.className = cls + ' is-new'; p.textContent = text;
    thread.appendChild(p); thread.scrollTop = thread.scrollHeight; return p;
  }
  var busy = false;
  function ask(q, chip) {
    if (!q || busy) return;
    busy = true;
    bubble('bubble-q', q);
    var dots = document.createElement('span');
    dots.className = 'agx-dots'; dots.setAttribute('aria-label', 'Prism is typing');
    dots.innerHTML = '<i></i><i></i><i></i>';
    thread.appendChild(dots); thread.scrollTop = thread.scrollHeight;
    var reply = FALLBACK;
    for (var i = 0; i < REPLIES.length; i++) if (REPLIES[i][0].test(q)) { reply = REPLIES[i][1]; break; }
    if (chip) chip.classList.add('is-asked');
    setTimeout(function () { dots.remove(); bubble('bubble-a', reply); busy = false; }, still ? 0 : 1100);
  }
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); var q = input.value.trim(); input.value = ''; ask(q); });
  document.querySelectorAll('#agx-chips .agx-chip').forEach(function (c) {
    c.addEventListener('click', function () { ask(c.textContent.trim(), c); });
  });
  // Story on first view: the question types in, Prism "thinks", the answer streams word by word, then the chips arrive one by one
  var stage = thread.closest('.agx-stage'), tryBox = document.querySelector('.agx-try');
  var q0 = thread.querySelector('.bubble-q'), a0 = thread.querySelector('.bubble-a');
  if (stage && q0 && a0 && !still && 'IntersectionObserver' in window) {
    var qText = q0.textContent, segs = [];
    a0.childNodes.forEach(function (n) { segs.push([n.textContent, n.nodeType === 1]); });
    thread.innerHTML = ''; busy = true;
    if (tryBox) tryBox.classList.add('is-pre');
    // Smooth story: the question fades up whole, Prism "thinks", then the answer's words fade in one by one inside a
    // bubble that is already its final size (no re-wrapping or jumping), then the chips arrive.
    var io = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return; io.disconnect();
      setTimeout(function () {
        var qb = bubble('bubble-q', qText); qb.classList.add('is-soft');
        setTimeout(think, 700);
      }, 350);
    }, { threshold: .45 });
    io.observe(stage);
    function think() {
      var dots = document.createElement('span');
      dots.className = 'agx-dots is-soft'; dots.setAttribute('aria-label', 'Prism is typing'); dots.innerHTML = '<i></i><i></i><i></i>';
      thread.appendChild(dots);
      setTimeout(function () { dots.remove(); stream(); }, 1300);
    }
    function stream() {
      var ab = document.createElement('p'); ab.className = 'bubble-a is-soft';
      var spans = [];
      segs.forEach(function (sg) {
        var host = sg[1] ? document.createElement('strong') : ab;
        sg[0].split(/(\s+)/).forEach(function (w) {
          if (!w) return;
          if (/^\s+$/.test(w)) { host.appendChild(document.createTextNode(w)); return; }
          var sp = document.createElement('span'); sp.className = 'agx-w'; sp.textContent = w; host.appendChild(sp); spans.push(sp);
        });
        if (sg[1]) ab.appendChild(host);
      });
      thread.appendChild(ab); thread.scrollTop = thread.scrollHeight;
      spans.forEach(function (sp, k) { setTimeout(function () { sp.classList.add('on'); }, 60 + k * 70); });
      setTimeout(function () { if (tryBox) tryBox.classList.remove('is-pre'); busy = false; }, 60 + spans.length * 70 + 400);
    }
  }
})();

/* Hero (reference video): a train of purple dashes runs along a faint line into the Prism tile; the star turns,
   then magenta → orange sparks burst out along every line of the fan. ~2.2s loop. */
(function () {
  var cv = document.querySelector('.hero-ascii');
  if (!cv) return;
  var hero = cv.parentElement, ctx = cv.getContext('2d'), hub = hero.querySelector('.hero-hub'), star = hub && hub.querySelector('.hero-star');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W, H, dpr, by, bx, small, lines = [], paths = [], visible = true, last = 0, T0 = -1;
  var CYCLE = 3.6, ARRIVE = .36;                       // seconds; dashes reach the tile at 36% of the cycle
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function build() {
    var r = hero.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    small = W < 720;
    bx = W * (small ? .32 : .486); by = H * (small ? .84 : .76);
    if (hub) { hub.style.left = bx + 'px'; hub.style.top = by + 'px'; }
    lines = [];
    var nUp = small ? 7 : 11, nDn = small ? 4 : 6, top = small ? by - H * .12 : H * .2;
    for (var i = 0; i < nUp; i++) { var k = (i + 1) / nUp; lines.push({ ey: by - (by - top) * Math.pow(k, .95) - H * .012, ex: W + 4, s: i % 2 ? .45 : 1 }); }
    for (var j = 0; j < nDn; j++) { var kk = (j + 1) / nDn; lines.push({ ey: by + H * (.025 + Math.pow(kk, 1.25) * .5), ex: W * (1.02 - kk * .22), s: j % 2 ? .4 : .9 }); }
    paths = lines.map(function (L, i) {
      var d = L.ex - bx, c = [bx, by, bx + d * .25, by, bx + d * .45, by + (L.ey - by) * .6, L.ex, L.ey], pts = [], acc = [0];
      for (var q = 0; q <= 60; q++) {
        var t = q / 60, u = 1 - t;
        var x = u*u*u*c[0] + 3*u*u*t*c[2] + 3*u*t*t*c[4] + t*t*t*c[6], y = u*u*u*c[1] + 3*u*u*t*c[3] + 3*u*t*t*c[5] + t*t*t*c[7];
        if (q) acc.push(acc[q - 1] + Math.hypot(x - pts[q - 1][0], y - pts[q - 1][1]));
        pts.push([x, y]);
      }
      return { c: c, pts: pts, acc: acc, len: acc[60], s: L.s, delay: rnd(i) * .32, delay2: .35 + rnd(i + 40) * .4, two: rnd(i + 80) > .68 };
    });
  }
  function at(P, dist) {                                 // point on a path at a distance
    if (dist <= 0) return P.pts[0]; if (dist >= P.len) return P.pts[60];
    var lo = 0, hi = 60; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (P.acc[m] < dist) lo = m; else hi = m; }
    var f = (dist - P.acc[lo]) / (P.acc[hi] - P.acc[lo]); return [P.pts[lo][0] + (P.pts[hi][0] - P.pts[lo][0]) * f, P.pts[lo][1] + (P.pts[hi][1] - P.pts[lo][1]) * f];
  }
  function spark(P, prog) {
    var L = small ? 30 : 48, head = prog * (P.len + L), tail = head - L;
    if (head <= 26) return;                              // still hidden under the tile
    var h = at(P, head), t = at(P, Math.max(tail, 0)), g = ctx.createLinearGradient(t[0], t[1], h[0], h[1]);
    g.addColorStop(0, 'rgba(232,63,176,0)'); g.addColorStop(.35, 'rgba(232,63,176,.95)'); g.addColorStop(1, 'rgba(255,138,61,1)');
    ctx.strokeStyle = g; ctx.lineWidth = small ? 3 : 4; ctx.beginPath(); ctx.moveTo(t[0], t[1]);
    for (var m = 0; m <= 60; m++) if (P.acc[m] > Math.max(tail, 0) && P.acc[m] < head) ctx.lineTo(P.pts[m][0], P.pts[m][1]);
    ctx.lineTo(h[0], h[1]); ctx.stroke();
  }
  function draw(ms) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // fan lines
    paths.forEach(function (P) {
      var g = ctx.createLinearGradient(bx, 0, W, 0);
      g.addColorStop(0, 'rgba(176,92,240,' + (.95 * P.s) + ')'); g.addColorStop(.45, 'rgba(232,130,214,' + (.8 * P.s) + ')'); g.addColorStop(1, 'rgba(253,176,150,' + (.75 * P.s) + ')');
      ctx.strokeStyle = g; ctx.lineWidth = small ? 1.6 : 2.4; ctx.beginPath(); ctx.moveTo(P.c[0], P.c[1]);
      ctx.bezierCurveTo(P.c[2], P.c[3], P.c[4], P.c[5], P.c[6], P.c[7]); ctx.stroke();
    });
    // faint feed line from the left
    ctx.fillStyle = 'rgba(214,196,240,.45)'; ctx.fillRect(0, by - 1, bx, 2);
    if (still) return;
    var T = ms / 1000, n = Math.floor(T / CYCLE), p = (T - n * CYCLE) / CYCLE;
    // train of dashes running into the tile at a constant speed; the lead dash reaches the tile at ARRIVE and the
    // trailing dashes keep gliding in behind it (hidden under the tile) instead of vanishing
    var DL = small ? 34 : 60, GAP = small ? 26 : 34, START = -40, speed = (bx - START) / (ARRIVE * CYCLE);
    var head0 = START + speed * (p * CYCLE);
    ctx.lineWidth = small ? 3 : 4;
    for (var d = 0; d < 3; d++) {
      var hx = head0 - d * (DL + GAP), tx = hx - DL;
      if (hx <= 0 || tx >= bx) continue;
      var x0 = Math.max(tx, 0), x1 = Math.min(hx, bx), fade = Math.min(1, x1 / 80);   // soft entry at the left edge
      ctx.strokeStyle = 'rgba(155,43,239,' + fade + ')';
      ctx.beginPath(); ctx.moveTo(x0, by); ctx.lineTo(x1, by); ctx.stroke();
    }
    // bursts: this cycle's and the tail of the previous one
    [n, n - 1].forEach(function (c) {
      var since = T - (c * CYCLE + ARRIVE * CYCLE);
      if (since < 0) return;
      paths.forEach(function (P) {
        [[P.delay, true], [P.delay2, P.two]].forEach(function (sp) {
          if (!sp[1]) return;
          var tt = (since - sp[0] * CYCLE * .5) / 2;
          if (tt <= 0 || tt >= 1) return;
          spark(P, 1 - Math.pow(1 - tt, 2.2));
        });
      });
    });
    // star turns a quarter on each arrival and pulses
    if (star) {
      var sinceA = T - (n * CYCLE + ARRIVE * CYCLE), turns = n + (sinceA >= 0 ? Math.min(1, 1 - Math.pow(1 - Math.min(1, sinceA / .9), 3)) : 0);
      var pulse = sinceA >= 0 && sinceA < .8 ? 1 + .16 * Math.sin(Math.PI * sinceA / .8) : 1;
      star.style.transform = 'rotate(' + (turns * 90) + 'deg) scale(' + pulse + ')';
      hub.classList.toggle("is-hit", sinceA >= 0 && sinceA < .7);
    }
  }
  var clock = 0, prev = -1;
  function loop(t) {
    if (prev < 0) prev = t;
    var dt = Math.min(t - prev, 50); prev = t;
    if (visible) { clock += dt; if (t - last > 16) { last = t; draw(clock); } }
    requestAnimationFrame(loop);
  }
  build(); draw(0);
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { build(); draw(clock); }, 120); });
  if (still) return;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(hero);
  requestAnimationFrame(loop);
})();

/* Prism modules rows (every tab): three cards fully in view, the fourth peeking in by half; snap to the content edge */
(function () {
  var rows = document.querySelectorAll('.pf.pf4');
  if (!rows.length) return;
  function size() {
    rows.forEach(function (row) {
      if (row.hidden) return;
      var pad = parseFloat(getComputedStyle(row).paddingLeft || 0);
      row.style.scrollPaddingLeft = pad + 'px';
      if (window.innerWidth < 1024) { row.style.removeProperty('--pf-w'); return; }
      var left = row.getBoundingClientRect().left + pad, gap = 16;
      var w = (document.documentElement.clientWidth - left - gap * 3) / 3.5;
      row.style.setProperty('--pf-w', Math.max(300, Math.round(w)) + 'px');
    });
  }
  size(); rows.forEach(function (r) { r.scrollLeft = 0; });
  window.addEventListener('resize', size);
  new MutationObserver(function () { size(); rows.forEach(function (r) { if (!r.hidden) r.scrollLeft = 0; }); })
    .observe(rows[0].parentElement, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
})();



/* Star sparkles for every .bd-fx button (hero + nav "Book a demo", Prism module tabs) */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var COLORS = ['#FF7A3D', '#FF4F7B', '#D63BE0', '#FFB27A', '#B05CF0'];
  document.querySelectorAll('.bd-fx').forEach(function (btn) {
    if (btn.dataset.fxBound) return; btn.dataset.fxBound = '1';
    var box = btn.querySelector('.bd-sparks'), timer = null;
    if (!box) return;
    function spawn(x, y) {
      if (box.childElementCount > 20) return;
      var s = document.createElement('i'), size = 6 + Math.random() * 9;
      s.className = 'wm-spark v1';
      s.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + size + 'px;height:' + size + 'px;--c:' + COLORS[(Math.random() * COLORS.length) | 0] +
        ';--dx:' + ((Math.random() - .5) * 36) + 'px;--dy:' + (-30 - Math.random() * 50) + 'px';
      s.addEventListener('animationend', function () { s.remove(); });
      box.appendChild(s);
    }
    function burst() { var w = btn.offsetWidth, h = btn.offsetHeight; spawn(w * (.08 + Math.random() * .84), h * (.1 + Math.random() * .5)); }
    btn.addEventListener('pointerenter', function () { for (var i = 0; i < 3; i++) setTimeout(burst, i * 60); clearInterval(timer); timer = setInterval(burst, 130); });
    btn.addEventListener('pointerleave', function () { clearInterval(timer); timer = null; });
    btn.addEventListener('pointermove', function (e) {
      if (Math.random() > .3) return;
      var r = btn.getBoundingClientRect(); spawn(e.clientX - r.left + (Math.random() - .5) * 20, e.clientY - r.top - 6);
    });
  });
})();

/* Prism module tabs: the black pill glides to the selected tab */
(function () {
  var seg = document.querySelector('.segmented .seg-ind');
  if (!seg) return;
  var list = seg.parentElement, tabs = list.querySelectorAll('[role="tab"]');
  function place(instant) {
    var on = list.querySelector('[role="tab"][aria-selected="true"]');
    if (!on) return;
    if (instant) seg.style.transition = 'none';
    seg.style.width = on.offsetWidth + 'px';
    seg.style.height = on.offsetHeight + 'px';
    seg.style.bottom = 'auto';
    seg.style.top = '0';
    seg.style.transform = 'translate(' + on.offsetLeft + 'px,' + on.offsetTop + 'px)';
    if (instant) { void seg.offsetWidth; seg.style.transition = ''; }
  }
  place(true);
  new MutationObserver(function () { place(false); }).observe(list, { attributes: true, subtree: true, attributeFilter: ['aria-selected'] });
  window.addEventListener('resize', function () { place(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(true); });
})();

/* Prism tabs: stars keep floating up from the selected (gradient) tab; they follow it when another tab is chosen */
(function () {
  var list = document.querySelector('.segmented'), ind = list && list.querySelector('.seg-ind');
  if (!ind || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var COLORS = ['#FF7A3D', '#FF4F7B', '#D63BE0', '#FFB27A', '#B05CF0'], visible = false;
  function spawn() {
    if (!visible || document.hidden) return;
    var tab = list.querySelector('[role="tab"][aria-selected="true"]'), box = tab && tab.querySelector('.bd-sparks');
    if (!box || box.childElementCount > 14) return;
    var w = tab.offsetWidth, h = tab.offsetHeight, s = document.createElement('i'), size = 5 + Math.random() * 8;
    s.className = 'wm-spark v1';
    s.style.cssText = 'left:' + (w * (.1 + Math.random() * .8)) + 'px;top:' + (h * (.15 + Math.random() * .4)) + 'px;width:' + size + 'px;height:' + size +
      'px;--c:' + COLORS[(Math.random() * COLORS.length) | 0] + ';--dx:' + ((Math.random() - .5) * 30) + 'px;--dy:' + (-26 - Math.random() * 40) + 'px';
    s.addEventListener('animationend', function () { s.remove(); });
    box.appendChild(s);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(list); else visible = true;
  setInterval(spawn, 240);
})();

/* AI chapter: the first AI section grows from an inset card to full width as it scrolls in; the last one shrinks back into a card as it scrolls out */
(function () {
  var sec = document.querySelector('section.cio-flow'), exit = document.querySelector('section.agx');
  if (!sec || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight, top = sec.getBoundingClientRect().top;
    var p = (vh * 0.95 - top) / (vh * 1.2);     // grows over a longer scroll: starts as it enters, finishes only once its top has passed the top of the screen
    p = Math.max(0, Math.min(1, p));
    p = p * p * (3 - 2 * p);                     // ease in-out
    sec.style.setProperty('--ai-p', p.toFixed(3));
    if (exit) {
      var bot = exit.getBoundingClientRect().bottom;
      var q = (vh * 0.85 - bot) / (vh * 0.7);    // shrinks as its bottom travels up through the middle of the screen
      q = Math.max(0, Math.min(1, q));
      q = q * q * (3 - 2 * q);
      exit.style.setProperty('--ai-q', q.toFixed(3));
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();

