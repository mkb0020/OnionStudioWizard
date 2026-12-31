/* ONION STUDIO WIZARD - TOOL SIDE OF THE BRIDGE
   INCLUDE IN A TOOL WITH:  <script src="js/oswClient.js"></script>   (THE TOOLS' <base href="../"> MAKES THAT PATH WORK)
   A CLASSIC SCRIPT ON PURPOSE: THE TOOLS ARE PLAIN SINGLE-FILE PAGES, NOT MODULES.

   OSWClient.hosted                       true WHEN RUNNING INSIDE THE WIZARD, false WHEN OPENED ON ITS OWN
   OSWClient.library.info()               { root, kind, itemCount, error, ... }
   OSWClient.library.list({type, character})   -> [item]       type: 'part' | 'accessory' | 'view'
   OSWClient.library.get(id)              -> item
   OSWClient.library.readImage(id)        -> Blob (image/png)
   OSWClient.library.save({type, name, blob, id?, character?, view?, tags?, meta?})  -> item
                                          blob = a PNG Blob (OSWClient.canvasToPng(canvas) MAKES ONE)
                                          id of an existing item = overwrite it; no id = a new item
                                          type 'view' needs character + view (ALWAYS OVERWRITES THAT VIEW)
   OSWClient.library.update(id, {name, tags, meta})
   OSWClient.library.remove(id)
   OSWClient.library.scan()               -> { missing: [id], untracked: [{file,type,name}] }
   OSWClient.library.character.list()     -> [character slug]           (FOLDERS UNDER library/characters/)
   OSWClient.library.character.get(slug)  -> object | null              (characters/<slug>/character.json)
   OSWClient.library.character.save(slug, object)                       (FREE-FORM JSON OBJECT, MAX 1 MB)
   OSWClient.library.map.list()           -> [map slug]                 (library/maps/<slug>.json, TILE LAB MAPS)
   OSWClient.library.map.get(slug)        -> object | null
   OSWClient.library.map.save(slug, obj)                                (FREE-FORM JSON OBJECT, MAX 1 MB)
   OSWClient.library.cape.list()          -> [cape slug]                (library/capes/<slug>.json, CAPE LAB SETTINGS)
   OSWClient.library.cape.get(slug)       -> object | null
   OSWClient.library.cape.save(slug, obj)                               (FREE-FORM JSON OBJECT, MAX 1 MB)
   OSWClient.library.pose.list()          -> [pose slug]                (library/poses/<slug>.json, POSE RIG POSES)
   OSWClient.library.pose.get(slug)       -> object | null
   OSWClient.library.pose.save(slug, obj)                               (FREE-FORM JSON OBJECT, MAX 1 MB)
   OSWClient.library.pose.remove(slug)
   OSWClient.library.music.get(name)      -> object | null              (library/music/<name>.json, e.g. 'mixPresets' FROM THE DJ BOOTH)
   OSWClient.library.music.save(name, obj)                              (FREE-FORM JSON OBJECT, MAX 1 MB)
   OSWClient.exports.info()               -> { dir, isDefault, defaultDir }      WHERE EXPORTS GO (DEFAULT <OneDrive>/OnionStudioWizardExports IF IT EXISTS, ELSE <Downloads>/Onion Studio Wizard)
   OSWClient.exports.save({name, blob})   -> { path }      WRITES THE FILE THERE (SAME NAME = OVERWRITE). NO BROWSER DOWNLOAD, SO NO
                                          "DOWNLOAD MULTIPLE FILES?" PROMPT. FAILS WITH "NOT_DESKTOP" IN A PLAIN BROWSER: FALL BACK TO A DOWNLOAD.
   OSWClient.exports.chooseDir()          -> info (+ cancelled: true IF THE PICKER WAS CLOSED)
   OSWClient.exports.resetDir()           -> info          BACK TO THE DEFAULT FOLDER
   OSWClient.exports.openDir()            OPENS THE FOLDER IN EXPLORER
   OSWClient.canvasPop.open()             OPENS THE DRAWING TOOL'S FULL-CANVAS VIEW AS ITS OWN WINDOW (tools/canvasPop.html; PICTURE
                                          GOES OVER BroadcastChannel 'osw-canvas-pop'). FAILS WITH "NOT_DESKTOP" IN A PLAIN BROWSER.
   OSWClient.canvasPop.close()
   OSWClient.on('export.changed', fn)     fn(info) WHEN THE FOLDER CHANGES (FROM ANY TOOL)
   OSWClient.on('library.changed', fn)    fn({kind:'added'|'updated'|'removed'|'adopted'|'root'|'character'|'map'|'cape'|'pose', id?})
   OSWClient.off(name, fn)

   EVERY CALL RETURNS A PROMISE. ERRORS ARE Error OBJECTS WHOSE MESSAGE STARTS WITH A CODE ("NOT_PNG: ...",
   "NOT_FOUND: ...", "NOT_HOSTED", "TIMEOUT: ...") SO A TOOL CAN TELL THEM APART. */
(function () {
  'use strict';

  var hosted = window.parent !== window;
  var origin = window.location.origin;
  var target = origin === 'null' ? '*' : origin;
  var pending = {};
  var listeners = {};
  var seq = 0;
  var TIMEOUT_MS = 30000;

  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.osw !== 1 || e.source !== window.parent || e.origin !== origin) return;
    if (m.kind === 'response') {
      var p = pending[m.id];
      if (!p) return;
      delete pending[m.id];
      clearTimeout(p.timer);
      if (m.ok) p.resolve(m.result); else p.reject(new Error(m.error || 'UNKNOWN: request failed'));
    } else if (m.kind === 'event') {
      (listeners[m.name] || []).slice().forEach(function (fn) { try { fn(m.payload); } catch (err) { console.error(err); } });
    }
  });

  function request(type, args, timeoutMs) {
    if (!hosted) return Promise.reject(new Error('NOT_HOSTED: this tool is not running inside Onion Studio Wizard'));
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      var timer = setTimeout(function () { delete pending[id]; reject(new Error('TIMEOUT: no answer from the Wizard for ' + type)); }, timeoutMs || TIMEOUT_MS);
      pending[id] = { resolve: resolve, reject: reject, timer: timer };
      window.parent.postMessage({ osw: 1, kind: 'request', id: id, type: type, args: args || {} }, target);
    });
  }

  window.OSWClient = {
    hosted: hosted,
    library: {
      info: function () { return request('library.info'); },
      list: function (opts) { return request('library.list', opts || {}); },
      get: function (id) { return request('library.get', { id: id }); },
      readImage: function (id) { return request('library.readImage', { id: id }); },
      save: function (opts) { return request('library.save', opts); },
      update: function (id, patch) { return request('library.update', { id: id, patch: patch }); },
      remove: function (id) { return request('library.remove', { id: id }); },
      scan: function () { return request('library.scan'); },
      map: {
        list: function () { return request('library.map.list'); },
        get: function (slug) { return request('library.map.get', { map: slug }); },
        save: function (slug, data) { return request('library.map.save', { map: slug, data: data }); },
      },
      cape: {
        list: function () { return request('library.cape.list'); },
        get: function (slug) { return request('library.cape.get', { cape: slug }); },
        save: function (slug, data) { return request('library.cape.save', { cape: slug, data: data }); },
      },
      pose: {
        list: function () { return request('library.pose.list'); },
        get: function (slug) { return request('library.pose.get', { pose: slug }); },
        save: function (slug, data) { return request('library.pose.save', { pose: slug, data: data }); },
        remove: function (slug) { return request('library.pose.remove', { pose: slug }); },
      },
      music: {
        get: function (name) { return request('library.music.get', { name: name }); },
        save: function (name, data) { return request('library.music.save', { name: name, data: data }); },
      },
      character: {
        list: function () { return request('library.character.list'); },
        get: function (slug) { return request('library.character.get', { character: slug }); },
        save: function (slug, data) { return request('library.character.save', { character: slug, data: data }); },
      },
    },
    exports: {
      info: function () { return request('export.info'); },
      save: function (opts) { return request('export.save', opts, 120000); },
      chooseDir: function () { return request('export.chooseDir', {}, 600000); },   // WAITS FOR THE USER IN THE PICKER
      resetDir: function () { return request('export.resetDir'); },
      openDir: function () { return request('export.openDir'); },
    },
    canvasPop: {
      open: function () { return request('window.canvasPop.open', {}, 15000); },
      close: function () { return request('window.canvasPop.close', {}, 15000); },
    },
    on: function (name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
    off: function (name, fn) { listeners[name] = (listeners[name] || []).filter(function (f) { return f !== fn; }); },
    canvasToPng: function (canvas) {
      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (b) { if (b) resolve(b); else reject(new Error('BAD_DATA: the canvas could not be turned into a PNG')); }, 'image/png');
      });
    },
  };
})();
