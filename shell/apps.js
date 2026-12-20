/* Josh OS built-in apps.
 *
 * Each app is a plain object: identity, default window size, truthful
 * capability metadata, and a mount() that fills a window body. No app touches
 * the window manager directly — that boundary is the whole point, and it is
 * the one to keep when this moves to real processes talking to a real
 * compositor.
 */

(function () {
  'use strict';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function iconSpan(name, size, cls) {
    var n = el('span', cls || 'icon-slot');
    n.innerHTML = JoshIcons.svg(name, size || 18);
    return n;
  }

  function capabilityBadge(capability) {
    return el('span', 'badge badge-' + (capability.tone || 'prototype'), capability.badge);
  }

  function api(path, options) {
    options = options || {};
    options.headers = options.headers || {};
    if (options.body) options.headers['Content-Type'] = 'application/json';
    return fetch(path, options).then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok) throw new Error(data.message || ('HTTP ' + response.status));
        return data;
      });
    });
  }

  function capability(badge, detail, tone) {
    return { badge: badge, detail: detail, tone: tone || 'prototype' };
  }

  /* ---------- Home ---------- */

  JoshOS.registerApp({
    id: 'home',
    name: 'Home',
    icon: 'home',
    width: 760,
    height: 600,
    capability: capability('Prototype', 'Stage 0 browser shell; no hardware read.'),
    keywords: 'welcome start first run home tour',
    mount: function (body) {
      var wrap = el('div', 'app home-app');

      var hero = el('div', 'home-hero');
      var mark = el('div', 'home-mark');
      mark.innerHTML = JoshIcons.svg('mark', 38);
      hero.appendChild(mark);

      var heroText = el('div', 'home-hero-text');
      heroText.appendChild(el('p', 'eyebrow', 'Stage 0 \u00b7 browser prototype'));
      heroText.appendChild(el('h1', null, 'Welcome to Josh OS'));
      heroText.appendChild(el('p', null,
        'A calm place to start. Every app below tells you the truth about what it can do here, and what still needs a real backend.'));
      hero.appendChild(heroText);

      var heroActions = el('div', 'home-hero-actions');
      var tourBtn = el('button', 'btn ghost');
      tourBtn.type = 'button';
      tourBtn.innerHTML = JoshIcons.svg('tour', 15) + '<span>Take the optional tour</span>';
      tourBtn.onclick = function () { JoshOS.startTour(); };
      heroActions.appendChild(tourBtn);
      hero.appendChild(heroActions);
      wrap.appendChild(hero);

      var welcome = null;
      if (!JoshOS.tourSeen()) {
        welcome = el('div', 'home-welcome');
        var welcomeText = el('div');
        welcomeText.appendChild(el('strong', null, 'First time here?'));
        welcomeText.appendChild(el('p', null,
          'The tour is optional, local and dismissible at any point. It never changes settings or asks for a password.'));
        welcome.appendChild(welcomeText);
        var dismiss = el('button', 'btn ghost btn-small', 'Not now');
        dismiss.type = 'button';
        dismiss.onclick = function () {
          JoshOS.markTourSeen();
          if (welcome && welcome.parentNode) welcome.parentNode.removeChild(welcome);
          welcome = null;
        };
        welcome.appendChild(dismiss);
        wrap.appendChild(welcome);
        document.addEventListener('joshos:tour-done', function () {
          if (welcome && welcome.parentNode) welcome.parentNode.removeChild(welcome);
          welcome = null;
        }, { once: true });
      }

      var grid = el('div', 'home-grid');

      var appsPanel = el('section', 'panel home-apps');
      appsPanel.setAttribute('aria-labelledby', 'home-apps-title');
      var appsTitle = el('h2', null, 'Start here');
      appsTitle.id = 'home-apps-title';
      appsPanel.appendChild(appsTitle);
      appsPanel.appendChild(el('p', 'panel-lead',
        'Open an app, then look for its capability badge. It stays visible wherever the app is listed.'));

      var list = el('ul', 'app-list');
      JoshOS.apps().filter(function (app) { return app.id !== 'home'; }).forEach(function (app) {
        var li = el('li');
        var row = el('button', 'app-row');
        row.type = 'button';
        row.setAttribute('aria-label',
          app.name + ' \u2014 ' + app.capability.badge + '. ' + app.capability.detail);

        var icon = iconSpan(app.icon || 'info', 20, 'app-row-icon');
        var main = el('span', 'app-row-main');
        main.appendChild(el('span', 'app-row-title', app.name));
        main.appendChild(el('span', 'app-row-detail', app.capability.detail));
        row.appendChild(icon);
        row.appendChild(main);
        row.appendChild(capabilityBadge(app.capability));
        row.onclick = function () { JoshOS.openApp(app.id); };
        li.appendChild(row);
        list.appendChild(li);
      });
      appsPanel.appendChild(list);
      grid.appendChild(appsPanel);

      var side = el('div', 'home-side');

      var quick = el('section', 'panel');
      quick.setAttribute('aria-labelledby', 'home-quick-title');
      var quickTitle = el('h2', null, 'Find and go');
      quickTitle.id = 'home-quick-title';
      quick.appendChild(quickTitle);

      var search = el('button', 'quick-action quick-search');
      search.type = 'button';
      search.innerHTML =
        JoshIcons.svg('search', 17) +
        '<span class="quick-action-label">Search apps and actions</span>' +
        '<kbd>' + JoshOS.shortcutHint() + '</kbd>';
      search.onclick = function () { JoshOS.openLauncher(); };
      quick.appendChild(search);

      var settings = el('button', 'quick-action');
      settings.type = 'button';
      settings.innerHTML = JoshIcons.svg('settings', 17) + '<span class="quick-action-label">Settings</span>';
      settings.onclick = function () { JoshOS.openApp('settings'); };
      quick.appendChild(settings);

      var recovery = el('button', 'quick-action');
      recovery.type = 'button';
      recovery.innerHTML = JoshIcons.svg('recovery', 17) + '<span class="quick-action-label">Recovery prototype</span>';
      recovery.onclick = function () { JoshOS.openApp('recovery'); };
      quick.appendChild(recovery);
      side.appendChild(quick);

      var truth = el('section', 'panel');
      truth.setAttribute('aria-labelledby', 'home-truth-title');
      var truthTitle = el('h2', null, 'What is real here');
      truthTitle.id = 'home-truth-title';
      truth.appendChild(truthTitle);
      var legend = el('ul', 'legend');
      var legendPrototype = el('li');
      legendPrototype.appendChild(el('span', 'badge badge-prototype', 'Prototype'));
      legendPrototype.appendChild(el('span', null, 'Sample or local-only behaviour.'));
      legend.appendChild(legendPrototype);
      var legendMixed = el('li');
      legendMixed.appendChild(el('span', 'badge badge-mixed', 'Image-backed + prototype'));
      legendMixed.appendChild(el('span', null, 'One part is a real service in the booted image.'));
      legend.appendChild(legendMixed);
      truth.appendChild(legend);
      truth.appendChild(el('p', 'panel-lead',
        'Sample data is always labelled. This page does not read hardware, files or network state.'));
      side.appendChild(truth);

      grid.appendChild(side);
      wrap.appendChild(grid);
      body.appendChild(wrap);
    }
  });

  /* ---------- About ---------- */

  JoshOS.registerApp({
    id: 'about',
    name: 'About Josh OS',
    icon: 'info',
    width: 500,
    height: 340,
    inDock: false,
    capability: capability('Prototype', 'Identity and architecture note.'),
    keywords: 'about version architecture identity',
    mount: function (body) {
      var wrap = el('div', 'app');
      wrap.appendChild(el('h2', null, 'Josh OS'));
      wrap.appendChild(el('p', null,
        'A desktop built on the idea that a system should feel simpler after you understand it, not more complicated.'));
      wrap.appendChild(el('p', null,
        'This is the shell prototype: the window system, visual language and interaction model, running in a browser so they can be argued about before any of it is written in Rust.'));
      wrap.appendChild(el('div', 'inline-note prototype-note',
        'Prototype scope: no kernel, compositor, filesystem or hardware service is implemented by this page.'));
      var r = el('div', 'row');
      r.appendChild(el('span', 'muted', 'Stage 0 \u2014 browser shell prototype'));
      r.appendChild(el('span', 'muted', 'v0.2.0'));
      wrap.appendChild(r);
      body.appendChild(wrap);
    }
  });

  /* ---------- Files ---------- */

  var FS = {
    Home: [
      { n: 'Documents', t: 'dir' },
      { n: 'Downloads', t: 'dir' },
      { n: 'Pictures', t: 'dir' },
      { n: 'Projects', t: 'dir' },
      { n: 'notes.txt', t: 'file' }
    ],
    Documents: [{ n: 'roadmap.md', t: 'file' }, { n: 'budget.ods', t: 'file' }],
    Downloads: [{ n: 'josh-os.iso', t: 'file' }],
    Pictures: [{ n: 'wallpaper.png', t: 'file' }],
    Projects: [{ n: 'josh-os', t: 'dir' }, { n: 'shell.js', t: 'file' }],
    'josh-os': [{ n: 'README.md', t: 'file' }, { n: 'shell', t: 'dir' }]
  };

  JoshOS.registerApp({
    id: 'files',
    name: 'Files',
    icon: 'files',
    width: 620,
    height: 420,
    capability: capability('Prototype', 'Sample folders only; no filesystem access.'),
    keywords: 'files folders documents sample',
    mount: function (body) {
      var layout = el('div', 'sidebar-layout');
      var side = el('nav', 'sidebar');
      side.setAttribute('aria-label', 'Sample folders');
      var grid = el('div', 'file-grid');
      var current = 'Home';
      var notice = el('div', 'inline-note sample-label',
        'Sample file tree \u2014 illustrative only. No files are read from this device.');
      grid.appendChild(notice);

      function openItem(item) {
        if (item.t === 'dir' && FS[item.n]) { current = item.n; draw(); markSidebar(); }
        else JoshOS.notify('Files', 'No handler registered for ' + item.n + ' (sample data).');
      }

      function draw() {
        grid.innerHTML = '';
        var heading = el('div', 'file-grid-heading', current + ' \u00b7 sample');
        grid.appendChild(heading);
        grid.appendChild(notice);
        (FS[current] || []).forEach(function (item) {
          var tile = el('button', 'file-tile');
          tile.type = 'button';
          var glyph = el('div', 'glyph');
          glyph.innerHTML = JoshIcons.svg(item.t === 'dir' ? 'files' : 'file', 24);
          tile.appendChild(glyph);
          tile.appendChild(el('div', null, item.n));
          tile.ondblclick = function () { openItem(item); };
          tile.onkeydown = function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openItem(item);
            }
          };
          grid.appendChild(tile);
        });
      }

      function markSidebar() {
        [].forEach.call(side.children, function (b) {
          b.setAttribute('aria-current', b.textContent === current ? 'true' : 'false');
        });
      }

      ['Home', 'Documents', 'Downloads', 'Pictures', 'Projects'].forEach(function (name) {
        var b = el('button', 'sidebar-item', name);
        b.type = 'button';
        b.onclick = function () { current = name; draw(); markSidebar(); };
        side.appendChild(b);
      });

      layout.appendChild(side);
      layout.appendChild(grid);
      body.appendChild(layout);
      draw();
      markSidebar();
    }
  });

  /* ---------- Terminal ---------- */

  JoshOS.registerApp({
    id: 'terminal',
    name: 'Terminal',
    icon: 'terminal',
    width: 580,
    height: 360,
    capability: capability('Prototype', 'Simulated commands only; no system shell.'),
    keywords: 'terminal commands shell console',
    mount: function (body) {
      var term = el('div', 'terminal');
      var out = el('div');
      var line = el('div', 'line');
      var prompt = el('span', 'prompt', 'josh@joshos:~$ ');
      var input = el('input', 'terminal-input');
      input.setAttribute('spellcheck', 'false');
      input.setAttribute('autocomplete', 'off');
      input.setAttribute('aria-label', 'Simulated terminal command');

      line.appendChild(prompt);
      line.appendChild(input);
      term.appendChild(out);
      term.appendChild(line);
      body.appendChild(term);

      function print(text) {
        var l = el('div', 'line', text);
        out.appendChild(l);
        term.scrollTop = term.scrollHeight;
      }

      var commands = {
        help: function () {
          print('Commands: help, about, ls, open <app>, theme <light|dark|system>, ' +
            'wallpaper <name>, apps, search, tour, echo <text>, clear');
        },
        about: function () {
          print('Josh OS shell prototype v0.2.0 — Stage 0, browser-only. Simulated commands; no system shell.');
        },
        ls: function () {
          print((FS.Home || []).map(function (f) { return f.n; }).join('   ') + '   (sample data)');
        },
        apps: function () {
          print(JoshOS.apps().map(function (a) { return a.id; }).join('   '));
        },
        open: function (args) {
          if (!args[0]) return print('usage: open <app>');
          JoshOS.openApp(args[0]);
        },
        theme: function (args) {
          if (['light', 'dark', 'system'].indexOf(args[0]) === -1) return print('usage: theme <light|dark|system>');
          JoshOS.setTheme(args[0]);
          print('theme set to ' + args[0]);
        },
        wallpaper: function (args) {
          var names = Object.keys(JoshOS.wallpapers);
          if (names.indexOf(args[0]) === -1) return print('available: ' + names.join(', '));
          JoshOS.setWallpaper(args[0]);
          print('wallpaper set to ' + args[0]);
        },
        search: function () {
          print('Opening search\u2026');
          JoshOS.openLauncher();
        },
        tour: function () {
          print('Opening the optional tour\u2026');
          JoshOS.startTour();
        },
        echo: function (args) { print(args.join(' ')); },
        clear: function () { out.innerHTML = ''; }
      };

      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var raw = input.value.trim();
        input.value = '';
        print('josh@joshos:~$ ' + raw);
        if (!raw) return;
        var parts = raw.split(/\s+/);
        var cmd = commands[parts[0]];
        if (cmd) cmd(parts.slice(1));
        else print(parts[0] + ': command not found. Try "help".');
      });

      term.addEventListener('click', function () { input.focus(); });
      setTimeout(function () { input.focus(); }, 50);
      print('Josh OS terminal prototype. Simulated commands only; no system shell. Type "help".');
    }
  });

  /* ---------- Text editor ---------- */

  JoshOS.registerApp({
    id: 'editor',
    name: 'Text Editor',
    icon: 'editor',
    width: 540,
    height: 400,
    capability: capability('Prototype', 'Scratch text; not saved to disk.'),
    keywords: 'editor text notes scratch',
    mount: function (body) {
      var ta = el('textarea', 'editor');
      ta.spellcheck = false;
      ta.setAttribute('aria-label', 'Scratch text editor (sample content, not saved)');
      ta.value = '# Sample note\n\nJosh OS should feel simpler after you understand it,\nnot more complicated.\n\nThis is labelled scratch text in the browser prototype.\nIt is not saved to disk.\n';
      body.appendChild(ta);
    }
  });

  /* ---------- Settings ---------- */

  function segmentedRow(label, options, getter, setter) {
    var row = el('div', 'row setting-row');
    var labelWrap = el('div', 'setting-label');
    labelWrap.appendChild(el('span', null, label));
    row.appendChild(labelWrap);

    var group = el('div', 'segmented');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    var buttons = [];

    function sync() {
      buttons.forEach(function (item) {
        item.button.setAttribute('aria-pressed', getter() === item.value ? 'true' : 'false');
      });
    }

    options.forEach(function (option) {
      var button = el('button', 'btn ghost btn-small', option.label);
      button.type = 'button';
      button.onclick = function () {
        setter(option.value);
        sync();
      };
      buttons.push({ button: button, value: option.value });
      group.appendChild(button);
    });

    sync();
    row.appendChild(group);
    return row;
  }

  JoshOS.registerApp({
    id: 'settings',
    name: 'Settings',
    icon: 'settings',
    width: 560,
    height: 460,
    capability: capability('Image-backed + prototype',
      'Appearance local; Network image-backed.', 'mixed'),
    keywords: 'settings appearance theme contrast motion network wifi',
    mount: function (body) {
      var wrap = el('div', 'app');

      wrap.appendChild(el('div', 'inline-note prototype-note',
        'Prototype scope: appearance preferences work in this page. Network controls call the real network service only in the booted Josh OS image.'));

      wrap.appendChild(el('h2', null, 'Appearance'));

      wrap.appendChild(segmentedRow('Theme',
        [{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }],
        function () { return JoshOS.theme(); },
        function (value) { JoshOS.setTheme(value); }));

      wrap.appendChild(segmentedRow('Contrast',
        [{ value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }],
        function () { return JoshOS.contrast(); },
        function (value) { JoshOS.setContrast(value); }));

      var motionRow = el('div', 'row setting-row');
      var motionLabel = el('div', 'setting-label');
      motionLabel.appendChild(el('span', null, 'Motion'));
      motionLabel.appendChild(el('span', 'setting-hint', 'Reduce motion also follows the system preference.'));
      motionRow.appendChild(motionLabel);
      var motionBtn = el('button', 'btn ghost btn-small', 'Reduce motion');
      motionBtn.type = 'button';
      function syncMotion() {
        motionBtn.setAttribute('aria-pressed', JoshOS.reducedMotion() ? 'true' : 'false');
      }
      motionBtn.onclick = function () {
        if (JoshOS.reducedMotion()) {
          if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            JoshOS.notify('Accessibility', 'Reduced motion follows this computer\u2019s setting and stays on.');
          } else {
            JoshOS.setReducedMotion(false);
          }
        } else {
          JoshOS.setReducedMotion(true);
        }
        syncMotion();
      };
      syncMotion();
      motionRow.appendChild(motionBtn);
      wrap.appendChild(motionRow);

      wrap.appendChild(segmentedRow('Accent',
        [{ value: 'amber', label: 'Warm amber' }, { value: 'jade', label: 'Jade' }],
        function () { return JoshOS.accent(); },
        function (value) { JoshOS.setAccent(value); }));

      wrap.appendChild(segmentedRow('Wallpaper',
        [{ value: 'dusk', label: 'Dusk' }, { value: 'ember', label: 'Ember' },
         { value: 'canopy', label: 'Canopy' }, { value: 'paper', label: 'Paper' }],
        function () { return JoshOS.wallpaper(); },
        function (value) { JoshOS.setWallpaper(value); }));

      var networkHeading = el('div', 'section-heading');
      networkHeading.appendChild(el('h2', null, 'Network'));
      networkHeading.appendChild(el('span', 'badge badge-mixed', 'Image-backed'));
      wrap.appendChild(networkHeading);

      var networkStatus = el('p', 'network-status', 'Checking network\u2026');
      var networkControls = el('div', 'network-controls');
      var networkSelect = el('select', 'field');
      networkSelect.setAttribute('aria-label', 'Wi-Fi network');
      var password = el('input', 'field');
      password.type = 'password';
      password.placeholder = 'Wi-Fi password';
      password.setAttribute('aria-label', 'Wi-Fi password');
      password.autocomplete = 'current-password';

      var refresh = el('button', 'btn ghost', 'Scan');
      var connect = el('button', 'btn', 'Connect');
      var disconnect = el('button', 'btn ghost', 'Disconnect');
      var radio = el('button', 'btn ghost', 'Wi-Fi on/off');

      networkControls.appendChild(networkSelect);
      networkControls.appendChild(password);
      networkControls.appendChild(connect);
      networkControls.appendChild(refresh);
      networkControls.appendChild(disconnect);
      networkControls.appendChild(radio);
      wrap.appendChild(networkStatus);
      wrap.appendChild(networkControls);

      function unavailable(err) {
        networkStatus.textContent = 'Network controls are available in the booted Josh OS image. ' +
          (err && err.message ? err.message : '');
        networkSelect.innerHTML = '';
        [password, connect, refresh, disconnect, radio].forEach(function (control) {
          control.disabled = true;
        });
      }

      function loadStatus() {
        return api('/api/network/status').then(function (status) {
          var connection = status.connection || 'not connected';
          networkStatus.textContent =
            'State: ' + status.state + ' \u00b7 Internet: ' + status.connectivity +
            ' \u00b7 Wi-Fi: ' + status.wifi_radio + ' \u00b7 ' + connection;
          radio.textContent = status.wifi_radio === 'enabled' ? 'Turn Wi-Fi off' : 'Turn Wi-Fi on';
          return status;
        });
      }

      function scan() {
        refresh.disabled = true;
        return api('/api/network/wifi').then(function (data) {
          networkSelect.innerHTML = '';
          if (!data.networks.length) {
            var empty = el('option', null, 'No Wi-Fi networks found');
            empty.value = '';
            networkSelect.appendChild(empty);
          } else {
            data.networks.forEach(function (network) {
              var option = el('option', null,
                network.ssid + ' \u00b7 ' + network.signal + '% \u00b7 ' + network.security);
              option.value = network.ssid;
              option.dataset.security = network.security;
              networkSelect.appendChild(option);
            });
          }
        }).finally(function () {
          refresh.disabled = false;
        });
      }

      refresh.onclick = function () {
        scan().then(loadStatus).catch(unavailable);
      };

      connect.onclick = function () {
        var ssid = networkSelect.value;
        if (!ssid) return;
        connect.disabled = true;
        networkStatus.textContent = 'Connecting to ' + ssid + '\u2026';
        api('/api/network/connect', {
          method: 'POST',
          body: JSON.stringify({ ssid: ssid, password: password.value })
        }).then(function (result) {
          password.value = '';
          JoshOS.notify('Network', result.message || ('Connected to ' + ssid));
          return loadStatus();
        }).then(scan).catch(function (err) {
          networkStatus.textContent = 'Connection failed: ' + err.message;
        }).finally(function () {
          connect.disabled = false;
        });
      };

      disconnect.onclick = function () {
        api('/api/network/disconnect', { method: 'POST', body: '{}' })
          .then(function (result) {
            JoshOS.notify('Network', result.message || 'Disconnected');
            return loadStatus();
          }).catch(function (err) {
            networkStatus.textContent = 'Disconnect failed: ' + err.message;
          });
      };

      radio.onclick = function () {
        var turnOn = radio.textContent.indexOf('on') !== -1;
        api('/api/network/wifi-radio', {
          method: 'POST',
          body: JSON.stringify({ enabled: turnOn })
        }).then(function () {
          return loadStatus();
        }).then(scan).catch(function (err) {
          networkStatus.textContent = 'Wi-Fi control failed: ' + err.message;
        });
      };

      Promise.all([loadStatus(), scan()]).catch(unavailable);

      wrap.appendChild(el('h2', null, 'System'));
      wrap.appendChild(el('p', null,
        'Stage 0 uses real NetworkManager-backed controls when booted from the Josh OS image. Other hardware settings remain absent until they have real implementations.'));

      body.appendChild(wrap);
    }
  });

  /* ---------- Recovery (interface prototype) ---------- */

  function recoveryPanel(id, title) {
    var panel = el('section', 'recovery-panel');
    panel.dataset.panel = id;
    panel.hidden = true;
    panel.setAttribute('aria-labelledby', 'recovery-' + id + '-title');
    var heading = el('h2', null, title);
    heading.id = 'recovery-' + id + '-title';
    panel.appendChild(heading);
    return panel;
  }

  function orderedList(items) {
    var ol = el('ol', 'recovery-steps');
    items.forEach(function (text) { ol.appendChild(el('li', null, text)); });
    return ol;
  }

  JoshOS.registerApp({
    id: 'recovery',
    name: 'Recovery',
    icon: 'recovery',
    width: 760,
    height: 600,
    capability: capability('Prototype', 'Interface preview; no backend or privileges.'),
    keywords: 'recovery safe graphics diagnostics report known good rollback console manual',
    mount: function (body) {
      var layout = el('div', 'sidebar-layout recovery-layout');
      var side = el('nav', 'sidebar recovery-nav');
      side.setAttribute('aria-label', 'Recovery sections');
      var main = el('div', 'recovery-main');
      var panels = {};
      var navButtons = {};

      function addPanel(id, title) {
        var panel = recoveryPanel(id, title);
        panels[id] = panel;
        main.appendChild(panel);
        return panel;
      }

      function showPanel(id) {
        Object.keys(panels).forEach(function (key) { panels[key].hidden = key !== id; });
        Object.keys(navButtons).forEach(function (key) {
          navButtons[key].setAttribute('aria-current', key === id ? 'true' : 'false');
        });
        main.scrollTop = 0;
      }

      function addNav(id, label, icon) {
        var button = el('button', 'sidebar-item recovery-side-item');
        button.type = 'button';
        button.appendChild(iconSpan(icon, 16));
        button.appendChild(el('span', null, label));
        button.onclick = function () { showPanel(id); };
        navButtons[id] = button;
        side.appendChild(button);
      }

      addNav('overview', 'Overview', 'recovery');
      addNav('graphics', 'Safe graphics', 'theme');
      addNav('report', 'Diagnostic report', 'info');
      addNav('known-good', 'Previous known-good', 'check');
      addNav('manual', 'Manual recovery', 'terminal');

      /* Overview */
      var overview = addPanel('overview', 'A calm way back');
      var overviewBanner = el('div', 'inline-note prototype-note');
      overviewBanner.appendChild(iconSpan('lock', 16, 'inline-icon'));
      overviewBanner.appendChild(el('span', null,
        'Prototype only \u2014 no recovery backend is connected. Nothing on this screen restarts a service, changes graphics, rolls back files or unlocks an account.'));
      overview.appendChild(overviewBanner);
      overview.appendChild(el('p', null,
        'Recovery should be reachable before the desktop is healthy, honest about what it can do, and boring in the best way.'));
      overview.appendChild(el('h3', null, 'What this prototype can show'));
      overview.appendChild(orderedList([
        'The proposed safe-graphics routine and the backend it needs.',
        'A diagnostic report with every value labelled as sample data, reviewed before sharing.',
        'The shape of a previous-known-good restore, including its limits.',
        'Manual recovery notes, without asking for credentials.'
      ]));
      overview.appendChild(el('h3', null, 'What this prototype cannot do'));
      overview.appendChild(orderedList([
        'Restart or bound the compositor/session.',
        'Change boot options, GPU drivers or the display configuration.',
        'Roll back system components or touch user documents.',
        'Authenticate you, unlock accounts or expose a privileged shell.',
        'Read this device, query hardware or send a report anywhere.'
      ]));
      overview.appendChild(el('div', 'inline-note',
        'Backend contracts live upstream: HW-02 for safe graphics, HW-03 for recovery without a power cycle, and SIG-10 for shared boot/recovery/first-run identity.'));

      /* Safe graphics */
      var graphics = addPanel('graphics', 'Safe graphics');
      graphics.appendChild(el('div', 'inline-note prototype-note',
        'Plan preview only \u2014 this page has no boot control and cannot apply a graphics change.'));
      graphics.appendChild(el('p', null,
        'Safe graphics should be an explicit boot choice, not a hidden flag. It keeps kernel mode setting where possible and uses software rendering with the hardware cursor off; it does not blanket-disable modern GPU drivers.'));
      graphics.appendChild(el('h3', null, 'Proposed routine'));
      graphics.appendChild(orderedList([
        'Offer a clearly named safe-graphics entry alongside the normal boot entry.',
        'Select software rendering and disable the hardware cursor, keeping KMS where the driver supports it.',
        'Keep modern drivers available; test Intel and NVIDIA paths separately instead of disabling all acceleration.',
        'If the session still fails, offer previous-known-good or the documented text-console path.'
      ]));
      graphics.appendChild(el('h3', null, 'What the backend must provide'));
      graphics.appendChild(orderedList([
        'A boot-menu entry or boot parameter owned by the real boot path.',
        'A compositor renderer switch and hardware-cursor control.',
        'Truthful evidence of the chosen mode in the diagnostic report.',
        'No universal root password, remote backdoor or insecure privileged autologin.'
      ]));
      graphics.appendChild(el('div', 'inline-note sample-label',
        'This browser prototype does not read a GPU or change a boot entry. The canonical Stage 0 live image and HW-02 own the real boot path.'));

      /* Diagnostic report */
      var report = addPanel('report', 'Diagnostic report');
      report.appendChild(el('div', 'inline-note sample-label',
        'Sample report \u2014 every value below is illustrative and is not read from this device.'));
      report.appendChild(el('p', null,
        'A real report should stay local, be reviewable before sharing, and say exactly which sections it includes. Use the sample sections below to see that review step.'));
      report.appendChild(el('div', 'inline-note',
        'A real export must remove credentials, serial numbers, MAC/IP addresses, personal files and home paths. This prototype contains none of those values.'));

      var reportGroups = [
        {
          id: 'build',
          title: 'Build and session',
          rows: [
            ['Build', 'sample: josh-os-stage0 2026.12 preview'],
            ['Session', 'sample: josh-session, browser prototype'],
            ['Uptime', 'sample: 0 hours 14 minutes']
          ]
        },
        {
          id: 'graphics',
          title: 'Display and graphics',
          rows: [
            ['Device', 'sample: reference laptop, 8 GiB RAM'],
            ['Graphics driver', 'sample: i915 with Mesa, not detected'],
            ['Renderer', 'sample: software Pixman, illustrative']
          ]
        },
        {
          id: 'input',
          title: 'Input and storage',
          rows: [
            ['Input', 'sample: internal keyboard, USB mouse'],
            ['Storage', 'sample: read-only live medium'],
            ['USB topology', 'sample: one hub, three ports (illustrative)']
          ]
        },
        {
          id: 'time',
          title: 'Time and locale',
          rows: [
            ['Timezone', 'sample: Australia/Sydney, illustrative'],
            ['Time sync', 'sample: NTP configured, not measured'],
            ['Locale', 'sample: en-AU']
          ]
        }
      ];

      var groupInputs = [];
      reportGroups.forEach(function (group) {
        var section = el('section', 'report-group');
        var toggle = el('label', 'report-toggle');
        var checkbox = el('input');
        checkbox.type = 'checkbox';
        checkbox.checked = true;
        checkbox.value = group.id;
        toggle.appendChild(checkbox);
        toggle.appendChild(el('span', null, group.title));
        groupInputs.push(checkbox);
        section.appendChild(toggle);

        var table = el('table', 'report-table');
        var tbody = el('tbody');
        group.rows.forEach(function (row) {
          var tr = el('tr');
          var th = el('th', null, row[0]);
          th.scope = 'row';
          tr.appendChild(th);
          tr.appendChild(el('td', null, row[1]));
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        section.appendChild(table);
        report.appendChild(section);
      });

      var previewButton = el('button', 'btn', 'Preview reviewed report');
      previewButton.type = 'button';
      var preview = el('pre', 'report-preview');
      preview.hidden = true;
      preview.setAttribute('aria-live', 'polite');
      previewButton.onclick = function () {
        var lines = [
          'SAMPLE REPORT \u2014 NOT LIVE HARDWARE DATA',
          'Generated by the Stage 0 Recovery prototype. No device was queried.',
          ''
        ];
        reportGroups.forEach(function (group) {
          var input = groupInputs.filter(function (checkbox) { return checkbox.value === group.id; })[0];
          if (!input || !input.checked) return;
          lines.push('[' + group.title + ']');
          group.rows.forEach(function (row) { lines.push(row[0] + ': ' + row[1]); });
          lines.push('');
        });
        if (lines.length === 3) lines.push('No sections selected.');
        preview.textContent = lines.join('\n');
        preview.hidden = false;
      };
      report.appendChild(previewButton);
      report.appendChild(preview);

      /* Previous known-good */
      var knownGood = addPanel('known-good', 'Previous known-good');
      knownGood.appendChild(el('div', 'inline-note sample-label',
        'Sample snapshots \u2014 illustrative only. No snapshot exists on this machine.'));
      knownGood.appendChild(el('p', null,
        'Previous known-good restores system components, not user documents. A real implementation must show exactly what changes and require local authentication before applying anything.'));
      var fieldset = el('fieldset', 'snapshot-list');
      fieldset.appendChild(el('legend', null, 'Sample snapshots'));
      var snapshots = [
        { value: 'sample-before-update', label: 'Sample \u00b7 19 Dec 2026, 18:40 \u00b7 before system update' },
        { value: 'sample-first-boot', label: 'Sample \u00b7 18 Dec 2026, 09:05 \u00b7 after first boot' },
        { value: 'sample-last-good', label: 'Sample \u00b7 17 Dec 2026, 21:10 \u00b7 last known-good' }
      ];
      snapshots.forEach(function (snapshot, index) {
        var label = el('label', 'snapshot-item');
        var input = el('input');
        input.type = 'radio';
        input.name = 'recovery-snapshot';
        input.value = snapshot.value;
        input.checked = index === 0;
        label.appendChild(input);
        label.appendChild(el('span', null, snapshot.label));
        fieldset.appendChild(label);
      });
      knownGood.appendChild(fieldset);

      var planButton = el('button', 'btn', 'Preview restore steps');
      planButton.type = 'button';
      var plan = el('div', 'restore-plan');
      plan.hidden = true;
      planButton.onclick = function () {
        var checked = fieldset.querySelector('input[name="recovery-snapshot"]:checked');
        var chosen = checked ? checked.value : '';
        plan.innerHTML = '';
        plan.appendChild(el('h3', null, 'Sample restore plan \u00b7 ' + chosen));
        plan.appendChild(orderedList([
          'Ask for the local account password and authenticate. This prototype never asks for it.',
          'Warn about open apps and unsaved work; never close unsaved work silently.',
          'Restore system components from the selected snapshot. Leave Home and user files untouched.',
          'Restart the compositor/session with a bounded timeout and report the result.',
          'If the restart fails, offer the documented text console and manual steps instead of a hard power cycle.'
        ]));
        plan.appendChild(el('div', 'inline-note prototype-note',
          'Not applied \u2014 no snapshot, authentication or rollback backend is present in this prototype.'));
        plan.hidden = false;
      };
      knownGood.appendChild(planButton);
      knownGood.appendChild(plan);

      /* Manual recovery */
      var manual = addPanel('manual', 'Manual recovery');
      manual.appendChild(el('div', 'inline-note prototype-note',
        'Navigation notes only \u2014 this page cannot switch consoles, restart the session or authenticate you.'));
      manual.appendChild(el('p', null,
        'Prefer a documented keyboard path to a hard power cycle. Recovery must remain local and authenticated.'));
      manual.appendChild(el('h3', null, 'Documented keyboard path'));
      manual.appendChild(orderedList([
        'Stage 0 live image: Ctrl+Alt+F3 reached a clean login console in the canonical 2026-12-20 T61 test. Ordinary authentication is required there; this browser prototype cannot switch consoles.',
        'Text console: use the image\u2019s documented shortcut, then authenticate locally. There is no universal root password.',
        'Within this prototype: Esc closes the focused window, ' + JoshOS.shortcutHint() + ' opens search, and Tab moves focus.'
      ]));
      manual.appendChild(el('h3', null, 'What a real implementation needs'));
      manual.appendChild(orderedList([
        'A clear graphical-hang recovery action that does not require a power cycle.',
        'A bounded compositor restart with a visible result, not an endless spinner.',
        'Authenticated local maintenance or explicit physical-console recovery on live media.',
        'Normal accounts kept locked where intentional, with no remote backdoor.',
        'A review of persistence and installed-mode security, and documented keyboard recovery.'
      ]));
      manual.appendChild(el('div', 'inline-note sample-label',
        'No credentials are collected here. This prototype exposes no root service and no privileged action.'));

      layout.appendChild(side);
      layout.appendChild(main);
      body.appendChild(layout);
      showPanel('overview');
    }
  });

  /* ---------- boot once the DOM is ready ---------- */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', JoshOS.boot);
  } else {
    JoshOS.boot();
  }
})();
