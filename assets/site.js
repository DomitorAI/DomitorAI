/* DomitorAI site - behaviour. Vanilla JS, no dependencies. Everything is progressive enhancement:
   the HTML is complete without it. Motion respects prefers-reduced-motion and runs only when visible. */
(() => {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const json = el => { try { return JSON.parse(el.getAttribute('data-json') || el.textContent); } catch { return null; } };
  const store = {
    get(k) { try { const v = JSON.parse(localStorage.getItem(k)); return v && v.exp > Date.now() ? v.val : null; } catch { return null; } },
    set(k, val, ttl) { try { localStorage.setItem(k, JSON.stringify({ val, exp: Date.now() + ttl })); } catch { /* storage unavailable */ } }
  };

  /** Runs fn(el) when el is visible; the returned controller is paused when it leaves the viewport. */
  function whenVisible(el, make) {
    let ctl = null;
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { if (!ctl) ctl = make(el); ctl.resume && ctl.resume(); }
      else if (ctl && ctl.pause) ctl.pause();
    }), { threshold: .25 });
    io.observe(el);
  }

  /** Loop helper: run(step) repeatedly while not paused; step is an async function receiving a `live` check. */
  function looper(run) {
    let paused = false, running = false, gen = 0;
    const live = g => () => !paused && g === gen;
    async function go() { if (running) return; running = true; const g = ++gen; while (live(g)()) { await run(live(g)); await sleep(1200); } running = false; }
    return { pause() { paused = true; gen++; running = false; }, resume() { if (!paused && running) return; paused = false; go(); } };
  }

  // ---------------------------------------------------------------- session replay (hero)
  const WHO = { agent: 'agent', tool: 'tool', guard: 'guard', ask: 'you?', ok: 'done', info: '·' };
  function replay(root) {
    const body = $('.term-body', root), lines = json($('script[type="application/json"]', root)) || [];
    const btnPause = $('[data-act=pause]', root), btnRe = $('[data-act=replay]', root);
    let paused = false, gen = 0, stick = true;
    // fixed-height window: new lines appear at the bottom and push the old ones up; a scrollbar appears when it is full.
    // It follows the newest line unless the visitor scrolled up to read; scrolling back to the bottom resumes following.
    const follow = () => { if (stick) body.scrollTop = body.scrollHeight; };
    body.addEventListener('scroll', () => { stick = body.scrollHeight - body.scrollTop - body.clientHeight < 28; }, { passive: true });
    const line = (l, txt = '') => { const d = h('div', 'ln ' + l.kind); d.innerHTML = `<span class="who">${WHO[l.kind] || ''}</span><span class="txt">${esc(txt)}</span>`; body.appendChild(d); follow(); return d; };
    if (RM || !lines.length) {
      lines.forEach(l => { line(l, l.text); if (l.kind === 'ask') { body.appendChild(h('div', 'ask-btns', '<button class="yes" type="button" disabled>Approve</button><button type="button" disabled>Deny</button>')); line({ kind: 'info' }, 'approved by you'); } });
      root.querySelector('.ctrl')?.remove(); return {};
    }
    async function waitWhilePaused(g) { while (paused && g === gen) await sleep(150); return g === gen; }
    async function play() {
      const g = ++gen; body.innerHTML = ''; body.scrollTop = 0; stick = true;
      for (const l of lines) {
        if (!(await waitWhilePaused(g))) return;
        const d = line(l), t = $('.txt', d); t.classList.add('cursor');
        for (let i = 1; i <= l.text.length; i += 2) { if (!(await waitWhilePaused(g))) return; t.textContent = l.text.slice(0, i); follow(); await sleep(l.kind === 'agent' ? 18 : 10); }
        t.textContent = l.text; t.classList.remove('cursor');
        if (l.kind === 'ask') {
          const bx = h('div', 'ask-btns', '<button class="yes armed" type="button">Approve</button><button type="button">Deny</button>');
          body.appendChild(bx); follow();
          const [yes, no] = $$('button', bx);
          const choice = await Promise.race([
            new Promise(r => yes.onclick = () => r('yes')), new Promise(r => no.onclick = () => r('no')), sleep(2600).then(() => 'auto')]);
          yes.disabled = no.disabled = true; yes.classList.remove('armed');
          if (choice === 'no') { line({ kind: 'info' }, 'denied - the agent stops here. Nothing was changed.'); break; }
          line({ kind: 'info' }, choice === 'yes' ? 'approved by you' : 'approved (demo)');
        }
        await sleep(l.kind === 'ask' ? 300 : 420);
      }
      await sleep(4200); if (g === gen && !paused) play();
    }
    btnPause && (btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? 'resume' : 'pause'; });
    btnRe && (btnRe.onclick = () => { paused = false; btnPause && (btnPause.textContent = 'pause'); play(); });
    play();
    return { pause() { paused = true; }, resume() { if (btnPause?.textContent !== 'resume') paused = false; } };
  }

  // ---------------------------------------------------------------- demos
  // one markup for the animation and for the final state, so both have exactly the same rows
  const examTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const examHtml = (d, i, left, answer) => `<div class="exam" data-n="${i % 4}"><div class="tis"></div><div class="pn"><div class="top"><b class="v">${esc(d.variant || 'V1')}</b><span class="no">Slide ${i + 1} / ${d.slides.length}</span><span class="tm">${examTime(left)}</span><span class="nx">Next</span></div><div class="lb">${esc(d.field || 'Diagnosis')}</div><div class="dx">${esc(answer)}</div></div></div>`;

  const DEMOS = {
    'approval-dialog'(el, d) {
      return looper(async live => {
        el.innerHTML = '';
        const files = h('div', 'files fade-in', (d.files || ['src/', 'tests/', 'README.md']).map(f => `<span>${esc(f)}</span>`).join('') + (d.hidden || []).map(f => `<span class="hidden">${esc(f)}</span>`).join(''));
        el.append(h('div', 'demo-row', '<span class="k">project</span>'), files); await sleep(900); if (!live()) return;
        const dlg = h('div', 'dlg fade-in', `Agent wants to run<span class="cmd">$ ${esc(d.command)}</span><span class="b yes">Approve</span><span class="b">Deny</span>`);
        el.append(dlg); await sleep(1600); if (!live()) return;
        $('.yes', dlg).classList.add('press'); await sleep(250);
        el.append(h('div', 'demo-row fade-in', `<span class="t-ok">✓ ${esc(d.result || 'done - logged in the audit log')}</span>`)); await sleep(2600);
      });
    },
    'guard-block'(el, d) {
      return looper(async live => {
        el.innerHTML = '';
        el.append(h('div', 'demo-row fade-in', `<span class="k">agent →</span><span class="t-info">${esc(d.call)}</span>`)); await sleep(1100); if (!live()) return;
        el.append(h('div', 'blockbox fade-in', `<span class="t-bad">✕ stopped before it ran</span><br>${esc(d.reason)}`)); await sleep(1300); if (!live()) return;
        el.append(h('div', 'hintbox fade-in', `<span class="t-ok">✓ what worked here</span><br>${esc(d.hint)}`)); await sleep(1100); if (!live()) return;
        if (d.saved) el.append(h('div', 'demo-row fade-in', `<span class="k">${esc(d.saved)}</span>`)); await sleep(2600);
      });
    },
    'ui-highlight'(el, d) {
      const extra = d.decoys || ['File', 'Edit', 'View', 'Help'];
      return looper(async live => {
        const all = [...new Set([...extra.slice(0, 2), ...d.steps, ...extra.slice(2)])];
        // same three rows as the final state (buttons, question, guide) so the reserved height has no empty gap
        el.innerHTML = `<div class="mockwin"><div class="bar">${all.map(b => `<span class="ub">${esc(b)}</span>`).join('')}</div><div class="q">user: <b>${esc(d.question)}</b></div><div class="q guide">guide: …</div></div>`;
        const btns = $$('.ub', el), guide = $('.guide', el); await sleep(900);
        for (let i = 0; i < d.steps.length; i++) {
          if (!live()) return;
          const b = btns.find(x => x.textContent === d.steps[i]); if (!b) continue;
          b.classList.add('on'); b.append(h('span', 'n', String(i + 1)));
          guide.innerHTML = `guide: ${d.steps.slice(0, i + 1).map((s, j) => `${j + 1}. <b>${esc(s)}</b>`).join(' → ')}`;
          await sleep(1300);
        }
        await sleep(1800);
      });
    },
    'timer'(el, d) {
      const total = d.seconds || 300, C = 2 * Math.PI * 46;
      el.innerHTML = `<div class="ring"><svg viewBox="0 0 110 110"><circle class="bgc" cx="55" cy="55" r="46"/><circle class="fgc" cx="55" cy="55" r="46" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg><div><div class="k">${esc(d.label)}</div><div class="big">--:--</div><div class="st k">PC idle</div></div></div>`;
      const fg = $('.fgc', el), big = $('.big', el), st = $('.st', el);
      return looper(async live => {
        for (let s = Math.min(total, 12); s >= 0; s--) {
          if (!live()) return;
          const left = s === 12 ? total : s; // jump to the end so the loop stays short
          big.textContent = `${String(Math.floor(left / 60)).padStart(1, '0')}:${String(left % 60).padStart(2, '0')}`;
          fg.style.strokeDashoffset = String(C * (1 - left / total));
          st.textContent = s === 12 ? 'PC idle · waiting' : s > 2 ? 'almost there' : 'PC idle';
          await sleep(s === 12 ? 1200 : 300);
        }
        st.innerHTML = `<span class="t-acc">${esc(d.action || 'mouse moved 1 px and back')}</span>`; big.textContent = 'reset';
        fg.style.strokeDashoffset = '0'; await sleep(2000);
      });
    },
    'flashcard'(el, d) {
      el.innerHTML = `<div class="fc"><div class="in"><div class="face front"></div><div class="face back"></div></div></div><button class="speak" type="button">▶ say it</button>`;
      const fc = $('.fc', el), fr = $('.front', el), bk = $('.back', el); let cur = d.cards[0];
      $('.speak', el).onclick = () => { try { const u = new SpeechSynthesisUtterance(fc.classList.contains('flip') ? cur.back : cur.front); u.lang = fc.classList.contains('flip') ? (cur.backLang || 'en') : (cur.frontLang || 'en'); speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* no speech */ } };
      let i = 0;
      return looper(async live => {
        cur = d.cards[i++ % d.cards.length];
        fc.classList.remove('flip'); fr.innerHTML = `${esc(cur.front)}<small>${esc(cur.frontLang || '')}</small>`; bk.innerHTML = `${esc(cur.back)}<small>${esc(cur.backLang || '')}</small>`;
        await sleep(1700); if (!live()) return; fc.classList.add('flip'); await sleep(2100);
      });
    },
    'slide-exam'(el, d) {
      const total = d.seconds || 120, n = d.slides.length;
      el.innerHTML = examHtml(d, 0, total, '');
      const ex = $('.exam', el), no = $('.no', el), tm = $('.tm', el), dx = $('.dx', el), nx = $('.nx', el);
      let i = 0;
      return looper(async live => {
        const k = i % n, a = d.slides[k].answer;
        ex.dataset.n = String(k % 4); no.textContent = `Slide ${k + 1} / ${n}`; dx.textContent = ''; tm.textContent = examTime(total);
        await sleep(900);
        for (let c = 1; c <= a.length; c++) {
          if (!live()) return;
          dx.textContent = a.slice(0, c); tm.textContent = examTime(total - Math.round(c / a.length * total * 0.6));
          await sleep(60);
        }
        await sleep(1300); if (!live()) return;
        nx.classList.add('press'); await sleep(320); nx.classList.remove('press'); i++;
      });
    },
    'terminal-replay'(el, d) {
      return looper(async live => {
        el.innerHTML = '';
        for (const l of d.lines) { if (!live()) return; el.append(h('div', 'ln fade-in ' + l.kind, `<span class="who">${WHO[l.kind] || ''}</span><span class="txt">${esc(l.text)}</span>`)); await sleep(700); }
        await sleep(2400);
      });
    },
    'screenshot'() { return {}; }
  };

  function staticDemo(el, type, d) {
    // reduced motion: final state, no loop
    const map = {
      'approval-dialog': () => `<div class="demo-row"><span class="k">project</span></div><div class="files">${(d.files || []).map(f => `<span>${esc(f)}</span>`).join('')}${(d.hidden || []).map(f => `<span class="hidden">${esc(f)}</span>`).join('')}</div><div class="dlg">Agent wants to run<span class="cmd">$ ${esc(d.command)}</span><span class="b yes">Approve</span><span class="b">Deny</span></div><div class="demo-row"><span class="t-ok">✓ ${esc(d.result || 'done - logged in the audit log')}</span></div>`,
      'guard-block': () => `<div class="demo-row"><span class="k">agent →</span><span class="t-info">${esc(d.call)}</span></div><div class="blockbox"><span class="t-bad">✕ stopped before it ran</span><br>${esc(d.reason)}</div><div class="hintbox"><span class="t-ok">✓ what worked here</span><br>${esc(d.hint)}</div>${d.saved ? `<div class="demo-row"><span class="k">${esc(d.saved)}</span></div>` : ''}`,
      'ui-highlight': () => {
        const extra = d.decoys || ['File', 'Edit', 'View', 'Help'];
        const all = [...new Set([...extra.slice(0, 2), ...d.steps, ...extra.slice(2)])];
        return `<div class="mockwin"><div class="bar">${all.map(b => { const i = d.steps.indexOf(b); return `<span class="ub${i >= 0 ? ' on' : ''}">${esc(b)}${i >= 0 ? `<span class="n">${i + 1}</span>` : ''}</span>`; }).join('')}</div><div class="q">user: <b>${esc(d.question)}</b></div><div class="q">guide: ${d.steps.map((s, i) => `${i + 1}. <b>${esc(s)}</b>`).join(' → ')}</div></div>`;
      },
      'timer': () => { const C = 2 * Math.PI * 46; return `<div class="ring"><svg viewBox="0 0 110 110"><circle class="bgc" cx="55" cy="55" r="46"/><circle class="fgc" cx="55" cy="55" r="46" stroke-dasharray="${C}" stroke-dashoffset="${C * 0.97}"/></svg><div><div class="k">${esc(d.label)}</div><div class="big">0:01</div><div class="st"><span class="t-acc">${esc(d.action || 'mouse moved 1 px and back')}</span> · timer reset</div></div></div>`; },
      'flashcard': () => { const c = d.cards[0]; return `<div class="fc flip"><div class="in"><div class="face front">${esc(c.front)}<small>${esc(c.frontLang || '')}</small></div><div class="face back">${esc(c.back)}<small>${esc(c.backLang || '')}</small></div></div></div><button class="speak" type="button" disabled>▶ say it</button>`; },
      'slide-exam': () => examHtml(d, 0, Math.round((d.seconds || 120) * 0.4), d.slides[0].answer),
      'terminal-replay': () => d.lines.map(l => `<div class="ln ${l.kind}"><span class="who">${WHO[l.kind] || ''}</span><span class="txt">${esc(l.text)}</span></div>`).join('')
    };
    if (map[type]) el.innerHTML = map[type]();
  }

  $$('.demo[data-demo]').forEach(el => {
    const type = el.dataset.demo, d = json($('script[type="application/json"]', el)) || {};
    const cap = $('.cap', el);
    const host = h('div', 'demo-host'); el.prepend(host);
    if (!DEMOS[type] || type === 'screenshot') return;
    if (RM) { staticDemo(host, type, d); return; }
    // Reserve the height of the final state BEFORE animating, so the text under the demo never moves while it plays.
    // The probe must have exactly the host's width (not the demo box's, which includes its padding), or long lines
    // wrap less in the probe than in the demo and the reserved height comes out too small.
    const reserve = () => {
      const probe = h('div', 'demo-host');
      probe.style.cssText = `position:absolute;visibility:hidden;top:0;left:${host.offsetLeft}px;width:${host.clientWidth}px`;
      el.appendChild(probe); staticDemo(probe, type, d);
      const need = Math.ceil(probe.getBoundingClientRect().height) + 6;
      probe.remove();
      host.style.minHeight = need + 'px';
    };
    reserve();
    let lastW = el.clientWidth;
    new ResizeObserver(() => { if (Math.abs(el.clientWidth - lastW) > 8) { lastW = el.clientWidth; reserve(); } }).observe(el);
    // Self-check: if the animation ever needs more than the reserved height, the card would jump.
    // Marked on <html data-demo-overflow="..."> - tools/preview.mjs fails on it.
    new ResizeObserver(() => {
      if (host.offsetHeight > (parseFloat(host.style.minHeight) || 0) + 1) {
        const id = el.closest('[id]')?.id || type, root = document.documentElement, have = (root.dataset.demoOverflow || '').split(' ').filter(Boolean);
        if (!have.includes(id)) root.dataset.demoOverflow = [...have, id].join(' ');
      }
    }).observe(host);
    whenVisible(el, () => DEMOS[type](host, d));
    cap && el.append(cap);
  });

  const term = $('.term[data-replay]');
  if (term) whenVisible(term, replay);

  // ---------------------------------------------------------------- live stats
  async function getJson(url, key, ttl = 6 * 3600e3) {
    const c = store.get(key); if (c) return c;
    const r = await fetch(url, { headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error(r.status);
    const j = await r.json(); store.set(key, j, ttl); return j;
  }
  const ago = iso => { const d = Math.round((Date.now() - new Date(iso)) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 60 ? `${d} days ago` : new Date(iso).toISOString().slice(0, 10); };
  const fmt = n => n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n);
  $$('[data-stats]').forEach(async el => {
    const s = json(el) || {}; const out = [];
    const add = html => { out.push(html); el.innerHTML = out.join(''); };
    if (s.githubRepo) getJson(`https://api.github.com/repos/${s.githubRepo}/releases/latest`, 'gh:' + s.githubRepo)
      .then(j => j.tag_name && add(`<span>release <b>${esc(j.tag_name)}</b> · ${ago(j.published_at)}</span>`)).catch(() => {});
    if (s.npm) getJson(`https://api.npmjs.org/downloads/point/last-month/${s.npm}`, 'npm:' + s.npm)
      .then(j => j.downloads > 50 && add(`<span>npm <b>${fmt(j.downloads)}</b>/month</span>`)).catch(() => {});
  });

  // ---------------------------------------------------------------- map <-> cards
  $$('.map a.node[data-slug]').forEach(n => {
    const card = document.getElementById('p-' + n.dataset.slug);
    if (!card) return;
    n.addEventListener('mouseenter', () => card.classList.add('hl'));
    n.addEventListener('mouseleave', () => card.classList.remove('hl'));
  });
  $$('.card[id^="p-"]').forEach(c => {
    const n = $(`.map a.node[data-slug="${c.id.slice(2)}"]`); if (!n) return;
    c.addEventListener('mouseenter', () => n.classList.add('hl'));
    c.addEventListener('mouseleave', () => n.classList.remove('hl'));
  });

  // ---------------------------------------------------------------- copy buttons
  $$('button.copy[data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'copied'; setTimeout(() => b.textContent = 'copy', 1500); } catch { b.textContent = 'select it'; }
  }));

  // ---------------------------------------------------------------- command palette (Ctrl+K)
  const dlg = $('dialog.cmdk');
  if (dlg) {
    const input = $('input', dlg), items = $$('li', dlg); let sel = 0;
    const visible = () => items.filter(li => !li.hidden);
    const mark = () => { const v = visible(); items.forEach(li => li.classList.remove('sel')); if (v[sel]) { v[sel].classList.add('sel'); v[sel].scrollIntoView({ block: 'nearest' }); } };
    const open = () => { input.value = ''; items.forEach(li => li.hidden = false); sel = 0; mark(); dlg.showModal(); input.focus(); };
    input.addEventListener('input', () => { const q = input.value.toLowerCase().trim(); items.forEach(li => li.hidden = q && !li.textContent.toLowerCase().includes(q)); sel = 0; mark(); });
    input.addEventListener('keydown', e => {
      const v = visible();
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, v.length - 1); mark(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); mark(); e.preventDefault(); }
      if (e.key === 'Enter' && v[sel]) { $('a', v[sel]).click(); dlg.close(); }
    });
    document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.open ? dlg.close() : open(); } });
    $$('[data-cmdk]').forEach(b => b.addEventListener('click', open));
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  }

  // ---------------------------------------------------------------- hero node grid (the one sci-fi touch)
  const cv = $('.hero canvas');
  if (cv && !RM) {
    const ctx = cv.getContext('2d'); let W, H, pts = [], mouse = { x: -1e3, y: -1e3 }, raf = 0, on = true;
    const col = getComputedStyle(document.documentElement).getPropertyValue('--line2').trim() || '#2d3a4a';
    const acc = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffb547';
    function size() { const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(70, W * H / 16000)); pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .18, vy: (Math.random() - .5) * .18 })); }
    function frame() {
      ctx.clearRect(0, 0, W, H);
      for (const p of pts) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; }
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 130) continue;
        const near = Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y) < 140;
        ctx.strokeStyle = near ? acc : col; ctx.globalAlpha = (1 - d / 130) * (near ? .9 : .5); ctx.lineWidth = near ? 1.2 : .8;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.fillStyle = col; for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, 7); ctx.fill(); }
      if (on) raf = requestAnimationFrame(frame);
    }
    size(); addEventListener('resize', size);
    cv.parentElement.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; });
    cv.parentElement.addEventListener('pointerleave', () => mouse = { x: -1e3, y: -1e3 });
    new IntersectionObserver(([e]) => { on = e.isIntersecting; cancelAnimationFrame(raf); if (on) frame(); }).observe(cv);
    document.addEventListener('visibilitychange', () => { on = !document.hidden; cancelAnimationFrame(raf); if (on) frame(); });
  }
})();
