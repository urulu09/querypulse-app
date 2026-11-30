// Fake shell engine. Nothing is executed: every command is matched against the
// scenario's script. Pure logic (no DOM) so it can be tested in Node.

const MSG = {
  es: {
    help:
      'Comandos del simulador:\n  hint    pista para el paso actual\n  clear   limpiar pantalla\n  reset   reiniciar el escenario\n  ls, cd, cat, pwd, whoami, echo, history\n\nEl resto (df, ps, kill, systemctl, docker…) son comandos Linux reales\nque el escenario simula. Escribe lo que escribirías en un servidor de verdad.',
    notNeeded: (c) => `(simulado) «${c}» existe, pero no ayuda en este escenario. Escribe hint.`,
    noFile: (f) => `cat: ${f}: No such file or directory`,
    noDir: (d) => `cd: ${d}: No such file or directory`,
    hint: 'Pista: ',
    done: 'Escenario completado. Escribe reset para repetirlo.',
  },
  en: {
    help:
      'Simulator commands:\n  hint    hint for the current step\n  clear   clear the screen\n  reset   restart the scenario\n  ls, cd, cat, pwd, whoami, echo, history\n\nEverything else (df, ps, kill, systemctl, docker…) is a real Linux command\nthat the scenario simulates. Type what you would type on a real server.',
    notNeeded: (c) => `(simulated) "${c}" exists, but it does not help in this scenario. Type hint.`,
    noFile: (f) => `cat: ${f}: No such file or directory`,
    noDir: (d) => `cd: ${d}: No such file or directory`,
    hint: 'Hint: ',
    done: 'Scenario completed. Type reset to play again.',
  },
};

// Real commands we recognise but that no scenario step needs.
const KNOWN = new Set(
  'apt awk cp curl df docker du env git printenv find free grep head htop journalctl kill killall less lsof mkdir mv nano netstat nginx ping pkill ps rm sed service ss sudo systemctl tail top touch truncate uptime vi vim wc chmod chown ls cat'.split(' '),
);

function resolvePath(cwd, p) {
  if (!p || p === '~') return '/root';
  let parts = (p.startsWith('/') ? p : `${cwd}/${p}`).split('/');
  const out = [];
  for (const s of parts) {
    if (!s || s === '.') continue;
    if (s === '..') out.pop();
    else out.push(s);
  }
  return '/' + out.join('/');
}

export function createSession(scenario) {
  const s = {
    step: 0,
    done: false,
    cwd: scenario.cwd || '/root',
    history: [],
  };

  const ctx = (lang, cmd) => ({ step: s.step, lang, cmd, done: s.done });
  const val = (v, lang, cmd) => (typeof v === 'function' ? v(ctx(lang, cmd)) : v);
  const files = (lang) => {
    const out = {};
    for (const [k, v] of Object.entries(scenario.files || {})) out[k] = val(v, lang, '');
    return out;
  };
  const tr = (o, lang) => (o && typeof o === 'object' ? o[lang] ?? o.en : o);

  s.prompt = () => `${scenario.user || 'root'}@${scenario.host}:${s.cwd.replace(/^\/root/, '~')}#`;

  s.goal = (lang) => (s.done ? null : tr(scenario.steps[s.step].goal, lang));

  /** Run one command. Returns { out, clear?, advanced?, completed? }. */
  s.run = (raw, lang = 'es') => {
    const cmd = raw.trim().replace(/\s+/g, ' ');
    const m = MSG[lang] || MSG.en;
    if (!cmd) return { out: '' };
    s.history.push(cmd);

    // 1. Current step?
    if (!s.done) {
      const st = scenario.steps[s.step];
      if (st.accept.some((re) => re.test(cmd))) {
        const out = val(st.out, lang, cmd);
        s.step++;
        if (s.step >= scenario.steps.length) s.done = true;
        return { out: tr(out, lang), advanced: true, completed: s.done };
      }
    }
    // 2. Re-running an earlier step's command shows its (state-aware) output.
    for (let i = Math.min(s.step, scenario.steps.length) - 1; i >= 0; i--) {
      const st = scenario.steps[i];
      if (st.accept.some((re) => re.test(cmd))) return { out: tr(val(st.out, lang, cmd), lang) };
    }
    // 3. Scenario-specific responses.
    for (const c of scenario.commands || []) {
      if (c.re.test(cmd)) return { out: tr(val(c.out, lang, cmd), lang) };
    }
    // 4. Built-ins.
    const [name, ...args] = cmd.split(' ');
    const fs = files(lang);
    const paths = Object.keys(fs);
    const isDir = (d) => d === '/' || paths.some((p) => p.startsWith(d + '/'));
    switch (name) {
      case 'help':
        return { out: m.help };
      case 'clear':
        return { out: '', clear: true };
      case 'reset': {
        s.step = 0;
        s.done = false;
        s.cwd = scenario.cwd || '/root';
        return { out: '', clear: true, reset: true };
      }
      case 'hint':
        return { out: s.done ? m.done : m.hint + tr(scenario.steps[s.step].hint, lang) };
      case 'pwd':
        return { out: s.cwd };
      case 'whoami':
        return { out: scenario.user || 'root' };
      case 'hostname':
        return { out: scenario.host };
      case 'echo':
        return { out: args.join(' ').replace(/^["']|["']$/g, '') };
      case 'history':
        return { out: s.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n') };
      case 'cd': {
        const d = resolvePath(s.cwd, args[0]);
        if (!isDir(d)) return { out: m.noDir(args[0]) };
        s.cwd = d;
        return { out: '' };
      }
      case 'ls': {
        const target = args.filter((a) => !a.startsWith('-'))[0];
        const d = resolvePath(s.cwd, target || '.');
        if (fs[d] !== undefined) return { out: target };
        const kids = new Set();
        for (const p of paths) {
          if (p.startsWith(d === '/' ? '/' : d + '/')) kids.add(p.slice(d === '/' ? 1 : d.length + 1).split('/')[0]);
        }
        if (!kids.size && !isDir(d)) return { out: `ls: cannot access '${target}': No such file or directory` };
        return { out: [...kids].sort().join('  ') };
      }
      case 'cat': {
        if (!args.length) return { out: '' };
        return { out: args.map((a) => fs[resolvePath(s.cwd, a)] ?? m.noFile(a)).join('\n') };
      }
    }
    const bare = name === 'sudo' ? args[0] : name;
    if (KNOWN.has(bare)) return { out: m.notNeeded(cmd) };
    return { out: `bash: ${name}: command not found` };
  };

  return s;
}
