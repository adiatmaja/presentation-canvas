/* prototype-canvas 0.5.1 | MIT | the rules are in README.md beside this file */
(() => {
  'use strict';

  // ==========================================================================
  // 1. Contract
  // ==========================================================================
  const VERSION = '0.5.1';
  const P = 'data-proto-';
  const BOARD_ATTRS = ['paths', 'section', 'frame', 'name', 'status', 'states', 'below', 'note', 'when',
    'question', 'to', 'kind', 'action', 'label', 'requires', 'needs-choice', 'option', 'needs-input',
    'off-when', 'tab', 'panel', 'scroll', 'shot', 'hotspot'];
  const KIT_ATTRS = ['state', 'chosen', 'theme'];
  const SIZES = { phone: [360, 800], desktop: [1366, 768] };
  const STATUSES = ['design', 'approved', 'built'];
  const KINDS = ['back', 'branch'];

  function parseSize(value) {
    if (SIZES[value]) return SIZES[value];
    const m = /^(\d{2,5})x(\d{2,5})$/.exec(value || '');
    return m ? [+m[1], +m[2]] : null;
  }

  function parseDestinations(value, ownId) {
    return (value || '').split(/\s+/).filter(Boolean).map(part => {
      const at = part.indexOf('@');
      if (at < 0) return { frame: part, state: null };
      return { frame: part.slice(0, at) || ownId, state: part.slice(at + 1) || null };
    });
  }

  const prefs = (() => {
    const KEY = 'proto-canvas:ui';
    let memory = {};
    try { memory = JSON.parse(localStorage.getItem(KEY)); } catch { memory = null; }
    if (!memory || typeof memory !== 'object' || Array.isArray(memory)) memory = {};
    return {
      get: (name, fallback) => (name in memory ? memory[name] : fallback),
      set(name, value) { memory[name] = value; try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* kept for this visit only */ } },
    };
  })();


  // ==========================================================================
  // 2. Check
  // ==========================================================================
  // The page's elements with the frames' sections last. The canvas moves the sections into its host
  // at the end of <body>; ordering by "inside a section or not" keeps the list the same either way.
  function boardOrder() {
    const all = [...document.querySelectorAll('*')];
    const inSection = el => !!el.closest('[' + P + 'section]');
    return all.filter(el => !inSection(el)).concat(all.filter(inSection));
  }

  let outsideAtFirstCheck = null;   // taken on the first call, which runs before the canvas moves the sections

  function check() {
    if (!reading) return asFile(check);
    const faults = [];
    const add = (level, frame, message) => faults.push({ level, frame: frame || null, message });
    const words = (el, name) => (el.getAttribute(P + name) || '').split(/\s+/).filter(Boolean);
    const short = text => { text = (text || '').replace(/\s+/g, ' ').trim(); return text.length > 40 ? text.slice(0, 39) + '…' : text; };
    const name = el => short(el.getAttribute(P + 'name'));
    const describe = (el, what) => {
      const text = el === document.documentElement || el === document.body ? '' : short(el.getAttribute(P + 'label') || fileText(el));
      return (what || el.tagName.toLowerCase()) + (text ? ' "' + text + '"' : '');
    };
    const frameName = el => (name(el) || el.id ? 'frame "' + (name(el) || el.id) + '"' : 'a frame with no id');

    const elements = boardOrder();
    const frames = elements.filter(el => el.hasAttribute(P + 'frame'));
    const states = new Map();   // frame id -> its states, from the first frame with that id
    const counts = new Map();
    frames.forEach(el => {
      if (!el.id) return;
      counts.set(el.id, (counts.get(el.id) || 0) + 1);
      if (!states.has(el.id)) states.set(el.id, words(el, 'states'));
    });
    const reached = new Set();
    const exits = new Map();   // frame id -> the other existing frames its controls lead to

    frames.forEach(el => {
      const id = el.id || null;
      if (!id) add('error', null, (name(el) ? frameName(el) : 'a frame') + ' has no id');
      else if (counts.get(id) > 1 && frames.find(f => f.id === id) === el) add('error', id, counts.get(id) + ' frames have the id "' + id + '"');
      if (!name(el)) add('error', id, frameName(el) + ' has no data-proto-name');
      if (!el.closest('[' + P + 'section]')) add('error', id, frameName(el) + ' is outside every section');
      const size = el.getAttribute(P + 'frame');
      if (!parseSize(size)) add('error', id, frameName(el) + ' has the size "' + size + '"; use phone, desktop or WIDTHxHEIGHT');
      if (el.hasAttribute(P + 'status') && !STATUSES.includes(el.getAttribute(P + 'status')))
        add('error', id, frameName(el) + ' has the status "' + el.getAttribute(P + 'status') + '"; use ' + STATUSES.join(', '));
      if (el.hasAttribute(P + 'below') && !counts.has(el.getAttribute(P + 'below')))
        add('error', id, frameName(el) + ' is placed below "' + el.getAttribute(P + 'below') + '", which is not a frame');
    });

    elements.forEach(el => {
      const frameEl = el.closest('[' + P + 'frame]');
      const frame = frameEl && frameEl.id ? frameEl.id : null;
      const listed = frameEl ? words(frameEl, 'states') : [];
      [['when', 'is shown'], ['off-when', 'is disabled']].forEach(([attr, verb]) => words(el, attr).forEach(state => {
        if (!listed.includes(state)) add('error', frame, describe(el) + ' ' + verb + ' in the state "' + state + '", which this frame does not list');
      }));
      [['to', null], ['option', 'option']].forEach(([attr, what]) => {
        parseDestinations(el.getAttribute(P + attr), frame).forEach(dest => {
          if (!dest.frame && frameEl && dest.state) {   // '@state' in a frame that has no id: the missing id is reported once, above
            if (!listed.includes(dest.state)) add('error', frame, describe(el, what) + ' opens this frame in the state "' + dest.state + '", which it does not list');
            return;
          }
          if (!dest.frame || !counts.has(dest.frame)) {
            add('error', frame, describe(el, what) + ' goes to "' + (dest.frame || '@' + (dest.state || '')) + '", which is not a frame');
            return;
          }
          if (dest.frame !== frame) {
            reached.add(dest.frame);
            if (frame) exits.set(frame, (exits.get(frame) || new Set()).add(dest.frame));
          }
          if (dest.state && !(dest.frame === frame ? listed : states.get(dest.frame)).includes(dest.state))
            add('error', frame, describe(el, what) + ' opens "' + dest.frame + '" in the state "' + dest.state + '", which that frame does not list');
        });
      });
      const field = el.getAttribute(P + 'needs-input');
      if (field && frameEl) {
        let found = false;
        try { found = !!frameEl.querySelector(field); } catch { /* not a selector: no field either */ }
        if (!found) add('error', frame, describe(el) + ' waits for the field "' + field + '", which is not in this frame');
      }
      if (el.hasAttribute(P + 'kind') && !KINDS.includes(el.getAttribute(P + 'kind')))
        add('error', frame, describe(el) + ' has the kind "' + el.getAttribute(P + 'kind') + '"; use ' + KINDS.join(' or '));
      [...el.attributes].forEach(a => {
        const rest = a.name.startsWith(P) ? a.name.slice(P.length) : null;
        if (rest !== null && !BOARD_ATTRS.includes(rest) && !KIT_ATTRS.includes(rest))
          add('error', frame, (el.hasAttribute(P + 'frame') ? frameName(el) : describe(el)) + ' has ' + a.name + ', which is not in the contract');
      });
    });

    const links = elements.filter(el => el.matches('[' + P + 'paths] a'));
    if (!links.length) add('error', null, 'the board has no play path: add <a href="#frame-id">Role</a> inside <nav data-proto-paths>');
    const walked = new Set();   // every frame a path can get to, following the arrows from its start
    links.forEach(a => {
      const start = (a.getAttribute('href') || '').replace(/^#/, '');
      if (counts.has(start)) { reached.add(start); walked.add(start); }
      else add('error', null, 'path "' + short(fileText(a)) + '" starts on "' + start + '", which is not a frame');
    });
    const hasStart = walked.size > 0;   // with no valid start the missing path is the error; every frame would be an island
    walked.forEach(id => (exits.get(id) || []).forEach(next => walked.add(next)));   // a Set visits what is added while it is walked

    counts.forEach((n, id) => {
      const el = frames.find(f => f.id === id);
      if (!reached.has(id)) add('warning', id, frameName(el) + ' is reached by no arrow and starts no path');
      else if (hasStart && !walked.has(id)) add('warning', id, frameName(el) + ' cannot be reached from the start of any path');
      if (!exits.has(id)) add('warning', id, frameName(el) + ' has no control that leads to another screen');
      const status = el.getAttribute(P + 'status');
      if ((status === 'approved' || status === 'built') &&
          [el, ...el.querySelectorAll('[' + P + 'question]')].some(q => (q.getAttribute(P + 'question') || '').trim()))
        add('warning', id, frameName(el) + ' is ' + status + ' but still has an open question');
    });

    // An icon sprite draws nothing itself; the frames' <use> icons still draw from it while it is hidden.
    const isSprite = el => el.matches('svg') && el.children.length > 0 &&
      [...el.children].every(c => c.matches('symbol, defs, title, desc'));
    if (!outsideAtFirstCheck) outsideAtFirstCheck = [...document.body.children].filter(el =>
      !el.matches('script, style, link, template, [' + P + 'paths], [' + P + 'section], [' + P + 'frame]') &&
      !el.shadowRoot && !el.querySelector('[' + P + 'frame]') && !isSprite(el)).map(el => describe(el));
    outsideAtFirstCheck.forEach(what => add('warning', null, what + ' is outside every frame, so it is not shown'));
    return faults;
  }


  // ==========================================================================
  // 3. Review
  // ==========================================================================
  // A comment or approval belongs to the screen as it was when the owner wrote it. Each frame's
  // markup is hashed once, at start (section 9), before the kit writes into any frame: the status
  // the agent sets after a review and the whitespace do not count, and nothing is hashed again.
  const prints = new Map();
  function fingerprint(el) {
    const copy = el.cloneNode(true);
    copy.removeAttribute(P + 'status');
    const text = copy.outerHTML.replace(/\s+/g, ' ');
    let hash = 0x811c9dc5;   // FNV-1a, 32 bits
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
  function takePrints() {   // the frames the panels list: inside a section, the first with its id
    document.querySelectorAll('[' + P + 'section] [' + P + 'frame]').forEach(el => {
      if (el.id && !prints.has(el.id)) prints.set(el.id, fingerprint(el));
    });
  }

  // A comment can name one element of a screen, as the W3C Web Annotation Data Model does: a CSS
  // selector for the element, chosen inside the frame's own selection, and a quote of its text to
  // confirm it by. The selector starts at the frame's id, or at the nearest element inside the
  // frame with an id of its own, and walks down with ">"; it must match that one element and no
  // other. The quote is a cue for the reader, cut as the check cuts what it describes.
  const collapse = text => String(text || '').replace(/\s+/g, ' ').trim();
  // An element's text as the file has it: what textContent gives, read through any new text the
  // canvas shows in place of an element's own nodes (section 5). Every reader of a screen's words
  // asks this, so nothing the kit stores, checks or hands out ever quotes a preview.
  const previews = new Map();   // element -> its own child nodes, kept while the canvas shows others in their place
  const onlyText = el => [...(previews.get(el) || el.childNodes)].every(n => n.nodeType !== Node.ELEMENT_NODE);
  function fileText(node) {
    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) return node.data;
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    return [...(previews.get(node) || node.childNodes)].map(fileText).join('');
  }
  // Every reader of a screen's structure runs inside this: the file's own nodes are put back, the
  // read runs, and what was shown is put back, all in one synchronous step, so nothing paints between.
  let reading = false;
  function asFile(read) {
    if (reading) return read();
    const shown = new Map([...previews.keys()].map(el => [el, [...el.childNodes]]));
    const scrolls = [...previews.keys()].flatMap(scrollsIn);
    reading = true;
    previews.forEach((own, el) => el.replaceChildren(...own));
    try { return read(); } finally {
      shown.forEach((nodes, el) => el.replaceChildren(...nodes));
      putScrolls(scrolls);
      reading = false;
    }
  }
  // Taking nodes out of the page and putting them back resets how far a list among them was
  // scrolled, so whoever does it notes the offsets first and sets them again after.
  const scrollsIn = el => [el, ...el.querySelectorAll('*')].filter(n => n.scrollTop || n.scrollLeft).map(n => [n, n.scrollTop, n.scrollLeft]);
  const putScrolls = list => list.forEach(([n, top, left]) => { n.scrollTop = top; n.scrollLeft = left; });
  function quoteOf(el) {
    const text = collapse(el.getAttribute(P + 'label') || fileText(el));
    return text.length > 40 ? text.slice(0, 39) + '…' : text;
  }
  function selectorFor(el, frameEl) {
    if (!reading) return asFile(() => selectorFor(el, frameEl));
    const only = s => { try { const all = document.querySelectorAll(s); return all.length === 1 && all[0] === el; } catch { return false; } };
    const path = fromIds => {
      const steps = [];
      for (let e = el; e && e.parentElement; e = e.parentElement) {
        if (e === frameEl || (fromIds && e.id && document.querySelectorAll('#' + CSS.escape(e.id)).length === 1)) {
          steps.unshift('#' + CSS.escape(e.id));
          return steps.join(' > ');
        }
        const same = [...e.parentElement.children].filter(c => c.localName === e.localName && c.namespaceURI === e.namespaceURI);
        steps.unshift(same.length > 1 ? e.localName + ':nth-of-type(' + (same.indexOf(e) + 1) + ')' : e.localName);
      }
      return null;
    };
    if (el === frameEl || !frameEl.contains(el)) return null;
    return [path(true), path(false)].find(s => s && only(s)) || null;
  }
  // The element a stored pin names, or null when the selector no longer matches one element inside
  // the frame, or matches one whose quote is not the one stored. The kit never changes the file, so
  // an answer, found on the file, holds for the visit: a draw asks without touching the document.
  const found = new WeakMap();   // frame -> (selector, tag, quote) -> element or null
  function pinTarget(pin, frameEl) {
    const key = pin.selector + '\n' + pin.tag + '\n' + pin.quote;
    if (!found.has(frameEl)) found.set(frameEl, new Map());
    const known = found.get(frameEl);
    if (!known.has(key)) known.set(key, asFile(() => {
      let all = [];
      try { all = document.querySelectorAll(pin.selector); } catch { return null; }
      const el = all.length === 1 ? all[0] : null;
      return el && el !== frameEl && frameEl.contains(el) && el.localName === pin.tag && quoteOf(el) === pin.quote ? el : null;
    }));
    return known.get(key);
  }
  // The pins worth keeping: one that holds no comment, wording, removal or place is dropped, and
  // nothing but the known fields is kept, whatever the storage held. remove and place are written
  // only when set, so an entry stored before them reads back as it was.
  const placeIn = p => (Number.isInteger(p.place) && p.place >= 0 ? p.place : null);
  const keptPins = pins => (Array.isArray(pins) ? pins : [])
    .filter(p => p && typeof p.selector === 'string' && (collapse(p.comment) || collapse(p.wording) || p.remove === true || placeIn(p) != null))
    .map(p => Object.assign({ selector: p.selector, tag: String(p.tag || ''), quote: String(p.quote || ''), comment: String(p.comment || ''), wording: String(p.wording || '') },
      p.remove === true ? { remove: true } : {}, placeIn(p) != null ? { place: p.place } : {}));

  // A pin may also mark its element removed, or give it a place: its index among its parent's
  // element children once the review is done, removed ones counted, so that removing one never
  // shifts another. An element with a place keeps that slot; the others fill the rest in the
  // file's order. A removed element keeps its place for when it comes back, and the review names
  // only the removal. Every function here reads the file: a removed element sits in its parent's
  // own nodes, kept in previews (section 5).
  const elementsOf = parent => [...(previews.get(parent) || parent.childNodes)].filter(n => n.nodeType === Node.ELEMENT_NODE);
  const fileParent = el => el.parentElement || ([...previews].find(([, own]) => own.includes(el)) || [])[0] || null;
  function finalOrder(kids, places) {
    const slots = [], rest = [];
    kids.forEach(k => { const at = places.get(k); if (at != null && at < kids.length && !slots[at]) slots[at] = k; else rest.push(k); });
    return kids.map((k, i) => slots[i] || rest.shift());
  }
  // What a screen's pins do to it: each pin's element, the removed ones, and for each parent with
  // a removed or placed child its children as the file has them and in their final order.
  function shapeOf(frameEl, pins) {
    const targets = pins.map(p => pinTarget(p, frameEl));
    const removed = new Set(), places = new Map(), orders = new Map();
    pins.forEach((p, i) => {
      const el = targets[i];
      if (!el) return;
      if (p.remove) removed.add(el);
      if (placeIn(p) != null) places.set(el, p.place);
    });
    [...removed, ...places.keys()].forEach(el => {
      const parent = fileParent(el);
      if (parent && !orders.has(parent)) { const kids = elementsOf(parent); orders.set(parent, { kids, order: finalOrder(kids, places) }); }
    });
    // The removed element that takes this one off the screen, itself or one around it.
    const gone = el => { for (let e = el; e && e !== frameEl; e = fileParent(e)) if (removed.has(e)) return e; return null; };
    return { targets, removed, orders, gone };
  }
  // The sibling an element is placed by in an order: the next one left on the screen, else the one
  // before. A note, a script or a style is never content to stand by.
  function placedBy(el, order, removed) {
    const list = order.filter(k => k === el || (!removed.has(k) && !/^(template|script|style)$/.test(k.localName)));
    const i = list.indexOf(el);
    return list[i + 1] ? { side: 'before', el: list[i + 1] } : list[i - 1] ? { side: 'after', el: list[i - 1] } : null;
  }
  // Where a placed element now stands, or null when it stands where the file has it.
  function movedTo(el, shape) {
    const o = shape.orders.get(fileParent(el));
    if (!o || shape.removed.has(el)) return null;
    const now = placedBy(el, o.order, shape.removed), was = placedBy(el, o.kids, shape.removed);
    return now && !(was && was.side === now.side && was.el === now.el) ? now : null;
  }

  // Pages opened from files share one storage, so the key carries the board's own path. An entry is
  // { comment, approved, mark, pins }: mark is the screen's print when the owner last touched the
  // entry; pins are its comments on single elements, each { selector, tag, quote, comment, wording }.
  // An entry is old when its screen has changed since; one with no mark (kit 0.1) is current, and
  // one with no pins (kit 0.1 and 0.2) has none. Old is worked out, never stored, so it lasts
  // across reloads until the owner confirms or clears it.
  const reviewStore = (() => {
    const KEY = 'proto-canvas:review:' + location.pathname;
    const listeners = [];
    // Entries are looked up by frame id, and an id may be any name: "constructor" must find nothing.
    const bare = entries => Object.assign(Object.create(null), entries);
    let memory = null;
    try { memory = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable: start empty */ }
    memory = bare(memory && typeof memory === 'object' && !Array.isArray(memory) ? memory : {});
    const save = () => {
      try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* kept for this visit only */ }
      listeners.forEach(fn => fn());
    };
    return {
      get: id => { const entry = { comment: '', approved: false, ...memory[id] }; entry.pins = keptPins(entry.pins); return entry; },
      // Every call is the owner touching the entry, so it is stamped with the screen as it is now.
      // A patch without pins keeps the stored ones; an entry lives while it holds anything at all.
      set(id, patch) {
        const entry = { comment: '', approved: false, ...memory[id], ...patch };
        const pins = keptPins(entry.pins);
        if (entry.comment.trim() || entry.approved || pins.length) memory[id] = { comment: entry.comment, approved: !!entry.approved, mark: prints.get(id) || entry.mark, pins };
        else delete memory[id];
        save();
      },
      old(id) {
        const entry = memory[id];
        return !!(entry && entry.mark && prints.has(id) && entry.mark !== prints.get(id));
      },
      all: () => bare(JSON.parse(JSON.stringify(memory))),
      clear() { memory = bare(); save(); },
      onChange(fn) { listeners.push(fn); },
    };
  })();

  // The mark of an old entry, in the left panel and the inspector: a speech bubble holding "!", so
  // it is told from the round status marks by its shape. With words it is read out; without, hidden.
  function changedMark(words) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'proto-changed');
    svg.setAttribute('viewBox', '0 0 12 12');
    if (words) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', words); } else svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<path d="M2.6 1.5h6.8A1.6 1.6 0 0 1 11 3.1v4.3A1.6 1.6 0 0 1 9.4 9H6.2L3.4 11.2V9h-.8A1.6 1.6 0 0 1 1 7.4V3.1a1.6 1.6 0 0 1 1.6-1.6z" fill="currentColor"/>'
      + '<path d="M6 3.4v2.3" stroke="var(--proto-ground)" stroke-width="1.4" stroke-linecap="round"/><circle cx="6" cy="7.2" r=".8" fill="var(--proto-ground)"/>';
    return svg;
  }

  function reviewText() {
    if (!reading) return asFile(reviewText);
    // A board served as its folder's index page has no file name in the address: name the folder.
    const steps = location.pathname.split('/');
    let file = steps.pop() || steps.pop() + '/';
    try { file = decodeURIComponent(file); } catch { /* keep it as written */ }
    const entries = reviewStore.all();
    // A screen's line, then one line under it per element, and under that the element's removal, or
    // its move and new wording. An element inside a removed one goes with it and gets no line. A
    // move is named only on a screen still on the board: its sibling is read from the file.
    const described = (tag, quote, selector) => tag + (quote ? ' "' + quote + '"' : '') + ' at `' + selector + '`';
    const pinLines = (pins, frameEl) => {
      const shape = frameEl && shapeOf(frameEl, pins);
      return pins.map((p, i) => {
        const el = shape && shape.targets[i];
        if (el && shape.gone(fileParent(el))) return null;
        const comment = collapse(p.comment), wording = collapse(p.wording);
        const head = '  - ' + described(p.tag, p.quote, p.selector) + (comment ? ': ' + comment : '');
        if (p.remove) return head + '\n    remove';
        const to = el && placeIn(p) != null && movedTo(el, shape);
        return head + (to ? '\n    move ' + to.side + ': ' + described(to.el.localName, quoteOf(to.el), selectorFor(to.el, frameEl)) : '')
          + (wording ? '\n    new text: ' + wording : '');
      }).filter(Boolean);
    };
    const line = (head, entry, frameEl) => {
      const comment = (entry.comment || '').replace(/\r?\n/g, ' ').trim();
      return ['- ' + head + ': ' + (entry.approved ? 'approved' : 'change') + (comment ? '. ' + comment : '')]
        .concat(pinLines(keptPins(entry.pins), frameEl)).join('\n');
    };
    const lines = ['Review of "' + document.title + '" (' + file + ')'];
    const named = new Set();
    boardOrder().forEach(el => {
      const id = el.hasAttribute(P + 'frame') && el.id;
      if (!id || named.has(id)) return;
      named.add(id);
      if (entries[id] && !reviewStore.old(id)) lines.push(line(id + ' "' + (el.getAttribute(P + 'name') || '') + '"', entries[id], el));
    });
    const gone = Object.keys(entries).filter(id => !named.has(id));
    if (gone.length) lines.push('Screens no longer on the board:', ...gone.map(id => line(id, entries[id])));
    if (lines.length === 1) lines.push('No comments yet.');
    return lines.join('\n');
  }


  // ==========================================================================
  // 4. Behaviour inside frames
  // ==========================================================================
  const behaviour = (() => {
    const FRAME = '[' + P + 'frame]', SCROLL = '[' + P + 'scroll]', OPTION = '[' + P + 'option]';
    const listeners = [];
    const all = (sel, root) => [...root.querySelectorAll(sel)];
    const emit = frameEl => listeners.forEach(fn => fn(frameEl));
    const listOf = (el, name) => (el.getAttribute(P + name) || '').split(/\s+/).filter(Boolean);

    // A control is disabled while its state, its unanswered choice or its empty field says so.
    function refresh(frameEl) {
      const state = frameEl.getAttribute(P + 'state');
      // Only choices and fields in the part of the screen now shown count: a screen can hold several states and tabs.
      const shown = el => !el.closest('[hidden]');
      const answered = new Set(all('[' + P + 'chosen]', frameEl).filter(shown).map(o => o.parentElement)).size;
      all('[' + P + 'needs-choice],[' + P + 'needs-input],[' + P + 'off-when]', frameEl).forEach(el => {
        let off = false;
        if (el.hasAttribute(P + 'needs-choice') && answered < (parseInt(el.getAttribute(P + 'needs-choice'), 10) || 1)) off = true;
        const field = el.getAttribute(P + 'needs-input');
        if (field) {
          try { if (all(field, frameEl).filter(shown).some(f => !(f.value || '').trim())) off = true; } catch { /* a bad selector is the check's to report */ }
        }
        if (listOf(el, 'off-when').includes(state)) off = true;
        el.disabled = off;
      });
    }

    function apply(frameEl, name) {
      frameEl.setAttribute(P + 'state', name);
      // The attribute, not the property: an <svg> element has no hidden property.
      all('[' + P + 'when]', frameEl).forEach(el => { el.toggleAttribute('hidden', !listOf(el, 'when').includes(name)); });
      all(SCROLL, frameEl).forEach(el => { el.scrollTop = 0; });
      refresh(frameEl);
    }

    const chosenTab = new WeakMap();   // frame -> the tab last shown, which a returning element must not override
    function showTab(frameEl, tab) {
      const name = tab.getAttribute(P + 'tab');
      chosenTab.set(frameEl, name);
      all('[' + P + 'tab]', frameEl).forEach(t => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
      all('[' + P + 'panel]', frameEl).forEach(p => { p.toggleAttribute('hidden', p.getAttribute(P + 'panel') !== name); });
    }

    function wireScroll(area) {
      let drag = null, swallow = null;
      area.addEventListener('pointerdown', e => {
        if (swallow) { window.removeEventListener('click', swallow, true); swallow = null; }
        if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('input, textarea, select')) return;
        if (e.target.closest(SCROLL) !== area) return;
        drag = { y: e.clientY, top: area.scrollTop, scale: area.getBoundingClientRect().height / area.offsetHeight || 1, moved: false };
      });
      area.addEventListener('pointermove', e => {
        if (!drag) return;
        const dy = e.clientY - drag.y;
        if (!drag.moved && Math.abs(dy) > 5) { drag.moved = true; area.setPointerCapture(e.pointerId); }
        if (drag.moved) area.scrollTop = drag.top - dy / drag.scale;
      });
      area.addEventListener('pointerup', () => {
        if (drag && drag.moved) {   // the click that follows a drag must not press the control under the pointer
          swallow = ev => { ev.stopPropagation(); ev.preventDefault(); window.removeEventListener('click', swallow, true); swallow = null; };
          window.addEventListener('click', swallow, true);
        }
        drag = null;
      });
      area.addEventListener('pointercancel', () => { drag = null; });
    }

    function wire(frameEl) {
      frameEl.addEventListener('click', e => {
        const option = e.target.closest(OPTION);
        if (option && frameEl.contains(option)) {
          all(OPTION, option.parentElement).forEach(o => { if (o.parentElement === option.parentElement) o.removeAttribute(P + 'chosen'); });
          option.setAttribute(P + 'chosen', '');
          refresh(frameEl); emit(frameEl);
          return;
        }
        const tab = e.target.closest('[' + P + 'tab]');
        if (tab && frameEl.contains(tab)) {
          showTab(frameEl, tab);
          refresh(frameEl); emit(frameEl);
        }
      });
      frameEl.addEventListener('input', () => { refresh(frameEl); emit(frameEl); });
      all(SCROLL, frameEl).forEach(wireScroll);
    }

    return {
      init(frameEls) {
        frameEls.forEach(frameEl => {
          // The tab the author marked, or the first one, is open when the board opens.
          const tabs = all('[' + P + 'tab]', frameEl);
          if (tabs.length) showTab(frameEl, tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);
          const first = listOf(frameEl, 'states')[0];
          if (first) apply(frameEl, first); else refresh(frameEl);
          wire(frameEl);
        });
      },
      // An element the canvas took off the screen missed every state and tab shown since: once it
      // is back, what the kit writes is set again to match the screen.
      sync(frameEl) {
        const state = frameEl.getAttribute(P + 'state');
        if (state) all('[' + P + 'when]', frameEl).forEach(el => { el.toggleAttribute('hidden', !listOf(el, 'when').includes(state)); });
        const tabs = all('[' + P + 'tab]', frameEl);
        const tab = tabs.find(t => t.getAttribute(P + 'tab') === chosenTab.get(frameEl)) || tabs.find(t => t.getAttribute('aria-selected') === 'true');
        if (tab) showTab(frameEl, tab);
        refresh(frameEl);
      },
      state: frameEl => frameEl.getAttribute(P + 'state'),
      setState(frameEl, name) { apply(frameEl, name); emit(frameEl); },
      outcomes(control) {
        const frameEl = control.closest(FRAME), id = frameEl && frameEl.id;
        if (frameEl && control.hasAttribute(P + 'needs-choice')) {
          const chosen = all('[' + P + 'chosen]', frameEl).find(o => !o.closest('[hidden]') && (o.getAttribute(P + 'option') || '').trim());
          if (chosen) return parseDestinations(chosen.getAttribute(P + 'option'), id);
        }
        return parseDestinations(control.getAttribute(P + 'to'), id);
      },
      onChange(fn) { listeners.push(fn); },
    };
  })();


  // ==========================================================================
  // 5. Canvas
  // ==========================================================================
  // Read while the script itself is running: document.currentScript is null once start() is called.
  const STYLESHEET = document.currentScript && document.currentScript.src
    ? new URL('canvas.css', document.currentScript.src).href : 'canvas.css';
  const SVG = 'http://www.w3.org/2000/svg';
  const sel = name => '[' + P + name + ']';
  const attr = (el, name) => el.getAttribute(P + name);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }

  // The board as its markup states it. Nothing here throws on bad markup: a frame without an id (or
  // with one already taken) is left out, and a destination that names no frame stays in the model
  // for the check to report.
  function readBoard() {
    const frames = Object.create(null), controls = Object.create(null), sections = [];
    const text = el => fileText(el).trim().replace(/\s+/g, ' ');
    document.querySelectorAll(sel('section')).forEach(sectionEl => {
      const section = { name: attr(sectionEl, 'section') || '', frames: [] };
      sectionEl.querySelectorAll(sel('frame')).forEach(el => {
        if (!el.id || frames[el.id] || el.closest(sel('section')) !== sectionEl) return;
        const id = el.id, status = attr(el, 'status');
        const note = el.querySelector(':scope > template' + sel('note'));
        frames[id] = {
          id, el, name: attr(el, 'name') || id,
          status: STATUSES.includes(status) ? status : 'design',
          size: parseSize(attr(el, 'frame')) || SIZES.phone,
          states: (attr(el, 'states') || '').split(/\s+/).filter(Boolean),
          below: attr(el, 'below') || null,
          note: note ? note.innerHTML.trim() : '',
          section: section.name,
          questions: [el, ...el.querySelectorAll(sel('question'))].filter(q => attr(q, 'question'))
            .map(q => ({ text: attr(q, 'question'), el: q })),
        };
        section.frames.push(id);

        // What a chosen option can lead to belongs to every button of the frame that waits for a choice.
        const fromOptions = [];
        el.querySelectorAll(sel('option')).forEach(option => parseDestinations(attr(option, 'option'), id)
          .forEach(d => fromOptions.push({ ...d, kind: 'branch', from: 'option', words: text(option) })));
        let number = 0;
        controls[id] = [...el.querySelectorAll([sel('to'), sel('action'), sel('needs-choice')].join(','))].map(control => {
          const kind = attr(control, 'kind');
          const outcomes = parseDestinations(attr(control, 'to'), id).map((d, i) =>
            ({ ...d, kind: i ? 'branch' : KINDS.includes(kind) ? kind : 'main', from: 'control' }));
          if (control.hasAttribute(P + 'needs-choice')) fromOptions.forEach(o => outcomes.push({ ...o }));
          const part = control.closest(sel('when'));
          return {
            el: control, number: control.hasAttribute(P + 'action') ? ++number : null,
            label: attr(control, 'label') || text(control),
            action: attr(control, 'action') || '', requires: attr(control, 'requires') || '', outcomes,
            shown: part && el.contains(part) ? (attr(part, 'when') || '').split(/\s+/).filter(Boolean) : [],
          };
        });
      });
      if (section.frames.length) sections.push(section);
    });
    const paths = [...document.querySelectorAll(sel('paths') + ' a')].map(a => ({
      role: text(a), start: (a.getAttribute('href') || '').replace(/^#/, ''), caption: a.getAttribute('title') || '',
    }));
    // The controls that lead to a frame, one line per frame and label. A back control is a way out
    // of its own screen, not a way into the flow, so it is not listed.
    function incoming(id) {
      const seen = new Set(), list = [];
      sections.forEach(s => s.frames.forEach(from => {
        if (from !== id) controls[from].forEach(c => c.outcomes.forEach(o => {
          const key = from + '\n' + c.label;
          if (o.frame !== id || o.kind === 'back' || seen.has(key)) return;
          seen.add(key);
          list.push({ from, label: c.label });
        }));
      }));
      return list;
    }
    return { title: document.title, sections, frames, controls, paths, incoming };
  }

  // The build spec: the board as Markdown, for the agent that builds the real app. It says only what
  // the markup says; status comes from the file, and the browser's review only adds "Before you build".
  // Everything it reads of the screens is read here, through readBoard and fileText, never twice.
  function specText() {
    if (!reading) return asFile(specText);
    const board = readBoard(), F = board.frames, ids = board.sections.flatMap(s => s.frames);
    const text = node => collapse(fileText(node));
    const errors = check().filter(f => f.level === 'error').length;
    const steps = location.pathname.split('/');
    let file = steps.pop() || steps.pop() + '/';
    try { file = decodeURIComponent(file); } catch { /* keep it as written */ }

    const named = id => id + ' "' + collapse(F[id].name) + '"';
    const list = want => ids.filter(id => F[id].status === want).map(named).join(', ') || 'none';
    const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
    const target = (d, own) => d.frame === own ? (d.state ? 'this screen shows its state "' + d.state + '"' : 'this screen stays as it is')
      : (F[d.frame] ? named(d.frame) : (d.frame || '') + (d.state ? '@' + d.state : '') + ' (not on this board)')
        + ' opens' + (F[d.frame] && d.state ? ' in its state "' + d.state + '"' : '');

    const out = ['# Build spec: "' + collapse(board.title) + '" (' + file + ')', '',
      'Build the screens listed under "To build", as the board shows them. The board\'s file is the reference '
      + 'for layout, wording and look; this text says what to build and how the screens connect. Every screen '
      + 'is listed under "Screens", whatever its status, so you can see where each one leads. A screen listed as '
      + 'already built exists in the product: leave it as it is. Where a screen to build leads to one that is '
      + 'not agreed yet, ask the owner what that control should do for now.'];

    const before = [];
    if (errors) before.push('- The board\'s check lists ' + plural(errors, 'error') + '. Fix the board first.');
    const stored = reviewStore.all();
    ids.forEach(id => {
      const entry = stored[id] && reviewStore.get(id);
      if (!entry || reviewStore.old(id)) return;
      const says = [];
      if (entry.approved && F[id].status === 'design') says.push('approved in the review, but the board\'s file still says design');
      const comment = collapse(entry.comment) ? 1 : 0, pins = entry.pins.length;
      if (comment || pins) says.push('the review on the board asks for a change ('
        + [comment ? 'a comment on the screen' : '', pins ? plural(pins, 'line') + ' on its elements' : ''].filter(Boolean).join(', ') + ')');
      if (says.length) before.push('- ' + named(id) + ': ' + says.join('; ') + '.');
    });
    if (before.length > (errors ? 1 : 0)) before.push('- These come from the owner\'s review in the browser, which this text does not hold. '
      + 'Ask the owner to copy the review (Copy review on the board) and apply it, then ask for a new build spec.');
    if (before.length) out.push('', '## Before you build', ...before);

    out.push('', '## Scope', '- To build (approved): ' + list('approved'), '- Already built: ' + list('built'),
      '- Not agreed yet (design), do not build: ' + list('design'));

    out.push('', '## Paths');
    board.paths.forEach(p => {
      out.push('', '### ' + (collapse(p.role) || 'A path with no name') + (collapse(p.caption) ? ': ' + collapse(p.caption) : ''),
        p.start ? 'Starts on ' + (F[p.start] ? named(p.start) : p.start + ' (not on this board)') + '.' : 'Starts on no screen: its link names none.');
    });
    if (!board.paths.length) out.push('', 'The board has no play path.');

    out.push('', '## Screens');
    ids.forEach(id => {
      const f = F[id], el = f.el, note = el.querySelector(':scope > template' + sel('note'));
      out.push('', '### ' + named(id), 'Section: ' + collapse(f.section) + ' · Size: ' + f.size[0] + ' × ' + f.size[1] + ' · Status: ' + f.status);
      if (f.below) out.push('A side screen, placed under ' + (F[f.below] ? named(f.below) : f.below + ' (not on this board)') + '.');
      if (el.querySelector(sel('shot'))) out.push('On the board this screen is a picture, not markup.');
      const noteText = note ? collapse([...note.content.childNodes].map(fileText).join('')) : '';
      if (noteText) out.push('', noteText);
      if (f.states.length) out.push('', 'States: ' + f.states.join(', ') + (f.states.length > 1 ? ' (the first is shown first)' : ''));

      // An option with a destination replaces a waiting control's own when it is chosen.
      const options = [...el.querySelectorAll(sel('option'))].map(o => ({
        words: collapse(attr(o, 'label')) || text(o), outcomes: parseDestinations(attr(o, 'option'), id),
      })).filter(o => o.outcomes.length);
      const controls = board.controls[id];
      if (controls.length) out.push('', 'Controls:');
      controls.forEach(c => {
        const own = c.outcomes.filter(o => o.from === 'control'), lines = [];
        if (c.shown.length) lines.push('Shown only in the state ' + c.shown.map(s => '"' + s + '"').join(' or ') + '.');
        const waits = c.el.hasAttribute(P + 'needs-choice');
        if (waits) {
          const n = parseInt(attr(c.el, 'needs-choice'), 10) || 1;
          lines.push(n === 1 ? 'Given no option is chosen, it is disabled.' : 'Given fewer than ' + n + ' groups of options have a choice, it is disabled.');
        }
        const field = attr(c.el, 'needs-input');
        if (field) {
          let matched = 0;
          try { matched = el.querySelectorAll(field).length; } catch { /* a bad selector is the check's to report */ }
          lines.push(matched > 1 ? 'Given any shown field that `' + field + '` matches is empty, it is disabled.'
            : 'Given the field `' + field + '` is empty, it is disabled.');
        }
        const off = (attr(c.el, 'off-when') || '').split(/\s+/).filter(Boolean);
        if (off.length) lines.push('Given this screen is in its state ' + off.map(s => '"' + s + '"').join(' or ') + ', it is disabled.');
        if (collapse(c.requires)) lines.push('The board says when it is disabled: ' + collapse(c.requires));
        const fromOptions = waits ? options : [];
        fromOptions.forEach(o => o.outcomes.forEach(d => lines.push('Given "' + o.words + '" is chosen, when pressed, then ' + target(d, id) + '.')));
        own.forEach((d, i) => lines.push((i ? 'Or, when pressed' : fromOptions.length ? 'Otherwise, when pressed' : 'When pressed') + ', then ' + target(d, id)
          + (i || d.frame === id ? '' : d.kind === 'back' ? ' (a way back)' : d.kind === 'branch' ? ' (a branch off the main line)' : '') + '.'));
        if (own.length > 1) lines.push('The markup does not say what decides between these outcomes' + (noteText ? '; the note above may.' : '.'));
        if (!own.length) lines.push(fromOptions.length ? 'Otherwise it leads to no other screen on the board.' : 'It leads to no other screen on the board.');
        out.push('- `' + c.el.localName + '`' + (collapse(c.label) ? ' "' + collapse(c.label) + '"' : '') + (c.number ? ' (number ' + c.number + ' on the board)' : '')
          + (collapse(c.action) ? ': ' + collapse(c.action) : ''), ...lines.map(l => '  - ' + l));
      });
      if (options.length && !controls.some(c => c.el.hasAttribute(P + 'needs-choice'))) {
        out.push('', 'Options with a destination, though no control on this screen waits for a choice:');
        options.forEach(o => o.outcomes.forEach(d => out.push('- "' + o.words + '": when chosen, ' + target(d, id) + '.')));
      }
      if (f.questions.length) {
        out.push('', 'Open questions:');
        f.questions.forEach(q => out.push('- ' + collapse(q.text) + (q.el === el ? '' : ' (on `' + q.el.localName + '` "' + quoteOf(q.el) + '")')));
      }
    });
    return out.join('\n') + '\n';
  }

  // The status of a frame as a mark that never relies on colour: an open ring (design), a ring
  // with a tick (approved), a filled disc (built).
  function statusMark(status) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'proto-status');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = status === 'built' ? '<circle cx="6" cy="6" r="5.25" fill="currentColor"/>'
      : '<circle cx="6" cy="6" r="4.75" fill="none" stroke="currentColor" stroke-width="1.25"/>' + (status === 'approved'
        ? '<path d="M3.6 6.2 5.3 7.9 8.5 4.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' : '');
    return svg;
  }

  // A floating box beside its anchor, inside the shadow root. One is open at a time; Escape or a
  // press outside closes it; asking again for the anchor whose box is open closes it (a toggle).
  let shell = null, openPopover = null;
  function popover(anchorEl, contentEl) {
    const again = openPopover && openPopover.anchor === anchorEl;
    if (openPopover) openPopover.close();
    const el = make('div', 'proto-popover');
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); api.close(); } };
    const onPress = e => { const path = e.composedPath(); if (!path.includes(el) && !path.includes(anchorEl)) api.close(); };
    const api = {
      anchor: anchorEl,
      close() {
        if (openPopover !== api) return;
        openPopover = null;
        const hadFocus = el.contains(shell.getRootNode().activeElement);
        el.remove();
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('pointerdown', onPress, true);
        if (hadFocus && anchorEl.isConnected && anchorEl.focus) anchorEl.focus({ preventScroll: true });
      },
    };
    if (again || !shell) return api;
    el.appendChild(contentEl);
    shell.appendChild(el);
    openPopover = api;
    const a = anchorEl.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    // Below its anchor, or above when there is more room there; never over it. A long list scrolls.
    const roomBelow = window.innerHeight - a.bottom - 14, roomAbove = a.top - 14;
    const below = h <= roomBelow || roomBelow >= roomAbove;
    el.style.maxHeight = Math.max(80, below ? roomBelow : roomAbove) + 'px';
    el.style.left = clamp(a.left, 8, Math.max(8, window.innerWidth - w - 8)) + 'px';
    el.style.top = (below ? a.bottom + 6 : Math.max(8, a.top - Math.min(h, roomAbove) - 6)) + 'px';
    el.classList.toggle('proto-up', !below);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPress, true);
    const first = el.querySelector('button, [href], input, textarea, select, [tabindex]');
    if (first) first.focus({ preventScroll: true });
    return api;
  }

  // Text onto the clipboard; true once it is there. One chain for a missing clipboard, one that
  // throws and one that refuses (a page opened from a file): then the text is shown selected instead.
  function copyOut(anchorEl, text, what) {
    return Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => true, () => {
      const box = make('div', 'proto-top-copy');
      const area = make('textarea', 'proto-top-area');
      area.readOnly = true;
      area.value = text;
      area.rows = clamp(text.split('\n').length, 3, 12);
      area.setAttribute('aria-label', 'The ' + what + ' as text');
      box.append(make('div', 'proto-heading', 'Press Control+C to copy'),
        make('p', 'proto-top-text', 'The browser did not let this page write to the clipboard. The ' + what + ' is selected below.'), area);
      popover(anchorEl, box);
      if (area.isConnected) area.select();
      return false;
    });
  }

  function startCanvas() {
    const board = readBoard();
    const F = board.frames, ids = board.sections.flatMap(s => s.frames);
    if (!ids.length) return null;
    const root = document.documentElement;
    const isPhone = id => attr(F[id].el, 'frame') === 'phone';

    // ---------- Shell: the frames stay in the page, everything the kit draws is in the shadow root ----------
    const host = make('div', 'proto-host'), world = make('div', 'proto-world');
    document.querySelectorAll(sel('section')).forEach(s => { if (!s.parentElement.closest(sel('section'))) world.appendChild(s); });
    // A frame the model left out (no id, or an id already taken) has no place on the canvas.
    world.querySelectorAll(sel('frame')).forEach(el => { if (!F[el.id] || F[el.id].el !== el) el.classList.add('proto-skipped'); });
    // A size the contract does not know has no rule in the stylesheet: the frame stands as a phone, and the check reports it.
    ids.forEach(id => { if (!parseSize(attr(F[id].el, 'frame'))) { F[id].el.style.width = SIZES.phone[0] + 'px'; F[id].el.style.height = SIZES.phone[1] + 'px'; } });
    host.appendChild(world);
    const shadow = host.attachShadow({ mode: 'open' });
    const link = make('link');
    link.rel = 'stylesheet';
    link.href = STYLESHEET;
    shell = make('div', 'proto-shell');
    shell.hidden = true;   // until the stylesheet has loaded
    const top = make('div', 'proto-top'), left = make('div', 'proto-left'), right = make('div', 'proto-right');
    const viewport = make('div', 'proto-viewport'), under = make('div', 'proto-under'), over = make('div', 'proto-over');
    const phone = make('div', 'proto-phone');
    const arrows = document.createElementNS(SVG, 'svg');
    arrows.setAttribute('class', 'proto-arrows');
    arrows.setAttribute('aria-hidden', 'true');
    const marks = make('div', 'proto-marks');
    under.appendChild(phone);
    over.append(arrows, marks);
    viewport.append(under, make('slot'), over);
    shell.append(top, left, viewport, right);
    shadow.append(link, shell);
    document.body.appendChild(host);
    root.classList.add('proto-on');

    const listeners = {};
    const emit = (type, value) => (listeners[type] || []).forEach(fn => fn(value));
    let mode = 'canvas', selected = null, current = null, role = null, hovered = null, lit = null, ready = false;
    let picking = null, draft = null, litPin = null;   // a pick under way; the inspector's pins of one screen; the pin pointed at there
    let cam = { x: 0, y: 0, k: 1 }, shownZoom = 0;

    // ---------- Theme, text size, switches, panel widths ----------
    let theme = 'light';
    function setTheme(name, save) {
      theme = name === 'dark' ? 'dark' : 'light';
      root.setAttribute(P + 'theme', theme);
      host.setAttribute(P + 'theme', theme);
      if (save) prefs.set('theme', theme);
      emit('theme', theme);
    }
    // The first visit follows the system; a choice made with the switch is remembered.
    setTheme(prefs.get('theme', null) || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), false);

    let textSize = 0;
    function setTextSize(n, save) {
      textSize = clamp(Math.round(+n) || 0, 0, 2);
      [0, 1, 2].forEach(i => shell.classList.toggle('proto-text-' + i, i === textSize));
      if (save) prefs.set('text', textSize);
    }
    setTextSize(prefs.get('text', 0), false);

    const shows = { arrows: prefs.get('arrows', true) !== false, markers: prefs.get('markers', true) !== false };
    function setShown(name, on, save) {
      shows[name] = !!on;
      shell.classList.toggle('proto-no-' + name, !shows[name]);
      if (save) prefs.set(name, shows[name]);
    }
    setShown('arrows', shows.arrows, false);
    setShown('markers', shows.markers, false);

    // Both panels can be resized: drag the edge, or focus it and use the arrow keys; a double click resets.
    const WIDTH = { left: 248, right: 312 };
    [['left', left, 1], ['right', right, -1]].forEach(([side, panel, sign]) => {
      const handle = make('div', 'proto-handle proto-handle-' + side);
      handle.tabIndex = 0;
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('aria-label', 'Width of the ' + side + ' panel');
      handle.setAttribute('aria-valuemin', 180);
      handle.setAttribute('aria-valuemax', 560);
      handle.title = 'Drag to resize; double-click to reset';
      const set = (px, save) => {
        px = clamp(Math.round(+px) || WIDTH[side], 180, 560);
        panel.style.width = px + 'px';
        handle.setAttribute('aria-valuenow', px);
        if (save) prefs.set(side, px);
      };
      let drag = null;
      handle.addEventListener('pointerdown', e => {
        drag = { x: e.clientX, w: panel.offsetWidth };
        handle.setPointerCapture(e.pointerId);
        handle.classList.add('proto-active');
        e.preventDefault();
      });
      handle.addEventListener('pointermove', e => { if (drag) set(drag.w + sign * (e.clientX - drag.x), false); });
      const end = () => { if (drag) set(panel.offsetWidth, true); drag = null; handle.classList.remove('proto-active'); };
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
      handle.addEventListener('dblclick', () => set(WIDTH[side], true));
      handle.addEventListener('keydown', e => {
        const d = { ArrowLeft: -16, ArrowRight: 16 }[e.key];
        if (d) { set(panel.offsetWidth + sign * d, true); e.preventDefault(); }
      });
      set(prefs.get(side, WIDTH[side]), false);
      shell.appendChild(handle);
    });

    // ---------- What the kit draws for each frame, built once ----------
    const parts = Object.create(null);   // frame id -> { box, name, states }
    const idOf = new WeakMap();
    ids.forEach(id => {
      const f = F[id];
      const box = make('div', 'proto-box');
      const name = make('div', 'proto-name');
      name.title = f.name;
      name.append(statusMark(f.status), make('span', 'proto-name-text', f.name));
      if (attr(f.el, 'question')) name.appendChild(make('span', 'proto-ask', '?'));
      idOf.set(name, id);
      let states = null;
      if (f.states.length) {
        states = make('div', 'proto-states');
        states.setAttribute('role', 'group');
        states.setAttribute('aria-label', 'State of ' + f.name);
        states.appendChild(make('span', 'proto-states-label', 'State'));
        f.states.forEach(s => {
          const b = make('button', 'proto-button', s);
          b.type = 'button';
          b.setAttribute('aria-pressed', String(behaviour.state(f.el) === s));
          b.addEventListener('click', () => {
            if (mode === 'canvas') select(id);
            behaviour.setState(f.el, s);
          });
          states.appendChild(b);
        });
        idOf.set(states, id);
      }
      parts[id] = { box, name, states };
      over.append(box, name);
      if (states) over.appendChild(states);
    });

    // ---------- Sections and where each frame stands ----------
    // A section is a row of frames in document order; a frame with data-proto-below is a side
    // screen and sits in a second row under the frame it names, so the main path reads left to right.
    const GAP = 280, ROW_GAP = 360, SECTION_GAP = 520, PAD = 140, BEZEL = 14;
    const pos = Object.create(null), size = Object.create(null);
    const frameBox = id => ({ x: pos[id].x, y: pos[id].y, w: size[id].w, h: size[id].h });
    // A frame with its state switch under it: for the layout and the section boxes, not for arrow ends.
    const statesHeight = id => (parts[id].states ? parts[id].states.offsetHeight + 20 : 0);
    const wideBox = id => { const b = frameBox(id); return { ...b, h: b.h + statesHeight(id) }; };
    function sectionBox(s) {
      const b = s.frames.map(wideBox);
      const x = Math.min(...b.map(q => q.x)) - PAD, y = Math.min(...b.map(q => q.y)) - PAD;
      return { x, y, w: Math.max(...b.map(q => q.x + q.w)) + PAD - x, h: Math.max(...b.map(q => q.y + q.h)) + PAD - y };
    }
    function allBox() {
      const b = board.sections.map(sectionBox), x = Math.min(...b.map(q => q.x)), y = Math.min(...b.map(q => q.y)) - 60;
      return { x, y, w: Math.max(...b.map(q => q.x + q.w)) - x, h: Math.max(...b.map(q => q.y + q.h)) - y };
    }
    function layout() {
      ids.forEach(id => {
        const el = F[id].el;
        size[id] = { w: el.offsetWidth || F[id].size[0], h: el.offsetHeight || F[id].size[1] };
        if (parts[id].states) parts[id].states.style.width = size[id].w + 'px';
      });
      let y = 0;
      board.sections.forEach(s => {
        const isSide = id => F[id].below && F[id].below !== id;
        const main = s.frames.filter(id => !isSide(id)), side = s.frames.filter(isSide);
        let x = 0;
        main.forEach(id => { pos[id] = { x, y }; x += size[id].w + GAP; });
        if (side.length) {
          const y2 = y + Math.max(0, ...main.map(id => size[id].h + statesHeight(id))) + ROW_GAP;
          let end = -Infinity;
          side.forEach(id => {
            const parent = pos[F[id].below];
            const x2 = Math.max(parent ? parent.x : 0, end + GAP);
            pos[id] = { x: x2, y: y2 };
            end = x2 + size[id].w;
          });
        }
        const b = sectionBox(s);
        y = b.y + b.h + SECTION_GAP + PAD;
      });
      ids.forEach(id => { F[id].el.style.left = pos[id].x + 'px'; F[id].el.style.top = pos[id].y + 'px'; });
      shell.querySelectorAll('.proto-section, .proto-section-name').forEach(el => el.remove());
      board.sections.forEach(s => {
        const b = sectionBox(s), el = make('div', 'proto-section');
        el.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
        const name = make('div', 'proto-section-name', s.name);
        name.style.cssText = `left:${b.x}px;top:${b.y}px`;
        over.appendChild(name);
        under.appendChild(el);
      });
      place();
    }
    // Put each frame's own parts where the frame is. In play the state switch moves above the frame.
    function place() {
      const playing = mode === 'play';
      ids.forEach(id => {
        const p = pos[id], s = size[id], o = parts[id];
        o.box.style.cssText = `left:${p.x}px;top:${p.y}px;width:${s.w}px;height:${s.h}px`;
        o.name.style.cssText = `left:${p.x}px;top:${p.y}px;max-width:calc(${s.w + GAP}px - 8px / var(--proto-k))`;
        o.box.classList.toggle('proto-current', playing && id === current && !isPhone(id));
        if (!o.states) return;
        o.states.hidden = playing && id !== current;
        o.states.classList.toggle('proto-above', playing);
        o.states.style.left = p.x + 'px';
        o.states.style.top = (playing ? p.y - (isPhone(id) ? BEZEL : 0) : p.y + s.h + 20) + 'px';
      });
      const body = playing && current && isPhone(current) ? frameBox(current) : null;
      phone.hidden = !body;
      if (body) phone.style.cssText = `left:${body.x - BEZEL}px;top:${body.y - BEZEL}px;width:${body.w + 2 * BEZEL}px;height:${body.h + 2 * BEZEL}px`;
    }

    // ---------- Arrows: one per control per destination frame ----------
    const conns = [];
    ids.forEach(from => board.controls[from].forEach(control => {
      const seen = new Set();
      control.outcomes.forEach(o => {
        if (o.frame === from || !F[o.frame] || seen.has(o.frame)) return;
        seen.add(o.frame);
        conns.push({ from, to: o.frame, control, kind: o.kind });
      });
    }));

    // An element's box in world units. Measured against its own frame's box on screen, so a camera
    // that is still moving cannot skew it. Null when the element is not rendered.
    function rectIn(id, el) {
      if (!el.getClientRects().length) return null;
      const fr = F[id].el.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (!fr.width) return null;
      const k = fr.width / size[id].w;
      return { x: pos[id].x + (r.left - fr.left) / k, y: pos[id].y + (r.top - fr.top) / k, w: r.width / k, h: r.height / k };
    }
    // The part of a frame an element can be seen through: the frame, cut by its scrolling areas.
    function windowOf(id, el) {
      let w = frameBox(id);
      for (let a = el.parentElement && el.parentElement.closest(sel('scroll')); a && F[id].el.contains(a); a = a.parentElement && a.parentElement.closest(sel('scroll'))) {
        const r = rectIn(id, a);
        if (!r) continue;
        const x = Math.max(w.x, r.x), y = Math.max(w.y, r.y);
        w = { x, y, w: Math.min(w.x + w.w, r.x + r.w) - x, h: Math.min(w.y + w.h, r.y + r.h) - y };
      }
      return w;
    }
    const inView = (r, w) => r.x + r.w / 2 >= w.x - 1 && r.x + r.w / 2 <= w.x + w.w + 1 && r.y + r.h / 2 >= w.y - 1 && r.y + r.h / 2 <= w.y + w.h + 1;

    // Arrow rules, the same for every frame:
    // 1. Soft curves along a fixed route of gaps and lanes; an arrow never crosses another frame.
    // 2. Destination next door (same row, no frame between): leave from the control's side, turn in
    //    the middle of the gap, enter the destination's side.
    // 3. Otherwise: leave flat to the frame's own edge, go up or down in the side gap (never across
    //    the frame's own content) to the gap between rows and run along a lane there; with rows
    //    between, change rows through an empty vertical channel; enter the destination's top or
    //    bottom edge. Channels never pass through another section.
    // 4. Every arrow has its own lane in a gap or channel (LANE apart), so lines never overlap, and
    //    arrows that enter one edge are spread along it in the order of where they come from.
    const LANE = 18, CORNER = 220;
    let bands = [], boxes = [], used = {};
    const turn = key => (used[key] = (used[key] ?? -1) + 1);
    const alt = n => (n % 2 ? 1 : -1) * Math.ceil(n / 2);   // 0, 1, -1, 2, -2 ...
    function prepareBands() {
      // The name above a frame counts as part of the frame.
      boxes = ids.map(id => { const b = wideBox(id); return { id, ...b, y: b.y - 40, h: b.h + 40 }; });
      bands = [];
      [...boxes].sort((p, q) => p.y - q.y).forEach(b => {
        const last = bands[bands.length - 1];
        if (last && b.y <= last.b) last.b = Math.max(last.b, b.y + b.h); else bands.push({ a: b.y, b: b.y + b.h });
      });
    }
    const bandOf = b => bands.findIndex(p => b.y >= p.a && b.y <= p.b);
    // A horizontal lane in the gap below band g (g = -1: above the first band).
    const laneIn = g => {
      const n = turn('lane' + g);
      if (g < 0) return bands[0].a - 60 - n * LANE;
      if (g >= bands.length - 1) return bands[g].b + 60 + n * LANE;
      return (bands[g].b + bands[g + 1].a) / 2 + alt(n) * LANE;
    };
    const sectionOf = id => board.sections.find(s => s.frames.includes(id));
    const crossesOtherSection = (x, y1, y2, from, to) => board.sections.some(s => {
      if (s === sectionOf(from) || s === sectionOf(to)) return false;
      const b = sectionBox(s);
      return x > b.x && x < b.x + b.w && Math.max(y1, y2) > b.y && Math.min(y1, y2) < b.y + b.h;
    });
    const clearColumn = (x, y1, y2) => boxes.every(b => x < b.x - 24 || x > b.x + b.w + 24 || Math.max(y1, y2) < b.y || Math.min(y1, y2) > b.y + b.h);
    function curve(points) {
      const p = points.filter((q, i) => !i || Math.abs(q.x - points[i - 1].x) + Math.abs(q.y - points[i - 1].y) > 0.5);
      let d = `M${p[0].x} ${p[0].y}`;
      for (let i = 1; i < p.length - 1; i++) {
        const a = p[i - 1], b = p[i], c = p[i + 1];
        const r = Math.min(CORNER, Math.hypot(b.x - a.x, b.y - a.y) / 2, Math.hypot(c.x - b.x, c.y - b.y) / 2);
        const toward = (q, j) => ({ x: b.x + Math.sign(q.x - b.x) * j, y: b.y + Math.sign(q.y - b.y) * j });
        const m = toward(a, r), n = toward(c, r);
        d += `L${m.x} ${m.y}C${(m.x + 2 * b.x) / 3} ${(m.y + 2 * b.y) / 3} ${(n.x + 2 * b.x) / 3} ${(n.y + 2 * b.y) / 3} ${n.x} ${n.y}`;
      }
      const z = p[p.length - 1], y = p[p.length - 2] || z;
      return { d: d + `L${z.x} ${z.y}`, start: p[0], end: z, angle: Math.atan2(z.y - y.y, z.x - y.x) * 180 / Math.PI };
    }
    // A route as drawn. Its first stretch, from the control to the edge of its own frame, runs over
    // the screen itself: there it is faint and has no casing, so it does not strike out the words
    // of the controls it passes; the full line and its casing start at the frame's edge.
    function trace(points) {
      const g = curve(points);
      g.outside = curve(points.slice(1)).d;
      g.inside = `M${points[0].x} ${points[0].y}L${points[1].x} ${points[1].y}`;
      return g;
    }
    // How an arrow reaches its frame: from the side when it is next door, else into the top or bottom edge.
    function approach(s, c) {
      const A = frameBox(c.from), T = frameBox(c.to), bf = bandOf(A), bt = bandOf(T);
      const sy = clamp(s.y + s.h / 2, A.y + 4, A.y + A.h - 4);
      const rightward = T.x >= A.x + A.w;
      const between = boxes.some(b => b.id !== c.from && b.id !== c.to && bandOf(b) === bf &&
        b.x < Math.max(A.x, T.x) && b.x + b.w > Math.min(A.x + A.w, T.x + T.w));
      const adjacent = Math.abs(T.y - A.y) < 2 && (rightward || T.x + T.w <= A.x) && !between;
      const down = bt > bf || (bt === bf && sy > A.y + A.h / 2);
      return { A, T, bf, bt, sy, rightward, adjacent, down, top: bt === bf ? !down : down };
    }
    function route(s, c, ap, tx) {
      const { A, T, bf, bt, sy, rightward, down, top: entersTop } = ap;
      const sx = s.x + s.w / 2;
      const x0 = s.unseen ? (rightward ? A.x + A.w : A.x) : clamp(rightward ? s.x + s.w : s.x, A.x, A.x + A.w);
      if (ap.adjacent) {
        const edgeA = rightward ? A.x + A.w : A.x, edgeT = rightward ? T.x : T.x + T.w;
        const gx = (edgeA + edgeT) / 2 + alt(turn('gap' + Math.min(edgeA, edgeT))) * LANE;
        const ty = clamp(sy, T.y + 40, T.y + Math.min(T.h, 900) - 40);
        return trace([{ x: x0, y: sy }, { x: edgeA, y: sy }, { x: gx, y: sy }, { x: gx, y: ty }, { x: edgeT, y: ty }]);
      }
      const gOut = down ? bf : bf - 1;
      const gIn = bt === bf ? gOut : down ? bt - 1 : bt;
      // Leave by the side facing the destination; straight above or below it, by the side nearest the
      // control, and by the right for a control in the middle, whichever way a browser rounds it.
      const mid = A.x + A.w / 2;
      const leftSide = Math.abs(tx - mid) < A.w / 2 ? sx < mid - 1 : tx < mid;
      const n = turn('side' + c.from + leftSide);
      const ex = leftSide ? A.x - 70 - n * LANE : A.x + A.w + 70 + n * LANE;
      const y1 = laneIn(gOut);
      // The second point is on the frame's edge: the curve starts only outside the frame itself.
      const start = [{ x: s.unseen ? (leftSide ? A.x : A.x + A.w) : clamp(leftSide ? s.x : s.x + s.w, A.x, A.x + A.w), y: sy }, { x: leftSide ? A.x : A.x + A.w, y: sy }, { x: ex, y: sy }, { x: ex, y: y1 }];
      const end = { x: tx, y: entersTop ? T.y : T.y + T.h };
      if (gIn === gOut) return trace([...start, { x: tx, y: y1 }, end]);
      const y2 = laneIn(gIn);
      const all = board.sections.map(sectionBox);
      const farLeft = Math.min(...all.map(b => b.x)) - 60, farRight = Math.max(...all.map(b => b.x + b.w)) + 60;
      const channels = [T.x - GAP / 2, T.x + T.w + GAP / 2, A.x - GAP / 2, A.x + A.w + GAP / 2, farLeft, farRight]
        .filter(x => clearColumn(x, y1, y2) && !crossesOtherSection(x, y1, y2, c.from, c.to))
        .sort((p, q) => Math.abs(p - sx) + Math.abs(p - tx) - Math.abs(q - sx) - Math.abs(q - tx));
      const c0 = channels[0] ?? farLeft;
      // Channels at the outer edges widen outwards; one in a gap alternates left and right of its middle.
      const m = turn('channel' + c0);
      const cx = c0 === farLeft ? c0 - m * LANE : c0 === farRight ? c0 + m * LANE : c0 + alt(m) * LANE;
      return trace([...start, { x: cx, y: y1 }, { x: cx, y: y2 }, { x: tx, y: y2 }, end]);
    }
    function drawArrows() {
      used = {};
      prepareBands();
      // Every arrow is routed, shown or not, so that showing a back arrow moves none of the others.
      const plans = conns.map(c => {
        let s = rectIn(c.from, c.control.el);
        if (!s) return null;
        // A control scrolled out of view sends its arrow from the frame's edge, level with where it left the view.
        const w = windowOf(c.from, c.control.el);
        if (!inView(s, w)) s = { x: s.x, y: clamp(s.y + s.h / 2, w.y + 40, w.y + w.h - 40), w: s.w, h: 0, unseen: true };
        return { c, s, ap: approach(s, c) };
      });
      const entries = {};
      plans.forEach(p => { if (p && !p.ap.adjacent) (entries[p.c.to + (p.ap.top ? ' top' : ' bottom')] ||= []).push(p); });
      Object.values(entries).forEach(list => {
        list.sort((p, q) => (p.s.x + p.s.w / 2) - (q.s.x + q.s.w / 2));
        list.forEach((p, i) => { p.tx = p.ap.T.x + p.ap.T.w * (i + 1) / (list.length + 1); });
      });
      let out = '';
      plans.forEach(p => {
        if (!p) return;
        const { c } = p, g = route(p.s, c, p.ap, p.tx);
        if (c.kind === 'back' && selected !== c.from) return;
        const related = selected && (c.from === selected || c.to === selected);
        const isLit = lit && lit.id === c.from && lit.number === c.control.number;
        const at = q => `style="transform:translate(${q.x}px,${q.y}px)`;
        out += `<g class="proto-arrow proto-${c.kind}${related ? ' proto-related' : selected ? ' proto-dim' : ''}${isLit ? ' proto-lit' : ''}">` +
          `<path class="proto-arrow-halo" d="${g.outside}"/><path class="proto-arrow-line proto-arrow-inside" d="${g.inside}"/><path class="proto-arrow-line" d="${g.outside}"/>` +
          `<circle class="proto-arrow-dot" r="3.5" ${at(g.start)} scale(calc(1 / var(--proto-k)))"/>` +
          `<path class="proto-arrow-head" d="M1 0L-10 -5.5L-10 5.5z" ${at(g.end)} rotate(${g.angle}deg) scale(calc(1 / var(--proto-k)))"/></g>`;
      });
      arrows.innerHTML = out;
    }

    // ---------- Marks on the frames: numbers, outlines, questions ----------
    // Sizes from the stylesheet: a number reaches 18 world px left of its corner with its lit ring; a
    // question reaches 9.5 screen px from its centre, and set aside its centre stands 11.5 left of its place.
    const FAR = 0.4, NUMBER_CLEAR = 18, ASK_REACH = 9.5, ASK_ASIDE = 11.5;
    function mark(className, r, text) {
      const el = make('div', className, text);
      el.style.cssText = `left:${r.x}px;top:${r.y}px` + (r.w == null ? '' : `;width:${r.w}px;height:${r.h}px`);
      marks.appendChild(el);
      return el;
    }
    function drawMarks(id) {
      const outside = new Map();   // scrolling area -> numbered controls above and below what it shows
      const numbers = [];          // where each number drawn stands, for the questions below
      board.controls[id].forEach(c => {
        const r = rectIn(id, c.el);
        if (!r) return;
        const w = windowOf(id, c.el), seen = inView(r, w);
        const isLit = lit && lit.id === id && lit.number === c.number && c.number != null;
        const branch = c.outcomes.length && c.outcomes[0].kind === 'branch' ? ' proto-branch' : '';
        if (seen && (c.el.hasAttribute(P + 'hotspot') || (id === selected && mode === 'canvas' && c.outcomes.length) || isLit)) {
          const x = Math.max(r.x, w.x), y = Math.max(r.y, w.y);   // cut where its scrolling area cuts the control
          mark('proto-spot' + branch + (isLit ? ' proto-lit' : ''), { x, y, w: Math.min(r.x + r.w, w.x + w.w) - x, h: Math.min(r.y + r.h, w.y + w.h) - y });
        }
        if (c.number == null) return;
        if (seen) { numbers.push({ x: r.x + r.w, y: r.y }); mark('proto-number' + (isLit ? ' proto-lit' : ''), numbers[numbers.length - 1], c.number); return; }
        const area = c.el.parentElement.closest(sel('scroll'));
        if (!area || !F[id].el.contains(area)) return;
        if (!outside.has(area)) outside.set(area, { above: [], below: [] });
        outside.get(area)[r.y + r.h / 2 < w.y ? 'above' : 'below'].push(c);
      });
      // Numbers that are scrolled out of view gather at the edge of their area; a press scrolls to the first.
      outside.forEach((sides, area) => {
        const a = rectIn(id, area);
        if (!a) return;
        ['above', 'below'].forEach(side => {
          const list = sides[side];
          if (!list.length) return;
          const b = make('button', 'proto-pill proto-' + side);
          b.type = 'button';
          b.innerHTML = `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${side === 'below' ? 'm2 4 4 4 4-4' : 'm2 8 4-4 4 4'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
          b.appendChild(document.createTextNode(list.map(c => c.number).join(' ')));
          b.setAttribute('aria-label', 'Control ' + list.map(c => c.number).join(', ') + ' is further ' + (side === 'below' ? 'down' : 'up') + '; scroll to it');
          b.style.cssText = `left:${a.x + a.w / 2}px;top:${side === 'below' ? a.y + a.h - 12 : a.y + 12}px`;
          b.addEventListener('click', () => {
            const target = (side === 'below' ? list[0] : list[list.length - 1]).el.getBoundingClientRect(), shown = area.getBoundingClientRect();
            const k = shown.height / area.offsetHeight || 1;
            area.scrollBy({ top: ((target.top + target.height / 2) - (shown.top + shown.height / 2)) / k, behavior: 'smooth' });
          });
          marks.appendChild(b);
        });
      });
      F[id].questions.forEach(q => {
        if (q.el === F[id].el) return;   // a question on the frame itself sits beside its name
        const r = rectIn(id, q.el);
        if (!r || !inView(r, windowOf(id, q.el))) return;
        // A question on a number's corner steps left of it, past each number it would cover. The test
        // is made at the far zoom, where the question is largest against the frame, so no zoom moves it.
        let at = { x: r.x + r.w, y: r.y }, aside = false;
        const passed = new Set();
        for (;;) {
          const cx = aside ? at.x - ASK_ASIDE / FAR : at.x;
          const hit = numbers.find(n => !passed.has(n) && Math.hypot(n.x - 1 - cx, n.y + 1 - at.y) < ASK_REACH / FAR + NUMBER_CLEAR);
          if (!hit) break;
          passed.add(hit);
          at = { x: Math.min(at.x, hit.x - NUMBER_CLEAR), y: r.y }; aside = true;
        }
        mark('proto-ask' + (aside ? ' proto-aside' : ''), at, '?');
      });
      // A comment on one element: a numbered pin on the element's top left corner, while the
      // element is shown and is still the one the pin names.
      (draft && draft.id === id ? draft.pins : reviewStore.get(id).pins).forEach((p, i) => {
        const el = pinTarget(p, F[id].el), r = el && rectIn(id, el);
        if (!r || !inView(r, windowOf(id, el))) return;
        const isLit = !!litPin && litPin.id === id && litPin.index === i;
        if (isLit) mark('proto-spot proto-lit', r);
        mark('proto-pin' + (isLit ? ' proto-lit' : ''), { x: r.x, y: r.y }, i + 1);
      });
    }
    // ---------- New texts, removals and moves, shown in place ----------
    // While Markers is on, the new wording of an element that holds only text stands in for its own
    // nodes, a removed element is taken out of its parent, and a moved one stands at its new place,
    // on every screen, so the owner sees the result. The own nodes are kept and put back themselves,
    // so the frame's markup returns exactly as the file has it. An entry held back shows none. The
    // file is never changed: the agent makes these real from the review.
    function wantedPreviews() {
      const want = new Map();   // element -> its new wording, or the child nodes it should show
      if (!shows.markers) return want;
      ids.forEach(id => {
        if (reviewStore.old(id)) return;
        const pins = draft && draft.id === id ? draft.pins : reviewStore.get(id).pins, shape = shapeOf(F[id].el, pins);
        pins.forEach((p, i) => {
          const el = shape.targets[i], words = collapse(p.wording);
          if (el && words && !p.remove && onlyText(el)) want.set(el, words);
        });
        shape.orders.forEach(({ order }, parent) => {
          let i = 0;
          want.set(parent, (previews.get(parent) || [...parent.childNodes])
            .map(n => (n.nodeType === Node.ELEMENT_NODE ? order[i++] : n)).filter(n => !shape.removed.has(n)));
        });
      });
      return want;
    }
    // Only what differs is touched, so a draw leaves the screens' nodes, focus and scrolling alone.
    function showPreviews() {
      const want = wantedPreviews(), back = new Set(), scrolls = [];
      [...previews.keys()].forEach(el => {
        if (want.has(el)) return;
        back.add(el);
        scrolls.push(...scrollsIn(el));
        el.replaceChildren(...previews.get(el));
        previews.delete(el);
      });
      want.forEach((show, el) => {
        if (!previews.has(el)) previews.set(el, [...el.childNodes]);
        if (typeof show === 'string') { if (el.textContent !== show) el.replaceChildren(document.createTextNode(show)); }
        else if (show.length !== el.childNodes.length || show.some((n, i) => n !== el.childNodes[i])) { scrolls.push(...scrollsIn(el)); el.replaceChildren(...show); back.add(el); }
      });
      new Set([...back].map(el => el.closest(sel('frame')))).forEach(frameEl => { if (frameEl) behaviour.sync(frameEl); });
      putScrolls(scrolls);
    }
    function draw() {
      queued = false;
      if (!ready) return;
      showPreviews();   // first: a preview reflows its screen, and what follows is measured after it
      if (picking) showTarget(picking.el);   // a state change or a scroll moves or hides it
      marks.textContent = '';
      if (mode === 'play') { arrows.innerHTML = ''; drawMarks(current); return; }
      ids.forEach(drawMarks);
      drawArrows();
    }
    let queued = false;
    const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

    // ---------- Camera ----------
    function apply(smooth) {
      const t = `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`;
      [world, under, over].forEach(el => { el.classList.toggle('proto-smooth', !!smooth); el.style.transform = t; });
      // The kit's own layers only: a property set above the slot would restyle every screen on each zoom.
      under.style.setProperty('--proto-k', cam.k);
      over.style.setProperty('--proto-k', cam.k);
      // Zoomed far out, what could no longer be read steps back: first the numbers and the state
      // switches, then the names. The status marks stay at every zoom.
      over.classList.toggle('proto-far', cam.k < FAR);
      over.classList.toggle('proto-tiny', cam.k < 0.15);
      if (cam.k !== shownZoom) { shownZoom = cam.k; emit('zoom', cam.k); }
    }
    // The bar and the panels are docked over the edges of the canvas: the part of the viewport they
    // leave uncovered, hairlines excluded. A hidden panel counts as absent; the stylesheet keeps at
    // least 200 px between two panels dragged wide, so this space is never empty.
    function clearArea() {
      const v = viewport.getBoundingClientRect();
      const edge = (el, side) => (el.getClientRects().length ? el.getBoundingClientRect()[side] : null);
      const x = (edge(left, 'right') ?? v.left) - v.left, y = (edge(top, 'bottom') ?? v.top) - v.top;
      return { x, y, w: (edge(right, 'left') ?? v.right) - v.left - x, h: v.height - y };
    }
    function fitBox(b, margin, smooth) {
      const a = clearArea(), w = a.w, h = a.h;
      if (!ready || w <= 0 || h <= 0) return;
      const k = clamp(Math.min(1, (w - 2 * margin) / b.w, (h - 2 * margin) / b.h), 0.03, 4);
      cam = { k, x: a.x + (w - b.w * k) / 2 - b.x * k, y: a.y + (h - b.h * k) / 2 - b.y * k };
      apply(smooth);
    }
    function zoomAt(f, px, py) {
      if (!ready) return;
      if (px == null) { const a = clearArea(); px = a.x + a.w / 2; py = a.y + a.h / 2; }
      const k = clamp(cam.k * f, 0.03, 4);
      cam = { k, x: px - (px - cam.x) * k / cam.k, y: py - (py - cam.y) * k / cam.k };
      apply();
    }
    // The whole board when that leaves it at a quarter size or more; else the first section, and
    // never smaller than a quarter, so the names can be read at the first view.
    function firstView() {
      fitBox(allBox(), 60, false);
      if (cam.k >= 0.25) return;
      const b = sectionBox(board.sections[0]);
      fitBox({ ...b, y: b.y - 60, h: b.h + 60 }, 40, false);
      if (cam.k >= 0.18) return;
      const a = clearArea();
      cam = { k: 0.25, x: a.x + 40 - b.x * 0.25, y: a.y + 72 - b.y * 0.25 };
      apply();
    }

    // ---------- Selection, canvas and play ----------
    function writeHash() {
      const hash = mode === 'play' ? '#play:' + current : selected ? '#' + selected : '';
      try { history.replaceState(null, '', location.pathname + location.search + hash); } catch { /* the address stays as it was */ }
    }
    function setHover(id) {
      if (hovered === id) return;
      [hovered, id].forEach((h, i) => { if (h && parts[h]) { parts[h].box.classList.toggle('proto-hover', !!i); parts[h].name.classList.toggle('proto-hover', !!i); } });
      hovered = id;
    }
    function select(id) {
      id = id && F[id] ? id : null;
      if (selected === id) return;
      if (picking) unpick();
      selected = id;
      ids.forEach(f => { parts[f].box.classList.toggle('proto-selected', f === id); parts[f].name.classList.toggle('proto-selected', f === id); });
      writeHash();
      redraw();
      emit('select', id);
    }
    function fitPlay() {
      const b = frameBox(current), bezel = isPhone(current) ? BEZEL : 0;
      // The state switch stands above the frame at a fixed size on screen, so it needs a taller margin.
      fitBox({ x: b.x - bezel, y: b.y - bezel, w: b.w + 2 * bezel, h: b.h + 2 * bezel }, parts[current].states ? 60 : 32, false);
    }
    function show(id) {
      if (openPopover) openPopover.close();
      current = id;
      ids.forEach(f => F[f].el.classList.toggle('proto-current', f === id));
      place();
      select(id);
      writeHash();
      fitPlay();
      redraw();
    }
    function focus(id, smooth = true) {
      if (!F[id]) return;
      if (mode === 'play') return show(id);
      if (openPopover) openPopover.close();
      select(id);
      fitBox(wideBox(id), 80, smooth);
    }
    function play(id, as) {
      if (!ready) return;
      if (!F[id]) id = (board.paths.find(p => F[p.start]) || {}).start || ids[0];
      const path = board.paths.find(p => p.start === id && (!as || p.role === as));
      unpick();
      role = as || (path ? path.role : null);
      mode = 'play';
      root.classList.add('proto-play');
      shell.classList.add('proto-play');
      show(id);
      emit('mode', mode);
    }
    function stop() {
      if (mode !== 'play') return;
      if (openPopover) openPopover.close();
      unpick();
      mode = 'canvas';
      role = null;
      current = null;
      root.classList.remove('proto-play');
      shell.classList.remove('proto-play');
      ids.forEach(f => F[f].el.classList.remove('proto-current'));
      place();
      writeHash();
      if (selected) fitBox(wideBox(selected), 80, false); else firstView();
      redraw();
      emit('mode', mode);
    }

    // ---------- Clicks on the screens ----------
    function follow(o) {
      const target = F[o.frame];
      if (!target) return;
      if (o.state && target.states.includes(o.state)) behaviour.setState(target.el, o.state);
      // An outcome that stays on the frame already in hand changes its state and moves nothing.
      if (mode === 'play') { if (o.frame !== current) show(o.frame); } else if (o.frame !== selected) focus(o.frame);
    }
    function offer(control, outcomes) {
      const own = control.closest(sel('frame')).id;
      const list = make('div', 'proto-outcomes');
      list.appendChild(make('div', 'proto-heading', 'Choose what happens'));
      let box = null;
      outcomes.forEach(o => {
        const b = make('button', 'proto-row');
        b.type = 'button';
        b.appendChild(make('span', '', o.frame === own ? 'Stays on this screen' : F[o.frame].name));
        if (o.state) b.appendChild(make('span', 'proto-quiet', o.state));
        b.addEventListener('click', () => { box.close(); follow(o); });
        list.appendChild(b);
      });
      box = popover(control, list);
    }
    viewport.addEventListener('click', e => {
      if (!(e.target instanceof Element)) return;
      const frameEl = e.target.closest(sel('frame'));
      if (!frameEl || !F[frameEl.id] || F[frameEl.id].el !== frameEl) return;
      if (mode === 'canvas') select(frameEl.id);
      const control = e.target.closest(sel('to') + ',' + sel('needs-choice'));
      if (!control || !frameEl.contains(control)) return;
      e.preventDefault();
      if (control.disabled) return;   // on a link or a hotspot "disabled" is only a property; the click still arrives
      const outcomes = behaviour.outcomes(control).filter(o => F[o.frame]);
      if (outcomes.length === 1) follow(outcomes[0]);
      else if (outcomes.length) offer(control, outcomes);
      else {
        const lost = behaviour.outcomes(control).map(o => o.frame).filter(Boolean);
        if (lost.length) popover(control, make('div', 'proto-quiet', 'Goes to "' + lost.join('", "') + '", which is not on this board.'));
      }
    });

    // ---------- Pointer, wheel and keyboard ----------
    let drag = null, space = false;
    const frameAt = t => {
      if (!(t instanceof Element)) return null;
      const el = t.closest(sel('frame'));
      if (el) return F[el.id] && F[el.id].el === el ? el.id : null;
      const part = t.closest('.proto-name, .proto-states');
      return part ? idOf.get(part) : null;
    };
    viewport.addEventListener('pointerdown', e => {
      const t = e.target;
      if (t.closest('.proto-states, .proto-pill')) return;
      const onScreen = t.closest(sel('frame'));
      // While picking, a press lands on the catcher: it picks when it does not move; when it does, it
      // scrolls the screen's list it started on, as a drag there does outside a pick, or else pans.
      const press = !!picking && e.button === 0 && !space;
      if (!(press || e.button === 1 || space || (e.button === 0 && !onScreen))) return;
      const area = press ? listAt(e.clientX, e.clientY) : null;
      drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, press, area,
        top: area && area.scrollTop, scale: area && (area.getBoundingClientRect().height / area.offsetHeight || 1),
        pick: !press && e.button === 0 && !space && mode === 'canvas' ? frameAt(t) : undefined };
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add('proto-dragging');
      e.preventDefault();
    });
    viewport.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 4) return;
      drag.moved = true;
      if (drag.area) { drag.area.scrollTop = drag.top - (e.clientY - drag.y) / drag.scale; return; }
      cam.x = drag.cx + e.clientX - drag.x;
      cam.y = drag.cy + e.clientY - drag.y;
      apply();
    });
    const release = e => {
      // A press that did not move is a click: on a name it selects that frame, on the ground it deselects.
      if (drag && !drag.moved && drag.pick !== undefined) select(drag.pick);
      if (drag && !drag.moved && drag.press && picking) pickAt(e.clientX, e.clientY);
      if (drag && drag.moved && drag.area && picking) showTarget(elementAt(e.clientX, e.clientY) || null);
      if (drag && drag.moved) {   // the click that ends a drag must not press the control under the pointer
        const swallow = e => { e.stopPropagation(); e.preventDefault(); };
        window.addEventListener('click', swallow, true);
        setTimeout(() => window.removeEventListener('click', swallow, true));
      }
      drag = null;
      viewport.classList.remove('proto-dragging');
    };
    viewport.addEventListener('pointerup', release);
    viewport.addEventListener('pointercancel', () => { drag = null; viewport.classList.remove('proto-dragging'); });
    // The press captured the pointer, so the event's target is the viewport: ask what lies under the pointer.
    viewport.addEventListener('dblclick', e => {
      const under = viewport.getRootNode().elementFromPoint(e.clientX, e.clientY);
      const name = under && under.closest('.proto-name');
      if (name) focus(idOf.get(name));
    });
    viewport.addEventListener('pointerover', e => setHover(mode === 'canvas' ? frameAt(e.target) : null));
    viewport.addEventListener('pointerleave', () => setHover(null));
    const scrollsItself = el => {
      for (let e = el; e instanceof Element && e !== world; e = e.parentElement) {
        const o = getComputedStyle(e).overflowY;
        if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight) return true;
      }
      return false;
    };
    viewport.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const r = viewport.getBoundingClientRect();
        return zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)), e.clientX - r.left, e.clientY - r.top);
      }
      if (mode === 'play' && scrollsItself(e.target)) return;   // a list inside the screen scrolls itself
      e.preventDefault();
      const f = e.deltaMode ? 30 : 1;
      if (mode === 'canvas') cam.x -= (e.shiftKey ? e.deltaY : e.deltaX) * f;
      if (!e.shiftKey) cam.y -= e.deltaY * f;
      apply();
    }, { passive: false });
    window.addEventListener('keydown', e => {
      // The element really typed into, also inside the shadow root: a text box must not pan or zoom.
      const t = e.composedPath()[0];
      if (t instanceof Element && (t.matches('input, textarea, select') || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') { space = true; viewport.classList.add('proto-grab'); if (t === document.body) e.preventDefault(); }
      else if (e.key === 'Escape') { if (mode === 'play') stop(); else select(null); }
      else if (e.shiftKey && e.code === 'Digit1') { if (mode === 'play') fitPlay(); else fitBox(allBox(), 60, true); }
      else if (e.shiftKey && e.code === 'Digit2') { if (selected && mode === 'canvas') fitBox(wideBox(selected), 80, true); }
      else if (e.key === '+' || e.key === '=') zoomAt(1.25);
      else if (e.key === '-') zoomAt(0.8);
    });
    window.addEventListener('keyup', e => { if (e.code === 'Space') { space = false; viewport.classList.remove('proto-grab'); } });
    window.addEventListener('blur', () => { space = false; viewport.classList.remove('proto-grab'); });

    // ---------- Picking one element of a screen, for a comment on it ----------
    // While a pick is on, a transparent layer lies over the canvas. No press reaches a screen, so a
    // pick fires nothing there, not even on a disabled control (browsers differ in what a disabled
    // control lets through); what lies under the pointer is asked of the page with
    // elementsFromPoint. The outline is the kit's own, in its own layer: Markers does not hide it.
    const catcher = make('div', 'proto-catch'), said = make('div', 'proto-said');
    const target = make('div', 'proto-target'), targetName = make('span', 'proto-target-name');
    catcher.tabIndex = -1;
    catcher.hidden = target.hidden = true;
    catcher.setAttribute('role', 'application');
    said.setAttribute('role', 'status');
    target.appendChild(targetName);
    over.appendChild(target);
    viewport.appendChild(catcher);
    shell.appendChild(said);
    let pointer = null;
    const named = el => el.localName + (quoteOf(el) ? ' “' + quoteOf(el) + '”' : '');
    // The inside of an svg counts as the svg: the outermost one inside the frame stands for it.
    const outermost = (el, frameEl) => {
      for (let s = el.closest('svg'); s && frameEl.contains(s); s = s.parentElement && s.parentElement.closest('svg')) el = s;
      return el;
    };
    // The innermost element of the frame under a point; null on the frame's own ground, undefined off the frame.
    function elementAt(x, y) {
      const frameEl = F[picking.id].el;
      for (const el of document.elementsFromPoint(x, y)) {
        if (el === frameEl) return null;
        if (frameEl.contains(el)) return outermost(el, frameEl);
      }
      return undefined;
    }
    // The scrolling list of the picked screen under a point, when it has more than it shows.
    function listAt(x, y) {
      const el = elementAt(x, y), a = el && el.closest(sel('scroll'));
      return a && F[picking.id].el.contains(a) && a.scrollHeight > a.clientHeight ? a : null;
    }
    // What the arrow keys step through: every element of the frame that is shown now, in document
    // order, and what its list holds out of view, as the walk scrolls the list to it.
    function pickable(id) {
      const frameEl = F[id].el;
      return [...frameEl.querySelectorAll('*')].filter(el => {
        if (outermost(el, frameEl) !== el) return false;
        const r = rectIn(id, el);
        if (!r || r.w <= 0 || r.h <= 0 || getComputedStyle(el).visibility !== 'visible') return false;
        if (inView(r, windowOf(id, el))) return true;
        const a = el.parentElement.closest(sel('scroll')), ar = a && frameEl.contains(a) && rectIn(id, a);
        return !!ar && inView(ar, windowOf(id, a)) && r.x + r.w / 2 >= ar.x && r.x + r.w / 2 <= ar.x + ar.w;
      });
    }
    // Scrolls the screen's own lists only: scrollIntoView would also move the page and the canvas.
    function reveal(el) {
      for (let a = el.parentElement.closest(sel('scroll')); a && F[picking.id].el.contains(a); a = a.parentElement && a.parentElement.closest(sel('scroll'))) {
        const r = el.getBoundingClientRect(), s = a.getBoundingClientRect(), k = s.height / a.offsetHeight || 1;
        const top = s.top + a.clientTop * k, bottom = top + a.clientHeight * k;
        if (r.top < top) a.scrollTop -= (top - r.top) / k;
        else if (r.bottom > bottom) a.scrollTop += Math.min(r.bottom - bottom, r.top - top) / k;
      }
    }
    // The outline covers only what the screen shows of the element; it keeps the element while a
    // list scrolls it out of view, so the outline comes back with it.
    function showTarget(el) {
      const r = el && F[picking.id].el.contains(el) ? rectIn(picking.id, el) : null;
      picking.el = r ? el : null;
      const w = r && windowOf(picking.id, el), x = r && Math.max(r.x, w.x), y = r && Math.max(r.y, w.y);
      const cw = r && Math.min(r.x + r.w, w.x + w.w) - x, ch = r && Math.min(r.y + r.h, w.y + w.h) - y;
      target.hidden = !r || cw <= 0 || ch <= 0;
      if (target.hidden) return;
      target.style.cssText = `left:${x}px;top:${y}px;width:${cw}px;height:${ch}px`;
      if (targetName.textContent !== named(el)) targetName.textContent = said.textContent = named(el);
    }
    // opener: the control that started the pick; focus may go there without ending it, so that
    // pressing it again ends it. done(el) gets the picked element; ended() runs when the viewer leaves.
    function pick(id, opener, done, ended) {
      unpick();
      if (!ready || !F[id] || id !== selected) return;
      if (openPopover) openPopover.close();
      picking = { id, opener, done, ended, el: null };
      catcher.hidden = false;
      catcher.setAttribute('aria-label', 'Choose an element of ' + F[id].name + '. The arrow keys step through them, Enter picks, Escape stops.');
      shell.classList.add('proto-picking');
      catcher.focus({ preventScroll: true });
      if (pointer) showTarget(elementAt(pointer.x, pointer.y));
      emit('pick', id);
    }
    // left: the viewer chose to stop (Escape, or a press off the screen), so ended() moves the focus.
    function unpick(left) {
      if (!picking) return;
      const p = picking;
      picking = null;
      catcher.hidden = target.hidden = true;
      targetName.textContent = said.textContent = '';
      shell.classList.remove('proto-picking');
      emit('pick', null);
      if (left && p.ended) p.ended();
    }
    function pickAt(x, y) {
      const el = elementAt(x, y);
      if (el === undefined) return unpick(true);
      if (!el) return;
      const p = picking;
      unpick();
      p.done(el);
    }
    viewport.addEventListener('pointermove', e => {
      pointer = { x: e.clientX, y: e.clientY };
      if (picking && !drag) showTarget(elementAt(e.clientX, e.clientY) || null);
    });
    viewport.addEventListener('pointerleave', () => { pointer = null; if (picking) showTarget(null); });
    viewport.addEventListener('wheel', () => { if (picking && pointer) showTarget(elementAt(pointer.x, pointer.y) || null); });
    // Taken before the board's own keys: Escape here leaves the pick, not the selection or play.
    window.addEventListener('keydown', e => {
      if (!picking) return;
      const t = e.composedPath()[0];
      if (t instanceof Element && (t.matches('input, textarea, select') || t.isContentEditable)) return;
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (step) {
        const list = pickable(picking.id), i = list.indexOf(picking.el);
        const next = list[i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length];
        if (next) { reveal(next); showTarget(next); }
      } else if (e.key === 'Enter') {
        if (!picking.el || target.hidden) return;
        const p = picking, el = p.el;
        unpick();
        p.done(el);
      } else if (e.key === 'Escape') unpick(true);
      else return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    // Focus that moves anywhere but the catcher or the control that opened it ends the pick.
    document.addEventListener('focusin', e => {
      const t = e.composedPath()[0];
      if (picking && t !== catcher && t !== picking.opener) unpick();
    });
    reviewStore.onChange(redraw);

    // ---------- Keeping the drawing current ----------
    behaviour.onChange(frameEl => {
      const o = parts[frameEl.id];
      if (o && o.states && F[frameEl.id].el === frameEl) {
        const now = behaviour.state(frameEl);
        o.states.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === now)));
      }
      redraw();
      emit('state', frameEl.id);
    });
    world.addEventListener('scroll', redraw, true);   // scrolling inside a frame moves its controls
    window.addEventListener('load', redraw);          // so does a picture that arrives late
    const resized = new ResizeObserver(() => { if (ready && mode === 'play') fitPlay(); });
    [viewport, top, left, right].forEach(el => resized.observe(el));

    // ---------- Links: #frame-id selects a frame, #play:frame-id plays from it ----------
    function openLink() {
      let hash = location.hash.slice(1);
      try { hash = decodeURIComponent(hash); } catch { /* read as written */ }
      if (hash.startsWith('play:') && F[hash.slice(5)]) { play(hash.slice(5)); return true; }
      if (!F[hash]) return false;
      if (mode === 'play') stop();
      focus(hash, false);
      return true;
    }
    window.addEventListener('hashchange', openLink);

    // The first layout needs the kit's stylesheet inside the shadow root: until it has loaded the
    // regions are hidden and nothing is measured. A stylesheet that fails to load still shows the board.
    function begin() {
      if (ready) return;
      shell.hidden = false;
      ready = true;
      layout();
      if (!openLink()) firstView();
      draw();
      emit('theme', theme);
    }
    link.addEventListener('load', begin);
    link.addEventListener('error', begin);

    return {
      root: shadow, top, left, right, board,
      mode: () => mode,
      selected: () => selected,
      role: () => role,
      select,
      focus: id => focus(id),
      play, stop,
      state: id => (F[id] ? behaviour.state(F[id].el) : null),
      setState(id, name) { if (F[id]) behaviour.setState(F[id].el, name); },
      zoom: () => cam.k,
      zoomBy: f => zoomAt(f),
      fit() { if (mode === 'play') fitPlay(); else fitBox(allBox(), 60, true); },
      fitSelection() { if (selected && mode === 'canvas') fitBox(wideBox(selected), 80, true); },
      arrows(on) { if (on !== undefined) setShown('arrows', on, true); return shows.arrows; },
      markers(on) {
        if (on !== undefined) { setShown('markers', on, true); redraw(); emit('markers', shows.markers); }
        return shows.markers;
      },
      theme(name) { if (name !== undefined) setTheme(name, true); return theme; },
      textSize(n) { if (n !== undefined) setTextSize(n, true); return textSize; },
      highlight(id, number) { lit = id == null ? null : { id, number }; redraw(); },
      pick, unpick: () => unpick(),
      picking: () => (picking ? picking.id : null),
      // The pins the inspector holds for a screen, the ones just picked included; null gives the stored ones back.
      showPins(id, pins) { draft = id == null ? null : { id, pins }; redraw(); },
      highlightPin(id, index) { litPin = id == null ? null : { id, index }; redraw(); },
      on(type, fn) { (listeners[type] ||= []).push(fn); },
    };
  }


  // ==========================================================================
  // 6. Top bar
  // ==========================================================================
  // Everything the bar shows is read back from ui and the review store, never kept here: Escape, a
  // link or a panel can change the mode, the zoom or the review behind the bar.
  function renderTopBar(ui) {
    const board = ui.board;
    const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
    const button = (text, className) => {
      const b = make('button', 'proto-button' + (className ? ' ' + className : ''), text);
      b.type = 'button';
      return b;
    };
    const part = (...children) => { const el = make('div', 'proto-top-part'); el.append(...children); return el; };
    const set = (label, ...buttons) => {
      const el = make('div', 'proto-top-set');
      el.setAttribute('role', 'group');
      el.setAttribute('aria-label', label);
      el.style.setProperty('--proto-n', buttons.length);
      el.append(...buttons);
      return el;
    };
    const sign = (className, shapes) => {
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('class', className);
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = shapes;
      return svg;
    };
    // One tooltip for the bar: the hint of the control pointed at or reached with the keyboard.
    const tip = make('div', 'proto-tip'), hints = new WeakMap();
    let tipFor = null;
    tip.hidden = true;
    tip.setAttribute('aria-hidden', 'true');
    ui.top.parentNode.appendChild(tip);
    // Centred under its control, inside the window; placed again when its words change.
    const placeTip = el => {
      const a = el.getBoundingClientRect(), w = tip.offsetWidth;
      tip.style.left = clamp(a.left + a.width / 2 - w / 2, 8, Math.max(8, window.innerWidth - w - 8)) + 'px';
      tip.style.top = a.bottom + 8 + 'px';
    };
    const hint = (el, words) => {
      if (words !== el.getAttribute('aria-label')) (el.querySelector('input') || el).setAttribute('aria-description', words);
      if (tipFor === el) { tip.textContent = words; placeTip(el); }
      if (hints.has(el)) { hints.set(el, words); return; }
      hints.set(el, words);
      const hide = () => { tip.hidden = true; tipFor = null; };
      const show = () => {
        if (openPopover) return;   // an open box stands under the bar: a tip would lie over it
        tipFor = el;
        tip.textContent = hints.get(el);
        tip.hidden = false;
        placeTip(el);
      };
      el.addEventListener('pointerenter', show);
      el.addEventListener('pointerleave', hide);
      el.addEventListener('pointerdown', hide);
      el.addEventListener('click', hide);   // Enter or Space: the press may open a box under it
      el.addEventListener('focus', e => { if (e.target.matches(':focus-visible')) show(); }, true);
      el.addEventListener('blur', hide, true);
      el.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
    };

    // ---------- The board's name, Canvas and Play ----------
    const title = make('h1', 'proto-top-title', board.title || 'Untitled board');
    title.title = title.textContent;
    const canvasButton = button('Canvas'), playButton = button('Play');
    playButton.prepend(sign('proto-top-glyph', '<path d="M4 2.2v11.6L13.8 8z" fill="currentColor"/>'));
    hint(canvasButton, 'Every screen and its arrows (Escape)');
    // A path that points at no frame cannot be played; the check reports it.
    const firstPath = board.paths.find(p => board.frames[p.start]) || {};
    hint(playButton, firstPath.role ? 'One screen at a time, as ' + firstPath.role : 'One screen at a time');
    const modeSet = set('Mode', canvasButton, playButton);
    canvasButton.addEventListener('click', () => ui.stop());
    playButton.addEventListener('click', () => { if (ui.mode() !== 'play') ui.play(firstPath.start, firstPath.role); });
    const role = make('span', 'proto-top-role');
    role.setAttribute('role', 'status');

    // ---------- What the canvas shows ----------
    const toggle = (text, name, words) => {
      const label = make('label', 'proto-switch'), input = make('input');
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.addEventListener('change', () => ui[name](input.checked));
      label.append(input, text);
      hint(label, words);   // after the append: the description goes on the switch itself
      return { label, input };
    };
    const arrows = toggle('Arrows', 'arrows', 'The arrows between screens');
    const markers = toggle('Markers', 'markers', 'The numbers, question marks, comment pins and new texts on the screens; off, each screen is as its file has it');

    const sizeButtons = ['Small', 'Medium', 'Large'].map((name, i) => {
      const b = button('');
      b.appendChild(make('span', null, 'A'));
      b.setAttribute('aria-label', name + ' text in the side panels');
      hint(b, name + ' text in the side panels');
      b.addEventListener('click', () => { ui.textSize(i); sync(); });
      return b;
    });
    const sizeSet = set('Text size of the side panels', ...sizeButtons);
    sizeSet.classList.add('proto-top-sizes');

    const themeButton = button('', 'proto-top-theme');
    themeButton.addEventListener('click', () => ui.theme(ui.theme() === 'dark' ? 'light' : 'dark'));

    const SUN = '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/>';
    const MOON = '<path d="M13.4 9.6A5.6 5.6 0 0 1 6.4 2.6a5.6 5.6 0 1 0 7 7z"/>';
    const themeSign = sign('', '');
    themeSign.setAttribute('fill', 'none');
    themeSign.setAttribute('stroke', 'currentColor');
    themeSign.setAttribute('stroke-width', '1.4');
    themeSign.setAttribute('stroke-linecap', 'round');
    themeSign.setAttribute('stroke-linejoin', 'round');
    themeButton.appendChild(themeSign);

    const step = (label, keyName, factor, shapes) => {
      const b = button('', 'proto-top-step');
      b.setAttribute('aria-label', label);
      hint(b, label + ' (' + keyName + ')');
      b.appendChild(sign('', shapes));
      b.addEventListener('click', () => ui.zoomBy(factor));
      return b;
    };
    const zoomOut = step('Zoom out', '-', 0.8, '<path d="M3.5 8h9"/>');
    const zoomIn = step('Zoom in', '+', 1.25, '<path d="M3.5 8h9M8 3.5v9"/>');
    const zoom = make('span', 'proto-top-zoom');
    hint(zoom, 'Zoom: Control and scroll, or + and -');
    const fitButton = button('Fit');
    hint(fitButton, 'Fit to the window (Shift+1)');
    fitButton.addEventListener('click', () => ui.fit());

    function sync() {
      const playing = ui.mode() === 'play', dark = ui.theme() === 'dark';
      canvasButton.setAttribute('aria-pressed', String(!playing));
      playButton.setAttribute('aria-pressed', String(playing));
      modeSet.style.setProperty('--proto-at', playing ? 1 : 0);
      const as = playing && ui.role() ? 'Playing as ' + ui.role() : '';
      if (role.textContent !== as) role.textContent = role.title = as;   // a status is announced when written
      arrows.input.checked = ui.arrows();
      arrows.input.disabled = playing;   // play draws no arrows
      arrows.label.classList.toggle('proto-top-off', playing);
      hint(arrows.label, playing ? 'Play draws no arrows' : 'The arrows between screens');
      markers.input.checked = ui.markers();
      sizeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(ui.textSize() === i)));
      sizeSet.style.setProperty('--proto-at', ui.textSize());
      // The sign shows what a press gives; the name says it in words, and the tooltip shows them.
      themeButton.setAttribute('aria-label', dark ? 'Light theme' : 'Dark theme');
      hint(themeButton, dark ? 'Light theme' : 'Dark theme');
      themeSign.innerHTML = dark ? SUN : MOON;
      zoom.textContent = Math.round(ui.zoom() * 100) + '%';
      // The camera clamps the zoom to 3 % and 400 %: at a limit its button can do nothing.
      zoomOut.disabled = ui.zoom() <= 0.03;
      zoomIn.disabled = ui.zoom() >= 4;
    }
    ['mode', 'zoom', 'theme'].forEach(type => ui.on(type, sync));

    // ---------- The check ----------
    const faults = check();
    const errors = faults.filter(f => f.level === 'error').length, warnings = faults.length - errors;
    const badge = button(faults.length
      ? [errors && count(errors, 'error'), warnings && count(warnings, 'warning')].filter(Boolean).join(', ') : 'No faults');
    if (errors) badge.prepend(make('span', 'proto-top-alert'));
    hint(badge, 'What the board\'s check of itself found');
    badge.setAttribute('aria-haspopup', 'true');
    badge.addEventListener('click', () => {
      const box = make('div', 'proto-top-faults');
      box.appendChild(make('div', 'proto-heading', faults.length ? 'Faults on this board' : 'No faults'));
      if (!faults.length) box.appendChild(make('p', 'proto-top-text', 'Every destination, state and play path on this board names something that is there.'));
      faults.forEach(f => {
        const known = !!(f.frame && board.frames[f.frame]);
        const line = make(known ? 'button' : 'div', (known ? 'proto-row ' : '') + 'proto-top-fault');
        const words = make('span', 'proto-top-words', f.message);
        if (f.frame) words.appendChild(make('span', 'proto-top-where' + (known ? ' proto-top-go' : ''), known ? 'Go to ' + f.frame : f.frame));
        line.append(make('span', 'proto-top-level' + (f.level === 'error' ? ' proto-top-error' : ''), f.level === 'error' ? 'Error' : 'Warning'), words);
        if (known) {
          line.type = 'button';
          line.addEventListener('click', () => { open.close(); ui.focus(f.frame); });
        }
        box.appendChild(line);
      });
      const open = popover(badge, box);
    });

    // ---------- The review ----------
    const copyButton = button('', 'proto-strong'), copyWords = make('span', null, 'Copy review'), copyCount = make('span', 'proto-top-count');
    copyWords.setAttribute('aria-live', 'polite');
    copyButton.append(copyWords, copyCount);
    const COPY_HINT = 'Copy every comment and approval as text, to hand back to whoever builds the board';
    const clearButton = button('Clear review', 'proto-plain');
    // Copy counts what goes into the text; Clear counts everything it removes, held back or not.
    const stored = () => Object.keys(reviewStore.all());
    const reviewed = () => stored().filter(id => !reviewStore.old(id)).length;
    function syncReview() {
      const n = reviewed(), held = stored().length - n;
      copyCount.textContent = '(' + n + ')';
      hint(copyButton, COPY_HINT + ' (' + count(n, 'screen') + ' with a comment or an approval'
        + (held ? '; ' + count(held, 'screen') + ' changed since and held back' : '') + ')');
      clearButton.disabled = !stored().length;
    }
    reviewStore.onChange(syncReview);

    let copied = 0;
    copyButton.addEventListener('click', () => {
      copyOut(copyButton, reviewText(), 'review').then(done => {
        if (!done) return;
        copyButton.style.minWidth = copyButton.getBoundingClientRect().width + 'px';   // the button keeps its width while it answers
        copyWords.textContent = 'Copied';
        copyCount.hidden = true;
        clearTimeout(copied);
        copied = setTimeout(() => { copyWords.textContent = 'Copy review'; copyCount.hidden = false; }, 1600);
      });
    });

    clearButton.addEventListener('click', () => {
      const box = make('div', 'proto-top-ask'), actions = make('div', 'proto-top-actions');
      const keep = button('Keep the review'), go = button('Clear the review', 'proto-strong');
      box.append(make('div', 'proto-heading', 'Clear the review of ' + count(stored().length, 'screen') + '?'),
        make('p', 'proto-top-text', 'Every comment and approval typed on this board is removed. This cannot be undone.'), actions);
      actions.append(keep, go);
      const open = popover(clearButton, box);
      keep.addEventListener('click', () => open.close());
      go.addEventListener('click', () => { reviewStore.clear(); open.close(); copyButton.focus(); });
    });

    const main = make('div', 'proto-top-main'), tools = make('div', 'proto-top-tools');
    main.append(title, role);
    tools.append(part(arrows.label, markers.label), part(make('span', 'proto-top-label', 'Text'), sizeSet), themeButton,
      part(zoomOut, zoom, zoomIn, fitButton), badge, part(copyButton, clearButton));
    ui.top.append(main, modeSet, tools);
    sync();
    syncReview();
  }


  // ==========================================================================
  // 7. Left panel
  // ==========================================================================
  // The way around the board: the play paths, every screen under its section, and what the marks
  // and arrows mean. Names come from the board's markup, so they are set as text, never as HTML.
  function renderLayers(ui) {
    const board = ui.board, F = board.frames;
    const drawn = (className, viewBox, shapes) => {
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('class', className);
      svg.setAttribute('viewBox', viewBox);
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = shapes;
      return svg;
    };
    const block = heading => {
      const el = make('div', 'proto-left-block');
      el.appendChild(make('h2', 'proto-heading', heading));
      ui.left.appendChild(el);
      return el;
    };

    // One row per path: the role, and under it what that role does on the board.
    const pathRows = [];
    if (board.paths.length) {
      const el = block('Play as');
      board.paths.forEach(path => {
        const row = make('button', 'proto-row proto-left-path');
        row.type = 'button';
        const words = make('span', 'proto-left-words');
        words.appendChild(make('span', 'proto-left-role', path.role));
        // play() would start a path with no start frame somewhere else, under this role's name.
        if (!F[path.start]) { row.disabled = true; words.appendChild(make('span', 'proto-quiet', 'Starts on a screen that is not on the board.')); }
        else if (path.caption) words.appendChild(make('span', 'proto-quiet', path.caption));
        row.append(drawn('proto-left-go', '0 0 12 12', '<path d="M3 1.6v8.8L10.4 6z" fill="currentColor"/>'), words);
        row.addEventListener('click', () => ui.play(path.start, path.role));
        pathRows.push([path, row]);
        el.appendChild(row);
      });
    }

    const rows = {};
    const screens = block('Screens');
    board.sections.forEach(section => {
      const name = make('h3', 'proto-left-section', section.name);
      name.title = section.name;
      screens.appendChild(name);
      section.frames.forEach(id => {
        const row = rows[id] = make('button', 'proto-row');
        row.type = 'button';
        row.append(statusMark(F[id].status), make('span', 'proto-left-name', F[id].name));
        row.addEventListener('click', () => ui.focus(id));
        screens.appendChild(row);
      });
    });

    const legend = block('Legend');
    const line = (mark, name, meaning) => {
      const el = make('div', 'proto-left-line'), words = make('span', 'proto-left-words');
      words.append(make('span', 'proto-left-term', name), make('span', 'proto-quiet', ' ' + meaning));
      el.append(mark, words);
      return el;
    };
    const arrow = (kind, dash) => drawn('proto-left-arrow' + kind, '0 0 34 12',
      '<path d="M4 6H26" fill="none" stroke="currentColor" stroke-width="2"' + dash + '/>' +
      '<circle cx="4" cy="6" r="2.5" fill="var(--proto-ground)" stroke="currentColor" stroke-width="1.5"/><path d="M25 2l7 4-7 4z" fill="currentColor"/>');
    const statuses = make('div', 'proto-left-group'), arrows = make('div', 'proto-left-group proto-left-arrows');
    statuses.append(
      line(statusMark('design'), 'Design', 'still being worked out'),
      line(statusMark('approved'), 'Approved', 'ready to build'),
      line(statusMark('built'), 'Built', 'exists in the product'));
    arrows.append(
      line(arrow('', ''), 'Next screen', 'where a control leads'),
      line(arrow(' proto-left-branch', ''), 'Branch', 'leaves the main line'),
      line(arrow('', ' stroke-dasharray="4 3"'), 'Back', 'drawn while its screen is selected'));
    legend.append(statuses, arrows);

    // The selected row is marked and kept in view. The panel has no size until the shell is shown;
    // then both boxes are empty and nothing moves.
    function follow(id) {
      Object.keys(rows).forEach(f => { if (f === id) rows[f].setAttribute('aria-current', 'true'); else rows[f].removeAttribute('aria-current'); });
      if (!rows[id]) return;
      const panel = ui.left.getBoundingClientRect(), row = rows[id].getBoundingClientRect();
      const foot = panel.bottom - 1.6 * (parseFloat(getComputedStyle(ui.left).fontSize) || 14);   // above the fade
      if (row.top < panel.top) ui.left.scrollTop -= panel.top - row.top + row.height;
      else if (row.bottom > foot) ui.left.scrollTop += row.bottom - foot + row.height;
    }
    // Two roles may start on one frame, so the path being played is known by its role.
    function playing() {
      const role = ui.mode() === 'play' ? ui.role() : null;
      pathRows.forEach(([path, row]) => { if (role != null && path.role === role) row.setAttribute('aria-current', 'true'); else row.removeAttribute('aria-current'); });
    }
    // A screen that changed after its comment or approval was written carries a mark at the end of its row.
    function changed() {
      Object.keys(rows).forEach(id => {
        const old = reviewStore.old(id), mark = rows[id].querySelector('.proto-changed');
        if (old && !mark) rows[id].appendChild(changedMark('Changed since your review'));
        else if (!old && mark) mark.remove();
        rows[id].title = F[id].name + ' (' + F[id].status + (old ? '; changed since your review' : '') + ')';
      });
    }
    ui.on('select', follow);
    ui.on('mode', playing);
    reviewStore.onChange(changed);
    follow(ui.selected());
    playing();
    changed();
  }


  // ==========================================================================
  // 8. Inspector
  // ==========================================================================
  function renderInspector(ui) {
    const board = ui.board, F = board.frames;
    const STATUS_WORDS = { design: 'Design', approved: 'Approved', built: 'Built' };
    const panel = make('div', 'proto-in');
    ui.right.appendChild(panel);
    let live = null;   // the parts of the selected frame's notes that are kept current in place

    const add = (parent, tag, className, text) => parent.appendChild(make(tag, className, text));
    function block(title, count) {
      const el = add(panel, 'section', 'proto-in-block');
      const heading = add(el, 'h2', 'proto-heading', title);
      if (count != null) { heading.append(' '); add(heading, 'span', 'proto-quiet', count); }
      return el;
    }
    function jump(id) {
      const b = make('button', 'proto-button proto-quiet', F[id].name);
      b.type = 'button';
      b.addEventListener('click', () => ui.focus(id));
      return b;
    }
    // The same line as the arrow on the canvas: solid, dashed for a way back, a ring for an outcome that stays.
    function glyph(kind) {
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('class', 'proto-in-glyph' + (kind === 'branch' ? ' proto-in-branch' : ''));
      svg.setAttribute('viewBox', '0 0 16 10');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = kind === 'stay' ? '<circle cx="8" cy="5" r="2.75"/>'
        : '<path d="M1 5h13"' + (kind === 'back' ? ' stroke-dasharray="3 2"' : '') + '/><path d="M10.5 1.5 14 5l-3.5 3.5"/>';
      return svg;
    }
    function outcomeLine(f, o, first) {
      const stays = o.frame === f.id, line = make('div', 'proto-in-outcome');
      line.appendChild(glyph(stays ? 'stay' : o.kind));
      const words = add(line, 'div');
      const option = o.from === 'option' ? o.words : '';
      const lead = o.from !== 'option' ? '' : option ? 'With “' + option + '” chosen, ' : 'After a choice, ';
      if (stays) words.append(lead ? lead + 'stays on this screen' : first ? 'Stays on this screen' : 'Or stays on this screen');
      else {
        words.append(lead ? lead + 'goes to ' : o.kind === 'back' ? 'Goes back to ' : first ? 'Goes to ' : 'Or to ');
        if (F[o.frame]) words.appendChild(jump(o.frame)); else words.append('“' + o.frame + '”, which is not on the board');
      }
      if (o.state) words.append((stays ? ', in' : ' in') + ' state “' + o.state + '”');
      return line;
    }

    function renderBoard() {
      const ids = board.sections.flatMap(s => s.frames);
      const head = add(panel, 'section', 'proto-in-block');
      add(head, 'h1', 'proto-in-title', board.title || 'Untitled board');
      add(head, 'p', 'proto-in-lead', ids.length + (ids.length === 1 ? ' screen in ' : ' screens in ')
        + board.sections.length + (board.sections.length === 1 ? ' section' : ' sections'));
      const changed = ids.filter(id => reviewStore.old(id));
      if (changed.length) {
        const el = block('Changed since your review', changed.length);
        el.classList.add('proto-in-changed');
        el.firstChild.prepend(changedMark());
        add(el, 'p', 'proto-in-line', 'What you wrote on these screens is from before they changed, so it is left out of Copy review. Open each one to confirm or clear it.');
        const list = add(el, 'ul', 'proto-in-ways');
        changed.forEach(id => add(list, 'li').appendChild(jump(id)));
      }
      const counts = add(block('Screens by status'), 'ul', 'proto-in-counts');
      STATUSES.forEach(status => {
        const li = add(counts, 'li');
        li.append(statusMark(status), make('span', '', STATUS_WORDS[status]),
          make('span', 'proto-in-count', ids.filter(id => F[id].status === status).length));
      });
      const approved = ids.filter(id => F[id].status === 'approved').length;
      const hand = block('Build spec');
      add(hand, 'p', 'proto-in-line', 'For the agent that builds the app: ' + (approved
        ? 'the ' + (approved === 1 ? 'approved screen' : approved + ' approved screens') + ' to build, and how every screen connects.'
        : 'no screen is approved yet, so it lists none to build.'));
      const specButton = add(hand, 'button', 'proto-button'), specWords = add(specButton, 'span', null, 'Copy build spec');
      specButton.type = 'button';
      specWords.setAttribute('aria-live', 'polite');
      specButton.addEventListener('click', () => copyOut(specButton, specText(), 'build spec').then(done => {
        if (!done) return;
        specButton.style.minWidth = specButton.getBoundingClientRect().width + 'px';   // the button keeps its width while it answers
        specWords.textContent = 'Copied';
        setTimeout(() => { specWords.textContent = 'Copy build spec'; }, 1600);
      }));
      const how = block('Moving around');
      ['Click a screen to read its notes here. Click a button on it to follow its arrow.',
        'Drag or scroll to pan. Hold Control and scroll to zoom, or press + and -.',
        'Shift+1 fits the whole board, Shift+2 the selected screen. Escape deselects.',
      ].forEach(line => add(how, 'p', 'proto-in-line', line));
    }

    function renderFrame(id) {
      const f = F[id];
      const head = add(panel, 'section', 'proto-in-block');
      add(head, 'h1', 'proto-in-title', f.name);
      const facts = add(head, 'dl', 'proto-in-facts');
      const fact = (name, ...value) => { add(facts, 'dt', 'proto-quiet', name); add(facts, 'dd').append(...value); };
      fact('Section', f.section);
      fact('Size', f.size[0] + ' × ' + f.size[1]);
      fact('Status', statusMark(f.status), STATUS_WORDS[f.status]);
      if (f.note) add(head, 'div', 'proto-in-note').innerHTML = f.note;

      const stateButtons = [];
      if (f.states.length) {
        const row = add(block('States'), 'div', 'proto-in-states');
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', 'State of ' + f.name);
        f.states.forEach(s => {
          const b = add(row, 'button', 'proto-button', s);
          b.type = 'button';
          b.setAttribute('aria-pressed', String(ui.state(id) === s));
          b.addEventListener('click', () => ui.setState(id, s));
          stateButtons.push(b);
        });
      }

      const numbered = board.controls[id].filter(c => c.number != null);
      if (numbered.length) {
        const list = add(block('Controls', numbered.length), 'ol', 'proto-in-controls');
        numbered.forEach(c => {
          const li = add(list, 'li');
          add(li, 'span', 'proto-in-number', c.number);
          const body = add(li, 'div', 'proto-in-control');
          add(body, 'div', 'proto-in-label', c.label);
          add(body, 'div', 'proto-in-action', c.action);
          const seen = new Set();
          const outcomes = c.outcomes.filter(o => { const key = o.frame + '@' + o.state; return !seen.has(key) && seen.add(key); });
          if (outcomes.length) outcomes.forEach((o, i) => body.appendChild(outcomeLine(f, o, !i)));
          else body.appendChild(outcomeLine(f, { frame: id, state: null, kind: 'main', from: 'control' }, true));
          if (c.requires) add(body, 'div', 'proto-in-requires proto-quiet', c.requires);
          // A control inside a part shown only in some states: the frame may not show its number now.
          if (c.shown.length) add(body, 'div', 'proto-in-requires proto-quiet', 'Shown in state ' + c.shown.map(s => '“' + s + '”').join(' or '));
          const on = () => ui.highlight(id, c.number), off = () => ui.highlight(null);
          li.addEventListener('mouseenter', on);
          li.addEventListener('mouseleave', off);
          li.addEventListener('focusin', on);
          li.addEventListener('focusout', off);
        });
      }

      const incoming = board.incoming(id);
      if (incoming.length) {
        const list = add(block('Leads here', incoming.length), 'ul', 'proto-in-ways');
        incoming.forEach(way => {
          const li = add(list, 'li');
          li.appendChild(jump(way.from));
          add(li, 'div', 'proto-quiet', 'through “' + way.label + '”');
        });
      }

      if (f.questions.length) {
        const list = add(block('Open questions', f.questions.length), 'ul', 'proto-in-questions');
        f.questions.forEach(q => {
          const li = add(list, 'li');
          add(li, 'span', 'proto-in-ask', '?').setAttribute('aria-hidden', 'true');
          add(li, 'span', '', q.text);
        });
      }

      // The review box stands at the foot of the panel whatever is above it. It is built once per
      // selection and then only patched, so the caret never moves while the viewer types.
      const entry = reviewStore.get(id);
      // Comments on single elements stand in a block of their own above the box, so the box stays
      // short whatever their number. The list holds the stored pins and the ones just picked; one
      // with neither a comment nor a new text is not stored, so it is gone after a reload.
      const pinBlock = make('section', 'proto-in-block proto-in-pins');
      const review = add(panel, 'section', 'proto-in-review');
      // Written before the screen changed: shown as stored, held back until confirmed or cleared.
      let held = null;
      if (reviewStore.old(id)) {
        held = add(review, 'div', 'proto-in-held');
        const n = entry.pins.length;
        const parts = [entry.comment.trim() && 'comment', entry.approved && 'approval',
          n && (n === 1 ? 'comment on one element' : 'comments on ' + n + ' elements')].filter(Boolean);
        const many = parts.length > 1 || n > 1;
        const what = 'Your ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]);
        const head = add(held, 'p', 'proto-in-held-head');
        head.append(changedMark(), make('span', '', 'Written before this screen changed'));
        add(held, 'p', 'proto-in-held-text', what + (many ? ' are' : ' is') + ' left out of Copy review until you confirm ' + (many ? 'them.' : 'it.'));
        const actions = add(held, 'div', 'proto-in-held-actions');
        const keep = add(actions, 'button', 'proto-button', 'Still applies'), drop = add(actions, 'button', 'proto-button proto-plain', 'Clear');
        keep.type = drop.type = 'button';
        keep.addEventListener('click', () => reviewStore.set(id, {}));
        drop.addEventListener('click', () => reviewStore.set(id, { comment: '', approved: false, pins: [] }));
      }
      const field = add(review, 'label', 'proto-in-field');
      add(field, 'span', 'proto-in-label', 'Comment for the agent');
      const box = add(field, 'textarea', 'proto-in-comment');
      box.rows = 3;
      box.placeholder = 'What should change on this screen?';
      box.value = entry.comment;
      box.addEventListener('input', () => reviewStore.set(id, { comment: box.value }));
      const pickRow = add(review, 'div', 'proto-in-pick');
      const pickButton = add(pickRow, 'button', 'proto-button');
      pickButton.type = 'button';
      pickButton.append(pinGlyph(), 'Comment on an element');
      const pickNote = add(pickRow, 'p', 'proto-in-pick-note');
      const approve = add(review, 'label', 'proto-switch');
      const tick = add(approve, 'input');
      tick.type = 'checkbox';
      tick.checked = entry.approved;
      tick.addEventListener('change', () => reviewStore.set(id, { approved: tick.checked }));
      approve.append('Approve this screen');
      live = { id, box, tick, stateButtons, held, pinBlock, pickButton, pickNote, pins: entry.pins, quiet: false };
      live.sig = pinSig(id);
      pickButton.addEventListener('click', () => {
        if (ui.picking() === id) { ui.unpick(); syncPick(); return; }
        ui.pick(id, pickButton, picked, () => { if (pickButton.isConnected) pickButton.focus(); });
      });
      drawPins();
      syncPick();
    }

    // ---------- Comments on single elements ----------
    // The pin of a comment on one element: the same drop as on the screen, holding its number.
    function pinGlyph(number) {
      const el = make('span', 'proto-in-pin-mark' + (number == null ? ' proto-in-pin-sign' : ''), number == null ? null : number);
      el.setAttribute('aria-hidden', 'true');
      return el;
    }
    const pinSig = id => JSON.stringify(reviewStore.get(id).pins) + reviewStore.old(id);
    // A pin field typed in writes the list as it stands; the store keeps only the pins with words.
    function savePins() {
      live.quiet = true;
      try { reviewStore.set(live.id, { pins: live.pins }); } finally { live.quiet = false; }
    }
    function picked(el) {
      const f = F[live.id], selector = selectorFor(el, f.el);
      if (!selector) {   // only on a board whose ids repeat, which the check reports
        live.pickNote.textContent = 'That element cannot be told apart from another one on the board (an id is used twice), so it cannot take a comment.';
        live.pickNote.hidden = false;   // the pick that just ended hid the note
        live.pickButton.focus();
        return;
      }
      let pin = live.pins.find(p => p.selector === selector);
      if (!pin) live.pins.push(pin = { selector, tag: el.localName, quote: quoteOf(el), comment: '', wording: '' });
      drawPins();
      syncPick();
      const item = live.pinBlock.querySelectorAll('.proto-in-pin')[live.pins.indexOf(pin)];
      const first = item && item.querySelector('textarea');
      if (!first) return;
      item.scrollIntoView({ block: 'nearest' });
      first.focus({ preventScroll: true });
    }
    // The pin list, built again only when a pin is added or removed, or the entry changes from
    // elsewhere: never while one of its fields is typed in.
    function drawPins() {
      const { id, pinBlock, pins } = live, f = F[id], old = reviewStore.old(id);
      ui.showPins(id, pins);
      pinBlock.textContent = '';
      if (!pins.length) { pinBlock.remove(); return; }
      const review = panel.querySelector('.proto-in-review');
      if (!pinBlock.isConnected) panel.insertBefore(pinBlock, review);
      // The review box stands over the foot of the panel: a pin field scrolled to is brought clear of it.
      ui.right.style.scrollPaddingBottom = review.offsetHeight + 12 + 'px';
      const heading = add(pinBlock, 'h2', 'proto-heading', 'Comments on elements');
      heading.append(' ');
      add(heading, 'span', 'proto-quiet', pins.length);
      // With Markers off the screens show the file, so what is typed or marked here does not appear there.
      live.markersOff = add(pinBlock, 'p', 'proto-in-pins-off', 'Markers is off, so the screen shows the file: no pins, new texts, removals or moves.');
      live.markersOff.hidden = ui.markers();
      const list = add(pinBlock, 'ol', 'proto-in-pins-list');
      const shape = shapeOf(f.el, pins);
      pins.forEach((p, i) => {
        const el = shape.targets[i];
        const li = add(list, 'li', 'proto-in-pin' + (p.remove ? ' proto-in-pin-out' : ''));
        li.appendChild(pinGlyph(i + 1));
        const body = add(li, 'div', 'proto-in-pin-body');
        const head = add(body, 'div', 'proto-in-pin-head');
        const what = add(head, 'div', 'proto-in-pin-what');
        add(what, 'span', 'proto-in-label', p.quote ? '“' + p.quote + '”' : p.tag);
        add(what, 'span', 'proto-quiet', p.quote ? p.tag : p.selector);
        const words = (p.quote ? p.tag + ' “' + p.quote + '”' : p.tag);
        if (!old) {
          const remove = add(head, 'button', 'proto-button proto-plain proto-in-pin-remove');
          remove.type = 'button';
          remove.setAttribute('aria-label', 'Remove the comment on ' + words);
          remove.title = 'Remove';
          remove.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
          remove.addEventListener('click', () => {
            live.pins.splice(live.pins.indexOf(p), 1);
            savePins();
            drawPins();
            const next = live.pinBlock.querySelectorAll('.proto-in-pin-remove')[Math.min(i, live.pins.length - 1)];
            (next || live.pickButton).focus();
          });
        }
        if (!el) {
          const lost = add(body, 'p', 'proto-in-pin-lost');
          lost.append(changedMark(), make('span', '', 'No longer found on this screen'));
        }
        // A text field per thing said, or, while the entry is held back, the words as stored.
        const text = el && onlyText(el) ? collapse(fileText(el)) : '';
        const area = (label, className, value, placeholder, onInput) => {
          if (old) {
            if (collapse(value)) add(body, 'p', 'proto-in-pin-said', (label === 'New text' ? 'New text: ' : '') + collapse(value));
            return;
          }
          const field = add(body, 'label', 'proto-in-field proto-in-pin-field');
          add(field, 'span', 'proto-in-pin-label', label);
          const input = add(field, 'textarea', className);
          input.rows = label === 'New text' && collapse(value).length <= 32 ? 1 : 2;   // a short label needs no second line
          input.value = value;
          if (placeholder) input.placeholder = placeholder;
          input.addEventListener('input', () => { onInput(input.value); savePins(); });
        };
        if (el && !old && shape.gone(fileParent(el))) add(body, 'p', 'proto-in-pin-said', 'Inside a removed element, so the review leaves it out.');
        area('Comment', 'proto-in-pin-comment', p.comment, 'What should change here?', v => { p.comment = v; });
        if (old) {
          if (p.remove) add(body, 'p', 'proto-in-pin-said', 'To be removed');
          else if (placeIn(p) != null) add(body, 'p', 'proto-in-pin-said', 'To be moved among its siblings');
        } else if (el) editControls(p, el, shape, body, words);
        // The new wording of an element that holds only text, starting from its text; the same
        // words as the element's own are no new text. Held back, only a wording the owner wrote is
        // shown. A removed element takes none: its field goes, last in the block, so nothing above moves.
        if ((text || collapse(p.wording)) && !(p.remove && !old)) area('New text', 'proto-in-pin-wording', collapse(p.wording) || old ? p.wording : text, '',
          v => { p.wording = text && collapse(v) === text ? '' : v; });
        const on = () => ui.highlightPin(id, live.pins.indexOf(p)), off = () => ui.highlightPin(null);
        li.addEventListener('mouseenter', on);
        li.addEventListener('mouseleave', off);
        li.addEventListener('focusin', on);
        li.addEventListener('focusout', off);
      });
    }
    // Remove and move, under a pin's comment. Moves step past the siblings shown on the screen now
    // and stay among the element's own; the line under the buttons says where it stands, in the
    // same place whatever it says, so no control shifts when a value changes.
    function editControls(p, el, shape, body, words) {
      const o = shape.orders.get(fileParent(el)), kids = elementsOf(fileParent(el)), order = o ? o.order : kids;
      const steps = order.filter(k => k === el || (!shape.removed.has(k) && k.getClientRects().length > 0));
      const at = steps.indexOf(el);
      const toggle = add(body, 'label', 'proto-switch proto-in-pin-cut');
      const tick = add(toggle, 'input');
      tick.type = 'checkbox';
      tick.checked = !!p.remove;
      toggle.append('Remove this element');
      tick.addEventListener('change', () => {
        if (tick.checked) p.remove = true; else delete p.remove;
        edited(p, '.proto-in-pin-cut input');
      });
      const row = add(body, 'div', 'proto-in-pin-move');
      [['Move earlier', -1, 'M7.5 2.5 4 6l3.5 3.5'], ['Move later', 1, 'M4.5 2.5 8 6 4.5 9.5']].forEach(([label, step, d]) => {
        const b = add(row, 'button', 'proto-button proto-in-pin-step');
        b.type = 'button';
        b.innerHTML = `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        b.append(label);
        b.setAttribute('aria-label', label + ': ' + words);
        b.disabled = !!p.remove || !steps[at + step];
        b.dataset.step = step;
        b.addEventListener('click', () => { moveBy(p, el, order, kids, steps[at + step], step); edited(p, '[data-step="' + step + '"]'); });
      });
      const to = placeIn(p) != null && movedTo(el, shape);
      const name = n => { const q = quoteOf(n); return q ? '“' + q + '”' : n.localName; };
      add(body, 'p', 'proto-in-pin-where', p.remove ? 'Removed from this screen'
        : to ? 'Now ' + to.side + ' ' + name(to.el) : 'Not moved');
    }
    // The element goes beside a sibling. Every placed element of the parent is given its slot in
    // the new order; a place the order keeps without is dropped, so moves that cancel leave none.
    function moveBy(p, el, order, kids, by, step) {
      if (!by) return;
      const next = order.filter(k => k !== el);
      next.splice(next.indexOf(by) + (step > 0 ? 1 : 0), 0, el);
      const targets = live.pins.map(q => pinTarget(q, F[live.id].el));
      const mine = live.pins.map((q, j) => [q, targets[j]]).filter(([, k]) => k && kids.includes(k));
      mine.forEach(([q, k]) => { if (q === p || placeIn(q) != null) q.place = next.indexOf(k); });
      const places = () => new Map(mine.filter(([q]) => placeIn(q) != null).map(([q, k]) => [k, q.place]));
      mine.forEach(([q]) => {
        if (placeIn(q) == null) return;
        const keep = q.place;
        delete q.place;
        if (finalOrder(kids, places()).some((k, j) => k !== next[j])) q.place = keep;
      });
    }
    // After a remove or a move the list is built again; the focus stays on the control pressed,
    // or on the other move button once this one has no sibling left on its side.
    function edited(p, control) {
      savePins();
      drawPins();
      const item = live.pinBlock.querySelectorAll('.proto-in-pin')[live.pins.indexOf(p)];
      if (!item) return;
      let target = item.querySelector(control);
      if (target && target.disabled) target = [...item.querySelectorAll('.proto-in-pin-step')].find(b => !b.disabled) || item.querySelector('.proto-in-pin-cut input');
      if (target) target.focus();
    }
    // The pick control: pressed while a pick is on, and not offered while the entry is held back.
    function syncPick() {
      if (!live) return;
      const on = ui.picking() === live.id, old = reviewStore.old(live.id);
      live.pickButton.setAttribute('aria-pressed', String(on));
      live.pickButton.disabled = old;
      live.pickNote.textContent = old ? 'Confirm or clear the note above first, then comment on an element.'
        : on ? 'Click an element on the screen, or step through them with the arrow keys and press Enter. Escape stops.' : '';
      live.pickNote.hidden = !live.pickNote.textContent;
    }

    function render(id) {
      ui.highlight(null);   // a line that is removed never reports the pointer leaving it
      ui.highlightPin(null);
      ui.showPins(null);
      live = null;
      panel.textContent = '';
      ui.right.scrollTop = 0;
      if (id && F[id]) renderFrame(id); else renderBoard();
    }
    ui.on('select', render);
    ui.on('pick', syncPick);
    ui.on('markers', on => { if (live && live.markersOff) live.markersOff.hidden = on; });
    ui.on('state', id => {
      if (!live || live.id !== id) return;
      const now = ui.state(id);
      live.stateButtons.forEach(b => b.setAttribute('aria-pressed', String(b.textContent === now)));
      // Another state or tab shows other siblings, so the move buttons step past others.
      if (live.pins.length && !live.pinBlock.contains(ui.root.activeElement)) drawPins();
    });
    // The review changed, here or from the top bar (Clear review). The text box is left alone while it is typed in.
    // The overview's list of changed screens is redrawn; a held note goes once its entry is current
    // or gone, and the focus it held moves to the comment box. The pins are drawn again when they or
    // the entry's standing changed from anywhere but their own fields.
    reviewStore.onChange(() => {
      if (!live) {
        if (panel.querySelector('.proto-in-changed') || Object.keys(F).some(id => reviewStore.old(id))) render(ui.selected());
        return;
      }
      const entry = reviewStore.get(live.id);
      live.tick.checked = entry.approved;
      if (ui.root.activeElement !== live.box && live.box.value !== entry.comment) live.box.value = entry.comment;
      if (live.held && !reviewStore.old(live.id)) {
        const focused = live.held.contains(ui.root.activeElement);
        live.held.remove();
        live.held = null;
        if (focused) live.box.focus();
      }
      const sig = pinSig(live.id);
      if (sig !== live.sig && !live.quiet) {
        live.pins = entry.pins;
        drawPins();
        syncPick();
      }
      live.sig = sig;
    });
    render(ui.selected());
  }


  // ==========================================================================
  // 9. Start
  // ==========================================================================
  function start() {
    takePrints();
    window.protoCanvas = { version: VERSION, check, review: reviewText, spec: specText };
    check().forEach(f => console[f.level === 'error' ? 'error' : 'warn'](
      'prototype-canvas: ' + (f.frame ? f.frame + ': ' : '') + f.message));
    const frames = [...document.querySelectorAll('[' + P + 'frame]')];
    frames.forEach(el => {   // a size given as WIDTHxHEIGHT has no rule in the stylesheet
      const name = el.getAttribute(P + 'frame'), size = parseSize(name);
      if (size && !SIZES[name]) { el.style.width = size[0] + 'px'; el.style.height = size[1] + 'px'; }
    });
    behaviour.init(frames);
    const ui = startCanvas();
    if (!ui) return;
    renderTopBar(ui); renderLayers(ui); renderInspector(ui);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
