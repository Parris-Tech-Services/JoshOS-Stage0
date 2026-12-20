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
        'A calm place to start. The optional tour is local and dismissible; every app below says what it can really do here.'));
      hero.appendChild(heroText);

      var heroActions = el('div', 'home-hero-actions');
      var tourBtn = el('button', 'btn ghost');
      tourBtn.type = 'button';
      tourBtn.innerHTML = JoshIcons.svg('tour', 15) + '<span>Take the optional tour</span>';
      tourBtn.onclick = function () { JoshOS.startTour(); };
      heroActions.appendChild(tourBtn);
      hero.appendChild(heroActions);
      wrap.appendChild(hero);

      var grid = el('div', 'home-grid');

      var appsPanel = el('section', 'panel home-apps');
      appsPanel.setAttribute('aria-labelledby', 'home-apps-title');
      var appsTitle = el('h2', null, 'Start here');
      appsTitle.id = 'home-apps-title';
      appsPanel.appendChild(appsTitle);

      var list = el('ul', 'app-list');
      JoshOS.apps().filter(function (app) { return app.id !== 'home' && app.inHome !== false; }).forEach(function (app) {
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
    inHome: false,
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
        else JoshOS.notify('Files', 'No handler registered for ' + item.n + ' (sample data).', true);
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
    mount: function (body, win) {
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
          JoshOS.setTheme(args[0], 'Terminal');
          print('theme set to ' + args[0]);
        },
        wallpaper: function (args) {
          var names = Object.keys(JoshOS.wallpapers);
          if (names.indexOf(args[0]) === -1) return print('available: ' + names.join(', '));
          JoshOS.setWallpaper(args[0], 'Terminal');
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
      setTimeout(function () {
        if (!win || win.el.classList.contains('focused')) input.focus();
      }, 50);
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
        function (value) { JoshOS.setTheme(value, 'Settings'); }));

      wrap.appendChild(segmentedRow('Contrast',
        [{ value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }],
        function () { return JoshOS.contrast(); },
        function (value) { JoshOS.setContrast(value, 'Settings'); }));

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
            JoshOS.notify('Accessibility', 'Reduced motion follows this computer\u2019s setting and stays on.', true);
          } else {
            JoshOS.setReducedMotion(false, 'Settings');
          }
        } else {
          JoshOS.setReducedMotion(true, 'Settings');
        }
        syncMotion();
      };
      syncMotion();
      motionRow.appendChild(motionBtn);
      wrap.appendChild(motionRow);

      wrap.appendChild(segmentedRow('Accent',
        [{ value: 'amber', label: 'Warm amber' }, { value: 'jade', label: 'Jade' }],
        function () { return JoshOS.accent(); },
        function (value) { JoshOS.setAccent(value, 'Settings'); }));

      wrap.appendChild(segmentedRow('Wallpaper',
        [{ value: 'dusk', label: 'Dusk' }, { value: 'ember', label: 'Ember' },
         { value: 'canopy', label: 'Canopy' }, { value: 'paper', label: 'Paper' }],
        function () { return JoshOS.wallpaper(); },
        function (value) { JoshOS.setWallpaper(value, 'Settings'); }));


      var historyHeading = el('div', 'section-heading');
      historyHeading.appendChild(el('h2', null, 'History and workshop'));
      wrap.appendChild(historyHeading);

      var historyRow = el('div', 'row setting-row');
      var historyLabel = el('div', 'setting-label');
      historyLabel.appendChild(el('span', null, 'Settings history'));
      historyLabel.appendChild(el('span', 'setting-hint',
        'Preview, undo and redo supported appearance changes. This is not a system rollback.'));
      historyRow.appendChild(historyLabel);
      var historyBtn = el('button', 'btn ghost btn-small', 'Open history');
      historyBtn.type = 'button';
      historyBtn.onclick = function () { JoshOS.openApp('history'); };
      historyRow.appendChild(historyBtn);
      wrap.appendChild(historyRow);

      var workshopRow = el('div', 'row setting-row');
      var workshopLabel = el('div', 'setting-label');
      workshopLabel.appendChild(el('span', null, 'Workshop'));
      workshopLabel.appendChild(el('span', 'setting-hint',
        'Theme recipes, calm mode and original sound and wallpaper packs.'));
      workshopRow.appendChild(workshopLabel);
      var workshopBtn = el('button', 'btn ghost btn-small', 'Open Workshop');
      workshopBtn.type = 'button';
      workshopBtn.onclick = function () { JoshOS.openApp('workshop'); };
      workshopRow.appendChild(workshopBtn);
      wrap.appendChild(workshopRow);

      var networkHeading = el('div', 'section-heading');
      networkHeading.appendChild(el('h2', null, 'Network'));
      networkHeading.appendChild(el('span', 'badge badge-mixed', 'Image-backed'));
      var explainNetwork = el('button', 'btn ghost btn-small section-action', 'Explain');
      explainNetwork.type = 'button';
      explainNetwork.setAttribute('aria-label', 'Explain the sample network state');
      explainNetwork.onclick = function () { JoshOS.requestExplain('network'); };
      networkHeading.appendChild(explainNetwork);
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
          JoshOS.notify('Network', result.message || ('Connected to ' + ssid), true);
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
            JoshOS.notify('Network', result.message || 'Disconnected', true);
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

  /* ---------- Explain mode (interface prototype) ---------- */

  JoshOS.registerApp({
    id: 'explain',
    name: 'Explain',
    icon: 'explain',
    width: 760,
    height: 600,
    capability: capability('Prototype', 'Static explanations over labelled sample evidence; no hardware read.'),
    keywords: 'explain display audio network evidence diagnosis sample',
    mount: function (body) {
      var layout = el('div', 'sidebar-layout explain-layout');
      var side = el('nav', 'sidebar explain-nav');
      side.setAttribute('aria-label', 'Explain examples');
      var main = el('div', 'explain-main');
      var contextOrder = ['display', 'audio', 'network'];
      var navButtons = {};
      var current = 'display';

      var banner = el('div', 'inline-note prototype-note');
      banner.appendChild(iconSpan('info', 16, 'inline-icon'));
      banner.appendChild(el('span', null,
        'Sample evidence only \u2014 this Explain prototype reads no hardware, logs or network, calls no AI service and applies no change.'));
      main.appendChild(banner);

      var content = el('div', 'explain-content');
      main.appendChild(content);

      function line(labelText, valueText) {
        var p = el('p', 'explain-line');
        p.appendChild(el('strong', null, labelText + ': '));
        p.appendChild(document.createTextNode(valueText));
        return p;
      }

      function renderAnswer(target, question) {
        target.innerHTML = '';
        target.appendChild(el('h3', null, 'Explanation'));
        target.appendChild(el('p', 'explain-answer-text', question.answer));

        target.appendChild(el('h3', null, 'Evidence used (sample)'));
        var table = el('table', 'report-table');
        var tbody = el('tbody');
        JoshSamples.evidenceRows(question.evidenceIds).forEach(function (row) {
          var tr = el('tr');
          var th = el('th', null, row.label);
          th.scope = 'row';
          tr.appendChild(th);
          tr.appendChild(el('td', null, row.value));
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        target.appendChild(table);

        target.appendChild(line('Owner', question.owner));
        target.appendChild(line('Reversible troubleshooting', question.reversible));
        target.appendChild(el('h3', null, 'Suggested next steps'));
        target.appendChild(orderedList(question.steps));
        target.appendChild(el('h3', null, 'Relevant sample logs'));
        var logs = el('pre', 'report-preview explain-logs');
        logs.textContent = question.logs.join('\n');
        target.appendChild(logs);

        var limit = el('div', 'inline-note');
        limit.appendChild(el('strong', null, 'Limit: '));
        limit.appendChild(el('span', null, question.limits));
        target.appendChild(limit);
      }

      function renderContext(contextId) {
        var context = JoshSamples.explain[contextId];
        if (!context) return;
        current = contextId;
        contextOrder.forEach(function (id) {
          navButtons[id].setAttribute('aria-current', id === contextId ? 'true' : 'false');
        });
        content.innerHTML = '';

        var header = el('div', 'explain-header');
        header.appendChild(iconSpan(context.icon, 28, 'explain-header-icon'));
        var headerText = el('div');
        headerText.appendChild(el('h2', null, 'Explain ' + context.title.toLowerCase()));
        headerText.appendChild(el('p', null, context.summary));
        header.appendChild(headerText);
        content.appendChild(header);

        var questionRow = el('div', 'explain-question-row');
        var label = el('label', 'explain-question-label', 'Sample question');
        label.htmlFor = 'explain-question';
        questionRow.appendChild(label);
        var select = el('select', 'field explain-question-select');
        select.id = 'explain-question';
        context.questions.forEach(function (question) {
          var option = el('option', null, question.question);
          option.value = question.id;
          select.appendChild(option);
        });
        questionRow.appendChild(select);
        content.appendChild(questionRow);

        var answer = el('section', 'explain-answer');
        answer.setAttribute('aria-live', 'polite');
        answer.setAttribute('aria-label', 'Sample explanation');
        content.appendChild(answer);

        function showQuestion(questionId) {
          var question = context.questions.filter(function (item) { return item.id === questionId; })[0] ||
            context.questions[0];
          renderAnswer(answer, question);
        }

        select.addEventListener('change', function () { showQuestion(select.value); });
        showQuestion(context.questions[0].id);
      }

      contextOrder.forEach(function (id) {
        var context = JoshSamples.explain[id];
        var button = el('button', 'sidebar-item explain-side-item');
        button.type = 'button';
        button.appendChild(iconSpan(context.icon, 16));
        button.appendChild(el('span', null, context.title));
        button.onclick = function () { renderContext(id); };
        navButtons[id] = button;
        side.appendChild(button);
      });

      var footnote = el('div', 'inline-note');
      footnote.appendChild(el('span', null,
        JoshSamples.schemaNote + ' Evidence keys here use a sample: prefix; treat them as illustrative, not a registry lookup.'));
      main.appendChild(footnote);

      layout.appendChild(side);
      layout.appendChild(main);
      body.appendChild(layout);
      renderContext(current);

      function onExplainRequest(event) {
        var requested = event.detail && event.detail.context;
        if (JoshSamples.explain[requested]) renderContext(requested);
      }
      document.addEventListener('joshos:explain', onExplainRequest);
      return function () { document.removeEventListener('joshos:explain', onExplainRequest); };
    }
  });

  /* ---------- Spaces (interface prototype) ---------- */

  function spaceSavedLabel(iso) {
    var date = new Date(iso);
    return isNaN(date.getTime()) ? 'sample time' : date.toLocaleString();
  }

  JoshOS.registerApp({
    id: 'spaces',
    name: 'Spaces',
    icon: 'spaces',
    width: 740,
    height: 600,
    capability: capability('Prototype', 'Saved desktop layouts in this browser; app contents are not stored.'),
    keywords: 'spaces workspace layouts save restore rename task',
    mount: function (body) {
      var wrap = el('div', 'app spaces-app');
      var heading = el('div', 'spaces-heading');
      var headingText = el('div');
      headingText.appendChild(el('p', 'eyebrow', 'Task layouts'));
      headingText.appendChild(el('h2', 'spaces-title', 'Spaces'));
      headingText.appendChild(el('p', null,
        'Save a layout, come back to it later. Spaces store which apps were open and where their windows were; they do not store documents, editor text or terminal history.'));
      heading.appendChild(headingText);
      wrap.appendChild(heading);

      wrap.appendChild(el('div', 'inline-note prototype-note',
        'Prototype only \u2014 layouts live in this browser\u2019s localStorage. No account, no sync and no background capture.'));

      var summary = el('p', 'spaces-summary');
      wrap.appendChild(summary);

      var saveForm = el('form', 'space-save-form');
      var saveLabel = el('label', 'space-form-label', 'Save the current desktop as a space');
      saveLabel.htmlFor = 'space-name-input';
      saveForm.appendChild(saveLabel);
      var saveInput = el('input', 'field space-name-input');
      saveInput.id = 'space-name-input';
      saveInput.maxLength = 40;
      saveInput.placeholder = 'Name (optional)';
      saveInput.autocomplete = 'off';
      saveForm.appendChild(saveInput);
      var saveButton = el('button', 'btn', 'Save current desktop');
      saveButton.type = 'submit';
      saveForm.appendChild(saveButton);
      wrap.appendChild(saveForm);
      wrap.appendChild(el('p', 'setting-hint',
        'Captures visible windows, positions and whether a window was maximised. Minimised windows stay open but are not saved; the Spaces window itself is not saved.'));

      var review = el('section', 'space-review');
      review.hidden = true;
      review.setAttribute('aria-live', 'polite');
      wrap.appendChild(review);

      var list = el('ul', 'space-list');
      wrap.appendChild(list);

      var stateDetails = el('details', 'space-state');
      stateDetails.appendChild(el('summary', null, 'Local state (JSON)'));
      stateDetails.appendChild(el('p', 'setting-hint',
        'The only place Spaces stores data is this browser. Clearing site data removes these layouts; they are never uploaded by this prototype.'));
      var statePreview = el('pre', 'report-preview space-state-preview');
      stateDetails.appendChild(statePreview);
      wrap.appendChild(stateDetails);

      var renamingId = null;

      function visibleDesktopWindows() {
        return JoshOS.windows().filter(function (win) {
          return win.appId !== 'spaces' && win.state !== 'minimised';
        });
      }

      function renderSummary() {
        var visible = visibleDesktopWindows();
        if (!visible.length) {
          summary.textContent = 'Current desktop: no visible windows. A space saved now would be an empty layout.';
          return;
        }
        summary.textContent = 'Current desktop: ' + visible.length + ' visible ' +
          (visible.length === 1 ? 'window' : 'windows') + ' (' +
          visible.map(function (win) { return win.title; }).join(', ') + ').';
      }

      function planList(title, items, emptyText) {
        var block = el('div', 'space-plan-block');
        block.appendChild(el('h4', null, title));
        if (!items.length) {
          block.appendChild(el('p', 'setting-hint', emptyText));
        } else {
          var ul = el('ul', 'space-plan-list');
          items.forEach(function (item) { ul.appendChild(el('li', null, item)); });
          block.appendChild(ul);
        }
        return block;
      }

      function showReview(spaceId) {
        var plan = JoshOS.planSpaceRestore(spaceId);
        if (!plan) {
          JoshOS.notify('Spaces', 'That space no longer exists.', true);
          return;
        }
        review.innerHTML = '';
        review.hidden = false;
        review.appendChild(el('h3', null, 'Restore review \u00b7 ' + plan.space.name));
        review.appendChild(el('p', null,
          'Nothing is closed. Apps already open are moved to the saved positions; apps not open are opened; every other open window stays open. App contents are not restored.'));

        var grid = el('div', 'space-plan-grid');
        grid.appendChild(planList('Will open', plan.open.map(function (item) { return item.title; }), 'No new apps.'));
        grid.appendChild(planList('Will move', plan.reposition.map(function (item) { return item.title; }), 'No open apps move.'));
        grid.appendChild(planList('Stays open', plan.keep.map(function (item) {
          return item.title + (item.state === 'minimised' ? ' (minimised)' : '');
        }), 'No other windows are open.'));
        if (plan.unavailable.length) {
          grid.appendChild(planList('Unavailable in this build', plan.unavailable.map(function (item) {
            return item.title;
          }), ''));
        }
        review.appendChild(grid);
        review.appendChild(el('p', 'setting-hint',
          'Saved ' + spaceSavedLabel(plan.space.savedAt) + ' \u00b7 layout only; no window is closed and no app content is overwritten.'));

        var actions = el('div', 'space-review-actions');
        var cancel = el('button', 'btn ghost', 'Cancel');
        cancel.type = 'button';
        cancel.onclick = function () { review.hidden = true; };
        var confirm = el('button', 'btn', 'Confirm restore');
        confirm.type = 'button';
        confirm.onclick = function () {
          JoshOS.restoreSpace(spaceId);
          review.hidden = true;
          render();
        };
        actions.appendChild(cancel);
        actions.appendChild(confirm);
        review.appendChild(actions);
        review.scrollIntoView({ block: 'start' });
      }

      function renderList() {
        list.innerHTML = '';
        var spaces = JoshOS.listSpaces().slice().reverse();
        if (!spaces.length) {
          list.appendChild(el('li', 'space-empty',
            'No saved spaces yet. Arrange some windows, name this layout above, then save it.'));
          return;
        }
        spaces.forEach(function (space) {
          var item = el('li', 'space-card');
          var head = el('div', 'space-card-head');
          var title = el('div');
          title.appendChild(el('h3', null, space.name));
          title.appendChild(el('p', 'setting-hint',
            'Saved ' + spaceSavedLabel(space.savedAt) + ' \u00b7 ' +
            (space.windows.length ? space.windows.length + (space.windows.length === 1 ? ' window' : ' windows') : 'empty layout')));
          head.appendChild(title);

          var actions = el('div', 'space-card-actions');
          var restore = el('button', 'btn btn-small', 'Restore');
          restore.type = 'button';
          restore.onclick = function () { showReview(space.id); };
          actions.appendChild(restore);
          var rename = el('button', 'btn ghost btn-small', 'Rename');
          rename.type = 'button';
          rename.onclick = function () { renamingId = space.id; render(); };
          actions.appendChild(rename);
          head.appendChild(actions);
          item.appendChild(head);

          if (space.windows.length) {
            var chips = el('div', 'space-apps');
            space.windows.forEach(function (snapshot) {
              var app = JoshOS.apps().filter(function (item) { return item.id === snapshot.appId; })[0];
              var chip = el('span', 'space-app-chip');
              chip.appendChild(iconSpan((app && app.icon) || 'info', 14));
              chip.appendChild(el('span', null, snapshot.title || snapshot.appId));
              chips.appendChild(chip);
            });
            item.appendChild(chips);
          } else {
            item.appendChild(el('p', 'setting-hint', 'This layout contains no windows.'));
          }

          if (renamingId === space.id) {
            var renameForm = el('form', 'space-rename-form');
            var renameInput = el('input', 'field');
            renameInput.value = space.name;
            renameInput.maxLength = 40;
            renameInput.setAttribute('aria-label', 'New space name');
            renameForm.appendChild(renameInput);
            var saveName = el('button', 'btn btn-small', 'Save name');
            saveName.type = 'submit';
            renameForm.appendChild(saveName);
            var cancelRename = el('button', 'btn ghost btn-small', 'Cancel');
            cancelRename.type = 'button';
            cancelRename.onclick = function () { renamingId = null; render(); };
            renameForm.appendChild(cancelRename);
            renameForm.onsubmit = function (event) {
              event.preventDefault();
              if (!JoshOS.renameSpace(space.id, renameInput.value)) {
                JoshOS.notify('Spaces', 'Enter a name before saving.', true);
                renameInput.focus();
                return;
              }
              renamingId = null;
              render();
            };
            item.appendChild(renameForm);
            setTimeout(function () { renameInput.focus(); }, 0);
          }

          list.appendChild(item);
        });
      }

      function renderState() {
        statePreview.textContent = JSON.stringify({ version: 1, spaces: JoshOS.listSpaces() }, null, 2);
      }

      function render() {
        renderSummary();
        renderList();
        renderState();
      }

      saveForm.onsubmit = function (event) {
        event.preventDefault();
        var space = JoshOS.saveSpace(saveInput.value);
        saveInput.value = '';
        renamingId = null;
        render();
        JoshOS.notify('Spaces', 'Saved \u201c' + space.name + '\u201d with ' +
          (space.windows.length ? space.windows.length + (space.windows.length === 1 ? ' window.' : ' windows.') : 'no windows.'));
      };

      body.appendChild(wrap);
      render();

      function onSpacesRequest(event) {
        var detail = event.detail || {};
        if (detail.action === 'save') {
          saveInput.focus();
          return;
        }
        if (detail.action === 'restore') showReview(detail.spaceId);
      }
      document.addEventListener('joshos:spaces', onSpacesRequest);
      return function () { document.removeEventListener('joshos:spaces', onSpacesRequest); };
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

      var reportGroups = JoshSamples.diagnosticGroups;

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
        JoshSamples.evidenceRows(group.evidenceIds).forEach(function (row) {
          var tr = el('tr');
          var th = el('th', null, row.label);
          th.scope = 'row';
          tr.appendChild(th);
          tr.appendChild(el('td', null, row.value));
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
          JoshSamples.evidenceRows(group.evidenceIds).forEach(function (row) { lines.push(row.label + ': ' + row.value); });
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

  /* ---------- Settings history (interface prototype) ---------- */

  function settingKeyLabel(key) {
    var labels = {
      theme: 'Theme', contrast: 'Contrast', accent: 'Accent', wallpaper: 'Wallpaper',
      reducedMotion: 'Reduced motion', calm: 'Calm mode', sound: 'Sound cues'
    };
    return labels[key] || key;
  }

  function settingDisplayValue(key, value) {
    if (typeof value === 'boolean') return value ? 'on' : 'off';
    return String(value);
  }

  function patchValueText(patch) {
    return Object.keys(patch || {}).map(function (key) {
      return settingKeyLabel(key) + ' ' + settingDisplayValue(key, patch[key]);
    }).join(' \u00b7 ');
  }

  function historyEntryChangeText(entry) {
    var keys = {};
    Object.keys(entry.before || {}).forEach(function (key) { keys[key] = true; });
    Object.keys(entry.after || {}).forEach(function (key) { keys[key] = true; });
    return Object.keys(keys).map(function (key) {
      return settingKeyLabel(key) + ' ' + settingDisplayValue(key, entry.before[key]) +
        ' \u2192 ' + settingDisplayValue(key, entry.after[key]);
    }).join(' \u00b7 ');
  }

  function historyTimeLabel(iso) {
    var date = new Date(iso);
    return isNaN(date.getTime()) ? 'sample time' : date.toLocaleString();
  }

  JoshOS.registerApp({
    id: 'history',
    name: 'Settings History',
    icon: 'history',
    width: 740,
    height: 620,
    inHome: false,
    capability: capability('Prototype', 'Preview, undo and redo supported appearance changes; local only.'),
    keywords: 'settings history undo redo preview migration rollback appearance',
    mount: function (body) {
      var wrap = el('div', 'app history-app');
      wrap.appendChild(el('p', 'eyebrow', 'Reversible appearance'));
      wrap.appendChild(el('h2', 'history-title', 'Settings history'));

      var distinction = el('div', 'inline-note prototype-note');
      distinction.appendChild(iconSpan('lock', 16, 'inline-icon'));
      var distinctionText = el('div');
      distinctionText.appendChild(el('strong', null, 'Settings undo is not a system rollback. '));
      distinctionText.appendChild(el('span', null,
        'This history changes supported browser appearance preferences only. It does not restore files, packages, hardware or a recovery snapshot. The Recovery prototype owns the separate system path.'));
      distinction.appendChild(distinctionText);
      wrap.appendChild(distinction);

      wrap.appendChild(el('div', 'inline-note',
        'Prototype only \u2014 undo and redo are local. Preview a previous state without committing it; nothing here is a backup of your documents.'));

      var content = el('div', 'history-content');
      wrap.appendChild(content);

      function stateRow(label, value) {
        var row = el('div', 'history-state-row');
        row.appendChild(el('dt', null, label));
        row.appendChild(el('dd', null, value));
        return row;
      }

      function previewButton(entry, previewPatch, label) {
        var button = el('button', 'btn ghost btn-small', label);
        button.type = 'button';
        button.onclick = function () {
          JoshOS.startSettingsPreview(previewPatch, entry.label);
        };
        return button;
      }

      function renderHistorySection(title, entries, mode) {
        var section = el('section', 'history-section');
        section.appendChild(el('h3', null, title + ' (' + entries.length + ')'));
        if (!entries.length) {
          section.appendChild(el('p', 'setting-hint', mode === 'undo'
            ? 'No supported settings changes yet.'
            : 'Nothing to redo.'));
          return section;
        }
        var list = el('ul', 'history-list');
        entries.slice().reverse().forEach(function (entry, index) {
          var item = el('li', 'history-entry');
          var head = el('div', 'history-entry-head');
          var titles = el('div');
          titles.appendChild(el('strong', null, entry.label));
          titles.appendChild(el('div', 'setting-hint',
            (entry.source || 'Settings') + ' \u00b7 ' + historyTimeLabel(entry.at)));
          head.appendChild(titles);
          if (mode === 'undo' && index === 0) {
            head.appendChild(el('span', 'badge badge-capability', 'Next to undo'));
          }
          item.appendChild(head);
          item.appendChild(el('p', 'setting-hint history-entry-change', historyEntryChangeText(entry)));
          var actions = el('div', 'history-entry-actions');
          actions.appendChild(previewButton(entry, mode === 'undo' ? entry.before : entry.after,
            mode === 'undo' ? 'Preview previous state' : 'Preview changed state'));
          item.appendChild(actions);
          list.appendChild(item);
        });
        section.appendChild(list);
        return section;
      }

      function render() {
        var snapshot = JoshOS.settingsSnapshot();
        var history = JoshOS.settingsHistory();
        var preview = JoshOS.settingsPreview();
        var migration = JoshOS.settingsMigration();
        content.innerHTML = '';

        var current = el('section', 'history-current');
        current.appendChild(el('h3', null, 'Current supported settings'));
        var dl = el('dl', 'history-state');
        dl.appendChild(stateRow('Theme', snapshot.theme));
        dl.appendChild(stateRow('Contrast', snapshot.contrast));
        dl.appendChild(stateRow('Accent', snapshot.accent));
        dl.appendChild(stateRow('Wallpaper', snapshot.wallpaper));
        dl.appendChild(stateRow('Reduced motion', snapshot.reducedMotion ? 'on' : 'off'));
        dl.appendChild(stateRow('Calm mode', snapshot.calm ? 'on' : 'off'));
        dl.appendChild(stateRow('Sound cues', snapshot.sound));
        current.appendChild(dl);
        current.appendChild(el('p', 'setting-hint', 'Reduced motion also follows the computer\u2019s system preference.'));
        content.appendChild(current);

        if (memoryMigration(migration)) content.appendChild(memoryMigration(migration));

        if (preview) {
          var banner = el('div', 'inline-note prototype-note history-preview-banner');
          var bannerText = el('div');
          bannerText.appendChild(el('strong', null, 'Previewing: ' + preview.label + '. '));
          bannerText.appendChild(el('span', null,
            'The saved history and committed settings have not changed. Stop the preview to return to the previous state.'));
          banner.appendChild(bannerText);
          var stop = el('button', 'btn ghost btn-small', 'Stop preview');
          stop.type = 'button';
          stop.onclick = function () { JoshOS.endSettingsPreview(); };
          banner.appendChild(stop);
          content.appendChild(banner);
        }

        var toolbar = el('div', 'history-toolbar');
        var undoTop = history.undo[history.undo.length - 1];
        var redoTop = history.redo[history.redo.length - 1];
        var undoButton = el('button', 'btn', undoTop ? 'Undo' : 'Nothing to undo');
        undoButton.type = 'button';
        undoButton.disabled = !undoTop;
        undoButton.onclick = function () { JoshOS.undoSetting(); };
        toolbar.appendChild(undoButton);
        var redoButton = el('button', 'btn ghost', redoTop ? 'Redo' : 'Nothing to redo');
        redoButton.type = 'button';
        redoButton.disabled = !redoTop;
        redoButton.onclick = function () { JoshOS.redoSetting(); };
        toolbar.appendChild(redoButton);
        var toolbarText = el('span', 'setting-hint', undoTop
          ? 'Next undo: ' + undoTop.label
          : 'Change a supported setting to start a history.');
        toolbar.appendChild(toolbarText);
        content.appendChild(toolbar);

        content.appendChild(renderHistorySection('Undo history', history.undo, 'undo'));
        content.appendChild(renderHistorySection('Redo history', history.redo, 'redo'));
      }

      // Render a persistent migration note when the boot migration changed legacy values.
      function memoryMigration(migration) {
        if (!migration || !migration.notes || !migration.notes.length) return null;
        var note = el('div', 'inline-note sample-label');
        var text = el('div');
        text.appendChild(el('strong', null, 'Migration applied. '));
        text.appendChild(el('span', null, migration.notes.join(' ')));
        note.appendChild(text);
        return note;
      }

      function onHistoryChange() { render(); }
      document.addEventListener('joshos:settings-history', onHistoryChange);
      render();
      body.appendChild(wrap);

      return function () {
        document.removeEventListener('joshos:settings-history', onHistoryChange);
        if (JoshOS.settingsPreview()) JoshOS.endSettingsPreview();
      };
    }
  });

  /* ---------- Workshop and delight (interface prototype) ---------- */

  function workshopRecipeDefaults() {
    var snapshot = JoshOS.settingsSnapshot();
    return {
      '$schema': 'josh-os.stage0.theme-recipe/v1',
      name: 'Current desktop',
      settings: {
        theme: snapshot.theme,
        contrast: snapshot.contrast,
        accent: snapshot.accent,
        wallpaper: snapshot.wallpaper,
        reducedMotion: snapshot.reducedMotion
      }
    };
  }

  function workshopRecipeText(recipe) {
    return JSON.stringify(recipe, null, 2) + '\n';
  }

  JoshOS.registerApp({
    id: 'workshop',
    name: 'Workshop',
    icon: 'workshop',
    width: 760,
    height: 620,
    capability: capability('Prototype', 'Safe local recipes and original sound/wallpaper packs; no arbitrary code.'),
    keywords: 'workshop theme recipe theme editor preview reset export calm sound wallpaper pack delight',
    mount: function (body) {
      var wrap = el('div', 'app workshop-app');
      wrap.appendChild(el('p', 'eyebrow', 'Safe local experiments'));
      wrap.appendChild(el('h2', 'workshop-title', 'Workshop'));
      wrap.appendChild(el('p', null,
        'Small, reversible experiments with documented appearance settings. Recipes are local JSON over whitelisted tokens; no arbitrary code, account, network or remote AI.'));

      var guardrails = el('div', 'inline-note prototype-note');
      guardrails.appendChild(iconSpan('lock', 16, 'inline-icon'));
      guardrails.appendChild(el('span', null,
        'Guardrails: only supported setting keys are accepted; unknown keys and code are rejected. Preview is non-committing; Apply records one settings-history entry. No AppFactory code or unlicensed assets are copied; the shared guardrail/licence contract remains upstream (#68).'));
      wrap.appendChild(guardrails);

      var editorLabel = el('label', 'space-form-label', 'Theme recipe (JSON)');
      editorLabel.htmlFor = 'workshop-recipe';
      wrap.appendChild(editorLabel);
      var editor = el('textarea', 'editor workshop-recipe');
      editor.id = 'workshop-recipe';
      editor.spellcheck = false;
      editor.setAttribute('aria-label', 'Theme recipe JSON (whitelisted settings only)');
      editor.value = workshopRecipeText(workshopRecipeDefaults());
      wrap.appendChild(editor);

      var status = el('p', 'setting-hint workshop-status');
      status.setAttribute('aria-live', 'polite');
      wrap.appendChild(status);

      var previewBanner = el('div', 'inline-note prototype-note workshop-preview');
      previewBanner.hidden = true;
      wrap.appendChild(previewBanner);

      var buttons = el('div', 'workshop-buttons');
      var previewButton = el('button', 'btn', 'Preview recipe');
      previewButton.type = 'button';
      var applyButton = el('button', 'btn ghost', 'Apply recipe');
      applyButton.type = 'button';
      var resetButton = el('button', 'btn ghost', 'Reset to current');
      resetButton.type = 'button';
      var exportButton = el('button', 'btn ghost', 'Export JSON');
      exportButton.type = 'button';
      [previewButton, applyButton, resetButton, exportButton].forEach(function (button) {
        buttons.appendChild(button);
      });
      wrap.appendChild(buttons);

      function parseEditor() {
        var parsed;
        try {
          parsed = JSON.parse(editor.value);
        } catch (error) {
          return { ok: false, errors: ['Recipe is not valid JSON: ' + error.message] };
        }
        var validation = JoshOS.validateSettingsRecipe(parsed);
        if (!validation.ok) return { ok: false, errors: validation.errors, parsed: parsed };
        return { ok: true, errors: [], parsed: parsed, patch: validation.patch };
      }

      function recipeTitle(parsed) {
        return parsed && typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim().slice(0, 60)
          : 'Workshop recipe';
      }

      function syncPreview() {
        var preview = JoshOS.settingsPreview();
        if (!preview) {
          previewBanner.hidden = true;
          previewBanner.innerHTML = '';
          return;
        }
        previewBanner.hidden = false;
        previewBanner.innerHTML = '';
        var text = el('div');
        text.appendChild(el('strong', null, 'Previewing: ' + preview.label + '. '));
        text.appendChild(el('span', null, 'Not committed. Stop the preview to return to the last committed settings.'));
        previewBanner.appendChild(text);
        var stop = el('button', 'btn ghost btn-small', 'Stop preview');
        stop.type = 'button';
        stop.onclick = function () { JoshOS.endSettingsPreview(); };
        previewBanner.appendChild(stop);
      }

      function setStatus(message) { status.textContent = message; }

      function previewRecipe() {
        var parsed = parseEditor();
        if (!parsed.ok) {
          setStatus(parsed.errors.join(' '));
          return false;
        }
        var result = JoshOS.previewSettingsRecipe(parsed.parsed, recipeTitle(parsed.parsed));
        if (!result.ok) {
          setStatus((result.errors || ['Recipe could not be previewed.']).join(' '));
          return false;
        }
        setStatus('Previewing recipe. Nothing is committed until Apply.');
        return true;
      }

      function applyRecipe() {
        var parsed = parseEditor();
        if (!parsed.ok) {
          setStatus(parsed.errors.join(' '));
          return false;
        }
        var result = JoshOS.applySettingsRecipe(parsed.parsed, { source: 'Workshop' });
        if (!result.ok) {
          setStatus((result.errors || ['Recipe could not be applied.']).join(' '));
          return false;
        }
        setStatus(result.changed
          ? 'Applied recipe. Undo is available in Settings history.'
          : 'Recipe already matches the current settings.');
        return true;
      }

      function resetRecipe() {
        JoshOS.endSettingsPreview();
        editor.value = workshopRecipeText(workshopRecipeDefaults());
        setStatus('Recipe reset to the current committed settings.');
      }

      function exportRecipe() {
        var parsed = parseEditor();
        if (!parsed.ok) {
          setStatus(parsed.errors.join(' '));
          return;
        }
        var exportObject = parsed.parsed.settings
          ? parsed.parsed
          : { '$schema': 'josh-os.stage0.theme-recipe/v1', name: 'Workshop recipe', settings: parsed.patch };
        var blob = new Blob([workshopRecipeText(exportObject)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = 'josh-workshop-recipe.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 0);
        setStatus('Exported the recipe as a local JSON download.');
      }

      previewButton.onclick = previewRecipe;
      applyButton.onclick = applyRecipe;
      resetButton.onclick = resetRecipe;
      exportButton.onclick = exportRecipe;

      var sampleRow = el('div', 'workshop-samples');
      JoshSamples.workshopRecipes.forEach(function (sample) {
        var sampleButton = el('button', 'btn ghost btn-small', 'Load & preview: ' + sample.name);
        sampleButton.type = 'button';
        sampleButton.onclick = function () {
          editor.value = workshopRecipeText(sample.recipe);
          setStatus('Loaded ' + sample.name + ' \u2014 ' + sample.description);
          previewRecipe();
        };
        sampleRow.appendChild(sampleButton);
      });
      wrap.appendChild(sampleRow);
      wrap.appendChild(el('p', 'setting-hint',
        'Sample recipes are labelled sample data. They only change the whitelisted appearance settings shown in the editor.'));

      wrap.appendChild(el('h3', null, 'Delight packs'));
      var delight = el('div', 'workshop-delight');

      var wallpaperBlock = el('div', 'workshop-delight-block');
      wallpaperBlock.appendChild(el('h4', null, 'Original wallpaper pack'));
      wallpaperBlock.appendChild(el('p', 'setting-hint',
        'Four token-driven wallpapers with no downloaded assets. Choose one in the recipe or in Settings.'));
      var wallpaperRow = el('div', 'workshop-wallpaper-row');
      ['dusk', 'ember', 'canopy', 'paper'].forEach(function (name) {
        var button = el('button', 'workshop-wallpaper');
        button.type = 'button';
        button.setAttribute('aria-label', 'Use ' + name + ' wallpaper in the recipe');
        var swatch = el('span', 'workshop-wallpaper-swatch');
        swatch.style.background = 'var(--wallpaper-' + name + ')';
        button.appendChild(swatch);
        button.appendChild(el('span', null, name));
        button.onclick = function () {
          var parsed;
          try { parsed = JSON.parse(editor.value); } catch (error) { parsed = workshopRecipeDefaults(); }
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) parsed = workshopRecipeDefaults();
          if (!parsed.settings) {
            var next = workshopRecipeDefaults();
            next.settings = parsed;
            parsed = next;
          }
          parsed.settings.wallpaper = name;
          editor.value = workshopRecipeText(parsed);
          setStatus('Set wallpaper to ' + name + ' in the recipe. Preview or Apply to try it.');
        };
        wallpaperRow.appendChild(button);
      });
      wallpaperBlock.appendChild(wallpaperRow);
      delight.appendChild(wallpaperBlock);

      var calmBlock = el('div', 'workshop-delight-block');
      calmBlock.appendChild(el('h4', null, 'Calm and sound'));
      calmBlock.appendChild(el('p', 'setting-hint',
        'Calm mode suppresses nonessential notifications and sound. Sound cues are an optional original synthesized chime.'));
      var calmButton = el('button', 'btn ghost btn-small', 'Calm mode');
      calmButton.type = 'button';
      function syncCalm() {
        calmButton.setAttribute('aria-pressed', JoshOS.calmMode() ? 'true' : 'false');
        calmButton.textContent = JoshOS.calmMode() ? 'Calm mode: on' : 'Calm mode: off';
      }
      calmButton.onclick = function () { JoshOS.setCalmMode(!JoshOS.calmMode(), 'Workshop'); syncCalm(); };
      calmBlock.appendChild(calmButton);
      var soundRow = el('div', 'workshop-sound-row');
      var soundOff = el('button', 'btn ghost btn-small', 'Sound: off');
      soundOff.type = 'button';
      var soundChime = el('button', 'btn ghost btn-small', 'Sound: soft chime');
      soundChime.type = 'button';
      var testSound = el('button', 'btn ghost btn-small', 'Preview chime');
      testSound.type = 'button';
      function syncSound() {
        soundOff.setAttribute('aria-pressed', JoshOS.soundPack() === 'off' ? 'true' : 'false');
        soundChime.setAttribute('aria-pressed', JoshOS.soundPack() === 'chime' ? 'true' : 'false');
        testSound.disabled = JoshOS.calmMode();
        testSound.title = JoshOS.calmMode() ? 'Calm mode suppresses sound previews.' : 'Play the original chime once.';
      }
      soundOff.onclick = function () { JoshOS.setSoundPack('off', 'Workshop'); syncSound(); };
      soundChime.onclick = function () { JoshOS.setSoundPack('chime', 'Workshop'); syncSound(); };
      testSound.onclick = function () {
        if (JoshOS.playSoundCue(true)) setStatus('Played the original chime preview.');
        else setStatus('Sound preview is suppressed by calm mode or unavailable in this browser.');
      };
      [soundOff, soundChime, testSound].forEach(function (button) { soundRow.appendChild(button); });
      calmBlock.appendChild(soundRow);
      delight.appendChild(calmBlock);
      wrap.appendChild(delight);

      wrap.appendChild(el('h3', null, 'Workshop guardrails'));
      var guardrailList = el('ul', 'workshop-guardrails');
      [
        'Only supported appearance keys are accepted; unknown keys and code are rejected.',
        'Preview is local and reversible; Apply records one settings-history entry.',
        'No arbitrary JavaScript, shell, filesystem, account or network access.',
        'No remote AI. The editor is a deterministic local JSON form.',
        'The original chime is synthesized in the browser; no audio asset is downloaded.',
        'AppFactory/Workshop guardrail and licence review remains upstream (#68); no unlicensed code is copied.'
      ].forEach(function (text) { guardrailList.appendChild(el('li', null, text)); });
      wrap.appendChild(guardrailList);

      function syncWorkshop() {
        syncPreview();
        syncCalm();
        syncSound();
      }
      function onSettingsHistory() { syncWorkshop(); }
      document.addEventListener('joshos:settings-history', onSettingsHistory);
      syncWorkshop();

      body.appendChild(wrap);

      return function () {
        document.removeEventListener('joshos:settings-history', onSettingsHistory);
        var historyOpen = JoshOS.windows().some(function (win) { return win.appId === 'history'; });
        if (JoshOS.settingsPreview() && !historyOpen) JoshOS.endSettingsPreview();
      };
    }
  });

  /* ---------- boot once the DOM is ready ---------- */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', JoshOS.boot);
  } else {
    JoshOS.boot();
  }
})();
