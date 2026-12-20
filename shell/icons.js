/* Josh OS icon set.
 *
 * Original, small, stroke-first symbols. They are inline SVG so the shell has
 * no external asset dependency and the same shapes can be lifted into native
 * code later. The sunrise mark is the Josh OS signature.
 */

var JoshIcons = (function () {
  'use strict';

  var PATHS = {
    mark:
      '<path d="M4 16.4c2.5-4.1 5.2-6.2 8-6.2s5.5 2.1 8 6.2"/>' +
      '<path d="M3 20h18"/>' +
      '<circle cx="12" cy="6.5" r="1.9" fill="currentColor" stroke="none"/>',
    home:
      '<path d="M4 11.5 12 4.8l8 6.7"/>' +
      '<path d="M6.4 10.4V19h11.2v-8.6"/>' +
      '<path d="M10.1 19v-4.8h3.8V19"/>',
    files:
      '<path d="M3.5 7.5h5.7l2 2h9.3v9.1h-17z"/>' +
      '<path d="M3.5 7.5V5.9h5.2l2 2"/>',
    file:
      '<path d="M6 3.5h7l5 5v12H6z"/>' +
      '<path d="M13 3.5v5h5"/>',
    terminal:
      '<rect x="3.5" y="5" width="17" height="14" rx="2.6"/>' +
      '<path d="m7.4 9.9 3.1 2.3-3.1 2.3"/>' +
      '<path d="M12.4 14.6h4.1"/>',
    editor:
      '<path d="m4.6 19.3 4.4-1 8.7-8.7-3.4-3.4-8.7 8.7z"/>' +
      '<path d="m14.3 6.2 3.4 3.4"/>' +
      '<path d="M13.8 20h5.6"/>',
    settings:
      '<path d="M4 7h5.6"/><circle cx="12.4" cy="7" r="2.5"/><path d="M14.9 7H20"/>' +
      '<path d="M4 12h8.5"/><circle cx="15.4" cy="12" r="2.5"/><path d="M17.9 12H20"/>' +
      '<path d="M4 17h2.2"/><circle cx="9" cy="17" r="2.5"/><path d="M11.5 17H20"/>',
    explain:
      '<path d="M9 18.2h6"/>' +
      '<path d="M9.6 21h4.8"/>' +
      '<path d="M8.2 14.7a6.2 6.2 0 1 1 7.6 0c-.7.5-1.1 1.2-1.3 2.1H9.5c-.2-.9-.6-1.6-1.3-2.1z"/>',
    spaces:
      '<rect x="4" y="4" width="13" height="13" rx="2"/>' +
      '<path d="M8 20h10a2 2 0 0 0 2-2V8"/>',
    display:
      '<rect x="3.5" y="5" width="17" height="11" rx="2.2"/>' +
      '<path d="M8 19h8"/><path d="M12 16v3"/>',
    audio:
      '<path d="M5 10h3l4-3v10l-4-3H5z"/>' +
      '<path d="M15 9.5a3.5 3.5 0 0 1 0 5"/><path d="M17.4 7a7 7 0 0 1 0 10"/>',
    network:
      '<circle cx="12" cy="12" r="8.5"/>' +
      '<path d="M3.7 12h16.6"/>' +
      '<path d="M12 3.5c2.5 2.4 3.8 5.3 3.8 8.5s-1.3 6.1-3.8 8.5c-2.5-2.4-3.8-5.3-3.8-8.5s1.3-6.1 3.8-8.5z"/>',
    recovery:
      '<path d="M12 3.4 19 6v5.4c0 4.3-2.8 7.4-7 9.2-4.2-1.8-7-4.9-7-9.2V6z"/>' +
      '<path d="m8.8 11.8 2.2 2.2 4.3-4.4"/>',
    history:
      '<path d="M4.8 12a7.2 7.2 0 1 0 2.2-5.1"/>' +
      '<path d="M4.4 6.2v4h4"/>' +
      '<path d="M12 8.2V12l2.8 1.7"/>',
    workshop:
      '<path d="m14.7 5.2 4.1 4.1"/>' +
      '<path d="M4.5 19.5c2-.2 3.8-.9 5.3-2.4l5.6-5.6-2.9-2.9-5.6 5.6c-1.5 1.5-2.2 3.3-2.4 5.3z"/>' +
      '<path d="M18.2 14.5v3M16.7 16h3"/>',
    calm:
      '<path d="M19.5 14.7A7.8 7.8 0 0 1 9.3 4.5a7.8 7.8 0 1 0 10.2 10.2z"/>',
    info:
      '<circle cx="12" cy="12" r="9"/>' +
      '<path d="M12 10.8v6.1"/>' +
      '<circle cx="12" cy="7.4" r="1" fill="currentColor" stroke="none"/>',
    search:
      '<circle cx="10.6" cy="10.6" r="6.4"/>' +
      '<path d="m15.4 15.4 4.1 4.1"/>',
    tour:
      '<path d="M12 3.3c.6 4.7 3.5 7.6 8.2 8.2-4.7.6-7.6 3.5-8.2 8.2-.6-4.7-3.5-7.6-8.2-8.2 4.7-.6 7.6-3.5 8.2-8.2z"/>',
    theme:
      '<circle cx="12" cy="12" r="3.8"/>' +
      '<path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/>',
    close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
    minimise: '<path d="M6.5 12h11"/>',
    maximise: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.8"/>',
    check: '<path d="m5.5 12.4 4 4 9-9"/>',
    lock:
      '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/>' +
      '<path d="M8.5 10.5V8.2a3.5 3.5 0 0 1 7 0v2.3"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    arrow: '<path d="M5 12h13M13 7l5 5-5 5"/>'
  };

  function svg(name, size, cls) {
    var body = PATHS[name] || PATHS.info;
    var s = size || 24;
    return '<svg class="josh-icon' + (cls ? ' ' + cls : '') +
      '" width="' + s + '" height="' + s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      body + '</svg>';
  }

  function render(target, name, size, cls) {
    if (target) target.innerHTML = svg(name, size, cls);
  }

  return { svg: svg, render: render, names: Object.keys(PATHS) };
})();
