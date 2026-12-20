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
    tour: null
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
    if (!app) { notify('Josh OS', 'No app registered as "' + id + '"'); return null; }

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

    var win = {
      id: 'win-' + (++state.seq),
      appId: app.id,
      title: app.name,
      x: Math.round(b.x + (b.w - w) / 2 + offset - 60),
      y: Math.round(b.y + 24 + offset),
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
    app.mount(win.el.querySelector('.window-body'), win);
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

  function notify(title, body) {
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

  /* ---------- theming ---------- */

  var WALLPAPERS = {
    dusk: 'var(--wallpaper-dusk)',
    ember: 'var(--wallpaper-ember)',
    canopy: 'var(--wallpaper-canopy)',
    paper: 'var(--wallpaper-paper)'
  };

  function setTheme(mode) {
    if (['system', 'light', 'dark'].indexOf(mode) === -1) mode = 'system';
    document.documentElement.dataset.theme = mode;
    save('theme', mode);
  }

  function theme() { return document.documentElement.dataset.theme || 'system'; }

  function resolvedTheme() {
    var mode = theme();
    if (mode === 'light' || mode === 'dark') return mode;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function toggleTheme() {
    setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
  }

  function setWallpaper(name) {
    if (!WALLPAPERS[name]) name = 'dusk';
    document.getElementById('desktop').style.setProperty('--wallpaper', WALLPAPERS[name]);
    save('wallpaper', name);
  }

  function wallpaper() {
    var name = load('wallpaper', 'dusk');
    return WALLPAPERS[name] ? name : 'dusk';
  }

  function setAccent(name) {
    if (name === 'jade') document.documentElement.dataset.accent = 'jade';
    else {
      name = 'amber';
      document.documentElement.removeAttribute('data-accent');
    }
    save('accent', name);
  }

  function accent() {
    return document.documentElement.dataset.accent === 'jade' ? 'jade' : 'amber';
  }

  function setContrast(mode) {
    if (mode === 'high') document.documentElement.dataset.contrast = 'high';
    else {
      mode = 'normal';
      document.documentElement.removeAttribute('data-contrast');
    }
    save('contrast', mode);
  }

  function contrast() {
    return document.documentElement.dataset.contrast === 'high' ? 'high' : 'normal';
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function setReducedMotion(on) {
    if (on) document.documentElement.dataset.motion = 'reduced';
    else document.documentElement.removeAttribute('data-motion');
    save('reducedMotion', !!on);
  }

  function reducedMotion() {
    return load('reducedMotion', false) || prefersReducedMotion();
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
        run: function () { closeLauncher(); setTheme('light'); notify('Appearance', 'Light theme active.'); }
      },
      {
        id: 'cmd-theme-dark', title: 'Use dark theme', subtitle: 'Appearance \u00b7 applies immediately',
        icon: 'theme', keywords: 'appearance dark theme',
        run: function () { closeLauncher(); setTheme('dark'); notify('Appearance', 'Dark theme active.'); }
      },
      {
        id: 'cmd-theme-system', title: 'Follow the system theme', subtitle: 'Appearance \u00b7 light or dark from this computer',
        icon: 'theme', keywords: 'appearance system automatic theme',
        run: function () { closeLauncher(); setTheme('system'); notify('Appearance', 'Theme now follows the system.'); }
      },
      {
        id: 'cmd-contrast', title: contrast() === 'high' ? 'Turn off high contrast' : 'Turn on high contrast',
        subtitle: 'Accessibility \u00b7 stronger text and borders', icon: 'settings',
        keywords: 'accessibility contrast high visibility',
        run: function () {
          closeLauncher();
          setContrast(contrast() === 'high' ? 'normal' : 'high');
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
            setReducedMotion(true);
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
          setAccent(accent() === 'jade' ? 'amber' : 'jade');
          notify('Appearance', accent() === 'jade' ? 'Jade accent active.' : 'Warm amber accent active.');
        }
      },
      {
        id: 'cmd-tour', title: 'Start the optional tour', subtitle: 'Five short steps \u00b7 dismissible at any point',
        icon: 'tour', keywords: 'tour welcome onboarding help',
        run: function () { closeLauncher(); startTour(); }
      }
    ];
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
    var parts = q.split(/\s+/);
    return items.filter(function (item) {
      var haystack = (item.title + ' ' + item.subtitle + ' ' + item.keywords).toLowerCase();
      return parts.every(function (part) { return haystack.indexOf(part) !== -1; });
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
    setTheme(load('theme', 'system'));
    setWallpaper(load('wallpaper', 'dusk'));
    setContrast(load('contrast', 'normal'));
    setAccent(load('accent', 'amber'));
    setReducedMotion(load('reducedMotion', false));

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
        toggleTheme();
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
    wallpapers: WALLPAPERS,
    shortcutHint: shortcutHint,
    openLauncher: openLauncher,
    closeLauncher: closeLauncher,
    startTour: startTour,
    closeTour: closeTour,
    tourSeen: tourSeen,
    markTourSeen: markTourSeen,
    windows: function () { return state.windows.slice(); },
    apps: apps,
    boot: boot
  };
})();
