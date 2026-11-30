import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { CHALLENGES } from './data/challenges.js';
import { SCENARIOS } from './data/scenarios.js';
import { checkChallenge, runQuery, describeSchema } from './check.js';
import { createSession } from './terminal.js';
import { STRINGS } from './i18n.js';

// ---------- storage (localStorage can throw in private mode / in-app browsers) ----------
const KEY = 'qp:v1';
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && typeof v === 'object') return { sql: {}, term: {}, drafts: {}, lang: 'es', ...v };
  } catch {}
  return { sql: {}, term: {}, drafts: {}, lang: 'es' };
}
const state = load();
// ?lang=en / ?lang=es in the link (e.g. from the English Instagram) picks the language.
try {
  const qLang = new URLSearchParams(location.search).get('lang');
  if (qLang === 'en' || qLang === 'es') state.lang = qLang;
} catch {}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

const t = () => STRINGS[state.lang];
const L = (o) => o[state.lang] ?? o.en;
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (sel, root = document) => root.querySelector(sel);

// ---------- sql.js ----------
let SQL = null;
const sqlReady = initSqlJs({ locateFile: () => wasmUrl }).then((s) => (SQL = s));

// ---------- follow CTA ----------
// Shown after a first-time solve / completed scenario, until the viewer taps it once.
const igHandle = () => (state.lang === 'es' ? 'querypulse.es' : 'querypulse');
function followCard() {
  if (state.followed) return '';
  const h = igHandle();
  return `<div class="follow-cta">
    <b>${t().followTitle}</b>
    <p>${t().followBody}</p>
    <a class="ig-btn" data-follow href="https://www.instagram.com/${h}/" target="_blank" rel="noopener">${t().followBtn(h)}</a>
  </div>`;
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-follow], footer .ig')) {
    state.followed = Date.now();
    save();
  }
});

// ---------- layout ----------
const app = document.getElementById('app');

function shell(tab, body) {
  const done = Object.keys(state.sql).length + Object.keys(state.term).length;
  const total = CHALLENGES.length + SCENARIOS.length;
  const ig = igHandle();
  app.innerHTML = `
    <header class="top">
      <a class="brand" href="#/${tab}" aria-label="Query Pulse">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 17h6l3-8 5 15 3-7h9"/></svg>
        <span>Query<b>Pulse</b></span>
      </a>
      <div class="lang" role="group" aria-label="Language">
        <button data-lang="es" class="${state.lang === 'es' ? 'on' : ''}">ES</button>
        <button data-lang="en" class="${state.lang === 'en' ? 'on' : ''}">EN</button>
      </div>
    </header>
    <nav class="tabs">
      <a href="#/sql" class="${tab === 'sql' ? 'on' : ''}">${t().tabSql} <small>${Object.keys(state.sql).length}/${CHALLENGES.length}</small></a>
      <a href="#/term" class="${tab === 'term' ? 'on' : ''}">${t().tabTerm} <small>${Object.keys(state.term).length}/${SCENARIOS.length}</small></a>
    </nav>
    <div class="bar" title="${t().progress}"><i style="width:${(100 * done) / total}%"></i></div>
    <main>${body}</main>
    <footer>
      <a class="ig" href="https://www.instagram.com/${ig}/" target="_blank" rel="noopener">${t().follow} · <b>@${ig}</b></a>
      <p>${t().savedLocal} <button class="link" id="resetAll">${t().resetAll}</button></p>
    </footer>`;
  app.querySelectorAll('[data-lang]').forEach((b) =>
    b.addEventListener('click', () => {
      state.lang = b.dataset.lang;
      document.documentElement.lang = state.lang;
      save();
      route();
    }),
  );
  $('#resetAll').addEventListener('click', () => {
    if (!confirm(t().resetConfirm)) return;
    state.sql = {};
    state.term = {};
    state.drafts = {};
    save();
    route();
  });
}

// ---------- SQL ----------
function sqlList() {
  let html = `<p class="lead">${t().tagline}</p>`;
  for (const lvl of [1, 2, 3]) {
    const items = CHALLENGES.map((c, i) => ({ c, i })).filter(({ c }) => c.level === lvl);
    html += `<h2 class="lvl">${t().levels[lvl]}</h2><ol class="cards">`;
    for (const { c, i } of items) {
      const ok = state.sql[c.id];
      html += `<li><a href="#/sql/${c.id}" class="card ${ok ? 'ok' : ''}">
        <span class="num">${ok ? '✓' : i + 1}</span>
        <span class="ct"><b>${esc(L(c.title))}</b><small>${esc(c.schema)}</small></span>
        <span class="chev">›</span></a></li>`;
    }
    html += '</ol>';
  }
  shell('sql', html);
}

function table(res, max = 50) {
  if (!res || !res.columns.length) return '';
  const rows = res.values.slice(0, max);
  return `<div class="tbl"><table><thead><tr>${res.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${rows
      .map((r) => `<tr>${r.map((v) => `<td class="${v === null ? 'null' : ''}">${v === null ? 'NULL' : esc(v)}</td>`).join('')}</tr>`)
      .join('')}</tbody></table></div>
    <p class="meta">${t().rowsShown(res.values.length)}</p>`;
}

async function sqlDetail(id) {
  const idx = CHALLENGES.findIndex((c) => c.id === id);
  if (idx < 0) return (location.hash = '#/sql');
  const c = CHALLENGES[idx];
  const prev = CHALLENGES[idx - 1];
  const next = CHALLENGES[idx + 1];
  const code = state.drafts[c.id] ?? c.starter;

  shell(
    'sql',
    `<a class="back" href="#/sql">${t().back}</a>
    <div class="head"><span class="pill">${idx + 1}/${CHALLENGES.length} · ${t().levels[c.level]}</span>
      ${state.sql[c.id] ? `<span class="pill ok">✓ ${t().solved}</span>` : ''}</div>
    <h1>${esc(L(c.title))}</h1>
    <section class="task"><h3>${t().task}</h3><p>${esc(L(c.task))}</p></section>
    <details class="schema"><summary>${t().schema} · <code>${c.schema}</code></summary><div id="schema">${t().loading}</div></details>
    <div class="editor">
      <textarea id="code" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" rows="7" aria-label="SQL">${esc(code)}</textarea>
    </div>
    <div class="actions">
      <button class="primary" id="run">${t().run}</button>
      <button id="hint">${t().hint}</button>
      <button id="sol">${t().solution}</button>
      <button id="reset">${t().resetCode}</button>
    </div>
    <p class="meta kb">${t().ctrlEnter}</p>
    <div id="out" aria-live="polite"></div>
    <div class="pager">
      ${prev ? `<a href="#/sql/${prev.id}">${t().prev}</a>` : '<span></span>'}
      ${next ? `<a href="#/sql/${next.id}" class="nextbtn">${t().next}</a>` : ''}
    </div>`,
  );

  const ta = $('#code');
  const out = $('#out');
  const autosize = () => {
    ta.style.height = 'auto';
    ta.style.height = Math.max(150, ta.scrollHeight + 2) + 'px';
  };
  autosize();
  ta.addEventListener('input', () => {
    state.drafts[c.id] = ta.value;
    save();
    autosize();
  });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      runIt();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
    }
  });

  const runIt = async () => {
    await sqlReady;
    try {
      const { actual, expected, verdict } = checkChallenge(SQL, c, ta.value);
      if (verdict.ok) {
        const first = !state.sql[c.id];
        state.sql[c.id] = Date.now();
        save();
        out.innerHTML = `<div class="verdict good">✓ ${t().correct}</div>${table(actual)}
          ${next ? `<a class="primary block" href="#/sql/${next.id}">${t().next}</a>` : ''}
          ${first ? followCard() : ''}`;
        if (first) shellCounters();
      } else {
        const r = t().reasons[verdict.reason];
        const msg = typeof r === 'function' ? r(verdict.params) : r;
        out.innerHTML = `<div class="verdict bad">✗ ${esc(msg)}</div>
          ${actual.columns.length ? `<h4>${t().yourResult}</h4>${table(actual)}` : ''}
          <details class="exp"><summary>${t().expected}</summary>${table(expected)}</details>`;
      }
    } catch (e) {
      out.innerHTML = `<div class="verdict bad"><b>${t().sqlError}:</b> ${esc(e.message)}</div>`;
    }
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  $('#run').addEventListener('click', runIt);
  $('#hint').addEventListener('click', () => {
    out.innerHTML = `<div class="verdict info">💡 <code>${esc(L(c.hint))}</code></div>`;
  });
  $('#sol').addEventListener('click', () => {
    ta.value = formatSql(c.solution);
    state.drafts[c.id] = ta.value;
    save();
    autosize();
  });
  $('#reset').addEventListener('click', () => {
    ta.value = c.starter;
    delete state.drafts[c.id];
    save();
    autosize();
    out.innerHTML = '';
  });

  await sqlReady;
  const tables = describeSchema(SQL, c.schema);
  $('#schema').innerHTML = tables
    .map(
      (tb) => `<details class="tb"><summary><b>${tb.name}</b> <span>${tb.cols.map((col) => esc(col.name)).join(', ')}</span></summary>
        ${table(tb.sample)}</details>`,
    )
    .join('');
}

function formatSql(sql) {
  return sql
    .replace(/\s+(FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|JOIN|LEFT JOIN)\b/g, '\n$1')
    .replace(/\nLEFT\nJOIN/g, '\nLEFT JOIN');
}

// ---------- Terminal ----------
function termList() {
  let html = `<p class="lead">${t().termIntro}</p><ol class="cards">`;
  SCENARIOS.forEach((s, i) => {
    const ok = state.term[s.id];
    html += `<li><a href="#/term/${s.id}" class="card ${ok ? 'ok' : ''}">
      <span class="num">${ok ? '✓' : i + 1}</span>
      <span class="ct"><b>${esc(L(s.title))}</b><small>${esc(L(s.intro))}</small></span>
      <span class="chev">›</span></a></li>`;
  });
  shell('term', html + '</ol>');
}

const sessions = {};
const transcripts = {};

function termDetail(id) {
  const sc = SCENARIOS.find((s) => s.id === id);
  if (!sc) return (location.hash = '#/term');
  const sess = (sessions[id] ??= createSession(sc));
  const lines = (transcripts[id] ??= []);
  let histPos = sess.history.length;

  shell(
    'term',
    `<a class="back" href="#/term">${t().back}</a>
    <h1>${esc(L(sc.title))}</h1>
    <p class="lead">${esc(L(sc.intro))}</p>
    <ol class="steps" id="steps"></ol>
    <div class="term" id="term">
      <pre id="screen"></pre>
      <form id="form" class="line"><label for="cmd" id="prompt"></label>
        <input id="cmd" enterkeyhint="send" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${t().termPlaceholder}" /></form>
    </div>
    <div class="keys" aria-label="${t().shortcutsLabel}">
      ${['-', '/', '|', '.', '~', '*', ';', '↑'].map((k) => `<button type="button" data-k="${k}">${k}</button>`).join('')}
      <button type="button" data-k="hint" class="wide">hint</button>
    </div>
    <div id="cta"></div>`,
  );

  const screen = $('#screen');
  const input = $('#cmd');
  const draw = () => {
    screen.innerHTML = lines.map((l) => `<span class="${l.cls || ''}">${esc(l.text)}</span>`).join('\n');
    $('#prompt').textContent = sess.prompt();
    $('#steps').innerHTML = sc.steps
      .map((st, i) => `<li class="${i < sess.step ? 'done' : i === sess.step ? 'cur' : ''}">${esc(L(st.goal))}</li>`)
      .join('');
    const term = $('#term');
    term.scrollTop = term.scrollHeight;
  };
  if (!lines.length) lines.push({ text: t().termWelcome, cls: 'dim' });
  draw();

  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cmd = input.value;
    input.value = '';
    lines.push({ text: `${sess.prompt()} ${cmd}`, cls: 'cmd' });
    const r = sess.run(cmd, state.lang);
    if (r.clear) lines.length = 0;
    if (r.out) lines.push({ text: r.out });
    if (r.completed) {
      lines.push({ text: t().termDone, cls: 'good' });
      if (!state.term[id]) $('#cta').innerHTML = followCard();
      state.term[id] = Date.now();
      save();
      shellCounters();
    }
    histPos = sess.history.length;
    draw();
    input.focus();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      histPos = Math.max(0, Math.min(sess.history.length, histPos + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = sess.history[histPos] ?? '';
    }
  });
  document.querySelectorAll('.keys button').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.k;
      if (k === 'hint') {
        input.value = 'hint';
        $('#form').requestSubmit();
        return;
      }
      if (k === '↑') {
        histPos = Math.max(0, histPos - 1);
        input.value = sess.history[histPos] ?? '';
      } else {
        input.setRangeText(k, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, 'end');
      }
      input.focus();
    }),
  );
  $('#term').addEventListener('click', () => input.focus());
}

function shellCounters() {
  const smalls = document.querySelectorAll('.tabs small');
  smalls[0].textContent = `${Object.keys(state.sql).length}/${CHALLENGES.length}`;
  smalls[1].textContent = `${Object.keys(state.term).length}/${SCENARIOS.length}`;
  const done = Object.keys(state.sql).length + Object.keys(state.term).length;
  $('.bar i').style.width = `${(100 * done) / (CHALLENGES.length + SCENARIOS.length)}%`;
}

// ---------- router ----------
function route() {
  const [, tab = 'sql', id] = location.hash.split('/');
  document.documentElement.lang = state.lang;
  if (tab === 'term') id ? termDetail(id) : termList();
  else id ? sqlDetail(id) : sqlList();
  if (!id) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => {
  route();
  window.scrollTo(0, 0);
});
route();

// expose for debugging / manual checks
window.__qp = { CHALLENGES, SCENARIOS, runQuery: (s, q) => sqlReady.then(() => runQuery(SQL, s, q)) };
