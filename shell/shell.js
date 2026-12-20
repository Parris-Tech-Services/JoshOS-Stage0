/* Josh OS shell runtime.
 *
 * This is a prototype of the Josh Window System, running in a browser so the
 * interaction model can be designed and argued about at speed. The concepts
 * here — window records, focus stack, snap zones, the app registry — are meant
 * to survive the port to a real Wayland compositor. The rendering is not.
 *
 * Deliberately plain script (no ES modules) so index.html opens straight from
 * disk with file:// and no dev server.
 */

var JoshOS = (function () {
  'use strict';

  var state = {
    apps: {},        // id -> app definition
    windows: [],     // live window records
    zTop: 100,
    seq: 0,
    focused: null,
    overlayEl: null,
    overlayReturn: null,
    launcher: null,
    tour: null,
    settingsPreview: null
  };

  var IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');

  /* ---------- persistence (best effort; file:// may refuse) ---------- */

  function save(key, value) {
    try { localStorage.setItem('joshos.' + key, JSON.stringify(value)); } catch (e) { /* no-op */ }
  }

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem('joshos.' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  /* ---------- app registry ---------- */

  // An app declares what it is and how to fill a window body. Nothing else.
  // { id, name, icon, width, height, capability, keywords, mount(bodyEl, win) }
  function registerApp(app) {
    state.apps[app.id] = app;
  }

  function apps() {
    return Object.keys(state.apps).map(function (id) { return state.apps[id]; });
  }

  /* ---------- window management ---------- */

  function desktopBounds() {
    var top = px('--chrome-menubar-height');
    var dock = px('--chrome-dock-height');
    return {
      x: 0,
      y: top,
      w: window.innerWidth,
      h: window.innerHeight - top - dock - 24
    };
  }

  function px(varName) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(varName);
    return parseInt(v, 10) || 0;
  }

  function openApp(id) {
    var app = state.apps[id];
    if (!app) { notify('Josh OS', 'No app registered as "' + id + '"', true); return null; }

    // One window per app for now. Re-opening focuses the existing one.
    var existing = state.windows.filter(function (w) { return w.appId === id; })[0];
    if (existing) {
      if (existing.state === 'minimised') restore(existing);
      focus(existing);
      if (existing.el.focus) existing.el.focus();
      return existing;
    }
    return createWindow(app);
  }

  function createWindow(app) {
    var b = desktopBounds();
    var w = Math.min(app.width || 520, b.w - 40);
    var h = Math.min(app.height || 360, b.h - 40);
    var offset = (state.seq % 6) * 26;

    var winX = Math.round(b.x + (b.w - w) / 2 + offset - 60);
    var winY = Math.round(b.y + 24 + offset);
    winX = Math.max(b.x, Math.min(winX, b.x + b.w - w));
    winY = Math.max(b.y, Math.min(winY, b.y + b.h - h));
    var win = {
      id: 'win-' + (++state.seq),
      appId: app.id,
      title: app.name,
      x: winX,
      y: winY,
      w: w,
      h: h,
      state: 'normal',
      prev: null,
      el: null
    };

    win.el = renderWindow(win, app);
    document.getElementById('desktop').appendChild(win.el);
    state.windows.push(win);
    focus(win);
    var cleanup = app.mount(win.el.querySelector('.window-body'), win);
    if (typeof cleanup === 'function') win.cleanup = cleanup;
    if (win.el.focus) win.el.focus();
    syncDock();
    syncDesktopHint();
    return win;
  }

  function renderWindow(win, app) {
    var el = document.createElement('section');
    el.className = 'window';
    el.id = win.id;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', win.title);
    el.tabIndex = -1;
    el.style.left = win.x + 'px';
    el.style.top = win.y + 'px';
    el.style.width = win.w + 'px';
    el.style.height = win.h + 'px';

    var bar = document.createElement('header');
    bar.className = 'titlebar';
    bar.innerHTML =
      '<button class="win-btn close" title="Close" aria-label="Close window"></button>' +
      '<button class="win-btn min" title="Minimise" aria-label="Minimise window"></button>' +
      '<button class="win-btn max" title="Maximise" aria-label="Maximise window"></button>' +
      '<span class="title"></span>';
    bar.querySelector('.close').innerHTML = JoshIcons.svg('close', 13);
    bar.querySelector('.min').innerHTML = JoshIcons.svg('minimise', 13);
    bar.querySelector('.max').innerHTML = JoshIcons.svg('maximise', 13);
    bar.querySelector('.title').innerHTML =
      '<span class="title-icon">' + JoshIcons.svg(app.icon || 'info', 15) + '</span>' +
      '<span class="title-text"></span>';
    bar.querySelector('.title-text').textContent = win.title;

    var body = document.createElement('div');
    body.className = 'window-body';

    var grip = document.createElement('div');
    grip.className = 'resize-handle';

    el.appendChild(bar);
    el.appendChild(body);
    el.appendChild(grip);

    bar.querySelector('.close').onclick = function (e) { e.stopPropagation(); closeWindow(win); };
    bar.querySelector('.min').onclick = function (e) { e.stopPropagation(); minimise(win); };
    bar.querySelector('.max').onclick = function (e) { e.stopPropagation(); toggleMaximise(win); };
    bar.ondblclick = function () { toggleMaximise(win); };

    el.addEventListener('mousedown', function () { focus(win); });
    bar.addEventListener('mousedown', function (e) {
      if (e.target.closest('.win-btn')) return;
      beginDrag(win, e);
    });
    grip.addEventListener('mousedown', function (e) { beginResize(win, e); });

    return el;
  }

  function focus(win) {
    if (state.focused === win) return;
    state.windows.forEach(function (w) { w.el.classList.remove('focused'); });
    win.el.classList.add('focused');
    win.el.style.zIndex = ++state.zTop;
    state.focused = win;
    document.querySelector('#menubar .active-app').textContent = win.title;
  }

  function closeWindow(win) {
    if (typeof win.cleanup === 'function') {
      try { win.cleanup(); } catch (e) { /* app cleanup must not block closing */ }
      win.cleanup = null;
    }
    win.el.remove();
    state.windows = state.windows.filter(function (w) { return w !== win; });
    if (state.focused === win) {
      state.focused = null;
      var next = state.windows[state.windows.length - 1];
      if (next) {
        focus(next);
        if (next.el.focus) next.el.focus();
      } else {
        document.querySelector('#menubar .active-app').textContent = '';
      }
    }
    syncDock();
    syncDesktopHint();
  }

  function minimise(win) {
    win.state = 'minimised';
    win.el.dataset.state = 'minimised';
    if (state.focused === win) {
      state.focused = null;
      document.querySelector('#menubar .active-app').textContent = '';
    }
    syncDock();
    syncDesktopHint();
  }

  function restore(win) {
    win.state = 'normal';
    win.el.dataset.state = 'normal';
    syncDesktopHint();
  }

  function place(win, rect, animate) {
    if (animate) {
      win.el.classList.add('is-animating');
      setTimeout(function () { win.el.classList.remove('is-animating'); }, 220);
    }
    win.x = Math.round(rect.x); win.y = Math.round(rect.y);
    win.w = Math.round(rect.w); win.h = Math.round(rect.h);
    win.el.style.left = win.x + 'px';
    win.el.style.top = win.y + 'px';
    win.el.style.width = win.w + 'px';
    win.el.style.height = win.h + 'px';
  }

  function toggleMaximise(win) {
    if (win.state === 'maximised') {
      place(win, win.prev, true);
      win.state = 'normal';
    } else {
      win.prev = { x: win.x, y: win.y, w: win.w, h: win.h };
      place(win, desktopBounds(), true);
      win.state = 'maximised';
    }
  }

  /* ---------- spaces: saved desktop layouts ---------- */

  var SPACE_NAME_MAX = 40;

  function spaceStore() {
    var store = load('spaces', null);
    if (!store || typeof store !== 'object' || !Array.isArray(store.spaces)) {
      store = { version: 1, spaces: [] };
    }
    store.spaces = store.spaces.filter(function (space) {
      return space && typeof space.id === 'string' && typeof space.name === 'string' &&
        Array.isArray(space.windows);
    });
    return store;
  }

  function persistSpaceStore(store) {
    save('spaces', store);
  }

  function cleanSpaceName(name) {
    return String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, SPACE_NAME_MAX);
  }

  function nextSpaceName(store) {
    var used = {};
    store.spaces.forEach(function (space) { used[String(space.name).toLowerCase()] = true; });
    var n = 1;
    while (used[('space ' + n).toLowerCase()]) n += 1;
    return 'Space ' + n;
  }

  // Layout only: app contents, editor text, terminal history and unsaved work
  // are deliberately not captured. The Spaces window itself is not a layout.
  function captureSpaceWindows() {
    return state.windows.filter(function (win) {
      return win.state !== 'minimised' && win.appId !== 'spaces';
    }).map(function (win) {
      var app = state.apps[win.appId] || {};
      var item = {
        appId: win.appId,
        title: win.title || app.name || win.appId,
        x: win.x, y: win.y, w: win.w, h: win.h,
        maximised: win.state === 'maximised'
      };
      if (win.state === 'maximised' && win.prev) {
        item.prev = { x: win.prev.x, y: win.prev.y, w: win.prev.w, h: win.prev.h };
      }
      return item;
    });
  }

  function listSpaces() {
    return JSON.parse(JSON.stringify(spaceStore().spaces));
  }

  function findSpace(id) {
    return spaceStore().spaces.filter(function (space) { return space.id === id; })[0] || null;
  }

  function saveSpace(name) {
    var store = spaceStore();
    var label = cleanSpaceName(name) || nextSpaceName(store);
    var space = {
      id: 'space-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      name: label,
      savedAt: new Date().toISOString(),
      windows: captureSpaceWindows()
    };
    store.spaces.push(space);
    persistSpaceStore(store);
    return JSON.parse(JSON.stringify(space));
  }

  function renameSpace(id, name) {
    var label = cleanSpaceName(name);
    if (!label) return false;
    var store = spaceStore();
    var space = store.spaces.filter(function (item) { return item.id === id; })[0];
    if (!space) return false;
    space.name = label;
    persistSpaceStore(store);
    return true;
  }


  function planSpaceRestore(id) {
    var space = findSpace(id);
    if (!space) return null;
    var currentByApp = {};
    state.windows.forEach(function (win) { currentByApp[win.appId] = win; });
    var snapshotByApp = {};
    var plan = { space: JSON.parse(JSON.stringify(space)), open: [], reposition: [], keep: [], unavailable: [] };

    space.windows.forEach(function (snapshot) {
      snapshotByApp[snapshot.appId] = true;
      var app = state.apps[snapshot.appId];
      if (!app) {
        plan.unavailable.push({ appId: snapshot.appId, title: snapshot.title || snapshot.appId });
      } else if (currentByApp[snapshot.appId]) {
        plan.reposition.push({
          appId: snapshot.appId,
          title: app.name,
          snapshot: snapshot,
          currentState: currentByApp[snapshot.appId].state
        });
      } else {
        plan.open.push({ appId: snapshot.appId, title: app.name, snapshot: snapshot });
      }
    });

    state.windows.forEach(function (win) {
      if (snapshotByApp[win.appId]) return;
      var app = state.apps[win.appId] || {};
      plan.keep.push({ appId: win.appId, title: win.title || app.name || win.appId, state: win.state });
    });
    return plan;
  }

  function clampRect(snapshot) {
    var bounds = desktopBounds();
    var w = Math.max(260, Math.min(snapshot.w || 520, bounds.w - 40));
    var h = Math.max(160, Math.min(snapshot.h || 360, bounds.h - 40));
    var x = Math.max(bounds.x, Math.min(snapshot.x || bounds.x, bounds.x + bounds.w - w));
    var y = Math.max(bounds.y, Math.min(snapshot.y || bounds.y, bounds.y + bounds.h - h));
    return { x: x, y: y, w: w, h: h };
  }

  function applySpaceWindow(win, snapshot) {
    if (snapshot.maximised) {
      win.prev = clampRect(snapshot.prev || snapshot);
      place(win, desktopBounds(), false);
      win.state = 'maximised';
    } else {
      place(win, clampRect(snapshot), false);
      win.state = 'normal';
      win.prev = null;
    }
  }

  // Restores only what the saved layout owns: opens missing apps and repositions
  // existing ones. It never closes a window or overwrites app contents.
  function restoreSpace(id) {
    var plan = planSpaceRestore(id);
    if (!plan) return null;
    var focusWindow = null;
    plan.space.windows.forEach(function (snapshot) {
      if (!state.apps[snapshot.appId]) return;
      var win = state.windows.filter(function (item) { return item.appId === snapshot.appId; })[0];
      if (!win) win = openApp(snapshot.appId);
      if (!win) return;
      if (win.state === 'minimised') restore(win);
      applySpaceWindow(win, snapshot);
      focusWindow = win;
    });
    if (focusWindow) {
      focus(focusWindow);
      if (focusWindow.el.focus) focusWindow.el.focus();
    }
    notify('Spaces', 'Restored \u201c' + plan.space.name + '\u201d. Other windows stayed open.');
    return plan;
  }

  function requestExplain(context) {
    openApp('explain');
    document.dispatchEvent(new CustomEvent('joshos:explain', { detail: { context: context || 'display' } }));
  }

  function requestSpaceSave() {
    openApp('spaces');
    document.dispatchEvent(new CustomEvent('joshos:spaces', { detail: { action: 'save' } }));
  }

  function requestSpaceRestore(id) {
    openApp('spaces');
    document.dispatchEvent(new CustomEvent('joshos:spaces', { detail: { action: 'restore', spaceId: id } }));
  }

  /* ---------- drag, resize, snap ---------- */

  // Snap zones, Windows-style: left half, right half, top = maximise.
  function snapZoneFor(mx, my) {
    var b = desktopBounds();
    var edge = 24;
    if (my <= b.y + edge) return { x: b.x, y: b.y, w: b.w, h: b.h, name: 'max' };
    if (mx <= b.x + edge) return { x: b.x, y: b.y, w: b.w / 2, h: b.h, name: 'left' };
    if (mx >= b.x + b.w - edge) return { x: b.x + b.w / 2, y: b.y, w: b.w / 2, h: b.h, name: 'right' };
    return null;
  }

  function beginDrag(win, e) {
    if (win.state === 'maximised') {
      // Dragging a maximised window restores it under the cursor.
      var ratio = (e.clientX - win.x) / win.w;
      place(win, { x: e.clientX - win.prev.w * ratio, y: e.clientY - 16, w: win.prev.w, h: win.prev.h });
      win.state = 'normal';
    }
    var startX = e.clientX - win.x;
    var startY = e.clientY - win.y;
    var preview = document.getElementById('snap-preview');
    var zone = null;

    function move(ev) {
      place(win, { x: ev.clientX - startX, y: ev.clientY - startY, w: win.w, h: win.h });
      zone = snapZoneFor(ev.clientX, ev.clientY);
      if (zone) {
        preview.style.display = 'block';
        preview.style.left = zone.x + 'px';
        preview.style.top = zone.y + 'px';
        preview.style.width = zone.w + 'px';
        preview.style.height = zone.h + 'px';
      } else {
        preview.style.display = 'none';
      }
    }

    function up() {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
      preview.style.display = 'none';
      if (zone) {
        win.prev = win.prev || { x: win.x, y: win.y, w: win.w, h: win.h };
        place(win, zone, true);
        win.state = zone.name === 'max' ? 'maximised' : 'normal';
      }
    }

    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
    e.preventDefault();
  }

  function beginResize(win, e) {
    var startW = win.w, startH = win.h, startX = e.clientX, startY = e.clientY;

    function move(ev) {
      place(win, {
        x: win.x,
        y: win.y,
        w: Math.max(260, startW + ev.clientX - startX),
        h: Math.max(160, startH + ev.clientY - startY)
      });
      if (win.onResize) win.onResize();
    }
    function up() {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
    }
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
    e.preventDefault();
    e.stopPropagation();
  }

  /* ---------- dock, menubar, notifications ---------- */

  function syncDock() {
    var running = {};
    state.windows.forEach(function (w) { running[w.appId] = true; });
    [].forEach.call(document.querySelectorAll('.dock-item'), function (el) {
      el.dataset.running = running[el.dataset.app] ? 'true' : 'false';
    });
  }

  function buildDock() {
    var dock = document.getElementById('dock');
    dock.innerHTML = '';
    apps().filter(function (a) { return a.inDock !== false; }).forEach(function (app) {
      var b = document.createElement('button');
      b.className = 'dock-item';
      b.dataset.app = app.id;
      b.title = app.name + ' — ' + app.capability.badge;
      b.setAttribute('aria-label', app.name + ' (' + app.capability.badge + ')');
      b.innerHTML = JoshIcons.svg(app.icon || 'info', 24);
      b.onclick = function () { openApp(app.id); };
      dock.appendChild(b);
    });
    syncDock();
  }

  function syncDesktopHint() {
    var hint = document.getElementById('desktop-hint');
    if (!hint) return;
    var visible = state.windows.filter(function (w) { return w.state !== 'minimised'; });
    hint.hidden = visible.length !== 0;
  }

  function notify(title, body, important) {
    if (calmMode() && !important) return;
    if (!calmMode() && soundPack() === 'chime') playSoundCue();
    var host = document.getElementById('notifications');
    var n = document.createElement('div');
    n.className = 'notification';
    var t = document.createElement('div'); t.className = 'n-title'; t.textContent = title;
    var b = document.createElement('div'); b.className = 'n-body'; b.textContent = body;
    n.appendChild(t); n.appendChild(b);
    host.appendChild(n);
    setTimeout(function () { n.remove(); }, 4200);
  }

  function startClock() {
    var el = document.querySelector('#menubar .clock');
    function tick() {
      var d = new Date();
      el.textContent = d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) +
        '  ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    }
    tick();
    setInterval(tick, 10000);
  }

  /* ---------- theming, supported settings and history ---------- */

  var WALLPAPERS = {
    dusk: 'var(--wallpaper-dusk)',
    ember: 'var(--wallpaper-ember)',
    canopy: 'var(--wallpaper-canopy)',
    paper: 'var(--wallpaper-paper)'
  };

  var LEGACY_WALLPAPERS = { pine: 'dusk', slate: 'canopy', clay: 'ember', plain: 'paper' };
  var HISTORY_LIMIT = 30;
  var audioContext = null;

  var ALLOWED_SETTINGS = {
    theme: ['system', 'light', 'dark'],
    contrast: ['normal', 'high'],
    accent: ['amber', 'jade'],
    wallpaper: ['dusk', 'ember', 'canopy', 'paper'],
    reducedMotion: 'boolean',
    calm: 'boolean',
    sound: ['off', 'chime']
  };

  var SETTING_LABELS = {
    theme: 'Theme',
    contrast: 'Contrast',
    accent: 'Accent',
    wallpaper: 'Wallpaper',
    reducedMotion: 'Reduced motion',
    calm: 'Calm mode',
    sound: 'Sound cues'
  };

  function applyTheme(mode) {
    if (['system', 'light', 'dark'].indexOf(mode) === -1) mode = 'system';
    document.documentElement.dataset.theme = mode;
    save('theme', mode);
  }

  function setTheme(mode, source) {
    if (['system', 'light', 'dark'].indexOf(mode) === -1) mode = 'system';
    applySettingsChange({ theme: mode }, { source: source || 'Appearance' });
  }

  function theme() { return document.documentElement.dataset.theme || 'system'; }

  function resolvedTheme() {
    var mode = theme();
    if (mode === 'light' || mode === 'dark') return mode;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function toggleTheme(source) {
    setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark', source || 'Menubar');
  }

  function applyWallpaper(name) {
    if (!WALLPAPERS[name]) name = 'dusk';
    document.getElementById('desktop').style.setProperty('--wallpaper', WALLPAPERS[name]);
    save('wallpaper', name);
  }

  function setWallpaper(name, source) {
    if (!WALLPAPERS[name]) name = 'dusk';
    applySettingsChange({ wallpaper: name }, { source: source || 'Appearance' });
  }

  function wallpaper() {
    var name = load('wallpaper', 'dusk');
    return WALLPAPERS[name] ? name : 'dusk';
  }

  function applyAccent(name) {
    if (name === 'jade') document.documentElement.dataset.accent = 'jade';
    else {
      name = 'amber';
      document.documentElement.removeAttribute('data-accent');
    }
    save('accent', name);
  }

  function setAccent(name, source) {
    if (name !== 'jade') name = 'amber';
    applySettingsChange({ accent: name }, { source: source || 'Appearance' });
  }

  function accent() {
    return document.documentElement.dataset.accent === 'jade' ? 'jade' : 'amber';
  }

  function applyContrast(mode) {
    if (mode === 'high') document.documentElement.dataset.contrast = 'high';
    else {
      mode = 'normal';
      document.documentElement.removeAttribute('data-contrast');
    }
    save('contrast', mode);
  }

  function setContrast(mode, source) {
    if (mode !== 'high') mode = 'normal';
    applySettingsChange({ contrast: mode }, { source: source || 'Accessibility' });
  }

  function contrast() {
    return document.documentElement.dataset.contrast === 'high' ? 'high' : 'normal';
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function applyReducedMotion(on) {
    if (on) document.documentElement.dataset.motion = 'reduced';
    else document.documentElement.removeAttribute('data-motion');
    save('reducedMotion', !!on);
  }

  function setReducedMotion(on, source) {
    applySettingsChange({ reducedMotion: !!on }, { source: source || 'Accessibility' });
  }

  function reducedMotion() {
    return load('reducedMotion', false) || prefersReducedMotion();
  }

  function applyCalmMode(on) {
    save('calmMode', !!on);
    document.documentElement.dataset.calm = on ? 'true' : 'false';
  }

  function setCalmMode(on, source) {
    applySettingsChange({ calm: !!on }, { source: source || 'Workshop' });
  }

  function calmMode() {
    return load('calmMode', false) === true;
  }

  function applySoundPack(name) {
    if (name !== 'chime') name = 'off';
    save('soundPack', name);
  }

  function setSoundPack(name, source) {
    if (name !== 'chime') name = 'off';
    applySettingsChange({ sound: name }, { source: source || 'Workshop' });
  }

  function soundPack() {
    return load('soundPack', 'off') === 'chime' ? 'chime' : 'off';
  }

  function playSoundCue(force) {
    if (calmMode()) return false;
    if (!force && soundPack() === 'off') return false;
    var AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    try {
      if (!audioContext) audioContext = new AudioCtor();
      var now = audioContext.currentTime;
      [659.25, 783.99].forEach(function (frequency, index) {
        var oscillator = audioContext.createOscillator();
        var gain = audioContext.createGain();
        var start = now + index * 0.12;
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.06, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.26);
      });
      if (audioContext.state === 'suspended' && audioContext.resume) audioContext.resume();
      return true;
    } catch (e) {
      return false;
    }
  }

  function rawSettingsSnapshot() {
    return {
      theme: theme(),
      contrast: contrast(),
      accent: accent(),
      wallpaper: wallpaper(),
      reducedMotion: !!load('reducedMotion', false),
      calm: calmMode(),
      sound: soundPack()
    };
  }

  function settingsSnapshot() {
    return JSON.parse(JSON.stringify(rawSettingsSnapshot()));
  }

  function settingValueLabel(key, value) {
    if (typeof value === 'boolean') return value ? 'on' : 'off';
    return String(value);
  }

  function describeSettingsChange(beforePatch, afterPatch) {
    return Object.keys(afterPatch).map(function (key) {
      return (SETTING_LABELS[key] || key) + ' ' +
        settingValueLabel(key, beforePatch[key]) + ' \u2192 ' + settingValueLabel(key, afterPatch[key]);
    }).join('; ');
  }

  function validateSettingsPatch(input) {
    var errors = [];
    var patch = {};
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return { ok: false, errors: ['Recipe must be a JSON object.'], patch: patch };
    }

    var source = input;
    if (input.settings && typeof input.settings === 'object' && !Array.isArray(input.settings)) {
      Object.keys(input).forEach(function (key) {
        if (['$schema', 'name', 'description', 'settings'].indexOf(key) === -1) {
          errors.push('Unsupported recipe field: ' + key);
        }
      });
      if (input.name !== undefined && typeof input.name !== 'string') errors.push('Recipe name must be text.');
      source = input.settings;
    }

    Object.keys(source).forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(ALLOWED_SETTINGS, key)) {
        errors.push('Unsupported setting: ' + key);
        return;
      }
      var rule = ALLOWED_SETTINGS[key];
      var value = source[key];
      if (rule === 'boolean') {
        if (typeof value !== 'boolean') errors.push(key + ' must be true or false.');
        else patch[key] = value;
      } else if (typeof value !== 'string' || rule.indexOf(value) === -1) {
        errors.push(key + ' must be one of: ' + rule.join(', ') + '.');
      } else {
        patch[key] = value;
      }
    });

    if (!errors.length && !Object.keys(patch).length) errors.push('Recipe contains no supported settings.');
    return { ok: errors.length === 0, errors: errors, patch: patch };
  }

  function recipeName(recipe) {
    if (recipe && typeof recipe.name === 'string' && recipe.name.trim()) return recipe.name.trim().slice(0, 60);
    return 'Workshop recipe';
  }

  function applySettingsPatch(patch) {
    if (Object.prototype.hasOwnProperty.call(patch, 'theme')) applyTheme(patch.theme);
    if (Object.prototype.hasOwnProperty.call(patch, 'contrast')) applyContrast(patch.contrast);
    if (Object.prototype.hasOwnProperty.call(patch, 'accent')) applyAccent(patch.accent);
    if (Object.prototype.hasOwnProperty.call(patch, 'wallpaper')) applyWallpaper(patch.wallpaper);
    if (Object.prototype.hasOwnProperty.call(patch, 'reducedMotion')) applyReducedMotion(patch.reducedMotion);
    if (Object.prototype.hasOwnProperty.call(patch, 'calm')) applyCalmMode(patch.calm);
    if (Object.prototype.hasOwnProperty.call(patch, 'sound')) applySoundPack(patch.sound);
  }

  function notifySettingsHistory() {
    document.dispatchEvent(new CustomEvent('joshos:settings-history'));
  }

  function saveHistoryStore(store) {
    store.version = 1;
    save('settingHistory', store);
  }

  function normalizeHistoryList(list) {
    return (Array.isArray(list) ? list : []).map(function (entry, index) {
      if (!entry || typeof entry !== 'object') return null;
      var beforeResult = validateSettingsPatch(entry.before || {});
      var afterResult = validateSettingsPatch(entry.after || {});
      var before = beforeResult.ok ? beforeResult.patch : {};
      var after = afterResult.ok ? afterResult.patch : {};
      if (!Object.keys(before).length && !Object.keys(after).length) return null;
      return {
        id: typeof entry.id === 'string' ? entry.id : 'migrated-' + (index + 1),
        at: typeof entry.at === 'string' ? entry.at : new Date().toISOString(),
        label: typeof entry.label === 'string' ? entry.label : 'Imported change',
        source: typeof entry.source === 'string' ? entry.source : 'Imported',
        before: before,
        after: after
      };
    }).filter(Boolean);
  }

  function historyStore() {
    var raw = load('settingHistory', null);
    var undo = [];
    var redo = [];
    if (Array.isArray(raw)) {
      undo = raw;
    } else if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.undo)) undo = raw.undo;
      else if (Array.isArray(raw.entries)) undo = raw.entries;
      if (Array.isArray(raw.redo)) redo = raw.redo;
    }
    return { version: 1, undo: normalizeHistoryList(undo), redo: normalizeHistoryList(redo) };
  }

  function applySettingsChange(patch, options) {
    options = options || {};
    var validation = validateSettingsPatch(patch);
    if (!validation.ok) return { ok: false, errors: validation.errors, patch: validation.patch };
    if (state.settingsPreview) endSettingsPreview();
    var before = rawSettingsSnapshot();
    applySettingsPatch(validation.patch);
    var after = rawSettingsSnapshot();
    var beforePatch = {};
    var afterPatch = {};
    Object.keys(validation.patch).forEach(function (key) {
      if (before[key] !== after[key]) {
        beforePatch[key] = before[key];
        afterPatch[key] = after[key];
      }
    });
    if (!Object.keys(afterPatch).length) return { ok: true, changed: false, errors: [] };

    var entry = {
      id: 'setting-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      at: new Date().toISOString(),
      label: options.label || describeSettingsChange(beforePatch, afterPatch),
      source: options.source || 'Settings',
      before: beforePatch,
      after: afterPatch
    };
    var store = historyStore();
    store.undo.push(entry);
    if (store.undo.length > HISTORY_LIMIT) store.undo = store.undo.slice(-HISTORY_LIMIT);
    store.redo = [];
    saveHistoryStore(store);
    notifySettingsHistory();
    return { ok: true, changed: true, errors: [], entry: entry };
  }

  function settingsHistory() {
    var store = historyStore();
    return { undo: JSON.parse(JSON.stringify(store.undo)), redo: JSON.parse(JSON.stringify(store.redo)) };
  }

  function undoSetting() {
    if (state.settingsPreview) endSettingsPreview();
    var store = historyStore();
    var entry = store.undo[store.undo.length - 1];
    if (!entry) return null;
    applySettingsPatch(entry.before);
    store.undo.pop();
    store.redo.push(entry);
    saveHistoryStore(store);
    notifySettingsHistory();
    return entry;
  }

  function redoSetting() {
    if (state.settingsPreview) endSettingsPreview();
    var store = historyStore();
    var entry = store.redo[store.redo.length - 1];
    if (!entry) return null;
    applySettingsPatch(entry.after);
    store.redo.pop();
    store.undo.push(entry);
    saveHistoryStore(store);
    notifySettingsHistory();
    return entry;
  }

  function startSettingsPreview(patch, label) {
    var validation = validateSettingsPatch(patch);
    if (!validation.ok) return { ok: false, errors: validation.errors };
    if (state.settingsPreview) endSettingsPreview();
    var base = rawSettingsSnapshot();
    state.settingsPreview = { base: base, patch: validation.patch, label: label || 'Preview' };
    applySettingsPatch(validation.patch);
    notifySettingsHistory();
    return { ok: true, errors: [], patch: validation.patch, label: state.settingsPreview.label };
  }

  function endSettingsPreview() {
    if (!state.settingsPreview) return false;
    var base = state.settingsPreview.base;
    state.settingsPreview = null;
    applySettingsPatch(base);
    notifySettingsHistory();
    return true;
  }

  function settingsPreview() {
    if (!state.settingsPreview) return null;
    return {
      label: state.settingsPreview.label,
      patch: JSON.parse(JSON.stringify(state.settingsPreview.patch))
    };
  }

  function previewSettingsRecipe(recipe, label) {
    var validation = validateSettingsPatch(recipe);
    if (!validation.ok) return validation;
    return startSettingsPreview(validation.patch, label || recipeName(recipe));
  }

  function applySettingsRecipe(recipe, options) {
    options = options || {};
    var validation = validateSettingsPatch(recipe);
    if (!validation.ok) return validation;
    var result = applySettingsChange(validation.patch, {
      label: 'Recipe \u00b7 ' + (options.name || recipeName(recipe)),
      source: options.source || 'Workshop'
    });
    result.errors = result.errors || [];
    return result;
  }

  function settingsMigration() {
    return load('settingsMigration', null);
  }

  function migrateSettings() {
    var notes = [];
    var wp = load('wallpaper', null);
    if (typeof wp === 'string' && !WALLPAPERS[wp]) {
      var mappedWallpaper = LEGACY_WALLPAPERS[wp] || 'dusk';
      save('wallpaper', mappedWallpaper);
      notes.push('Wallpaper "' + wp + '" mapped to "' + mappedWallpaper + '".');
    }
    var ac = load('accent', null);
    if (typeof ac === 'string' && ac !== 'amber' && ac !== 'jade') {
      var mappedAccent = 'amber';
      save('accent', mappedAccent);
      notes.push('Accent "' + ac + '" mapped to "' + mappedAccent + '".');
    }
    var rawHistory = load('settingHistory', null);
    if (Array.isArray(rawHistory) ||
        (rawHistory && typeof rawHistory === 'object' && !Array.isArray(rawHistory.undo) && Array.isArray(rawHistory.entries))) {
      var legacyUndo = Array.isArray(rawHistory) ? rawHistory : rawHistory.entries;
      var migratedStore = { version: 1, undo: normalizeHistoryList(legacyUndo), redo: [] };
      save('settingHistory', migratedStore);
      notes.push('Imported ' + migratedStore.undo.length + ' unversioned settings-history ' +
        (migratedStore.undo.length === 1 ? 'entry.' : 'entries.'));
    }
    if (notes.length) save('settingsMigration', { at: new Date().toISOString(), notes: notes });
  }

  function shortcutHint() { return IS_MAC ? '\u2318K' : 'Ctrl K'; }

  /* ---------- optional first-run tour ---------- */

  var TOUR_STEPS = [
    {
      kicker: 'Welcome',
      title: 'A calmer way into Josh OS',
      body: 'This short tour is optional, local and dismissible at any point. It never changes system settings, enables privileged actions or reads hardware state.',
      bullets: ['The Home surface is the default starting point.', 'Nothing here asks for an account or a password.']
    },
    {
      kicker: 'Truthful apps',
      title: 'Every app says what it can really do',
      body: 'Home and search show a capability badge on each app. This is a browser prototype: sample folders and simulated commands stay clearly labelled.',
      bullets: ['Prototype: sample or local-only behaviour.', 'Image-backed: calls the real service only in the booted Josh OS image.']
    },
    {
      kicker: 'Search',
      title: 'One place to find apps and actions',
      body: 'Press ' + shortcutHint() + ' to search apps and actions, or use the Search button in the menubar. The current keyboard hint stays visible wherever it matters.',
      bullets: ['Arrow keys choose a result; Enter opens it; Esc closes search.', 'Search scope is named: apps and actions, not files or the internet.']
    },
    {
      kicker: 'Recovery',
      title: 'A calm way back when the desktop struggles',
      body: 'Recovery is reachable from Home, the menubar and search. This prototype previews safe graphics, sample diagnostics, previous-known-good and manual paths. It does not restart anything or grant access.',
      bullets: ['Real recovery must be local and authenticated.', 'No universal root password, remote backdoor or insecure privileged autologin.']
    },
    {
      kicker: 'Make it yours',
      title: 'Light, dark, high contrast and calm motion',
      body: 'Settings applies these appearance choices immediately and remembers them locally. Reduce motion also follows the system preference.',
      bullets: ['The accent stays restrained and luminous.', 'Wallpapers are original and cheap to draw on older hardware.']
    }
  ];

  function tourSeen() { return !!load('tourSeen', false); }

  function markTourSeen() { save('tourSeen', true); }

  function startTour(options) {
    if (state.overlayEl) return;
    state.tour = { index: 0, options: options || {} };
    var overlay = document.createElement('div');
    overlay.className = 'overlay tour-backdrop';
    overlay.dataset.kind = 'tour';
    overlay.innerHTML = '<div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body"></div>';
    state.overlayEl = overlay;
    state.overlayReturn = document.activeElement;
    document.getElementById('desktop').appendChild(overlay);
    renderTourStep();
  }

  function renderTourStep() {
    if (!state.tour || !state.overlayEl) return;
    var i = state.tour.index;
    var step = TOUR_STEPS[i];
    var card = state.overlayEl.querySelector('.tour-card');
    card.innerHTML = '';

    var top = document.createElement('div');
    top.className = 'tour-top';
    var count = document.createElement('span');
    count.className = 'eyebrow';
    count.textContent = step.kicker + '  \u00b7  ' + (i + 1) + ' of ' + TOUR_STEPS.length;
    top.appendChild(count);
    var skip = document.createElement('button');
    skip.className = 'btn ghost btn-small';
    skip.textContent = 'Skip tour';
    skip.onclick = function () { closeTour(); };
    top.appendChild(skip);
    card.appendChild(top);

    var h = document.createElement('h2');
    h.id = 'tour-title';
    h.textContent = step.title;
    card.appendChild(h);

    var body = document.createElement('p');
    body.id = 'tour-body';
    body.textContent = step.body;
    card.appendChild(body);

    if (step.bullets && step.bullets.length) {
      var ul = document.createElement('ul');
      ul.className = 'tour-bullets';
      step.bullets.forEach(function (text) {
        var li = document.createElement('li');
        li.textContent = text;
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    var actions = document.createElement('div');
    actions.className = 'tour-actions';
    if (i > 0) {
      var back = document.createElement('button');
      back.className = 'btn ghost';
      back.textContent = 'Back';
      back.onclick = function () { state.tour.index -= 1; renderTourStep(); };
      actions.appendChild(back);
    }
    var next = document.createElement('button');
    next.className = 'btn';
    next.textContent = i === TOUR_STEPS.length - 1 ? 'Finish tour' : 'Next';
    next.onclick = function () {
      if (i === TOUR_STEPS.length - 1) closeTour();
      else { state.tour.index += 1; renderTourStep(); }
    };
    actions.appendChild(next);
    card.appendChild(actions);

    next.focus();
  }

  function closeTour() {
    if (!state.overlayEl || state.overlayEl.dataset.kind !== 'tour') return;
    var options = (state.tour && state.tour.options) || {};
    state.tour = null;
    teardownOverlay(true);
    markTourSeen();
    document.dispatchEvent(new CustomEvent('joshos:tour-done'));
    if (typeof options.onClose === 'function') options.onClose();
  }

  /* ---------- searchable command palette ---------- */

  function launcherCommands() {
    var commands = [
      {
        id: 'cmd-theme-light', title: 'Use light theme', subtitle: 'Appearance \u00b7 applies immediately',
        icon: 'theme', keywords: 'appearance light theme',
        run: function () { closeLauncher(); setTheme('light', 'Search'); notify('Appearance', 'Light theme active.'); }
      },
      {
        id: 'cmd-theme-dark', title: 'Use dark theme', subtitle: 'Appearance \u00b7 applies immediately',
        icon: 'theme', keywords: 'appearance dark theme',
        run: function () { closeLauncher(); setTheme('dark', 'Search'); notify('Appearance', 'Dark theme active.'); }
      },
      {
        id: 'cmd-theme-system', title: 'Follow the system theme', subtitle: 'Appearance \u00b7 light or dark from this computer',
        icon: 'theme', keywords: 'appearance system automatic theme',
        run: function () { closeLauncher(); setTheme('system', 'Search'); notify('Appearance', 'Theme now follows the system.'); }
      },
      {
        id: 'cmd-contrast', title: contrast() === 'high' ? 'Turn off high contrast' : 'Turn on high contrast',
        subtitle: 'Accessibility \u00b7 stronger text and borders', icon: 'settings',
        keywords: 'accessibility contrast high visibility',
        run: function () {
          closeLauncher();
          setContrast(contrast() === 'high' ? 'normal' : 'high', 'Search');
          notify('Accessibility', contrast() === 'high' ? 'High contrast on.' : 'High contrast off.');
        }
      },
      {
        id: 'cmd-motion', title: reducedMotion() ? 'Reduce motion (already on)' : 'Reduce motion',
        subtitle: 'Accessibility \u00b7 follows the system preference', icon: 'settings',
        keywords: 'accessibility motion animation animation reduced',
        run: function () {
          closeLauncher();
          if (reducedMotion()) {
            notify('Accessibility', 'Reduced motion is already on, or requested by the system.');
          } else {
            setReducedMotion(true, 'Search');
            notify('Accessibility', 'Reduced motion on.');
          }
        }
      },
      {
        id: 'cmd-accent', title: accent() === 'jade' ? 'Use warm amber accent' : 'Use jade accent',
        subtitle: 'Appearance \u00b7 restrained luminous accent', icon: 'settings',
        keywords: 'appearance accent colour color amber jade',
        run: function () {
          closeLauncher();
          setAccent(accent() === 'jade' ? 'amber' : 'jade', 'Search');
          notify('Appearance', accent() === 'jade' ? 'Jade accent active.' : 'Warm amber accent active.');
        }
      },
      {
        id: 'cmd-calm', title: calmMode() ? 'Turn off calm mode' : 'Turn on calm mode',
        subtitle: 'Delight \u00b7 suppresses nonessential notifications and sound', icon: 'calm',
        keywords: 'calm quiet notifications sound accessibility',
        run: function () {
          closeLauncher();
          setCalmMode(!calmMode(), 'Search');
          notify('Delight', calmMode() ? 'Calm mode on.' : 'Calm mode off.', true);
        }
      },
      {
        id: 'cmd-sound', title: soundPack() === 'chime' ? 'Mute soft chime sound cues' : 'Use the soft chime sound pack',
        subtitle: 'Delight \u00b7 optional original synthesized cue', icon: 'audio',
        keywords: 'sound chime audio cue delight',
        run: function () {
          closeLauncher();
          setSoundPack(soundPack() === 'chime' ? 'off' : 'chime', 'Search');
          notify('Delight', soundPack() === 'chime' ? 'Soft chime sound pack on.' : 'Sound cues off.', true);
        }
      },
      {
        id: 'cmd-explain-display', title: 'Explain the sample display state',
        subtitle: 'Explain mode \u00b7 labelled sample evidence', icon: 'display',
        keywords: 'explain display monitor graphics screen resolution corruption',
        run: function () { closeLauncher(); requestExplain('display'); }
      },
      {
        id: 'cmd-explain-audio', title: 'Explain the sample audio state',
        subtitle: 'Explain mode \u00b7 labelled sample evidence', icon: 'audio',
        keywords: 'explain audio sound speaker muted output',
        run: function () { closeLauncher(); requestExplain('audio'); }
      },
      {
        id: 'cmd-explain-network', title: 'Explain the sample network state',
        subtitle: 'Explain mode \u00b7 labelled sample evidence', icon: 'network',
        keywords: 'explain network wifi dns connection internet',
        run: function () { closeLauncher(); requestExplain('network'); }
      },
      {
        id: 'cmd-space-save', title: 'Save current desktop as a space',
        subtitle: 'Spaces \u00b7 layout only; nothing is closed', icon: 'spaces',
        keywords: 'space workspace desktop save layout remember',
        run: function () { closeLauncher(); requestSpaceSave(); }
      }
    ];

    listSpaces().forEach(function (space) {
      commands.push({
        id: 'cmd-space-restore-' + space.id,
        title: 'Restore space: ' + space.name,
        subtitle: 'Spaces \u00b7 leaves other windows open', icon: 'spaces',
        keywords: 'space workspace restore ' + space.name,
        run: function () { closeLauncher(); requestSpaceRestore(space.id); }
      });
    });

    var settingsForCommands = settingsHistory();
    if (settingsForCommands.undo.length) {
      var undoEntry = settingsForCommands.undo[settingsForCommands.undo.length - 1];
      commands.push({
        id: 'cmd-settings-undo', title: 'Undo setting change: ' + undoEntry.label,
        subtitle: 'Settings history \u00b7 appearance only, not a system rollback', icon: 'history',
        keywords: 'undo settings history appearance revert',
        run: function () {
          closeLauncher();
          var undone = undoSetting();
          if (undone) notify('Settings history', 'Undid: ' + undone.label);
        }
      });
    }
    if (settingsForCommands.redo.length) {
      var redoEntry = settingsForCommands.redo[settingsForCommands.redo.length - 1];
      commands.push({
        id: 'cmd-settings-redo', title: 'Redo setting change: ' + redoEntry.label,
        subtitle: 'Settings history \u00b7 appearance only, not a system rollback', icon: 'history',
        keywords: 'redo settings history appearance restore',
        run: function () {
          closeLauncher();
          var redone = redoSetting();
          if (redone) notify('Settings history', 'Redid: ' + redone.label);
        }
      });
    }

    commands.push({
      id: 'cmd-tour', title: 'Start the optional tour', subtitle: 'Five short steps \u00b7 dismissible at any point',
      icon: 'tour', keywords: 'tour welcome onboarding help',
      run: function () { closeLauncher(); startTour(); }
    });
    return commands;
  }

  function launcherItems(query) {
    var q = (query || '').trim().toLowerCase();
    var items = apps().map(function (app) {
      return {
        id: 'app-' + app.id,
        title: app.name,
        subtitle: app.capability.detail,
        badge: app.capability.badge,
        icon: app.icon || 'info',
        keywords: [app.id, app.name, app.capability.badge, app.capability.detail, app.keywords || ''].join(' '),
        run: function () { closeLauncher(); openApp(app.id); }
      };
    }).concat(launcherCommands());

    if (!q) return items;
    var parts = q.split(/[^a-z0-9]+/).filter(Boolean);
    return items.filter(function (item) {
      var haystack = (item.title + ' ' + item.subtitle + ' ' + item.keywords).toLowerCase();
      var words = haystack.split(/[^a-z0-9]+/).filter(Boolean);
      return parts.every(function (part) {
        return words.some(function (word) { return word.indexOf(part) === 0; });
      });
    });
  }

  function openLauncher() {
    if (state.overlayEl) return;
    var overlay = document.createElement('div');
    overlay.className = 'overlay palette-backdrop';
    overlay.dataset.kind = 'launcher';
    overlay.innerHTML =
      '<div class="command-palette" role="dialog" aria-modal="true" aria-label="Search apps and actions">' +
        '<div class="palette-search">' +
          '<span class="palette-search-icon">' + JoshIcons.svg('search', 18) + '</span>' +
          '<input id="launcher-input" type="text" role="combobox" autocomplete="off" spellcheck="false" ' +
            'aria-expanded="true" aria-controls="launcher-results" aria-autocomplete="list" ' +
            'placeholder="Search apps and actions\u2026">' +
          '<kbd>Esc</kbd>' +
        '</div>' +
        '<ul id="launcher-results" class="palette-results" role="listbox" aria-label="Apps and actions"></ul>' +
        '<div class="palette-footer">' +
          '<span><kbd>\u2191</kbd><kbd>\u2193</kbd> choose</span>' +
          '<span><kbd>Enter</kbd> open</span>' +
          '<span><kbd>' + shortcutHint() + '</kbd> close or reopen</span>' +
          '<span class="palette-scope">Scope: apps and actions</span>' +
        '</div>' +
      '</div>';
    state.overlayEl = overlay;
    state.overlayReturn = document.activeElement;
    document.getElementById('desktop').appendChild(overlay);
    state.launcher = {
      input: overlay.querySelector('#launcher-input'),
      list: overlay.querySelector('#launcher-results'),
      items: [],
      active: 0
    };

    var l = state.launcher;
    l.input.addEventListener('input', function () { renderLauncher(l.input.value); });
    l.input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveLauncher(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveLauncher(-1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var item = l.items[l.active];
        if (item) item.run();
      }
    });
    overlay.addEventListener('mousedown', function (e) {
      if (e.target === overlay) closeLauncher();
    });
    renderLauncher('');
    l.input.focus();
  }

  function renderLauncher(query) {
    var l = state.launcher;
    if (!l) return;
    l.items = launcherItems(query);
    l.active = 0;
    l.list.innerHTML = '';

    if (!l.items.length) {
      var empty = document.createElement('li');
      empty.className = 'palette-empty';
      empty.setAttribute('role', 'presentation');
      empty.textContent = 'No apps or actions match \u201c' + query.trim() + '\u201d. Try \u201crecovery\u201d or \u201ctheme\u201d.';
      l.list.appendChild(empty);
      l.input.removeAttribute('aria-activedescendant');
      return;
    }

    l.items.forEach(function (item, index) {
      var li = document.createElement('li');
      li.className = 'palette-item';
      li.id = 'launcher-option-' + index;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', index === 0 ? 'true' : 'false');

      var icon = document.createElement('span');
      icon.className = 'palette-item-icon';
      icon.innerHTML = JoshIcons.svg(item.icon, 18);
      var main = document.createElement('span');
      main.className = 'palette-item-main';
      var title = document.createElement('span');
      title.className = 'palette-item-title';
      title.textContent = item.title;
      var subtitle = document.createElement('span');
      subtitle.className = 'palette-item-subtitle';
      subtitle.textContent = item.subtitle;
      main.appendChild(title);
      main.appendChild(subtitle);
      li.appendChild(icon);
      li.appendChild(main);
      if (item.badge) {
        var badge = document.createElement('span');
        badge.className = 'badge badge-capability';
        badge.textContent = item.badge;
        li.appendChild(badge);
      }
      li.addEventListener('mousemove', function () { setLauncherActive(index, false); });
      li.addEventListener('click', function () { item.run(); });
      l.list.appendChild(li);
    });
    updateLauncherActive(true);
  }

  function moveLauncher(delta) {
    var l = state.launcher;
    if (!l || !l.items.length) return;
    var next = (l.active + delta + l.items.length) % l.items.length;
    setLauncherActive(next, true);
  }

  function setLauncherActive(index, scroll) {
    var l = state.launcher;
    if (!l) return;
    l.active = index;
    updateLauncherActive(scroll);
  }

  function updateLauncherActive(scroll) {
    var l = state.launcher;
    if (!l) return;
    [].forEach.call(l.list.children, function (li, index) {
      var selected = index === l.active;
      li.setAttribute('aria-selected', selected ? 'true' : 'false');
      if (selected && scroll) li.scrollIntoView({ block: 'nearest' });
    });
    if (l.items.length) l.input.setAttribute('aria-activedescendant', 'launcher-option-' + l.active);
  }

  function closeLauncher() {
    if (!state.overlayEl || state.overlayEl.dataset.kind !== 'launcher') return;
    state.launcher = null;
    teardownOverlay(true);
  }

  /* ---------- shared overlay helpers ---------- */

  function focusableIn(container) {
    var selector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), ' +
      'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return [].slice.call(container.querySelectorAll(selector)).filter(function (el) {
      return el.getClientRects().length > 0;
    });
  }

  function trapFocus(e, container) {
    var items = focusableIn(container);
    if (!items.length) { e.preventDefault(); return; }
    var first = items[0];
    var last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    } else if (!container.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }

  function teardownOverlay(restoreFocus) {
    var el = state.overlayEl;
    if (!el) return;
    state.overlayEl = null;
    if (el.parentNode) el.parentNode.removeChild(el);
    var ret = state.overlayReturn;
    state.overlayReturn = null;
    if (restoreFocus && ret && typeof ret.focus === 'function') {
      try { ret.focus(); } catch (e) { /* element may be gone */ }
    }
  }

  /* ---------- boot ---------- */

  function boot() {
    migrateSettings();
    applyTheme(load('theme', 'system'));
    applyWallpaper(load('wallpaper', 'dusk'));
    applyContrast(load('contrast', 'normal'));
    applyAccent(load('accent', 'amber'));
    applyReducedMotion(load('reducedMotion', false));
    applyCalmMode(load('calmMode', false));
    applySoundPack(load('soundPack', 'off'));

    var brandMark = document.getElementById('brand-mark');
    if (brandMark) brandMark.innerHTML = JoshIcons.svg('mark', 20);
    var hintMark = document.getElementById('hint-mark');
    if (hintMark) hintMark.innerHTML = JoshIcons.svg('mark', 28);
    var hintShortcut = document.getElementById('hint-shortcut');
    if (hintShortcut) hintShortcut.textContent = shortcutHint();

    var launcherButton = document.getElementById('launcher-button');
    if (launcherButton) {
      launcherButton.innerHTML =
        '<span class="launcher-icon">' + JoshIcons.svg('search', 15) + '</span>' +
        '<span>Search</span><kbd id="launcher-hint">' + shortcutHint() + '</kbd>';
      launcherButton.onclick = openLauncher;
    }

    var themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.innerHTML = JoshIcons.svg('theme', 17);
      themeToggle.onclick = function () {
        toggleTheme('Menubar');
        notify('Appearance', 'Switched to the ' + resolvedTheme() + ' theme.');
      };
    }
    var settingsButton = document.getElementById('settings-button');
    if (settingsButton) {
      settingsButton.innerHTML = JoshIcons.svg('settings', 17);
      settingsButton.onclick = function () { openApp('settings'); };
    }
    var recoveryButton = document.getElementById('recovery-button');
    if (recoveryButton) {
      recoveryButton.innerHTML = JoshIcons.svg('recovery', 17);
      recoveryButton.onclick = function () { openApp('recovery'); };
    }
    var hintHome = document.getElementById('hint-home');
    if (hintHome) hintHome.onclick = function () { openApp('home'); };

    buildDock();
    startClock();
    syncDesktopHint();

    document.addEventListener('keydown', function (e) {
      var mod = e.metaKey || e.ctrlKey;
      if (mod && !e.altKey && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        if (state.overlayEl && state.overlayEl.dataset.kind === 'launcher') closeLauncher();
        else if (!state.overlayEl) openLauncher();
        return;
      }
      if (state.overlayEl) {
        if (e.key === 'Escape') {
          e.preventDefault();
          if (state.overlayEl.dataset.kind === 'tour') closeTour();
          else if (state.overlayEl.dataset.kind === 'launcher') closeLauncher();
          return;
        }
        if (e.key === 'Tab') {
          trapFocus(e, state.overlayEl);
          return;
        }
      }
      if (e.key === 'Escape' && state.focused) closeWindow(state.focused);
    });

    window.addEventListener('resize', function () {
      state.windows.forEach(function (w) {
        if (w.state === 'maximised') place(w, desktopBounds());
      });
    });

    openApp('home');
    setTimeout(function () {
      notify('Josh OS', 'Stage 0 prototype. Press ' + shortcutHint() + ' to search.');
    }, 700);
  }

  return {
    registerApp: registerApp,
    openApp: openApp,
    closeWindow: closeWindow,
    notify: notify,
    setTheme: setTheme,
    theme: theme,
    resolvedTheme: resolvedTheme,
    toggleTheme: toggleTheme,
    setWallpaper: setWallpaper,
    wallpaper: wallpaper,
    setAccent: setAccent,
    accent: accent,
    setContrast: setContrast,
    contrast: contrast,
    setReducedMotion: setReducedMotion,
    reducedMotion: reducedMotion,
    setCalmMode: setCalmMode,
    calmMode: calmMode,
    setSoundPack: setSoundPack,
    soundPack: soundPack,
    playSoundCue: playSoundCue,
    wallpapers: WALLPAPERS,
    shortcutHint: shortcutHint,
    settingsSnapshot: settingsSnapshot,
    settingsHistory: settingsHistory,
    undoSetting: undoSetting,
    redoSetting: redoSetting,
    settingsPreview: settingsPreview,
    startSettingsPreview: startSettingsPreview,
    endSettingsPreview: endSettingsPreview,
    validateSettingsRecipe: validateSettingsPatch,
    applySettingsRecipe: applySettingsRecipe,
    previewSettingsRecipe: previewSettingsRecipe,
    settingsMigration: settingsMigration,
    openLauncher: openLauncher,
    closeLauncher: closeLauncher,
    requestExplain: requestExplain,
    listSpaces: listSpaces,
    saveSpace: saveSpace,
    renameSpace: renameSpace,
    planSpaceRestore: planSpaceRestore,
    restoreSpace: restoreSpace,
    requestSpaceSave: requestSpaceSave,
    requestSpaceRestore: requestSpaceRestore,
    startTour: startTour,
    closeTour: closeTour,
    tourSeen: tourSeen,
    markTourSeen: markTourSeen,
    windows: function () { return state.windows.slice(); },
    apps: apps,
    boot: boot
  };
})();
