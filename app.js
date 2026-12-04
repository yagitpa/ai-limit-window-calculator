(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const defaults = { start: '09:00', duration: 120, window: 300 };
  const key = 'ai-window-calculator-v1';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  let state = { ...defaults }, theme = 'system', toastTimer;
  const validTime = s => typeof s === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);
  const validStep = n => Number.isInteger(n) && n >= 30 && n <= 1440 && n % 15 === 0;
  function readStored() { try { const value = JSON.parse(localStorage.getItem(key) || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch { return {}; } }
  function applyValues(source) {
    if (validTime(source.start)) state.start = source.start;
    const w = Number(source.window), d = Number(source.duration);
    if (validStep(w)) state.window = w;
    if (validStep(d) && d <= 300 && d <= state.window) state.duration = d;
    state.duration = Math.min(state.duration, state.window, 300);
  }
  const stored = readStored(); applyValues(stored);
  if (['light', 'dark', 'system'].includes(stored.theme)) theme = stored.theme;
  const query = new URLSearchParams(location.search);
  // A share URL is self-contained; malformed values never enter state.
  if (query.has('start') || query.has('duration') || query.has('window')) {
    const candidate = { start: query.get('start'), duration: Number(query.get('duration')), window: Number(query.get('window')) };
    if (validTime(candidate.start) && validStep(candidate.window) && validStep(candidate.duration) && candidate.duration <= Math.min(300, candidate.window)) state = candidate;
  }
  function save() { try { localStorage.setItem(key, JSON.stringify({ ...state, theme })); } catch {} }
  function setTheme() {
    const effective = theme === 'system' ? (systemTheme.matches ? 'dark' : 'light') : theme;
    document.documentElement.dataset.theme = effective;
    $('theme').setAttribute('aria-label', effective === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
    $('theme').title = effective === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
    $('theme').textContent = effective === 'dark' ? '☀' : '☾';
  }
  function plural(n, forms) { let a = n % 100, b = n % 10; return forms[a >= 11 && a <= 14 ? 2 : b === 1 ? 0 : b >= 2 && b <= 4 ? 1 : 2]; }
  function duration(n) { const h = Math.floor(n / 60), m = n % 60; return [h ? `${h} ${plural(h, ['час', 'часа', 'часов'])}` : '', m || !h ? `${m} ${plural(m, ['минута', 'минуты', 'минут'])}` : ''].filter(Boolean).join(' '); }
  function time(n) { const day = Math.floor(n / 1440), mins = ((n % 1440) + 1440) % 1440; return { clock: `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`, day }; }
  function dayText(day) { return day === 0 ? 'в день начала работы' : day === -1 ? 'в предыдущий день' : day === 1 ? 'на следующий день' : day < 0 ? `за ${Math.abs(day)} дн. до начала работы` : `через ${day} дн. после начала работы`; }
  function compact(t) { return t.clock + (t.day === -1 ? ' · предыдущий день' : t.day === 1 ? ' · следующий день' : t.day ? ` · ${dayText(t.day)}` : ''); }
  function calculate() {
    const [h, m] = state.start.split(':').map(Number), start = h * 60 + m;
    return { first: time(start - state.window + state.duration), start: time(start), exhaust: time(start + state.duration), normalReset: time(start + state.window), saved: state.window - state.duration };
  }
  function render() {
    const r = calculate();
    $('start').value = state.start; $('window').value = state.window; $('duration').max = Math.min(300, state.window); $('duration').value = state.duration;
    $('duration-label').textContent = duration(state.duration); $('duration-max').textContent = duration(Math.min(300, state.window)); $('window-label').textContent = duration(state.window);
    $('first').textContent = r.first.clock; $('first-day').textContent = dayText(r.first.day); $('lead').textContent = duration(r.saved);
    $('exhaust').textContent = $('reset-time').textContent = r.exhaust.clock; $('exhaust-day').textContent = $('reset-day').textContent = dayText(r.exhaust.day); $('saved').textContent = duration(r.saved);
    $('n-start').textContent = compact(r.start); $('n-end').textContent = compact(r.exhaust); $('n-reset').textContent = compact(r.normalReset);
    $('e-first').textContent = compact(r.first); $('e-start').textContent = compact(r.start); $('e-end').textContent = compact(r.exhaust);
    $('normal-summary').textContent = `Ожидание: ${duration(r.saved)}`; $('early-summary').textContent = 'Расчётное ожидание: 0 минут';
    $('normal-work').style.width = `${state.duration / state.window * 100}%`; $('normal-wait').style.width = `${r.saved / state.window * 100}%`;
    $('early-before').style.width = `${r.saved / state.window * 100}%`; $('early-work').style.width = `${state.duration / state.window * 100}%`;
    save();
  }
  function notify(message) { const t = $('toast'); t.textContent = message; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3000); }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      try { const el = document.createElement('textarea'); el.value = text; el.style.position = 'fixed'; el.style.opacity = '0'; document.body.appendChild(el); el.select(); const ok = document.execCommand('copy'); el.remove(); return ok; } catch { return false; }
    }
  }
  function shareUrl() { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('start', state.start); u.searchParams.set('duration', state.duration); u.searchParams.set('window', state.window); return u.href; }
  $('start').addEventListener('input', e => { if (validTime(e.target.value)) { state.start = e.target.value; render(); } });
  $('start').addEventListener('change', e => { if (!validTime(e.target.value)) e.target.value = state.start; });
  $('duration').addEventListener('input', e => { state.duration = Number(e.target.value); render(); });
  $('window').addEventListener('input', e => { state.window = Number(e.target.value); state.duration = Math.min(state.duration, state.window, 300); render(); });
  $('reset').addEventListener('click', () => { state = { ...defaults }; theme = 'system'; history.replaceState(null, '', location.pathname); setTheme(); render(); notify('Настройки сброшены'); });
  $('theme').addEventListener('click', () => { theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; setTheme(); save(); });
  systemTheme.addEventListener?.('change', () => { if (theme === 'system') setTheme(); });
  $('copy').addEventListener('click', async () => { const r = calculate(); const text = `Калькулятор окна ИИ\nНачало работы: ${compact(r.start)}\nПервый запрос: ${compact(r.first)}\nЛимит закончится: ${compact(r.exhaust)}\nОжидаемый сброс: ${compact(r.exhaust)}\nВремя до работы: ${duration(r.saved)}\nПотенциальная экономия ожидания: ${duration(r.saved)}\n${shareUrl()}`; notify(await copyText(text) ? 'Результат скопирован' : 'Не удалось скопировать результат'); });
  $('share').addEventListener('click', async () => { const url = shareUrl(); if (navigator.share) { try { await navigator.share({ title: 'Калькулятор пятичасового окна ИИ', url }); return; } catch (e) { if (e.name === 'AbortError') return; } } notify(await copyText(url) ? 'Ссылка с параметрами скопирована' : 'Не удалось скопировать ссылку'); });
  setTheme(); render();
})();
