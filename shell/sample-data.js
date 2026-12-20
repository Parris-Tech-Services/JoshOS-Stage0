/* Stage 0 sample evidence and Explain-mode content.
 *
 * Everything here is labelled sample data for interface prototypes. Nothing is
 * read from hardware, logs, a user account or the network. The `sample:*`
 * evidence keys are Stage 0 UI placeholders: canonical registry IDs and the
 * Crash Doctor diagnostic schema are owned upstream (issue #68), and the single
 * support-export wrapper is owned by HW-01 (issue #61).
 */

var JoshSamples = (function () {
  'use strict';

  var schemaNote =
    'Stage 0 sample evidence shape. Canonical registry IDs and the Crash Doctor collector/schema are upstream (#68); support export is HW-01 (#61).';

  var evidence = {
    'sample-build': { label: 'Build', value: 'sample: josh-os-stage0 2026.12 preview' },
    'sample-session': { label: 'Session', value: 'sample: josh-session, browser prototype' },
    'sample-uptime': { label: 'Uptime', value: 'sample: 0 hours 14 minutes' },

    'sample-device': { label: 'Device', value: 'sample: reference laptop, 8 GiB RAM' },
    'sample-graphics-driver': { label: 'Graphics driver', value: 'sample: i915 with Mesa, not detected' },
    'sample-renderer': { label: 'Renderer', value: 'sample: software Pixman, illustrative' },
    'sample-display-mode': { label: 'Display mode', value: 'sample: internal panel, 1024x768, scale 1' },

    'sample-audio-server': { label: 'Audio server', value: 'sample: PipeWire session, illustrative' },
    'sample-audio-output': { label: 'Default output', value: 'sample: internal speakers' },
    'sample-audio-mute': { label: 'Output state', value: 'sample: muted' },

    'sample-network-manager': { label: 'Network manager', value: 'sample: NetworkManager, illustrative' },
    'sample-wifi-state': { label: 'Wi-Fi', value: 'sample: associated with a network (name withheld)' },
    'sample-dns': { label: 'DNS / route', value: 'sample: resolver has no nameserver, route present' },

    'sample-input': { label: 'Input', value: 'sample: internal keyboard, USB mouse' },
    'sample-storage': { label: 'Storage', value: 'sample: read-only live medium' },
    'sample-usb': { label: 'USB topology', value: 'sample: one hub, three ports (illustrative)' },

    'sample-timezone': { label: 'Timezone', value: 'sample: Australia/Sydney, illustrative' },
    'sample-time-sync': { label: 'Time sync', value: 'sample: NTP configured, not measured' },
    'sample-locale': { label: 'Locale', value: 'sample: en-AU' }
  };

  var diagnosticGroups = [
    { id: 'build', title: 'Build and session', evidenceIds: ['sample-build', 'sample-session', 'sample-uptime'] },
    { id: 'graphics', title: 'Display and graphics', evidenceIds: ['sample-device', 'sample-graphics-driver', 'sample-renderer', 'sample-display-mode'] },
    { id: 'audio', title: 'Audio', evidenceIds: ['sample-audio-server', 'sample-audio-output', 'sample-audio-mute'] },
    { id: 'network', title: 'Network', evidenceIds: ['sample-network-manager', 'sample-wifi-state', 'sample-dns'] },
    { id: 'input', title: 'Input and storage', evidenceIds: ['sample-input', 'sample-storage', 'sample-usb'] },
    { id: 'time', title: 'Time and locale', evidenceIds: ['sample-timezone', 'sample-time-sync', 'sample-locale'] }
  ];

  var explain = {
    display: {
      id: 'display',
      title: 'Display',
      icon: 'display',
      summary: 'Two sample questions about the compositor display state. The explanation cites labelled sample evidence and names its limits.',
      questions: [
        {
          id: 'display-mode',
          question: 'Why is the desktop using 1024x768?',
          answer: 'The sample session reports a 1024x768 mode at scale 1 on the internal panel. In this prototype that is sample evidence, not a reading from your computer. It could be the chosen mode, or the compositor may have fallen back after a connector was unavailable.',
          evidenceIds: ['sample-display-mode', 'sample-session', 'sample-device'],
          owner: 'The compositor display configuration and the kernel DRM driver (i915 in this sample).',
          reversible: 'Changing display mode is reversible and does not touch user files. A real implementation should offer a timed revert so a blank screen cannot lock the user out.',
          steps: [
            'Open the display section of Settings (not implemented in this browser prototype).',
            'Compare the active connector and scale with the sample report.',
            'Re-read the report after re-plugging the external display (HW-08).',
            'If the mode was forced after a failed session, prefer previous-known-good or safe graphics rather than a hard power cycle.'
          ],
          logs: [
            '[sample] output internal: 1024x768@60, scale 1',
            '[sample] output external: not detected (illustrative)'
          ],
          limits: 'This does not identify a faulty panel or GPU.'
        },
        {
          id: 'display-corruption',
          question: 'Why did the image corrupt after switching virtual terminals?',
          answer: 'The sample evidence records a software renderer and a generic i915 driver. That is consistent with the canonical T61 symptom (graphics corruption while the text console stayed readable), but it is not proof of the cause. The canonical notes keep driver, compositor renderer, GPU hardware and memory pressure as separate hypotheses.',
          evidenceIds: ['sample-renderer', 'sample-graphics-driver', 'sample-device'],
          owner: 'Compositor renderer, kernel DRM driver and, if translation changes the picture, GPU firmware. Stage 0 hardware recovery is owned upstream.',
          reversible: 'A safe-graphics boot or previous-known-good session is reversible for system settings; user files stay untouched. This page cannot apply either.',
          steps: [
            'Use the Recovery prototype safe-graphics plan (HW-02) to understand the proposed fallback; it is not applied here.',
            'Compare internal-panel and external-VGA evidence before and after a VT switch (HW-02).',
            'Keep the text console path available; do not assume a software-rendered browser pass fixes a Wayland defect.'
          ],
          logs: [
            '[sample] renderer: software Pixman',
            '[sample] josh-session: started with sample flags',
            '[sample] console: readable while graphics session showed mixed blocks'
          ],
          limits: 'This is an explanation over labelled sample evidence. It does not establish root cause and cannot reproduce the T61 fault in a browser.'
        }
      ]
    },
    audio: {
      id: 'audio',
      title: 'Audio',
      icon: 'audio',
      summary: 'Two sample questions about the audio output state. No audio is played or measured.',
      questions: [
        {
          id: 'audio-no-output',
          question: 'Why is there no sound?',
          answer: 'The sample report shows the default output on internal speakers and the output state as muted. That would explain silence if the evidence were live; here it is labelled sample data. PipeWire and the session audio policy would own the real state.',
          evidenceIds: ['sample-audio-server', 'sample-audio-output', 'sample-audio-mute'],
          owner: 'PipeWire and the session audio policy, with the hardware codec driver below them.',
          reversible: 'Unmuting or choosing another output is reversible and does not delete files. A real UI should preview the output and restore the previous selection on failure.',
          steps: [
            'Check the output device and mute state in Sound settings (not implemented in this prototype).',
            'Select the internal speakers explicitly and retry the sample tone only after a real audio backend exists.',
            'If the wrong device is selected, switch back; do not assume hardware failure from one sample.'
          ],
          logs: [
            '[sample] default sink: internal speakers',
            '[sample] mute: true',
            '[sample] client: browser prototype (no audio graph)'
          ],
          limits: 'No audio is played, measured or decoded by this page.'
        },
        {
          id: 'audio-switch',
          question: 'Why did sound move to a different output?',
          answer: 'PipeWire can move a stream when a new sink appears or the previous device disappears. The sample evidence names the default output but not a live routing table, so this explanation cannot say which event happened.',
          evidenceIds: ['sample-audio-server', 'sample-audio-output'],
          owner: 'PipeWire routing and the session device policy.',
          reversible: 'Choosing output again is reversible; a real implementation should show the previous sink and offer a timed revert.',
          steps: [
            'Look for a recently connected HDMI or Bluetooth sink in the sample report (HW-09).',
            'Select the intended output and verify the next track, not just the first sound.',
            'Keep the choice local to the session unless the user explicitly sets a default.'
          ],
          logs: [
            '[sample] default sink: internal speakers',
            '[sample] routing table: not included in this sample'
          ],
          limits: 'No Bluetooth or HDMI device is read here.'
        }
      ]
    },
    network: {
      id: 'network',
      title: 'Network',
      icon: 'network',
      summary: 'Two sample questions about connection state and the prototype boundary. No network request is made.',
      questions: [
        {
          id: 'network-no-internet',
          question: 'Why is Wi-Fi connected but web pages fail?',
          answer: 'The sample evidence shows Wi-Fi associated while the resolver has no nameserver. Association is not the same as a working route or DNS. NetworkManager and systemd-resolved own the real connection, route and resolver.',
          evidenceIds: ['sample-network-manager', 'sample-wifi-state', 'sample-dns'],
          owner: 'NetworkManager for the link/profile and systemd-resolved for DNS; the browser/network control service is the client.',
          reversible: 'Reconnecting or changing DNS is reversible. Re-enter a Wi-Fi passphrase only in the real image, never in this prototype; no credential is requested here.',
          steps: [
            'Confirm the saved network and association in a real network panel (not this page).',
            'Compare route and resolver evidence before assuming the access point is at fault.',
            'Read the sample report; if DNS is empty, reconnect or set a resolver in the booted image.',
            'Capture a redacted HW-01 support export only after review.'
          ],
          logs: [
            '[sample] wifi: associated',
            '[sample] address: present',
            '[sample] resolver: no nameserver',
            '[sample] route: default present'
          ],
          limits: 'This page makes no network request and cannot test connectivity.'
        },
        {
          id: 'network-controls-disabled',
          question: 'Why are the network controls disabled here?',
          answer: 'The Settings network controls are a real capability only in the booted Josh OS image. This browser page has no connection to NetworkManager, so the service is marked image-backed and the controls stay unavailable. The disabled state is truthful, not a failure.',
          evidenceIds: ['sample-network-manager', 'sample-session'],
          owner: 'The Stage 0 network-control service in the booted image; this browser shell has no equivalent backend.',
          reversible: 'No setting is changed when the controls are unavailable. In the image, reconnect and Wi-Fi radio actions remain reversible.',
          steps: [
            'Open the booted Stage 0 image to use the image-backed NetworkManager controls.',
            'In this page, use Explain and the sample report only; never enter a passphrase into a placeholder.',
            'Keep the network control state explicit rather than showing a fake connected state.'
          ],
          logs: [
            '[sample] network service: not connected to this page',
            '[sample] API contract: image-backed only'
          ],
          limits: 'No SSID, IP address, password or credential is read, stored or displayed by this prototype.'
        }
      ]
    }
  };


  var workshopRecipes = [
    {
      id: 'sample-morning-paper',
      name: 'Sample \u00b7 Morning Paper',
      description: 'Illustrative light recipe using the paper wallpaper and warm accent.',
      recipe: {
        '$schema': 'josh-os.stage0.theme-recipe/v1',
        name: 'Sample \u00b7 Morning Paper',
        settings: {
          theme: 'light',
          contrast: 'normal',
          accent: 'amber',
          wallpaper: 'paper',
          reducedMotion: false
        }
      }
    },
    {
      id: 'sample-jade-focus',
      name: 'Sample \u00b7 Jade Focus',
      description: 'Illustrative dark recipe using the canopy wallpaper, jade accent and reduced motion.',
      recipe: {
        '$schema': 'josh-os.stage0.theme-recipe/v1',
        name: 'Sample \u00b7 Jade Focus',
        settings: {
          theme: 'dark',
          contrast: 'normal',
          accent: 'jade',
          wallpaper: 'canopy',
          reducedMotion: true
        }
      }
    }
  ];

  function evidenceRows(ids) {
    return (ids || []).map(function (id) {
      var item = evidence[id];
      return item ? { id: id, label: item.label, value: item.value } : { id: id, label: id, value: 'sample: unavailable' };
    });
  }

  return {
    schemaNote: schemaNote,
    evidence: evidence,
    diagnosticGroups: diagnosticGroups,
    explain: explain,
    workshopRecipes: workshopRecipes,
    evidenceRows: evidenceRows
  };
})();
