/* presentation-canvas 0.4.0 | MIT | the rules are in README.md beside this file */
(() => {
  'use strict';

  // ==========================================================================
  // 1. Contract
  // ==========================================================================
  const VERSION = '0.4.0';
  const P = 'data-pres-';
  const DECK_ATTRS = ['section', 'slide', 'status', 'notes', 'title', 'exhibit', 'source', 'question', 'bleed'];
  const KIT_ATTRS = ['theme'];
  const STATUSES = ['draft', 'approved'];
  const MSG = 'pres-canvas';   // the key every message between the main and the presenter window carries
  // The limits of the check's rules, in the slide's own pixels where they are sizes.
  const LIMITS = { titleWords: 15, proseWords: 40, textPx: 22, typefaces: 2, edgePx: 1, placePx: 2 };

  const prefs = (() => {
    const KEY = 'pres-canvas:ui';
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
  // The page's elements with the slides' sections last. The canvas moves the sections into its host
  // at the end of <body>; ordering by "inside a section or not" keeps the list the same either way.
  function deckOrder() {
    const all = [...document.querySelectorAll('*')];
    const inSection = el => !!el.closest('[' + P + 'section]');
    return all.filter(el => !inSection(el)).concat(all.filter(inSection));
  }
  const hasOwnText = el => [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.data.trim());
  const isShown = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible';
  const firstFamily = el => (getComputedStyle(el).fontFamily.split(',')[0] || '').trim().replace(/^["']|["']$/g, '');
  // An element as the review names it: its tag, its quote, and inside a slide its selector.
  function describe(el) {
    const slideEl = el.closest('[' + P + 'slide]');
    const quote = el === document.documentElement || el === document.body ? '' : quoteOf(el);
    const where = slideEl && slideEl !== el && slideEl.id ? selectorFor(el, slideEl) : null;
    return el.localName + (quote ? ' "' + quote + '"' : '') + (where ? ' at `' + where + '`' : '');
  }

  let outsideAtFirstCheck = null;   // taken on the first call, which runs before the canvas moves the sections

  // The check reads the file and the rendered page: the review's previews are put back first, and a
  // slide the canvas hides (presenting, or removed in the review) is shown for the measurement.
  function check() {
    if (!reading) return asFile(check);
    const root = document.documentElement, lifted = !root.classList.contains('pres-reading');
    if (lifted) root.classList.add('pres-reading');
    try { return checkNow(); } finally { if (lifted) root.classList.remove('pres-reading'); }
  }

  function checkNow() {
    const faults = [];
    const add = (level, slide, message) => faults.push({ level, slide: slide || null, message });
    const elements = deckOrder();
    const slides = elements.filter(el => el.hasAttribute(P + 'slide'));
    const counts = new Map();
    slides.forEach(el => { if (el.id) counts.set(el.id, (counts.get(el.id) || 0) + 1); });
    const titleOf = el => { const t = el.querySelector('[' + P + 'title]'); return t ? quoteOf(t) : ''; };
    const slideName = el => (el.id ? 'slide "' + el.id + '"' : titleOf(el) ? 'the slide titled "' + titleOf(el) + '"' : 'a slide');
    const slideOf = el => { const s = el.closest('[' + P + 'slide]'); return s && s.id ? s.id : null; };

    slides.forEach(el => {
      const id = el.id || null;
      if (!id) add('error', null, slideName(el) + ' has no id');
      else if (counts.get(id) > 1 && slides.find(s => s.id === id) === el) add('error', id, counts.get(id) + ' slides have the id "' + id + '"');
      if (!el.closest('[' + P + 'section]')) add('error', id, slideName(el) + ' is outside every section');
      const status = el.getAttribute(P + 'status');
      if (status !== null && !STATUSES.includes(status)) add('error', id, slideName(el) + ' has the status "' + status + '"; use ' + STATUSES.join(' or '));
      const titles = el.querySelectorAll('[' + P + 'title]').length;
      if (!titles) add('error', id, slideName(el) + ' has no title: mark the element that holds it with ' + P + 'title');
      else if (titles > 1) add('error', id, slideName(el) + ' has ' + titles + ' titles; mark only one element with ' + P + 'title');
    });
    elements.forEach(el => [...el.attributes].forEach(a => {
      const rest = a.name.startsWith(P) ? a.name.slice(P.length) : null;
      if (rest !== null && !DECK_ATTRS.includes(rest) && !KIT_ATTRS.includes(rest))
        add('error', slideOf(el), (el.hasAttribute(P + 'slide') ? slideName(el) : describe(el)) + ' has ' + a.name + ', which is not in the contract');
    }));

    // The rules of a good slide, on the slides the canvas shows: inside a section, with an id that no
    // slide before has taken (the slides the deck reader lists, section 4).
    const inSection = slides.filter(el => el.closest('[' + P + 'section]'));
    const listed = inSection.filter(el => el.id && inSection.find(s => s.id === el.id) === el);
    const lang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
    const and = lang.startsWith('en') ? /\band\b/i : lang.startsWith('id') ? /\bdan\b/i : null;
    const families = new Map(), places = [];
    listed.forEach(el => {
      const id = el.id, titleEl = el.querySelector('[' + P + 'title]');
      const title = titleEl ? collapse(fileText(titleEl)) : '';
      const words = title ? title.split(' ').length : 0;
      if (words > LIMITS.titleWords) add('warning', id, 'the title has ' + words + ' words; keep it to ' + LIMITS.titleWords + ' or fewer');
      const joined = (and && (title.match(and) || [])[0]) || (title.includes('&') ? '&' : '');
      if (joined) add('warning', id, 'the title has "' + joined + '" in it, so it may carry two messages; give each its own slide');
      if (title.includes('—')) add('warning', id, 'the title has an em dash in it; write it as one sentence');
      const exhibits = el.querySelectorAll('[' + P + 'exhibit]').length;
      if (exhibits > 1) add('warning', id, 'the slide has ' + exhibits + ' exhibits; keep the one that proves the title');
      if (exhibits && !el.querySelector('[' + P + 'source]')) add('warning', id, 'the exhibit has no source line: mark it with ' + P + 'source');
      if (el.getAttribute(P + 'status') === 'approved' && [el, ...el.querySelectorAll('[' + P + 'question]')].some(q => (q.getAttribute(P + 'question') || '').trim()))
        add('warning', id, 'the slide is approved but still has an open question');
      const prose = proseWords(el);
      if (prose > LIMITS.proseWords) add('warning', id, 'the slide has ' + prose + ' words outside its title, exhibit and source; move the explanation into the notes');
      measure(el, add, families, exhibits && titleEl ? places : null, titleEl);
    });
    if (families.size > LIMITS.typefaces)
      add('warning', null, 'the deck uses ' + families.size + ' typefaces (' + [...families.values()].join(', ') + '); keep to ' + LIMITS.typefaces);
    // A title stands where it stands on most slides with an exhibit; a tie goes to the first place.
    const tally = new Map();
    places.forEach(p => tally.set(p.x + ',' + p.y, (tally.get(p.x + ',' + p.y) || 0) + 1));
    let norm = null, most = 0;
    tally.forEach((n, key) => { if (n > most) { most = n; norm = key.split(',').map(Number); } });
    places.forEach(p => {
      if (Math.abs(p.x - norm[0]) > LIMITS.placePx || Math.abs(p.y - norm[1]) > LIMITS.placePx)
        add('warning', p.id, 'the title stands at ' + p.x + ', ' + p.y + ' px; on the other slides with an exhibit it stands at ' + norm.join(', ') + ' px');
    });

    if (!outsideAtFirstCheck) outsideAtFirstCheck = [...document.body.children].filter(el =>
      !el.matches('script, style, link, template, noscript, [' + P + 'section], [' + P + 'slide]') && !el.shadowRoot && !el.querySelector('[' + P + 'slide]'))
      .concat([...document.querySelectorAll('[' + P + 'section] > *')].filter(el => !el.matches('script, style, template, [' + P + 'section], [' + P + 'slide]')))
      .map(describe);
    outsideAtFirstCheck.forEach(what => add('warning', null, what + ' is outside every slide, so it is not shown'));
    return faults.filter(f => f.level === 'error').concat(faults.filter(f => f.level === 'warning'));
  }

  // The words on a slide that are not its title, its exhibit or its source line: what a speaker
  // would otherwise read out. Hidden text does not count.
  function proseWords(slideEl) {
    const skip = '[' + P + 'title], [' + P + 'exhibit], [' + P + 'source], script, style';
    let n = 0;
    const walk = document.createTreeWalker(slideEl, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const parent = t.parentElement, inside = parent && parent.closest(skip);
      if (!parent || (inside && slideEl.contains(inside)) || !parent.getClientRects().length) continue;
      n += t.data.split(/\s+/).filter(Boolean).length;
    }
    return n;
  }

  // The size of an element's text on the slide. Text inside an svg is drawn at the svg's own scale,
  // which getCTM gives without the canvas's zoom.
  function textPx(el) {
    const px = parseFloat(getComputedStyle(el).fontSize) || 0;
    const m = el instanceof SVGGraphicsElement && el.getCTM();
    return m ? px * Math.hypot(m.a, m.b) : px;
  }

  // What is measured on the rendered slide. Every box is taken in the slide's own pixels: the canvas
  // shows a slide scaled, so a box is read from the slide's corner and divided by the scale in force.
  function measure(slideEl, add, families, places, titleEl) {
    const id = slideEl.id, s = slideEl.getBoundingClientRect(), W = slideEl.offsetWidth, H = slideEl.offsetHeight;
    // Whatever sized it, a wrong box makes every measure below wrong: it is the fault.
    if (W !== 1920 || H !== 1080) return add('error', id, 'the slide is ' + W + ' x ' + H + ' px, not 1920 x 1080: a rule in the deck sizes it');
    if (!s.width) return;   // not rendered, so nothing can be measured
    const k = s.width / W, E = LIMITS.edgePx;
    const local = r => ({ l: (r.left - s.left) / k, t: (r.top - s.top) / k, r: (r.right - s.left) / k, b: (r.bottom - s.top) / k });
    const style = el => getComputedStyle(el);
    // Where an element is drawn: its box, and its own text, which can run out of its box.
    const union = boxes => ({ l: Math.min(...boxes.map(q => q.l)), t: Math.min(...boxes.map(q => q.t)), r: Math.max(...boxes.map(q => q.r)), b: Math.max(...boxes.map(q => q.b)) });
    const textBoxes = el => [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE && n.data.trim()).map(n => {
      const range = document.createRange();
      range.selectNodeContents(n);
      return range.getBoundingClientRect();
    }).filter(r => r.width || r.height).map(local);
    const extent = el => {
      if (!(el instanceof SVGTextElement)) return union([local(el.getBoundingClientRect()), ...textBoxes(el)]);
      const range = document.createRange();   // its glyphs: Firefox pads an svg text's own box by a pixel
      range.selectNodeContents(el);
      return local(range.getBoundingClientRect());
    };
    // How far a box reaches out of a clipping element's inside (its client box). The client sizes are
    // untransformed, so they take the scale its drawn box shows (a transform on it or on an ancestor).
    const outOf = (a, x) => {
      const r = local(a.getBoundingClientRect()), cs = style(a);   // an svg has no offset size: its border box is summed
      const w = a.offsetWidth ?? a.clientWidth + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
      const h = a.offsetHeight ?? a.clientHeight + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
      const sx = w ? (r.r - r.l) / w : 1, sy = h ? (r.b - r.t) / h : 1;
      const l = r.l + a.clientLeft * sx, t = r.t + a.clientTop * sy;
      return Math.max(l - x.l, t - x.t, x.r - (l + a.clientWidth * sx), x.b - (t + a.clientHeight * sy));
    };
    // An outer svg is inline, yet its viewport clips what is drawn in it unless its overflow is visible.
    const outerSvg = el => el instanceof SVGSVGElement && !el.ownerSVGElement;
    const clips = el => { const cs = style(el); return (outerSvg(el) || (cs.display !== 'inline' && cs.display !== 'contents')) && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible'); };
    const replaced = el => /^(img|svg|video|canvas|iframe)$/.test(el.localName);
    // A box clips what is placed inside it, so an absolute element escapes the boxes below the one it is placed in.
    const placedIn = el => { const p = style(el).position; return p === 'fixed' ? slideEl : p === 'absolute' ? el.offsetParent : null; };
    function cutOff(el) {
      const x = extent(el);
      const out = { left: -x.l, top: -x.t, right: x.r - W, bottom: x.b - H };
      const edge = Object.keys(out).reduce((a, b) => (out[b] > out[a] ? b : a));
      if (out[edge] > E) return 'reaches ' + Math.round(out[edge]) + ' px past the slide\'s ' + edge + ' edge';
      let escape = placedIn(el);
      for (let a = el.parentElement; a && a !== slideEl; a = a.parentElement) {
        if (escape && a !== escape) continue;
        escape = null;
        if (clips(a) && outOf(a, x) > E) return 'is cut off by the ' + a.localName + ' around it';
        escape = placedIn(a);
      }
      // Its own text measured too: WebKit's scrollHeight leaves out glyphs that a tight line-height pushes out of the box.
      const own = !replaced(el) && clips(el) && textBoxes(el);
      // The scroll size counts a bleed too, so beside one only the unmarked content is measured.
      const bleeds = own ? [...el.querySelectorAll('[' + P + 'bleed]')] : [];
      const kept = bleeds.length && [...el.querySelectorAll('*')].filter(d => !bleeds.some(b => b.contains(d)) && isShown(d)).map(extent);
      if (own && (kept ? own.concat(kept).some(b => outOf(el, b) > E)
        : el.scrollWidth - el.clientWidth > E || el.scrollHeight - el.clientHeight > E || (own.length && outOf(el, union(own)) > E)))
        return 'holds more than its box shows, and the rest is cut off';
      return null;
    }
    // The outermost element that is cut off is named; what is inside it goes with it.
    (function visit(parent) {
      for (const el of parent.children) {
        // A bleed is cut on purpose, it and all inside it; the other rules still read it.
        if (/^(template|script|style|noscript)$/.test(el.localName) || el.hasAttribute(P + 'bleed')) continue;
        if (isShown(el) && (hasOwnText(el) || replaced(el) || el.localName === 'table' || el.hasAttribute(P + 'exhibit'))) {
          const fault = cutOff(el);
          if (fault) { add('error', id, describe(el) + ' ' + fault); continue; }
        }
        if (el.localName !== 'svg') visit(el);
        else if (outerSvg(el)) el.querySelectorAll('text').forEach(t => {   // only text: a shape may bleed off on purpose
          const fault = t.textContent.trim() && !t.closest('defs, clipPath, mask, marker, pattern, symbol') && isShown(t) && cutOff(t);
          if (fault) add('error', id, describe(t) + ' ' + fault);
        });
      }
    })(slideEl);

    slideEl.querySelectorAll('img').forEach(img => {
      if (img.complete && !img.naturalWidth)
        add('error', id, describe(img) + ' did not load' + (img.getAttribute('src') ? ': ' + img.getAttribute('src') : ', as it has no src'));
    });

    const small = [], generated = /counters?\(|attr\(|"[^"]*\S[^"]*"/;
    [slideEl, ...slideEl.querySelectorAll('*')].forEach(el => {
      if (/^(script|style|template)$/.test(el.localName) || !isShown(el)) return;
      const tiny = px => px < LIMITS.textPx - 0.05 && !el.closest('sup, sub');
      if (el !== slideEl && hasOwnText(el)) {
        const family = firstFamily(el), px = textPx(el);
        if (family && !families.has(family.toLowerCase())) families.set(family.toLowerCase(), family);
        if (tiny(px)) small.push([describe(el), px]);
      }
      // Generated text, a slide number or a bullet, is text too; an icon font in it is not a typeface of the deck.
      ['before', 'after'].forEach(pseudo => {
        const cs = getComputedStyle(el, '::' + pseudo), px = parseFloat(cs.fontSize);
        if (cs.display !== 'none' && cs.visibility === 'visible' && generated.test(cs.content.replace(/url\([^)]*\)/g, '')) && tiny(px))
          small.push(['the ::' + pseudo + ' of ' + describe(el), px]);
      });
    });
    if (small.length) add('warning', id, (small.length === 1 ? '1 piece of text is' : small.length + ' pieces of text are') + ' smaller than '
      + LIMITS.textPx + ' px; the first is ' + small[0][0] + ' at ' + +small[0][1].toFixed(1) + ' px');

    if (places && isShown(titleEl)) {
      const r = local(titleEl.getBoundingClientRect());
      places.push({ id, x: Math.round(r.l), y: Math.round(r.t) });
    }
  }

  // The list the badge, the storyline and the console show: the check run again when what it measures
  // can have changed (the page loaded, its fonts arrived, an image in a slide loaded or failed).
  const checked = (() => {
    let list = [], known = '[]', said = null;
    const listeners = [];
    return {
      list: () => list,
      run(print) {
        list = check();
        const text = JSON.stringify(list);
        if (print && text !== said) {
          said = text;
          list.forEach(f => console[f.level === 'error' ? 'error' : 'warn']('presentation-canvas: ' + (f.slide ? f.slide + ': ' : '') + f.message));
        }
        if (text !== known) { known = text; listeners.forEach(fn => fn(list)); }
        return list;
      },
      onChange(fn) { listeners.push(fn); },
    };
  })();


  // ==========================================================================
  // 3. Review
  // ==========================================================================
  // A comment or approval belongs to the slide as it was when the owner wrote it. Each slide's
  // markup is hashed once, at start (section 8), before the kit writes into any slide: the status
  // the agent sets after a review and the whitespace do not count, and nothing is hashed again.
  // The deck's order is hashed the same way, for a slide the review moved.
  const prints = new Map();
  let deckPrint = '';
  function hash(text) {
    let h = 0x811c9dc5;   // FNV-1a, 32 bits
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  function fingerprint(el) {
    const copy = el.cloneNode(true);
    copy.removeAttribute(P + 'status');
    return hash(copy.outerHTML.replace(/\s+/g, ' '));
  }
  function takePrints() {   // the slides the panels list: inside a section, the first with its id
    document.querySelectorAll('[' + P + 'section] [' + P + 'slide]').forEach(el => {
      if (el.id && !prints.has(el.id)) prints.set(el.id, fingerprint(el));
    });
    const deck = readDeck();
    deckPrint = hash(deck.tokens.map(t => (typeof t === 'string' ? t : '§' + deck.sections[t.section].name)).join('\n'));
  }

  // A comment can name one element of a slide, as the W3C Web Annotation Data Model does: a CSS
  // selector for the element, chosen inside the slide's own selection, and a quote of its text to
  // confirm it by. The selector starts at the slide's id, or at the nearest element inside the
  // slide with an id of its own, and walks down with ">"; it must match that one element and no
  // other. The quote is a cue for the reader, cut as the check cuts what it describes.
  const collapse = text => String(text || '').replace(/\s+/g, ' ').trim();
  // An element's text as the file has it: what textContent gives, read through any new text the
  // canvas shows in place of an element's own nodes (section 4). Every reader of a slide's words
  // asks this, so nothing the kit stores, checks or hands out ever quotes a preview.
  const previews = new Map();   // element -> its own child nodes, kept while the canvas shows others in their place
  const onlyText = el => [...(previews.get(el) || el.childNodes)].every(n => n.nodeType !== Node.ELEMENT_NODE);
  function fileText(node) {
    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) return node.data;
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    return [...(previews.get(node) || node.childNodes)].map(fileText).join('');
  }
  // Every reader of a slide's structure runs inside this: the file's own nodes are put back, the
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
    const text = collapse(fileText(el));
    return text.length > 40 ? text.slice(0, 39) + '…' : text;
  }
  function selectorFor(el, slideEl) {
    if (!reading) return asFile(() => selectorFor(el, slideEl));
    const only = s => { try { const all = document.querySelectorAll(s); return all.length === 1 && all[0] === el; } catch { return false; } };
    const path = fromIds => {
      const steps = [];
      for (let e = el; e && e.parentElement; e = e.parentElement) {
        if (e === slideEl || (fromIds && e.id && document.querySelectorAll('#' + CSS.escape(e.id)).length === 1)) {
          steps.unshift('#' + CSS.escape(e.id));
          return steps.join(' > ');
        }
        const same = [...e.parentElement.children].filter(c => c.localName === e.localName && c.namespaceURI === e.namespaceURI);
        steps.unshift(same.length > 1 ? e.localName + ':nth-of-type(' + (same.indexOf(e) + 1) + ')' : e.localName);
      }
      return null;
    };
    if (el === slideEl || !slideEl.contains(el)) return null;
    return [path(true), path(false)].find(s => s && only(s)) || null;
  }
  // The element a stored pin names, or null when the selector no longer matches one element inside
  // the slide, or matches one whose quote is not the one stored. The kit never changes the file, so
  // an answer, found on the file, holds for the visit: a draw asks without touching the document.
  const found = new WeakMap();   // slide -> (selector, tag, quote) -> element or null
  function pinTarget(pin, slideEl) {
    const key = pin.selector + '\n' + pin.tag + '\n' + pin.quote;
    if (!found.has(slideEl)) found.set(slideEl, new Map());
    const known = found.get(slideEl);
    if (!known.has(key)) known.set(key, asFile(() => {
      let all = [];
      try { all = document.querySelectorAll(pin.selector); } catch { return null; }
      const el = all.length === 1 ? all[0] : null;
      return el && el !== slideEl && slideEl.contains(el) && el.localName === pin.tag && quoteOf(el) === pin.quote ? el : null;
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
  // What a slide's pins do to it: each pin's element, the removed ones, and for each parent with
  // a removed or placed child its children as the file has them and in their final order.
  function shapeOf(slideEl, pins) {
    const targets = pins.map(p => pinTarget(p, slideEl));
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
    // The removed element that takes this one off the slide, itself or one around it.
    const gone = el => { for (let e = el; e && e !== slideEl; e = fileParent(e)) if (removed.has(e)) return e; return null; };
    return { targets, removed, orders, gone };
  }
  // The sibling an element is placed by in an order: the next one left on the slide, else the one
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

  // Keyed by the deck's path, as file pages share one storage. Entry: { comment, approved, mark, pins, remove,
  // place, seq }; old, worked out and never stored, when its slide's print (mark) or for a place the deck's (seq) changed.
  const reviewStore = (() => {
    const KEY = 'pres-canvas:review:' + location.pathname;
    const listeners = [];
    // Null-prototype tables, so a slide id such as "constructor" or "__proto__" is only a key.
    const table = from => Object.assign(Object.create(null), from);
    let memory = null;
    try { memory = JSON.parse(localStorage.getItem(KEY)); } catch { memory = null; }
    memory = table(memory && typeof memory === 'object' && !Array.isArray(memory) ? memory : {});
    const save = () => {
      try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* kept for this visit only */ }
      listeners.forEach(fn => fn());
    };
    // Every write is the owner touching the entry, so it is stamped with the slide and the deck as they
    // are now. A patch without pins keeps the stored ones; an entry lives while it holds anything at all.
    const write = (id, patch) => {
      const entry = { comment: '', approved: false, ...memory[id], ...patch };
      const pins = keptPins(entry.pins), remove = entry.remove === true, place = placeIn(entry);
      if (String(entry.comment).trim() || entry.approved || pins.length || remove || place != null)
        memory[id] = Object.assign({ comment: String(entry.comment), approved: !!entry.approved, mark: prints.get(id) || entry.mark, pins },
          remove ? { remove: true } : {}, place != null ? { place, seq: deckPrint } : {});
      else delete memory[id];
    };
    // Why an entry is held back: 'slide' when its slide changed, 'deck' when the order its place counts in did.
    const why = id => {
      const entry = memory[id];
      if (!entry) return null;
      if (entry.mark && prints.has(id) && entry.mark !== prints.get(id)) return 'slide';
      return placeIn(entry) != null && entry.seq !== deckPrint ? 'deck' : null;
    };
    // The same deck open in another tab: its notes are taken up as it saves them, so neither tab
    // writes over the other's.
    window.addEventListener('storage', e => {
      if (e.key !== KEY && e.key !== null) return;
      let from = null;
      try { from = JSON.parse(e.newValue); } catch { from = null; }
      memory = table(from && typeof from === 'object' && !Array.isArray(from) ? from : {});
      listeners.forEach(fn => fn());
    });
    return {
      get: id => { const entry = { comment: '', approved: false, ...memory[id] }; entry.pins = keptPins(entry.pins); return entry; },
      set(id, patch) { write(id, patch); save(); },
      update(patches) { Object.keys(patches).forEach(id => write(id, patches[id])); save(); },
      why,
      old: id => !!why(id),
      all: () => table(JSON.parse(JSON.stringify(memory))),
      clear() { memory = table({}); save(); },
      // Puts back a value all() gave, stamps and all, so an undo never confirms a held-back entry.
      restore(from) { memory = table(JSON.parse(JSON.stringify(from || {}))); save(); },
      onChange(fn) { listeners.push(fn); },
    };
  })();

  // The deck in the order the review leaves it: tokens (section heads, then slides) placed as elements
  // are among siblings (finalOrder), so a slide can step past a head; heads never move.
  function deckView(deck, withReview) {
    const kids = deck.tokens, places = new Map(), removed = new Set();
    if (withReview) deck.ids.forEach(id => {
      if (reviewStore.old(id)) return;
      const entry = reviewStore.get(id);
      if (entry.remove === true) removed.add(id);
      if (placeIn(entry) != null) places.set(id, entry.place);
    });
    const order = finalOrder(kids, places);
    const sections = deck.sections.map(s => ({ name: s.name, ids: [] }));
    let at = sections[0];
    order.forEach(t => { if (typeof t === 'string') at.ids.push(t); else at = sections[t.section]; });
    const numbers = new Map();
    let n = 0;
    sections.forEach(s => s.ids.forEach(id => { if (!removed.has(id)) numbers.set(id, ++n); }));
    // The review names a moved slide by a slide it leaves in place, or by its section (anchorIn). Slides
    // on one anchor keep the review's order among them, so if that order changed, every one is named.
    const fixed = new Set(deck.ids.filter(id => !removed.has(id) && !places.has(id)));
    const key = a => a.side + ':' + (a.id || a.section), anchors = new Map(), was = new Map();
    places.forEach((place, id) => { if (!removed.has(id)) { anchors.set(id, anchorIn(id, order, fixed)); was.set(id, key(anchorIn(id, kids, fixed))); } });
    const named = new Map(), moved = new Map();   // moved: where the canvas says the slide now stands
    anchors.forEach((to, id) => {
      const k = key(to), now = order.filter(t => anchors.has(t) && key(anchors.get(t)) === k), then = kids.filter(t => was.get(t) === k);
      if (now.join('\n') === then.join('\n')) return;
      named.set(id, to);
      const by = slideBy(id, order, removed);
      if (by) moved.set(id, by);
    });
    return { kids, order, sections, removed, numbers, moved, anchors: named, shown: sections.flatMap(s => s.ids).filter(id => !removed.has(id)) };
  }
  // The slide left in place that a slide stands by in its section, the next one else the one before;
  // with none there, its section.
  function anchorIn(id, order, fixed) {
    let a = order.indexOf(id), b = a;
    while (typeof order[a - 1] === 'string') a--;
    while (typeof order[b + 1] === 'string') b++;
    const i = order.indexOf(id), after = order.slice(i + 1, b + 1).find(t => fixed.has(t)), before = order.slice(a, i).reverse().find(t => fixed.has(t));
    return after ? { side: 'before', id: after } : before ? { side: 'after', id: before } : { side: 'into', section: order[a - 1] ? order[a - 1].section : 0 };
  }
  // The slide a slide stands by in an order, for the canvas's own words: the next one left in its
  // section, else the one before; a slide alone in its section stands by its neighbours in the deck.
  function slideBy(id, order, removed) {
    const i = order.indexOf(id);
    let a = i, b = i;
    while (a > 0 && typeof order[a - 1] === 'string') a--;
    while (b < order.length - 1 && typeof order[b + 1] === 'string') b++;
    const keep = t => t === id || (typeof t === 'string' && !removed.has(t));
    const by = list => { const j = list.indexOf(id); return list[j + 1] ? { side: 'before', id: list[j + 1] } : list[j - 1] ? { side: 'after', id: list[j - 1] } : null; };
    return by(order.slice(a, b + 1).filter(keep)) || by(order.filter(keep));
  }

  // The mark of an old entry, in the left panel and the inspector: a speech bubble holding "!", so
  // it is told from the round status marks by its shape. With words it is read out; without, hidden.
  function changedMark(words) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'pres-changed');
    svg.setAttribute('viewBox', '0 0 12 12');
    if (words) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', words); } else svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<path d="M2.6 1.5h6.8A1.6 1.6 0 0 1 11 3.1v4.3A1.6 1.6 0 0 1 9.4 9H6.2L3.4 11.2V9h-.8A1.6 1.6 0 0 1 1 7.4V3.1a1.6 1.6 0 0 1 1.6-1.6z" fill="currentColor"/>'
      + '<path d="M6 3.4v2.3" stroke="var(--pres-ground)" stroke-width="1.4" stroke-linecap="round"/><circle cx="6" cy="7.2" r=".8" fill="var(--pres-ground)"/>';
    return svg;
  }

  function fileName() {
    // A deck served as its folder's index page has no file name in the address: name the folder.
    const steps = location.pathname.split('/');
    let file = steps.pop() || steps.pop() + '/';
    try { file = decodeURIComponent(file); } catch { /* keep it as written */ }
    return file;
  }

  function reviewText() {
    if (!reading) return asFile(reviewText);
    const entries = reviewStore.all(), deck = readDeck(), view = deckView(deck, true);
    const named = id => id + ' "' + (deck.slides[id] ? deck.slides[id].title : '') + '"';
    // A slide's line, its removal or move, then its element lines. Slides come in the order the review
    // leaves the deck, which is also the order of slides that share one anchor.
    const described = (tag, quote, selector) => tag + (quote ? ' "' + quote + '"' : '') + ' at `' + selector + '`';
    const pinLines = (pins, slideEl) => {
      const shape = slideEl && shapeOf(slideEl, pins);
      return pins.map((p, i) => {
        const el = shape && shape.targets[i];
        if (el && shape.gone(fileParent(el))) return null;
        const comment = collapse(p.comment), wording = collapse(p.wording);
        const head = '  - ' + described(p.tag, p.quote, p.selector) + (comment ? ': ' + comment : '');
        if (p.remove) return head + '\n    remove';
        const to = el && placeIn(p) != null && movedTo(el, shape);
        return head + (to ? '\n    move ' + to.side + ': ' + described(to.el.localName, quoteOf(to.el), selectorFor(to.el, slideEl)) : '')
          + (wording ? '\n    new text: ' + wording : '');
      }).filter(Boolean);
    };
    const line = (id, entry, slideEl) => {
      const comment = (entry.comment || '').replace(/\r?\n/g, ' ').trim(), removed = entry.remove === true;
      const to = slideEl && view.anchors.get(id);
      const move = to && (to.id ? '  move ' + to.side + ': ' + named(to.id) : '  move into section: "' + deck.sections[to.section].name + '"');
      return ['- ' + (slideEl ? named(id) : id) + ': ' + (entry.approved && !removed ? 'approved' : 'change') + (comment ? '. ' + comment : '')]
        .concat(removed ? ['  remove'] : move ? [move] : [])
        .concat(removed ? [] : pinLines(keptPins(entry.pins), slideEl)).join('\n');
    };
    const lines = ['Review of "' + document.title + '" (' + fileName() + ')'];
    view.order.forEach(id => { if (typeof id === 'string' && entries[id] && !reviewStore.old(id)) lines.push(line(id, entries[id], deck.slides[id].el)); });
    const gone = Object.keys(entries).filter(id => !deck.slides[id]);
    if (gone.length) lines.push('Slides no longer in the deck:', ...gone.map(id => line(id, entries[id], null)));
    if (lines.length === 1) lines.push('No comments yet.');
    return lines.join('\n');
  }



  // ==========================================================================
  // 4. Deck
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

  // The deck as its markup states it. Nothing here throws on bad markup: a slide without an id (or
  // with one already taken) is left out, and the check reports it. A section with no slide is no row.
  function readDeck() {
    const slides = Object.create(null), sections = [], tokens = [];
    document.querySelectorAll(sel('section')).forEach(sectionEl => {
      const section = { name: attr(sectionEl, 'section') || '', slides: [], head: { section: sections.length } };
      sectionEl.querySelectorAll(sel('slide')).forEach(el => {
        if (!el.id || slides[el.id] || el.closest(sel('section')) !== sectionEl) return;
        const id = el.id, status = attr(el, 'status'), titleEl = el.querySelector(sel('title'));
        const notesEl = el.querySelector(':scope > template' + sel('notes'));
        slides[id] = {
          id, el, titleEl, notesEl, section: section.name,
          title: titleEl ? collapse(fileText(titleEl)) : '',
          status: STATUSES.includes(status) ? status : 'draft',
          notes: notesEl ? notesEl.innerHTML.trim() : '',
          sources: [...el.querySelectorAll(sel('source'))],
          questions: [el, ...el.querySelectorAll(sel('question'))].filter(q => (attr(q, 'question') || '').trim())
            .map(q => ({ text: attr(q, 'question'), el: q })),
        };
        section.slides.push(id);
      });
      if (!section.slides.length) return;
      sections.push(section);
      tokens.push(section.head, ...section.slides);
    });
    return { title: document.title, sections, slides, tokens, ids: sections.flatMap(s => s.slides) };
  }

  // The words of a slide or of its notes, one entry per block: a block of text, a table's row, a
  // drawing's words together, a picture's alt text.
  function blocksOf(root, skip) {
    const out = [];
    const words = node => {
      const list = [], walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      for (let t = walk.nextNode(); t; t = walk.nextNode()) if (t.data.trim()) list.push(collapse(t.data));
      return list.join(' ');
    };
    (function visit(parent) {
      for (const el of parent.children) {
        if (/^(script|style|template|noscript)$/.test(el.localName) || (skip && el.matches(skip))) continue;
        let text;
        if (el.localName === 'svg') text = words(el);
        else if (el.localName === 'tr') text = [...el.children].map(c => collapse(fileText(c))).filter(Boolean).join(' | ');
        else if (el.localName === 'img') text = collapse(el.getAttribute('alt')) ? 'Picture: ' + collapse(el.getAttribute('alt')) : '';
        else if (hasOwnText(el)) text = collapse(fileText(el));
        else { visit(el); continue; }
        if (text) out.push({ text, item: el.localName === 'li' });
      }
    })(root);
    return out;
  }

  // The outline: the deck as Markdown, in the file's order, for a second reader of the copy and for
  // the speaker. It says only what the file says; the review in the browser is not in it.
  function outlineText() {
    if (!reading) return asFile(outlineText);
    const deck = readDeck();
    const out = ['# Outline: "' + collapse(deck.title) + '" (' + fileName() + ')'];
    let n = 0;
    deck.sections.forEach(section => {
      out.push('', '## ' + (collapse(section.name) || 'A section with no name'));
      section.slides.forEach(id => {
        const d = deck.slides[id];
        out.push('', '### ' + ++n + '. ' + id + ' "' + d.title + '"', 'Status: ' + d.status);
        const text = blocksOf(d.el, sel('title') + ', ' + sel('source'));
        if (text.length) out.push('', ...text.map(b => '- ' + b.text));
        d.sources.forEach(s => { const t = collapse(fileText(s)); if (t) out.push('', 'Source line: ' + t); });
        if (d.questions.length) out.push('', 'Open questions:', ...d.questions.map(q => '- ' + collapse(q.text)));
        const notes = d.notesEl ? blocksOf(d.notesEl.content) : [];
        if (notes.length) {
          out.push('', 'Notes:');
          notes.forEach(b => out.push(...(b.item ? ['- ' + b.text] : ['', b.text])));
        }
      });
    });
    return out.join('\n') + '\n';
  }

  // The status of a slide as a mark that never relies on colour: an open ring (draft), a ring with
  // a tick (approved in the file), a filled disc with a tick (approved in this review only).
  function statusMark(status, mine) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'pres-status' + (mine ? ' pres-status-mine' : ''));
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('aria-hidden', 'true');
    if (mine) {
      svg.innerHTML = '<circle cx="6" cy="6" r="5.4" fill="currentColor"/><path d="M3.6 6.2 5.3 7.9 8.5 4.3" fill="none" style="stroke: var(--pres-on-mark)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
      return svg;
    }
    svg.innerHTML = '<circle cx="6" cy="6" r="4.75" fill="none" stroke="currentColor" stroke-width="1.25"/>' + (status === 'approved'
      ? '<path d="M3.6 6.2 5.3 7.9 8.5 4.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' : '');
    return svg;
  }
  // Approved in the review and not yet in the file: the agent writes it when it applies the review.
  const approvedHere = (f, id) => {
    const entry = reviewStore.get(id);
    return f.status !== 'approved' && entry.approved && entry.remove !== true && !reviewStore.old(id);
  };
  // A slide the review moved: two arrows trading places. With words it is read out; without, hidden.
  function movedMark(words) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'pres-moved');
    svg.setAttribute('viewBox', '0 0 12 12');
    if (words) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', words); } else svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<path d="M2 3.8h7.6M7.6 1.6 9.8 3.8 7.6 6M10 8.2H2.4M4.4 6 2.2 8.2l2.2 2.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>';
    return svg;
  }
  // A slide the check lists faults on: a triangle and the count, in the error colour when one is an
  // error. With no list (the legend) the triangle alone, hidden from a screen reader.
  function faultMark(list) {
    const errors = list ? list.filter(f => f.level === 'error').length : 0;
    const el = make('span', 'pres-faults' + (errors ? ' pres-faults-error' : ''));
    el.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.4 11 10.4H1z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>'
      + '<path d="M6 4.8v2.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="6" cy="8.7" r=".7" fill="currentColor"/></svg>';
    if (!list) { el.setAttribute('aria-hidden', 'true'); return el; }
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', list.length + (list.length === 1 ? ' fault' : ' faults'));
    el.append(String(list.length));
    return el;
  }

  // A floating box beside its anchor, inside the shadow root. One is open at a time; Escape or a
  // press outside closes it; asking again for the anchor whose box is open closes it (a toggle).
  let shell = null, openPopover = null;
  function popover(anchorEl, contentEl) {
    const again = openPopover && openPopover.anchor === anchorEl;
    if (openPopover) openPopover.close();
    const el = make('div', 'pres-popover');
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
    el.classList.toggle('pres-up', !below);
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
      const box = make('div', 'pres-top-copy');
      const area = make('textarea', 'pres-top-area');
      area.readOnly = true;
      area.value = text;
      area.rows = clamp(text.split('\n').length, 3, 12);
      area.setAttribute('aria-label', 'The ' + what + ' as text');
      box.append(make('div', 'pres-heading', 'Press Control+C to copy'),
        make('p', 'pres-top-text', 'The browser did not let this page write to the clipboard. The ' + what + ' is selected below.'), area);
      popover(anchorEl, box);
      if (area.isConnected) area.select();
      return false;
    });
  }


  // ==========================================================================
  // 5. Shell: the host, the screens, the slides shown in them, the shared parts
  // ==========================================================================
  // Every screen registers in a region of its own below with screen(name, build) and every other
  // part with region(name, build); build(ui) runs once when the interface starts. The shell shows
  // one screen at a time (ui.show) and places the live slides where that screen asks (its places).
  const SCREENS = Object.create(null), REGIONS = Object.create(null);
  const screen = (name, build) => { SCREENS[name] = build; };
  const region = (name, build) => { REGIONS[name] = build; };
  const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  // A slide that no screen shows is parked at the corner of the screen shown, hidden and small: the
  // check still measures it, and it never reaches past the area that scrolls.
  const PARK = 112 / 1920;

  // ---------- The control family, built from the classes in canvas.css, section B ----------
  const ICON = {
    check: '<path d="M3 8.4 6.4 11.6 13 4.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    ok: '<circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.2 8.3 7.2 10.2 10.9 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    error: '<rect x="3" y="3" width="10" height="10" fill="currentColor"/>',
    warning: '<path d="M8 2.4 14.2 13.2H1.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 6.6v3.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.4" r=".9" fill="currentColor"/>',
    question: '<circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6.2 6.3a1.9 1.9 0 1 1 2.6 1.8c-.6.3-.8.6-.8 1.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="11.4" r=".85" fill="currentColor"/>',
    cut: '<circle cx="4.3" cy="11.7" r="2.1" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11.7" cy="11.7" r="2.1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.8 10.2 11.8 2M10.2 10.2 4.2 2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    grip: '<g fill="currentColor"><circle cx="6" cy="3.5" r="1.2"/><circle cx="10" cy="3.5" r="1.2"/><circle cx="6" cy="8" r="1.2"/><circle cx="10" cy="8" r="1.2"/><circle cx="6" cy="12.5" r="1.2"/><circle cx="10" cy="12.5" r="1.2"/></g>',
    undo: '<path d="M5.5 3.2 2.6 6.1l2.9 2.9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.9 6.1h6.6a3.6 3.6 0 0 1 0 7.2H6.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    play: '<path d="M4.5 2.8v10.4L13 8z" fill="currentColor"/>',
    left: '<path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    right: '<path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    down: '<path d="m3.5 6 4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    close: '<path d="m3.8 3.8 8.4 8.4M12.2 3.8l-8.4 8.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    copy: '<rect x="5.2" y="5.2" width="8.3" height="8.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.8 3.2V2.5H2.5v8.3h.7" fill="none" stroke="currentColor" stroke-width="1.5"/>',
    link: '<path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.4-2.4a2.6 2.6 0 0 0-3.7-3.7l-.9.9M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.1 9.2a2.6 2.6 0 0 0 3.7 3.7l.9-.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    read: '<path d="M2.5 2.5h11M2.5 13.5h11" stroke="currentColor" stroke-width="1.5"/><rect x="3.5" y="5.2" width="9" height="5.6" fill="none" stroke="currentColor" stroke-width="1.5"/>',
    pdf: '<path d="M4 1.8h5.6L12.5 4.7v9.5H4z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.5v4.6M5.9 9.1 8 11.2l2.1-2.1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    outline: '<path d="M2.5 3.5h11M5.5 6.5h8M5.5 9.5h8M2.5 12.5h11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    presenter: '<rect x="1.8" y="2.8" width="7.6" height="5.4" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="10.6" y="2.8" width="3.6" height="2.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M1.8 11h12.4M1.8 13.4h8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
    blank: '<rect x="2" y="3.5" width="12" height="9" fill="currentColor"/>',
    full: '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    pause: '<path d="M5.5 3v10M10.5 3v10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    smaller: '<path d="M2.2 12.6 5.6 3.4 9 12.6M3.5 9.4h4.2M11 8h3.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    larger: '<path d="M2.2 12.6 5.6 3.4 9 12.6M3.5 9.4h4.2M11 8h3.8M12.9 6.1v3.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    restart: '<path d="M3 8a5 5 0 1 0 1.6-3.7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M4.4 1.8v2.8h2.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    sun: '<circle cx="8" cy="8" r="2.9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.6v1.6M8 12.8v1.6M1.6 8h1.6M12.8 8h1.6M3.5 3.5l1.1 1.1M11.4 11.4l1.1 1.1M3.5 12.5l1.1-1.1M11.4 4.6l1.1-1.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    moon: '<path d="M13.2 9.9A5.6 5.6 0 0 1 6.1 2.8a5.6 5.6 0 1 0 7.1 7.1z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
    share: '<path d="M8 1.9v8M5.2 4.6 8 1.9l2.8 2.7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.6 6.6H3.8v7.3h8.4V6.6h-1.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
    review: '<path d="M2.6 3h10.8v7.6H8.2L5 13.2v-2.6H2.6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
    dot: '<circle cx="8" cy="8" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  };
  function icon(name) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'pres-i');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = ICON[name] || '';
    return svg;
  }
  // A pill: words, an icon before (icon) or after them (after); primary is the one inverted pill.
  function pill(words, opts = {}) {
    const b = make('button', 'pres-btn' + (opts.primary ? ' pres-primary' : ''));
    b.type = 'button';
    if (opts.icon) b.append(icon(opts.icon));
    if (words != null) b.append(make('span', null, words));
    if (opts.after) b.append(icon(opts.after));
    if (opts.click) b.addEventListener('click', opts.click);
    return b;
  }
  // A round icon button: label is read out, words (else the label) show in its group's tooltip.
  function iconButton(label, name, click, words) {
    const b = make('button', 'pres-ib');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.dataset.tip = words || label;
    b.append(icon(name));
    if (click) b.addEventListener('click', click);
    return b;
  }
  // A new label and tooltip for an icon button, also while its tooltip shows.
  function relabel(b, label, words) {
    b.setAttribute('aria-label', label);
    b.dataset.tip = words || label;
    b.dispatchEvent(new CustomEvent('pres-retip'));
  }
  // A status: a word with a shape. kind: ok, draft, q, rv, err, warn, or cut.
  function chip(kind, words, name) {
    const el = make('span', kind === 'cut' ? 'pres-cut' : 'pres-st pres-' + kind);
    if (name) el.append(icon(name));
    const text = make('span', 'pres-st-w', words);
    hint(text, words, true);   // cut by its column, it is read whole here
    el.append(text);
    return el;
  }
  const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A switch: a tab list (WAI-ARIA tabs, docs/research/accessibility-patterns.md) whose chosen pill
  // slides. items: [[value, words]]; onPick(value) runs for a choice made here, never for set().
  function tabs(label, items, value, onPick, controls) {
    const bar = make('div', 'pres-tb'), knob = make('span', 'pres-tb-pill');
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', label);
    knob.setAttribute('aria-hidden', 'true');
    bar.append(knob);
    const list = items.map(([v, words]) => {
      const t = make('button', 'pres-tab', words);
      t.type = 'button';
      t.setAttribute('role', 'tab');
      if (controls) t.setAttribute('aria-controls', controls);
      t.addEventListener('click', () => pick(v, false));
      bar.append(t);
      return t;
    });
    let at = -1;
    const place = animate => {
      const t = list[at];
      if (!t || !t.offsetWidth) return;
      if (!animate) bar.classList.add('pres-placing');
      bar.style.setProperty('--pres-tb-l', t.offsetLeft + 'px');
      bar.style.setProperty('--pres-tb-r', t.offsetLeft + t.offsetWidth + 'px');
      if (!animate) { void bar.offsetWidth; bar.classList.remove('pres-placing'); }
    };
    const set = (v, animate) => {
      const i = items.findIndex(([x]) => x === v);
      if (i < 0 || i === at) return;
      bar.classList.toggle('pres-back', i < at);
      const was = at;
      at = i;
      list.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      place(animate && was >= 0 && !still());
    };
    function pick(v, focus) {
      const changed = items[at] && items[at][0] !== v;
      set(v, true);
      if (focus) list[at].focus();
      if (changed) onPick(v);
    }
    bar.addEventListener('keydown', e => {
      const n = list.length, i = list.indexOf(e.target);
      const to = i < 0 ? undefined : { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      pick(items[to][0], true);
    });
    new ResizeObserver(() => place(false)).observe(bar);
    set(value, false);
    return { el: bar, tabs: list, set: v => set(v, true), value: () => items[at][0] };
  }

  // A group of icon buttons that share one tooltip, which rises out of a button and hops to its
  // neighbour (show 150 ms, hide 130 ms, hop 200 ms). While open, its drawing is fixed to the window
  // and kept inside the group's area: moved left at the right edge, hung below the button near the
  // top edge (down: always below). Nothing of it adds width to an area that scrolls.
  const openGroups = new Set();
  const closeGroups = () => openGroups.forEach(hide => hide());
  function tipGroup(label, buttons, down) {
    const root = make('div', 'pres-tg pres-tools'), goo = make('div', 'pres-tg-goo'), tipShape = make('i', 'pres-tg-tipshape');
    const tip = make('span', 'pres-tg-tip'), ruler = make('span', 'pres-tg-measure');
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', label);
    [goo, tip, ruler].forEach(el => el.setAttribute('aria-hidden', 'true'));
    const shapes = buttons.map(() => make('i', 'pres-tg-btnshape'));
    goo.append(tipShape, ...shapes);
    root.append(goo, ...buttons, tip, ruler);
    const TIP_H = 32, LIFT = 8, ROOM = 24, EDGE = 16;   // ROOM: space around the shapes for the filter's blur
    let current = -1, swap = 0, closing = 0;
    const set = (name, px) => root.style.setProperty(name, px + 'px');
    const area = () => {
      const s = root.closest('.pres-tray-b, .pres-tray, .pres-split > .pres-deck-col, .pres-screen');
      const r = s ? s.getBoundingClientRect() : { left: 0, top: 0, right: window.innerWidth };
      return { l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(window.innerWidth, r.right) };
    };
    function place(i) {
      const a = area(), g = root.getBoundingClientRect(), b = buttons[i].getBoundingClientRect();
      ruler.textContent = buttons[i].dataset.tip;
      const w = Math.ceil(ruler.offsetWidth) + 28, below = !!down || g.top - a.t < TIP_H + LIFT + 4;
      ruler.textContent = '';   // a measured word left in place would widen the group past its buttons
      const top = below ? g.top - ROOM : g.top - TIP_H - LIFT - ROOM;
      root.classList.toggle('pres-down', below);
      set('--pres-tg-vl', a.l); set('--pres-tg-vt', top); set('--pres-tg-vw', a.r - a.l); set('--pres-tg-vh', g.height + TIP_H + LIFT + 2 * ROOM);
      set('--pres-tg-tt', below ? g.height + LIFT + ROOM : ROOM);
      set('--pres-tg-w', w);
      set('--pres-tg-x', clamp(b.left + b.width / 2 - w / 2, a.l + EDGE, a.r - EDGE - w) - a.l);
      buttons.forEach((btn, k) => {
        const r = btn.getBoundingClientRect();
        shapes[k].style.left = (r.left - a.l) + 'px';
        shapes[k].style.top = (r.top - top) + 'px';
      });
    }
    function show(i) {
      if (current === i || !buttons[i].offsetWidth) return;
      clearTimeout(swap);
      clearTimeout(closing);
      root.classList.remove('pres-closing');
      if (current === -1) {
        openGroups.forEach(other => { if (other !== hide) other(); });   // one tooltip at a time
        root.classList.add('pres-placing');
        place(i);
        tip.textContent = buttons[i].dataset.tip;
        void root.offsetWidth;
        root.classList.remove('pres-placing');
        root.classList.add('pres-open');
        openGroups.add(hide);
      } else {
        place(i);
        root.classList.remove('pres-hopping');
        void root.offsetWidth;
        root.classList.add('pres-hopping');
        swap = setTimeout(() => { tip.textContent = buttons[i].dataset.tip; }, still() ? 0 : 76);   // 38 % of the hop
      }
      current = i;
    }
    function hide() {
      if (current === -1) return;
      clearTimeout(swap);
      current = -1;
      openGroups.delete(hide);
      root.classList.remove('pres-open', 'pres-hopping');
      root.classList.add('pres-closing');
      closing = setTimeout(() => root.classList.remove('pres-closing'), 140);
    }
    buttons.forEach((b, i) => {
      b.addEventListener('pointerenter', () => show(i));
      b.addEventListener('focus', () => show(i));
      b.addEventListener('blur', () => { if (!root.matches(':hover')) hide(); });
      b.addEventListener('pointerdown', hide);
      b.addEventListener('pres-retip', () => { if (current === i) { tip.textContent = b.dataset.tip; place(i); } });
    });
    root.addEventListener('pointerleave', () => {
      const f = buttons.indexOf(root.getRootNode().activeElement);
      if (f !== -1 && buttons[f].matches(':focus-visible')) show(f); else hide();
    });
    root.addEventListener('animationend', () => root.classList.remove('pres-hopping'));
    root.addEventListener('keydown', e => { if (e.key === 'Escape' && current !== -1) { e.stopPropagation(); hide(); } });
    return root;
  }

  // The one tooltip for anything outside a tooltip group, kept inside the window. onlyCut: shown
  // only while the element's text is cut by an ellipsis.
  let tipEl = null, tipFor = null;
  const hinted = new WeakSet();
  function showHint(el) {
    if (!tipEl || (el.dataset.tipCut && el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)) return;
    tipFor = el;
    tipEl.textContent = el.dataset.tip;
    const b = el.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const below = b.top - h - 8 < 72;
    tipEl.style.left = clamp(b.left + b.width / 2 - w / 2, 8, Math.max(8, window.innerWidth - w - 8)) + 'px';
    tipEl.style.top = (below ? b.bottom + 8 : b.top - h - 8) + 'px';
    tipEl.classList.add('pres-on');
  }
  function hideHint() { tipFor = null; if (tipEl) tipEl.classList.remove('pres-on'); }
  function hint(el, words, onlyCut) {
    el.dataset.tip = words;
    if (onlyCut) el.dataset.tipCut = '1';
    if (tipFor === el) showHint(el);
    if (hinted.has(el)) return;
    hinted.add(el);
    el.addEventListener('pointerenter', () => showHint(el));
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) showHint(el); });
    el.addEventListener('pointerleave', () => { if (!el.matches(':focus-visible')) hideHint(); });
    el.addEventListener('blur', hideHint);
    el.addEventListener('keydown', e => { if (e.key === 'Escape') hideHint(); });
  }

  // A menu item: an icon, the action in bold, a line under it.
  function menuItem(name, words, line, click) {
    const b = make('button', 'pres-mi');
    b.type = 'button';
    b.append(icon(name), make('b', null, words));
    if (line) b.append(make('small', null, line));
    if (click) b.addEventListener('click', click);
    return b;
  }

  // The tray: a column beside the screen, on the raised surface. Built here, filled by its region.
  function trayShell(title, opts = {}) {
    const el = make('aside', 'pres-tray pres-ui pres-raised' + (opts.wide ? ' pres-wide' : ''));
    el.setAttribute('aria-label', title);
    const head = make('header', 'pres-tray-h'), line = make('p', null, opts.line || '');
    const close = iconButton('Close ' + title, 'close', opts.onClose);
    head.append(make('h2', null, title), line, tipGroup(title, [close], true));
    const body = make('div', 'pres-tray-b'), foot = make('footer', 'pres-tray-f');
    el.append(head, body, foot);
    return { el, head, line, body, foot, close };
  }

  // ---------- What the review holds, in the review's own order and words ----------
  // One note per thing the review text says: a cut, an approval, a comment, a move, one per element
  // note. held: 'slide' or 'deck' when the note waits for the owner, so it is not in the text.
  function reviewNotes(deck) {
    const view = deckView(deck, true), all = reviewStore.all(), out = [];
    const order = view.order.filter(t => typeof t === 'string').concat(Object.keys(all).filter(id => !deck.slides[id]));
    order.forEach(id => {
      const e = all[id];
      if (!e) return;
      const gone = !deck.slides[id], held = gone ? null : reviewStore.why(id), cut = e.remove === true, at = { id, held };
      if (cut) out.push({ ...at, kind: 'cut' });
      if (!cut && e.approved) out.push({ ...at, kind: 'approval' });
      if (collapse(e.comment)) out.push({ ...at, kind: 'comment', text: collapse(e.comment) });
      if (!cut && (held || gone ? placeIn(e) != null : view.anchors.has(id))) out.push({ ...at, kind: 'move', to: view.anchors.get(id) || null });
      if (cut) return;
      const pins = keptPins(e.pins), slideEl = deck.slides[id] && deck.slides[id].el;
      const shape = slideEl && asFile(() => shapeOf(slideEl, pins));
      pins.forEach((pin, index) => {
        const el = shape && shape.targets[index];
        if (!(el && asFile(() => shape.gone(fileParent(el))))) out.push({ ...at, kind: 'element', pin, index });
      });
    });
    return out;
  }
  // The steps a slide can take in the review's order: past the next slide still in the deck, or past
  // a section's head into the neighbouring section; never in front of the first section.
  function stepsOf(deck, id) {
    const view = deckView(deck, true);
    const steps = view.order.filter(t => typeof t !== 'string' || t === id || !view.removed.has(t));
    const at = steps.indexOf(id), first = steps.findIndex(t => typeof t !== 'string');
    return { view, earlier: at > 0 && at - 1 !== first ? steps[at - 1] : null, later: steps[at + 1] || null };
  }
  // The slide goes beside a token (step < 0: before it). Every placed slide is given its place in the
  // new order; a place the order keeps without is dropped, so moves that cancel leave none.
  function moveSlide(deck, id, by, step) {
    const view = deckView(deck, true), next = view.order.filter(t => t !== id);
    if (!next.includes(by)) return;
    next.splice(next.indexOf(by) + (step > 0 ? 1 : 0), 0, id);
    const current = deck.ids.filter(s => !reviewStore.old(s));
    const placed = new Map(current.filter(s => s === id || placeIn(reviewStore.get(s)) != null).map(s => [s, next.indexOf(s)]));
    // Orders are compared without the cut slides: a step over one moves nothing the review shows.
    const left = order => order.filter(t => typeof t !== 'string' || !view.removed.has(t)), want = left(next);
    [...placed.keys()].forEach(s => {
      const keep = placed.get(s);
      placed.delete(s);
      if (left(finalOrder(view.kids, placed)).some((t, j) => t !== want[j])) placed.set(s, keep);
    });
    const patches = Object.create(null);
    current.forEach(s => {
      const had = placeIn(reviewStore.get(s)), now = placed.has(s) ? placed.get(s) : null;
      if (had !== now) patches[s] = { place: now };
    });
    if (Object.keys(patches).length) reviewStore.update(patches);
  }

  function startCanvas() {
    const deck = readDeck(), F = deck.slides, ids = deck.ids;
    const root = document.documentElement, W = 1920, H = 1080;

    // ---------- The host: the slides stay in the page, everything the kit draws is in the shadow root ----------
    const host = make('div', 'pres-host'), world = make('div', 'pres-world');
    document.querySelectorAll(sel('section')).forEach(s => { if (!s.parentElement.closest(sel('section'))) world.appendChild(s); });
    // A slide the reader left out (no id, or an id already taken) has no place in the interface.
    world.querySelectorAll(sel('slide')).forEach(el => { if (!F[el.id] || F[el.id].el !== el) el.classList.add('pres-skipped'); });
    host.appendChild(world);
    const shadow = host.attachShadow({ mode: 'open' }), link = make('link');
    link.rel = 'stylesheet';
    link.href = STYLESHEET;
    const defs = document.createElementNS(SVG, 'svg');
    defs.setAttribute('class', 'pres-svg-defs');
    defs.setAttribute('aria-hidden', 'true');
    defs.innerHTML = '<filter id="pres-goo" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/>'
      + '<feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"/></filter>';
    shell = make('div', 'pres-shell pres-holds');
    shell.hidden = true;   // until the stylesheet has loaded
    const bar = make('header', 'pres-bar pres-ui pres-raised'), body = make('div', 'pres-body pres-holds');
    tipEl = make('div', 'pres-tip pres-ui');
    tipEl.setAttribute('aria-hidden', 'true');
    const said = make('div', 'pres-said');
    said.setAttribute('role', 'status');
    shell.append(bar, body, tipEl, said);
    shadow.append(link, defs, shell);
    document.body.appendChild(host);
    root.classList.add('pres-on');

    const listeners = {};
    const emit = (type, value) => (listeners[type] || []).forEach(fn => fn(value));
    reviewStore.onChange(() => emit('review'));
    checked.onChange(list => emit('check', list));

    // ---------- Theme and the review switch, remembered in the browser ----------
    let theme = 'light';
    function setTheme(name, save) {
      theme = name === 'dark' ? 'dark' : 'light';
      root.setAttribute(P + 'theme', theme);
      host.setAttribute(P + 'theme', theme);
      if (save) prefs.set('theme', theme);
      emit('theme', theme);
    }
    // The first visit follows the system; a choice made with the theme button is remembered.
    setTheme(prefs.get('theme', null) || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), false);
    // The presenter window opened alone reads this key for its order, so it keeps its name.
    let withReview = prefs.get('markers', true) !== false;
    let current = ids[0] || null;

    // ---------- Screens: built once, one shown at a time, each with its own slot for the slides ----------
    const built = Object.create(null), regions = Object.create(null);
    let active = null, activeName = null, ready = false, printing = false;
    function show(name, arg) {
      const next = built[name];
      if (!next) return;
      if (openPopover) openPopover.close();
      closeGroups();
      hideHint();
      const was = activeName;
      if (active && active !== next && active.leave) active.leave(name);
      Object.keys(built).forEach(n => { built[n].el.hidden = n !== name; });
      active = next;
      activeName = name;
      world.slot = name;
      bar.dataset.screen = name;
      shell.classList.toggle('pres-presenting', name === 'present');
      if (next.enter) next.enter(arg, was);
      placeSlides();
      writeHash();
      emit('screen', name);
      // The control that was pressed is hidden now: the focus goes to the screen, never to the page.
      // Not to a control: the arrow keys must still step the slides.
      const had = shell.getRootNode().activeElement;
      if (was && name !== 'present' && !(had && had.getClientRects().length)) {
        next.el.tabIndex = -1;
        next.el.focus({ preventScroll: true });
      }
    }

    // Each live slide covers the cell its screen gave it (places: id -> element), scaled to its width.
    // The left and top are taken from the box that holds the slot, so scrolling moves nothing here.
    function placeSlides() {
      if (!ready || printing || !active) return;
      const box = active.inner.getBoundingClientRect();
      ids.forEach(id => {
        const el = F[id].el, cell = active.places.get(id), style = el.style;
        const r = cell && cell.isConnected && cell.getClientRects().length ? cell.getBoundingClientRect() : null;
        style.transformOrigin = '0 0';
        style.left = (r ? r.left - box.left : 0) + 'px';
        style.top = (r ? r.top - box.top : 0) + 'px';
        style.transform = 'scale(' + (r ? r.width / W : PARK) + ')';
        el.classList.toggle('pres-gone', !r);
      });
      emit('placed');
    }
    let placeQueued = false;
    const replace = () => { if (!placeQueued) { placeQueued = true; requestAnimationFrame(() => { placeQueued = false; placeSlides(); }); } };
    const resized = new ResizeObserver(replace);
    window.addEventListener('resize', () => { closeGroups(); hideHint(); });
    shadow.addEventListener('scroll', () => { closeGroups(); hideHint(); }, true);
    if (document.fonts) document.fonts.addEventListener('loadingdone', replace);

    // ---------- A second picture of a slide, for where the slide must show twice at once ----------
    // A copy in a shadow root of its own, with the page's stylesheets: the check, the review, the
    // outline and the print read the document and never see it, and style containment keeps its
    // counters inside it, so the deck's own numbering never moves (docs/research is not involved).
    const pictures = new Map();   // picture element -> [slide id, width]
    let pruning = 0;
    const INHERITED = ['font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'line-height', 'color', 'letter-spacing', 'word-spacing',
      'text-transform', 'text-align', 'direction', 'font-feature-settings', 'font-variation-settings', 'font-kerning', 'text-rendering', '-webkit-font-smoothing'];
    function counterSeed(id) {
      const totals = new Map();
      for (const sid of ids) {
        const steps = [...getComputedStyle(F[sid].el).counterIncrement.matchAll(/([^\s\d][^\s]*)(?:\s+(-?\d+))?/g)].filter(m => m[1] !== 'none');
        if (sid === id) return steps.map(m => m[1] + ' ' + (totals.get(m[1]) || 0)).join(' ');
        steps.forEach(m => totals.set(m[1], (totals.get(m[1]) || 0) + (m[2] == null ? 1 : +m[2])));
      }
      return '';
    }
    function drawPicture(pic, id, width) {
      const from = getComputedStyle(world);
      INHERITED.forEach(p => pic.style.setProperty(p, from.getPropertyValue(p)));
      const copy = F[id].el.cloneNode(true);
      copy.classList.remove('pres-gone', 'pres-current', 'pres-next', 'pres-first', 'pres-skipped');
      if (!copy.classList.length) copy.removeAttribute('class');
      copy.style.cssText = 'position:absolute;left:0;top:0;margin:0;visibility:visible;transform-origin:0 0;transform:scale(' + width / W + ')';
      const seed = counterSeed(id);
      if (seed) copy.style.counterReset = seed;
      const sheets = [...document.querySelectorAll('link[rel~="stylesheet"], style')].filter(n => !n.closest(sel('slide')));
      // Inside empty copies of its ancestors, so a deck's rule that names one (a section, body) still reaches it.
      let inside = copy;
      for (let a = F[id].el.parentElement; a && a !== root; a = a.parentElement) {
        const shell = a.cloneNode(false);
        shell.style.cssText = 'display:contents';
        shell.append(inside);
        inside = shell;
      }
      pic.shadowRoot.replaceChildren(...sheets.map(n => n.cloneNode(true)), inside);
    }
    function picture(id, width) {
      const pic = make('span', 'pres-picture');
      pic.inert = true;
      pic.setAttribute('aria-hidden', 'true');
      pic.style.cssText = 'display:block;position:relative;overflow:hidden;contain:style;visibility:visible;cursor:default;width:' + width + 'px;height:' + width * H / W + 'px';
      pic.attachShadow({ mode: 'open' });
      if (F[id]) drawPicture(pic, id, width);
      // Forgotten once off the page; a frame later, since a picture is made before it is put in.
      if (!pruning) pruning = requestAnimationFrame(() => { pruning = 0; pictures.forEach((v, old) => { if (!old.isConnected) pictures.delete(old); }); });
      pictures.set(pic, [id, width]);
      return pic;
    }
    reviewStore.onChange(() => pictures.forEach(([id, width], pic) => { if (!pic.isConnected) pictures.delete(pic); else if (F[id]) drawPicture(pic, id, width); }));

    // ---------- A tray beside the screens, one at a time ----------
    let trayName = null, trayEl = null;
    function tray(name, el) {
      if (trayEl) trayEl.remove();
      trayName = el ? name : null;
      trayEl = el || null;
      if (trayEl) body.append(trayEl);
      emit('tray', trayName);
    }

    // ---------- Links: the screen shown is kept in the address ----------
    function writeHash() {
      const want = active && active.hash ? active.hash() : '';
      if (want === location.hash || (!want && !location.hash)) return;
      const state = active && active.from ? { presFrom: active.from() } : null;   // read back after a reload
      try { history.replaceState(state, '', location.pathname + location.search + want); } catch { /* the address stays as it was */ }
    }
    function openLink() {
      let hash = location.hash.slice(1);
      try { hash = decodeURIComponent(hash); } catch { /* read as written */ }
      if (hash.startsWith('present:') && F[hash.slice(8)]) show('present', { id: hash.slice(8), link: true, from: history.state && history.state.presFrom });
      else if (hash === 'read' || (hash.startsWith('read:') && F[hash.slice(5)])) show('read', hash.slice(5) || null);
      else if (F[hash]) show('slide', hash);
      else return false;
      return true;
    }
    window.addEventListener('hashchange', () => { if (!openLink() && !location.hash) show('deck'); });

    // The keys go to the screen shown, never while a text box has the focus (also inside the shadow root).
    window.addEventListener('keydown', e => {
      const t = e.composedPath()[0];
      if (t instanceof Element && (t.matches('input, textarea, select') || t.isContentEditable)) return;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (active && active.key && active.key(e, t)) e.preventDefault();
    });

    // ---------- Print: the file as written, every slide at its own size (canvas.css, A and H) ----------
    if (ids.length) F[ids[0]].el.classList.add('pres-first');   // every other slide starts a page: no empty page after the last
    window.addEventListener('beforeprint', () => { printing = true; });
    window.addEventListener('afterprint', () => { printing = false; placeSlides(); });

    const ui = {
      deck, F, ids, root: shadow, host, shell, bar, body,
      on(type, fn) { (listeners[type] ||= []).push(fn); },
      emit,
      show,
      screen: () => activeName,
      layout: replace,
      rehash: writeHash,
      ready: () => ready,
      current: () => current,
      setCurrent(id) { if (F[id]) current = id; },
      // With the review (true) the deck shows as the review leaves it; else as the file is.
      withReview: () => withReview,
      setWithReview(on) {
        if (withReview === !!on) return;
        withReview = !!on;
        prefs.set('markers', withReview);
        emit('view', withReview);
      },
      view: () => deckView(deck, withReview),
      theme(name) { if (name !== undefined) setTheme(name, true); return theme; },
      picture,
      tray, trayName: () => trayName,
      region: name => regions[name],
      // Words for a screen reader, for an action whose result is not where the focus is.
      say(words) { said.textContent = ''; setTimeout(() => { said.textContent = words; }, 30); },
      notes: () => reviewNotes(deck),
    };

    Object.keys(REGIONS).forEach(name => { regions[name] = REGIONS[name](ui); });
    Object.keys(SCREENS).forEach(name => {
      const s = SCREENS[name](ui);
      s.places = s.places || new Map();
      s.inner = s.inner || s.el;
      s.el.hidden = true;
      (s.cover ? shell : body).append(s.el);
      const slot = make('slot');
      slot.name = name;
      s.inner.append(slot);
      // Every box between the slot and the shell gives way in print and sets nothing a slide inherits.
      for (let el = slot.parentElement; el && el !== shell; el = el.parentElement) el.classList.add('pres-holds');
      resized.observe(s.el);
      resized.observe(s.inner);
      built[name] = s;
    });
    renderBar(ui);

    // The first layout needs the kit's stylesheet inside the shadow root: until it has loaded the
    // shell is hidden and nothing is measured. A stylesheet that fails to load still shows the deck.
    function begin() {
      if (ready) return;
      shell.hidden = false;
      ready = true;
      if (!openLink()) show('deck');
      emit('theme', theme);
      emit('ready');
    }
    link.addEventListener('load', begin);
    link.addEventListener('error', begin);
    return ui;
  }


  // ==========================================================================
  // 6. The bar
  // ==========================================================================
  // Docked to the top edge: the deck's name and file, Deck / Slide, the check, Review, Share, the
  // theme and Present. Read keeps the name, the theme, Save as PDF and Present.
  function renderBar(ui) {
    const { deck, bar } = ui, none = !ui.ids.length;
    const name = make('p', 'pres-name'), title = make('span', 'pres-dn', deck.title || 'Untitled deck');
    const file = make('span', 'pres-file pres-for-owner', fileName());
    name.append(title, file, make('span', 'pres-file pres-for-read', count(ui.ids.length, 'slide')));
    hint(title, deck.title || 'Untitled deck', true);
    hint(file, fileName(), true);
    const view = tabs('Screen', [['deck', 'Deck'], ['slide', 'Slide']], 'deck', v => ui.show(v, v === 'slide' ? ui.current() : undefined));
    view.el.classList.add('pres-for-owner');
    if (none) view.el.hidden = true;

    const check = pill(null), review = pill('Review'), number = make('span', 'pres-count');
    review.append(number);
    const share = pill('Share', { after: 'down' });
    share.setAttribute('aria-haspopup', 'menu');
    share.setAttribute('aria-expanded', 'false');
    [check, review, share].forEach(b => b.classList.add('pres-for-owner'));
    check.addEventListener('click', () => ui.region('trays').check(check));
    review.addEventListener('click', () => ui.region('trays').review(review));
    share.addEventListener('click', () => ui.region('trays').share(share));

    const themeButton = iconButton('Dark theme', 'moon', () => ui.theme(ui.theme() === 'dark' ? 'light' : 'dark'));
    const pdf = pill('Save as PDF', { icon: 'pdf', click: () => ui.region('trays').pdf(pdf) });
    pdf.classList.add('pres-for-read');
    tipWhenCut(pdf, 'Save as PDF').setAttribute('aria-label', 'Save as PDF');   // Read on a phone shows its icon only
    const present = pill('Present', { icon: 'play', primary: true, click: () => ui.show('present', { id: ui.screen() === 'slide' ? ui.current() : null }) });
    const presentable = () => { present.disabled = none || (ui.screen() !== 'read' && !deckView(deck, true).shown.length); };
    presentable();
    ui.on('review', presentable);
    ui.on('screen', presentable);
    tipWhenCut(present, 'Present').setAttribute('aria-label', 'Present');

    const end = make('div', 'pres-end');
    end.append(check, review, share, tipGroup('Theme', [themeButton], true), pdf, present);
    bar.append(name, view.el, end);

    function syncCheck(list) {
      const errors = list.filter(f => f.level === 'error').length, warnings = list.length - errors;
      const parts = [];
      if (!list.length) parts.push(icon('ok'), make('span', null, 'No faults'));
      [['error', errors], ['warning', warnings]].forEach(([level, n]) => {
        if (!n) return;
        const lv = make('span', 'pres-lv pres-' + (level === 'error' ? 'err' : 'warn'));
        lv.append(icon(level), count(n, level));
        parts.push(lv);
      });
      check.replaceChildren(...parts);
      check.setAttribute('aria-label', 'The check: ' + (list.length ? [errors && count(errors, 'error'), warnings && count(warnings, 'warning')].filter(Boolean).join(', ') : 'no faults'));
    }
    // The count of notes that go to the agent; a note held back is not one of them until confirmed.
    function syncReview() {
      const n = ui.notes().filter(note => !note.held).length;
      number.textContent = n ? String(n) : '';
      review.setAttribute('aria-label', n ? 'Review, ' + count(n, 'note') : 'Review, empty');
    }
    function syncTheme() {
      const dark = ui.theme() === 'dark';
      themeButton.firstChild.replaceWith(icon(dark ? 'sun' : 'moon'));
      relabel(themeButton, dark ? 'Light theme' : 'Dark theme');
    }
    ui.on('check', syncCheck);
    ui.on('review', syncReview);
    ui.on('theme', syncTheme);
    ui.on('screen', name => { if (name === 'deck' || name === 'slide') view.set(name); });
    ui.on('tray', open => {
      check.setAttribute('aria-pressed', String(open === 'check'));
      review.setAttribute('aria-pressed', String(open === 'review'));
    });
    syncCheck(checked.list());
    syncReview();
    syncTheme();
  }


  // ==========================================================================
  // 7. Deck
  // ==========================================================================
  // Every slide in its section, as pictures (Slides) or as rows (Titles), with the review applied or
  // as the file is. Each slide has a grip (drag it, move it with the arrow keys, or press it for a
  // menu: WCAG 2.2 SC 2.5.7) and cut; a cut or moved slide offers its undo. On a screen of 1600 px or
  // more, Titles shows the chosen slide beside the list (split): the list scrolls, the pane holds still.
  screen('deck', ui => {
    const { deck, F } = ui;
    const el = make('main', 'pres-screen'), col = make('div', 'pres-deck-col'), inner = make('div', 'pres-in pres-deck');
    el.setAttribute('aria-label', 'Deck');
    const head = make('div', 'pres-head pres-ui'), sum = make('p', 'pres-sum'), list = make('div');
    list.id = 'pres-deck-list';
    const shownAs = tabs('Show the deck', [['review', 'With your review'], ['file', 'As the file is']], ui.withReview() ? 'review' : 'file',
      v => ui.setWithReview(v === 'review'), list.id);
    let density = prefs.get('density', 'slides') === 'titles' ? 'titles' : 'slides';
    const densityTabs = tabs('Density', [['titles', 'Titles'], ['slides', 'Slides']], density, v => { density = v; prefs.set('density', v); render(); }, list.id);
    head.append(sum, shownAs.el, densityTabs.el);
    if (!deck.ids.length) shownAs.el.hidden = densityTabs.el.hidden = true;
    const drop = make('span', 'pres-drop pres-ui');
    drop.hidden = true;
    inner.append(head, list, drop);
    col.append(inner);
    // The pane's picture is a copy: the live slides stay in the rows, inside the column that scrolls.
    const pane = make('aside', 'pres-pane pres-ui'), shotBox = make('div', 'pres-pic pres-pane-pic');
    const shotMarks = make('div', 'pres-sl-marks'), shotX = make('span', 'pres-pic-x');
    const paneHead = make('div', 'pres-pane-head'), paneNo = make('span', 'pres-no'), paneTitle = make('h2', 'pres-tt pres-pane-tt');
    const paneSts = make('span', 'pres-sts'), paneParts = make('div', 'pres-pane-parts');
    const openSlide = pill('Open in Slide', { click: () => ui.show('slide', ui.current()) });
    pane.setAttribute('aria-label', 'The chosen slide');
    pane.hidden = true;
    shotX.setAttribute('aria-hidden', 'true');
    shotBox.append(shotMarks, shotX);
    paneHead.append(paneNo, paneTitle, paneSts, openSlide);
    pane.append(shotBox, paneHead, paneParts);
    el.append(col, pane);
    const places = new Map(), items = new Map();   // slide id -> its li, for the drag

    const QUESTION = n => count(n, 'open question');
    function chipsOf(id, view, withReview) {
      const f = F[id], held = reviewStore.why(id), out = [];
      const cut = withReview && view.removed.has(id);
      if (cut) return [chip('cut', 'Cut', 'cut')];
      const mine = withReview && approvedHere(f, id);
      out.push(f.status === 'approved' || mine ? chip('ok', mine ? 'Approved by you' : 'Approved', 'check') : chip('draft', 'Draft', 'dot'));
      if (f.questions.length) {
        const q = chip('q', QUESTION(f.questions.length), 'question');
        q.tabIndex = 0;
        hint(q, f.questions.map(x => collapse(x.text)).join(' / '));
        out.push(q);
      }
      if (held) {
        const w = chip('warn', 'Notes held back', 'warning');
        w.tabIndex = 0;
        hint(w, 'Your notes on this slide were written before the ' + (held === 'slide' ? 'slide changed' : 'deck\'s order changed')
          + '. They are not in the review until you confirm them there.');
        out.push(w);
        return out;
      }
      if (!withReview) return out;
      if (view.anchors.has(id)) {
        const at = view.sections.findIndex(s => s.ids.includes(id));
        const from = deck.sections.findIndex(s => s.slides.includes(id));
        out.push(chip('rv', at === from ? 'Moved here' : 'Moved here from ' + (collapse(deck.sections[from].name) || 'another section'), 'grip'));
      }
      const notes = ui.notes().filter(n => n.id === id && (n.kind === 'comment' || n.kind === 'element')).length;
      if (notes) out.push(chip('rv', count(notes, 'note') + ' in your review', 'review'));
      return out;
    }

    // ---------- One slide: its picture, number, title, status and tools ----------
    function toolsOf(id, view, withReview, n) {
      const name = n ? 'slide ' + n : 'the cut slide';
      if (reviewStore.why(id)) return null;   // a held note is confirmed in the review, never by a tool here
      if (withReview && view.removed.has(id)) {
        const undo = iconButton('Undo the cut of ' + name, 'undo', () => act(id, 'cut', () => reviewStore.set(id, { remove: false })), 'Undo the cut');
        undo.dataset.keep = id + ':cut';
        return tipGroup(n ? 'Slide ' + n : 'Slide, cut', [undo]);
      }
      const grip = iconButton('Move ' + name + ': drag, or press for a menu, or use the arrow keys', 'grip', null, 'Drag to move the slide');
      grip.classList.add('pres-grip');
      grip.dataset.keep = id + ':grip';
      grip.setAttribute('aria-haspopup', 'menu');
      gripControls(grip, id);
      const second = withReview && view.anchors.has(id)
        ? iconButton('Undo the move of ' + name, 'undo', () => act(id, 'grip', () => reviewStore.set(id, { place: null })), 'Undo the move')
        : iconButton('Cut ' + name, 'cut', () => act(id, 'cut', () => reviewStore.set(id, { remove: true })), 'Cut this slide');
      second.dataset.keep = id + ':cut';
      return tipGroup('Slide ' + (n || ''), [grip, second]);
    }
    // A tool used on "As the file is" writes to the review, so the deck first turns to the review.
    function act(id, keep, write) {
      if (!ui.withReview()) ui.setWithReview(true);
      focusKey = id + ':' + keep;
      write();
      if (focusKey) render();   // the write changed nothing, so no render took the focus key
    }
    function pictureCell(id, n) {
      const pic = make('div', 'pres-pic'), open = make('button', 'pres-pic-open'), x = make('span', 'pres-pic-x');
      open.type = 'button';
      // Split, the click reaches the row, which chooses the slide.
      open.setAttribute('aria-label', split ? 'Show ' + (n ? 'slide ' + n : 'the cut slide') + ' beside the list' : 'Open ' + (n ? 'slide ' + n : 'the cut slide') + ' in Slide');
      open.dataset.keep = id + ':open';
      if (!split) open.addEventListener('click', () => { ui.setCurrent(id); ui.show('slide', id); });
      x.setAttribute('aria-hidden', 'true');
      pic.append(open, x);
      places.set(id, pic);
      return pic;
    }
    function slideItem(id, view, withReview) {
      const n = withReview ? view.numbers.get(id) : deck.ids.indexOf(id) + 1, cut = withReview && view.removed.has(id);
      const title = F[id].title || id, tools = toolsOf(id, view, withReview, n), sts = make('span', 'pres-sts');
      sts.append(...chipsOf(id, view, withReview));
      const no = make('span', 'pres-no', cut ? '' : String(n)), tt = make(density === 'titles' ? 'p' : 'span', 'pres-tt', title);
      if (density !== 'titles') hint(tt, title, true);   // a grid title stops at three lines, so its row stays on one line
      let li;
      if (density === 'titles') {
        li = make('li', 'pres-row');
        li.append(no, tt, sts, pictureCell(id, n), tools || make('span'));
        if (split) {
          const on = id === ui.current();
          li.dataset.id = id;
          li.dataset.keep = id + ':row';
          li.tabIndex = on ? 0 : -1;
          li.classList.toggle('pres-chosen', on);
          if (on) li.setAttribute('aria-current', 'true');
        }
      } else {
        li = make('li', 'pres-sl');
        const t = make('p', 'pres-t'), meta = make('div', 'pres-meta');
        t.append(no, tt);
        meta.append(sts);
        if (tools) meta.append(tools);
        li.append(pictureCell(id, n), t, meta);
      }
      li.classList.toggle('pres-is-cut', cut);
      items.set(id, li);
      return li;
    }

    // ---------- The whole deck ----------
    let focusKey = null, split = false, picked = false;
    const wantSplit = () => density === 'titles' && deck.ids.length > 0 && el.offsetWidth >= 1600;
    function render() {
      const view = ui.view(), withReview = ui.withReview(), active = ui.root.activeElement;
      const keep = focusKey || (active && list.contains(active) && active.dataset.keep) || null;
      focusKey = null;
      closeGroups();
      places.clear();
      items.clear();
      // The reader's place goes to the box that scrolls now; the other is left at its top.
      let top = null;
      if (wantSplit() !== split) {
        top = (split ? col : el).scrollTop;
        split = !split;
        el.classList.toggle('pres-split', split);
        pane.hidden = !split;
        el.scrollTop = col.scrollTop = 0;
      }
      // A slide is always chosen: the first one shown, until another is chosen or opened.
      if (split) {
        const rows = view.sections.flatMap(s => s.ids);
        if (!picked || !rows.includes(ui.current())) ui.setCurrent(view.shown[0] || rows[0]);
        picked = true;
      }
      const shown = view.shown, approved = shown.filter(id => F[id].status === 'approved' || (withReview && approvedHere(F[id], id))).length;
      sum.textContent = count(shown.length, 'slide') + (shown.length ? ', ' + approved + ' approved, ' + (shown.length - approved) + ' draft' : '');
      const sections = view.sections.map((s, i) => {
        const sec = make('section', 'pres-sec pres-ui'), h = make('header', 'pres-sec-h');
        const left = s.ids.filter(id => !view.removed.has(id));
        h.append(make('h3', null, collapse(s.name) || 'A section with no name'), make('p', null, count(left.length, 'slide')));
        const box = make('ol', 'pres-list ' + (density === 'titles' ? 'pres-rows' : 'pres-grid'));
        s.ids.forEach(id => box.append(slideItem(id, view, withReview)));
        sec.append(h);
        if (s.ids.length) sec.append(box);
        else {
          const empty = make('p', 'pres-empty', 'No slide in this section now. Drag a slide here to move it in.');
          empty.dataset.section = String(i);
          sec.append(empty);
        }
        sec.dataset.section = String(i);
        return sec;
      });
      if (!deck.ids.length) {
        const none = make('section', 'pres-sec pres-ui');
        none.append(make('p', 'pres-empty', 'This page has no slide yet. Each slide is an element with ' + P + 'slide inside an element with ' + P + 'section.'));
        sections.push(none);
      }
      const box = make('div', density === 'titles' ? 'pres-titles' : null);
      box.append(...sections);
      list.replaceChildren(box);
      if (top !== null) (split ? col : el).scrollTop = top;
      drawPane();
      ui.layout();
      if (keep) {
        const back = list.querySelector('[data-keep="' + CSS.escape(keep) + '"]') || list.querySelector('[data-keep="' + CSS.escape(keep.split(':')[0] + ':grip') + '"]');
        if (back) back.focus({ preventScroll: true });
        if (back && moveMenuFor === keep.split(':')[0]) openMoveMenu(back, moveMenuFor, moveMenuBy);
      }
      if (openPopover && !openPopover.anchor.isConnected) openPopover.close();
    }

    // ---------- Moving a slide: drag, arrow keys, or the grip's menu ----------
    let moveMenuFor = null, moveMenuBy = -1;
    function stepTo(id, by) {
      if (!ui.withReview()) ui.setWithReview(true);
      const s = stepsOf(deck, id), to = by < 0 ? s.earlier : s.later;
      if (!to) return false;
      focusKey = id + ':grip';
      if (split) ui.setCurrent(id);
      moveSlide(deck, id, to, by);
      const v = deckView(deck, true);
      ui.say('Slide ' + v.numbers.get(id) + ' of ' + v.shown.length + ', in ' + (collapse(v.sections.find(x => x.ids.includes(id)).name) || 'a section with no name'));
      return true;
    }
    // by: the item that keeps the focus when the menu opens again on the moved slide.
    function openMoveMenu(grip, id, by) {
      const s = stepsOf(deck, id), menu = make('div');
      menu.setAttribute('role', 'menu');
      menu.setAttribute('aria-label', 'Move ' + (F[id].title || id));
      const item = (name, words, step, can) => {
        const b = menuItem(name, words, null, () => { moveMenuFor = id; moveMenuBy = step; if (!stepTo(id, step)) moveMenuFor = null; });
        b.setAttribute('role', 'menuitem');
        b.disabled = !can;
        return b;
      };
      const earlier = item('left', 'Move earlier', -1, !!s.earlier), later = item('right', 'Move later', 1, !!s.later);
      menu.append(earlier, later, make('p', 'pres-mi-line', 'Or drag the grip, or use the arrow keys on it.'));
      const open = popover(grip, menu);
      const want = by > 0 ? later : earlier;
      if (by && !want.disabled) want.focus({ preventScroll: true });
      grip.setAttribute('aria-expanded', String(openPopover === open));
      const was = open.close;
      open.close = () => { was(); grip.setAttribute('aria-expanded', 'false'); if (!grip.isConnected) return; moveMenuFor = null; };
      menu.addEventListener('keydown', e => {
        const all = [...menu.querySelectorAll('button:enabled')], i = all.indexOf(ui.root.activeElement);
        const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
        if (to === undefined || !all.length) return;
        e.preventDefault();
        all[(to + all.length) % all.length].focus();
      });
    }
    let drag = null;
    function gripControls(grip, id) {
      grip.addEventListener('keydown', e => {
        const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        stepTo(id, by);
      });
      grip.addEventListener('click', e => { if (e.detail === 0 || !drag) openMoveMenu(grip, id); });
      grip.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        drag = { id, grip, x: e.clientX, y: e.clientY, on: false, target: null, pointer: e.pointerId };
        grip.setPointerCapture(e.pointerId);
      });
      grip.addEventListener('pointermove', e => {
        if (!drag || drag.grip !== grip) return;
        drag.cx = e.clientX;
        drag.cy = e.clientY;
        if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
        if (!drag.on) beginDrag();
        follow();
      });
      grip.addEventListener('pointerup', () => { if (drag && drag.grip === grip) endDrag(true); });
      grip.addEventListener('pointercancel', () => { if (drag && drag.grip === grip) endDrag(false); });
      grip.addEventListener('lostpointercapture', () => { if (drag && drag.grip === grip && drag.on) endDrag(false); });
    }
    let ghost = null, scrollTimer = 0;
    function beginDrag() {
      drag.on = true;
      closeGroups();
      if (openPopover) openPopover.close();
      items.get(drag.id).classList.add('pres-dragged');
      F[drag.id].el.style.opacity = '.45';   // the live slide lies outside its item, so it fades with it here
      ghost = make('div', 'pres-ghost pres-ui pres-raised');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.append(icon('grip'), make('span', null, F[drag.id].title || drag.id));
      ui.shell.append(ghost);
      el.classList.add('pres-dragging');
      window.addEventListener('keydown', cancelKey, true);
      scrollTimer = setInterval(edgeScroll, 16);
    }
    const cancelKey = e => { if (e.key === 'Escape' && drag) { e.preventDefault(); e.stopPropagation(); endDrag(false); } };
    function edgeScroll() {
      if (!drag) return;
      const box = split ? col : el, r = box.getBoundingClientRect(), y = drag.cy, edge = 56;
      const by = y < r.top + edge ? -Math.ceil((r.top + edge - y) / 4) : y > r.bottom - edge ? Math.ceil((y - r.bottom + edge) / 4) : 0;
      if (by) { box.scrollTop += by; follow(); }
    }
    // Where the slide would land: beside the slide under the pointer (before or after its middle), or
    // into an empty section. The bar shows it; nothing moves until the drop.
    function follow() {
      ghost.style.left = drag.cx + 14 + 'px';
      ghost.style.top = drag.cy + 14 + 'px';
      const titles = density === 'titles', view = ui.view();
      let best = null;
      items.forEach((li, id) => {
        if (id === drag.id || (ui.withReview() && view.removed.has(id))) return;
        const r = li.getBoundingClientRect();
        const d = Math.hypot(Math.max(r.left - drag.cx, 0, drag.cx - r.right), Math.max(r.top - drag.cy, 0, drag.cy - r.bottom));
        if (!best || d < best.d) best = { d, id, r, after: titles ? drag.cy > r.top + r.height / 2 : drag.cx > r.left + r.width / 2 };
      });
      list.querySelectorAll('.pres-empty[data-section]').forEach(p => {
        const r = p.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - drag.cx, 0, drag.cx - r.right), Math.max(r.top - drag.cy, 0, drag.cy - r.bottom));
        if (!best || d < best.d) best = { d, section: +p.dataset.section, r, after: false };
      });
      drag.target = best;
      const box = inner.getBoundingClientRect();
      drop.hidden = !best;
      if (!best) return;
      const r = best.r;
      if (best.section != null) Object.assign(drop.style, { left: r.left - box.left + 'px', top: r.top - box.top + 'px', width: r.width + 'px', height: '3px' });
      else if (titles) Object.assign(drop.style, { left: r.left - box.left + 'px', top: (best.after ? r.bottom : r.top) - box.top - 2 + 'px', width: r.width + 'px', height: '3px' });
      else {
        const pic = items.get(best.id).querySelector('.pres-pic').getBoundingClientRect();
        Object.assign(drop.style, { left: (best.after ? r.right + 12 : r.left - 12) - box.left - 2 + 'px', top: pic.top - box.top + 'px', width: '3px', height: pic.height + 'px' });
      }
    }
    function endDrag(apply) {
      const d = drag;
      drag = null;
      clearInterval(scrollTimer);
      window.removeEventListener('keydown', cancelKey, true);
      drop.hidden = true;
      el.classList.remove('pres-dragging');
      if (ghost) { ghost.remove(); ghost = null; }
      if (!d || !d.on) return;
      const li = items.get(d.id);
      if (li) li.classList.remove('pres-dragged');
      F[d.id].el.style.opacity = '';
      // The click that ends a drag must not also open the grip's menu.
      const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', swallow, true);
      setTimeout(() => window.removeEventListener('click', swallow, true));
      const t = d.target;
      if (!apply || !t) return;
      if (!ui.withReview()) ui.setWithReview(true);
      focusKey = d.id + ':grip';
      if (split) ui.setCurrent(d.id);
      if (t.section != null) moveSlide(deck, d.id, deckView(deck, true).kids.find(k => typeof k !== 'string' && k.section === t.section), 1);
      else moveSlide(deck, d.id, t.id, t.after ? 1 : -1);
      const v = deckView(deck, true);
      if (v.numbers.has(d.id)) ui.say('Slide moved: now ' + v.numbers.get(d.id) + ' of ' + v.shown.length);
      if (focusKey) render();
      closeGroups();   // the grip keeps the focus for the arrow keys; its tooltip would open away from the pointer
    }

    // ---------- Split: the chosen row, and the chosen slide beside the list ----------
    function choose(id, focus) {
      const was = ui.current();
      ui.setCurrent(id);
      items.forEach((li, k) => {
        const on = k === id;
        li.classList.toggle('pres-chosen', on);
        li.tabIndex = on ? 0 : -1;
        if (on) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
      });
      if (id !== was) pane.scrollTop = 0;
      drawPane();
      if (focus && items.get(id)) { items.get(id).focus({ preventScroll: true }); reveal(id); }
    }
    // Only the list scrolls to keep the row in view, never a box around it.
    function reveal(id) {
      const li = items.get(id);
      if (!li) return;
      const r = li.getBoundingClientRect(), c = col.getBoundingClientRect(), pad = 24;
      if (r.top - pad < c.top) col.scrollTop -= c.top - r.top + pad;
      else if (r.bottom + pad > c.bottom) col.scrollTop += r.bottom + pad - c.bottom;
    }
    const rowOf = e => (split && !e.target.closest('.pres-tools') ? e.target.closest('.pres-row') : null);
    list.addEventListener('click', e => { const li = rowOf(e); if (li) choose(li.dataset.id); });
    list.addEventListener('dblclick', e => { const li = rowOf(e); if (li) ui.show('slide', li.dataset.id); });
    // The second press of a double click would select the word under it, still marked on the way back from Slide.
    list.addEventListener('mousedown', e => { if (e.detail > 1 && rowOf(e)) e.preventDefault(); });
    // The keys act on the row itself; the grip and the other tools keep their own.
    list.addEventListener('keydown', e => {
      const li = split && e.target.matches('.pres-row') ? e.target : null, by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!li || (!by && e.key !== 'Enter')) return;
      e.preventDefault();
      if (!by) { ui.show('slide', li.dataset.id); return; }
      const rows = [...items.values()], next = rows[rows.indexOf(li) + by];
      if (next) choose(next.dataset.id, true);
    });

    function drawPane() {
      if (!split) return;
      const id = ui.current(), f = F[id], view = ui.view(), withReview = ui.withReview(), title = f.title || id;
      const n = withReview ? view.numbers.get(id) : deck.ids.indexOf(id) + 1, cut = withReview && view.removed.has(id);
      pane.classList.toggle('pres-is-cut', cut);
      paneNo.textContent = cut ? '' : String(n);
      paneTitle.textContent = title;
      hint(paneTitle, title, true);
      // The row's own statuses; here they are read, not stops for the Tab key.
      paneSts.replaceChildren(...chipsOf(id, view, withReview).map(c => { c.removeAttribute('tabindex'); return c; }));
      openSlide.setAttribute('aria-label', 'Open ' + (cut ? 'the cut slide' : 'slide ' + n) + ' in Slide');
      drawShot();
      const part = (words, ...body) => { const sec = make('section', 'pres-sl-part'); sec.append(make('h3', null, words), ...body); return sec; };
      const lines = (texts, none) => (texts.length ? texts.map(t => make('p', null, t)) : [make('p', 'pres-sl-quiet', none)]);
      const notes = make('div', 'pres-sl-notes pres-pane-notes');
      if (f.notes) notes.innerHTML = f.notes; else notes.append(make('p', 'pres-sl-quiet', 'No speaker notes on this slide.'));
      const questions = f.questions.map(q => collapse(q.text)), faults = checked.list().filter(x => x.slide === id);
      let check;
      if (faults.length) {
        check = make('ul', 'pres-sl-faults');
        faults.forEach(x => {
          const li = make('li'), lv = make('span', 'pres-lv pres-' + (x.level === 'error' ? 'err' : 'warn'));
          lv.append(icon(x.level), x.level === 'error' ? 'Error' : 'Warning');
          li.append(lv, make('span', null, x.message));
          check.append(li);
        });
      } else {
        check = make('p', 'pres-sl-clean');
        check.append(icon('ok'), 'Nothing to correct on this slide.');
      }
      const held = reviewStore.why(id), what = ui.region('trays').noteWhat;
      const mine = lines(ui.notes().filter(x => x.id === id).map(x => what(x, view)), 'Nothing in your review on this slide.');
      if (held) mine.push(make('p', 'pres-sl-quiet', 'Written before ' + (held === 'slide' ? 'this slide changed' : 'the deck\'s order changed') + ', so these notes stay out of the review until you confirm them in Slide.'));
      const cols = [0, 1, 2].map(() => make('div', 'pres-pane-col'));
      cols[0].append(part('Notes', notes));
      cols[1].append(part('Source line', ...lines(f.sources.map(s => collapse(fileText(s))).filter(Boolean), 'No source line on this slide.')),
        part(questions.length > 1 ? 'Open questions' : 'Open question', ...lines(questions, 'No open question on this slide.')));
      cols[2].append(part('Check', check), part('In your review', ...mine));
      paneParts.replaceChildren(...cols);
    }
    // A fresh copy of the live slide at the picture's width, so it shows the file as it is now.
    let shot = null, shotId = null, shotW = 0, marksKey = '';
    function drawShot() {
      const id = ui.current(), w = shotBox.getBoundingClientRect().width;
      if (!w || !F[id]) return;
      if (shot) shot.remove();
      shot = ui.picture(id, w);
      shotId = id;
      shotW = w;
      shotBox.prepend(shot);
      dressShot();
    }
    new ResizeObserver(() => { if (split && shotBox.getBoundingClientRect().width !== shotW) drawShot(); }).observe(shotBox);
    // On the copy, as Slide shows them on the slide: each new text in place with its dashed edge, and
    // the open questions. Done again after the copy is redrawn, and once its stylesheets have loaded.
    function dressShot() {
      const f = F[shotId], copy = shot && shot.isConnected && shot.shadowRoot.querySelector(sel('slide'));
      if (!copy) return;
      // Unstyled, the copy is the wrong picture and its elements are not where they will be: it and its
      // marks wait for its stylesheets.
      const waiting = [...shot.shadowRoot.querySelectorAll('link')].filter(l => !l.sheet && !l.presDone);
      shot.style.visibility = waiting.length ? 'hidden' : '';
      if (waiting.length) {
        const done = e => { e.target.presDone = true; dressShot(); };
        waiting.forEach(l => ['load', 'error'].forEach(type => l.addEventListener(type, done, { once: true })));
        shotMarks.replaceChildren();
        marksKey = '';
        return;
      }
      const twin = node => {
        const path = [];
        for (let n = node; n && n !== f.el; n = n.parentNode) path.unshift([...n.parentNode.childNodes].indexOf(n));
        return path.reduce((t, i) => t && t.childNodes[i], copy);
      };
      const s = shot.getBoundingClientRect(), list = [];
      const box = r => {
        const l = clamp(r.left, s.left, s.right), t = clamp(r.top, s.top, s.bottom);
        return [l - s.left, t - s.top, clamp(r.right, s.left, s.right) - l, clamp(r.bottom, s.top, s.bottom) - t].map(Math.round);
      };
      if (ui.withReview() && !reviewStore.old(shotId)) {
        const pins = reviewStore.get(shotId).pins, shape = asFile(() => shapeOf(f.el, pins));
        pins.forEach((p, i) => {
          const t = shape.targets[i], words = collapse(p.wording), c = t && words && !p.remove && onlyText(t) && twin(t);
          if (!c) return;
          if (c.textContent !== words) c.replaceChildren(document.createTextNode(words));
          list.push(['edge', ...box(c.getBoundingClientRect())]);
        });
      }
      f.questions.forEach((q, i) => {
        const c = q.el !== f.el && twin(q.el);
        if (!c || !c.getClientRects().length) return;
        const r = c.getBoundingClientRect(), y = clamp(r.top + r.height / 2, s.top + 14, s.bottom - 14);
        const x = r.right + 32 <= s.right ? r.right + 18 : r.left - 32 >= s.left ? r.left - 18 : clamp(r.right - 14, s.left + 14, s.right - 14);
        list.push(['q', Math.round(x - s.left), Math.round(y - s.top), i]);
      });
      const key = shotId + JSON.stringify(list);
      if (key === marksKey) return;
      marksKey = key;
      shotMarks.replaceChildren(...list.map(([kind, x, y, w, h]) => {
        const m = make('span', 'pres-sl-' + kind);
        m.style.left = x + 'px';
        m.style.top = y + 'px';
        if (kind !== 'q') { m.style.width = w + 'px'; m.style.height = h + 'px'; return m; }
        const text = collapse(f.questions[w].text);
        m.tabIndex = 0;
        m.setAttribute('role', 'img');
        m.setAttribute('aria-label', 'Open question: ' + text);
        m.append(icon('question'));
        hint(m, text);
        return m;
      }));
    }

    ui.on('review', () => { if (ui.screen() === 'deck') render(); else dirty = true; });
    ui.on('view', on => { shownAs.set(on ? 'review' : 'file'); if (ui.screen() === 'deck') render(); else dirty = true; });
    ui.on('check', () => { if (ui.screen() === 'deck') drawPane(); });
    ui.on('placed', () => { if (split && ui.screen() === 'deck') dressShot(); });
    // The pane comes and goes with the room the screen has: the window's width, or a tray beside it.
    new ResizeObserver(() => requestAnimationFrame(() => { if (ui.screen() === 'deck' && el.offsetWidth && wantSplit() !== split) render(); })).observe(el);
    let dirty = true;
    return {
      el, inner, places,
      enter(arg, was) {
        if (was) picked = true;   // another screen may have opened a slide, which is then the one chosen
        if (dirty || wantSplit() !== split) { dirty = false; render(); } else if (split) choose(ui.current());
        if (split && was) reveal(ui.current());
      },
      hash: () => '',
      key(e) {
        if (e.key === 'Escape' && drag) { endDrag(false); return true; }
        return false;
      },
    };
  });


  // ==========================================================================
  // 8. The review tray, the check tray and Share
  // ==========================================================================
  // The bar calls trays.check, trays.review, trays.share and trays.pdf with the button pressed.
  region('trays', ui => {
    const { deck, F } = ui;
    let opener = null, live = null;   // live: the open tray's redraw
    function toggle(name, button, build) {
      if (ui.trayName() === name) { ui.tray(null); button.focus(); return; }
      opener = button;
      const close = () => { ui.tray(null); if (opener && opener.isConnected) opener.focus(); };
      const t = build(close);
      t.el.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); close(); } });
      ui.tray(name, t.el);
      live = t.redraw;
      ui.layout();
      // The focus goes to the tray's heading: on Close, its tooltip would lie over the first row.
      const heading = t.head.querySelector('h2');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    ui.on('tray', name => { if (!name) live = null; });
    // The review tray's footer: the hint, the copied notice, or the cleared notice with Undo (the
    // review it puts back). Any other change to the review ends the last two.
    let foot = 'hint', cleared = null, quiet = false;
    ui.on('review', () => { if (!quiet) { foot = 'hint'; cleared = null; } });
    ['review', 'view', 'check'].forEach(type => ui.on(type, () => { if (live) live(type); }));
    // Read is for someone sent the link and Present covers everything: no tray stays behind them.
    ui.on('screen', name => { if (ui.trayName() && (name === 'read' || name === 'present')) ui.tray(null); });

    const cut40 = text => (text.length > 40 ? text.slice(0, 39) + '…' : text);
    const titleOf = id => (F[id] ? F[id].title || id : id);
    // An element as a person names it: by its part in the contract, else by what it is.
    const PARTS = [['title', 'Title'], ['source', 'Source line'], ['exhibit', 'Exhibit']];
    const TAGS = { p: 'Paragraph', li: 'List item', ul: 'List', ol: 'List', img: 'Picture', figure: 'Figure', figcaption: 'Caption', table: 'Table', tr: 'Table row', blockquote: 'Quote', svg: 'Drawing', a: 'Link', span: 'Text' };
    function partName(tag, el) {
      const part = el && PARTS.find(([a]) => el.hasAttribute(P + a));
      if (part) return part[1];
      if (/^h[1-6]$/.test(tag)) return 'Heading';
      return TAGS[tag] || (tag ? tag.charAt(0).toUpperCase() + tag.slice(1) : 'Element');
    }
    // What a note does, in the words the board uses: "Cut", "Moved before 8, ...", "Comment: ...".
    function noteWhat(note, view) {
      const slideEl = F[note.id] && F[note.id].el;
      if (note.kind === 'cut') return 'Cut';
      if (note.kind === 'approval') return 'Approved';
      if (note.kind === 'comment') return 'Comment: ' + note.text;
      if (note.kind === 'move') {
        const to = note.to;
        if (!to) return 'Moved';
        if (!to.id) return 'Moved into section "' + deck.sections[to.section].name + '"';
        const n = view.numbers.get(to.id);
        return 'Moved ' + to.side + ' ' + (n ? n + ', ' : '') + '"' + cut40(titleOf(to.id)) + '"';
      }
      const pin = note.pin, el = slideEl && pinTarget(pin, slideEl), parts = [];
      if (collapse(pin.comment)) parts.push('comment: ' + collapse(pin.comment));
      if (pin.remove) parts.push('removed');
      else {
        const pins = reviewStore.get(note.id).pins, shape = el && asFile(() => shapeOf(slideEl, pins));
        const to = el && placeIn(pin) != null && asFile(() => movedTo(el, shape));
        if (to) parts.push('moved ' + to.side + ' ' + partName(to.el.localName, to.el).toLowerCase() + ' "' + asFile(() => quoteOf(to.el)) + '"');
        if (collapse(pin.wording)) parts.push('new text: ' + collapse(pin.wording));
      }
      return partName(pin.tag, el) + (parts.length ? ', ' + parts.join('; ') : ' "' + pin.quote + '"');
    }
    // The stored value without one note. Written back as it was stamped, so a held-back slide's
    // other notes stay held back.
    function withoutNote(note) {
      const all = reviewStore.all(), e = all[note.id];
      if (!e) return;
      if (note.kind === 'cut') delete e.remove;
      if (note.kind === 'approval') e.approved = false;
      if (note.kind === 'comment') e.comment = '';
      if (note.kind === 'move') { delete e.place; delete e.seq; }
      if (note.kind === 'element') { const pins = keptPins(e.pins); pins.splice(note.index, 1); e.pins = pins; }
      if (!collapse(e.comment) && !e.approved && !keptPins(e.pins).length && e.remove !== true && placeIn(e) == null) delete all[note.id];
      reviewStore.restore(all);
    }

    // ---------- The review tray ----------
    function review(button) {
      toggle('review', button, close => {
        const t = trayShell('Review', { onClose: close });
        relabel(t.close, 'Close the review');
        const list = make('ol', 'pres-notes'), empty = make('div', 'pres-nt-empty');
        empty.append(make('p', null, 'The review is empty.'),
          make('p', null, 'Cut or move a slide in Deck, or open a slide to approve it, comment on it or add a note on one of its elements.'));
        t.body.append(list, empty);
        const slot = make('div', 'pres-rv-slot'), hintLine = make('p', 'pres-rv-hint', 'Copy it and paste it to the agent. The file changes only when the agent applies it.');
        const notice = make('p', 'pres-rv-notice'), noticeWords = make('span');
        notice.append(icon('check'), noticeWords);
        slot.append(hintLine, notice);
        const copy = pill('Copy review', { icon: 'copy' }), clear = pill(null, { icon: 'close' }), clearWords = make('span', null, 'Clear review');
        clear.append(clearWords);
        const btns = make('div', 'pres-rv-btns');
        btns.append(copy, clear);
        t.foot.append(slot, btns);
        if (!cleared) foot = 'hint';

        copy.addEventListener('click', () => copyOut(copy, reviewText(), 'review').then(done => {
          if (!done) return;
          foot = 'copied';
          redraw();
          ui.say('Review copied');
        }));
        clear.addEventListener('click', () => {
          const back = cleared;
          if (!back) clear.style.minWidth = clear.getBoundingClientRect().width + 'px';   // Undo takes Clear's place at Clear's width
          cleared = back ? null : reviewStore.all();
          foot = back ? 'hint' : 'cleared';
          quiet = true;
          if (back) reviewStore.restore(back); else reviewStore.clear();
          quiet = false;
          redraw();
          ui.say(back ? 'Review put back' : 'Review cleared');
        });

        function row(note, view, i) {
          const li = make('li', 'pres-nt' + (note.held ? ' pres-nt-held' : '')), name = titleOf(note.id);
          const n = view.numbers.get(note.id);
          const text = make('p', 'pres-nt-t');
          text.append(make('span', 'pres-nt-title', name),
            make('span', 'pres-nt-what', (F[note.id] ? '' : 'No longer in the deck. ') + noteWhat(note, view)));
          const main = make('div', 'pres-nt-main');
          main.append(text);
          const where = n ? 'slide ' + n : '"' + cut40(name) + '"';
          const buttons = [];
          if (note.held) {
            const changed = note.held === 'slide' ? 'the slide changed' : 'the deck\'s order changed';
            const mark = chip('warn', 'Held back', 'warning');
            hint(mark, 'Written before ' + changed + ', so it is left out of Copy review until you confirm it.');
            mark.tabIndex = 0;   // its reason is in its tooltip, so it is reached by the keyboard too
            main.append(mark);
            buttons.push(iconButton('Confirm the held-back notes on ' + where, 'check', () => {
              reviewStore.set(note.id, {});   // a write stamps the entry with the slide and the deck as they are now
              ui.say('Notes confirmed');
              focusRow(i);
            }, 'Still applies: confirm'));
          }
          buttons.push(iconButton('Undo this note on ' + where, 'undo', () => {
            withoutNote(note);
            ui.say('Note undone');
            focusRow(i);
          }, 'Undo this note'));
          li.append(make('span', 'pres-nt-no', n ? String(n) : ''), main, tipGroup('Note', buttons));
          return li;
        }
        // After a row goes, the focus goes to the row now in its place, else the one before, else the heading.
        function focusRow(i) {
          const rows = list.children, at = rows[Math.min(i, rows.length - 1)];
          const b = at && at.querySelector('.pres-ib:last-of-type');
          (b || t.head.querySelector('h2')).focus();
        }
        function redraw() {
          const view = ui.view(), notes = ui.notes(), held = notes.filter(x => x.held).length, sent = notes.length - held;
          const top = t.body.scrollTop;
          list.replaceChildren(...notes.map((note, i) => row(note, view, i)));
          list.hidden = !notes.length;
          empty.hidden = !!notes.length;
          t.line.textContent = notes.length ? count(sent, 'note') + ' for the agent' + (held ? ', ' + held + ' held back' : '') : '';
          t.body.scrollTop = top;
          hintLine.hidden = foot !== 'hint';
          notice.hidden = foot === 'hint';
          noticeWords.textContent = foot === 'copied' ? 'Copied. Paste it to the agent; the review stays here until you clear it.'
            : 'The review is cleared. Undo brings every note back.';
          copy.disabled = !sent;
          clear.disabled = !cleared && !Object.keys(reviewStore.all()).length;
          clear.firstChild.replaceWith(icon(cleared ? 'undo' : 'close'));
          clearWords.textContent = cleared ? 'Undo' : 'Clear review';
          clear.setAttribute('aria-label', cleared ? 'Undo the clear: put every note back' : 'Clear review');
          if (!cleared) clear.style.minWidth = '';
        }
        t.redraw = redraw;
        redraw();
        return t;
      });
    }

    // ---------- The check tray ----------
    function check(button) {
      toggle('check', button, close => {
        const t = trayShell('The check', { onClose: close });
        t.el.classList.add('pres-check-tray');
        relabel(t.close, 'Close the check');
        let drawn = '';
        function group(id, faults, view) {
          const li = make('li', 'pres-fg' + (id ? '' : ' pres-fg-deck')), body = make('div');
          const n = id && view.numbers.get(id);
          let title = 'The deck';
          if (id && F[id]) title = titleOf(id);
          else if (id) {
            const el = document.getElementById(id), tEl = el && el.querySelector(sel('title'));
            title = (tEl && collapse(fileText(tEl))) || id;
          }
          const head = make('p', 'pres-fg-h');
          head.append(make('span', 'pres-fg-no', n ? String(n) : ''), make('span', 'pres-fg-title', title));
          const ul = make('ul', 'pres-ck-fl');
          faults.forEach(f => {
            const item = make('li'), err = f.level === 'error', lv = make('span', 'pres-lv pres-' + (err ? 'err' : 'warn'));
            lv.append(icon(f.level), err ? 'Error' : 'Warning');
            const words = make('span');
            // The check writes a selector between backticks; it is set apart as code.
            f.message.split('`').forEach((part, k) => words.append(k % 2 ? make('code', 'pres-ck-code', part) : part));
            item.append(lv, words);
            ul.append(item);
          });
          body.append(head, ul);
          if (!id) { li.append(body); return li; }
          const pic = make('span', 'pres-fg-pic');
          if (F[id]) pic.append(ui.picture(id, 96));
          li.append(pic, body);
          // A slide the deck does not list (outside every section) has nowhere to open.
          if (F[id]) li.append(tipGroup('Slide', [iconButton('Open ' + (n ? 'slide ' + n : '"' + cut40(title) + '"') + ' in Slide', 'right', () => {
            ui.tray(null);
            ui.show('slide', id);
          }, 'Open the slide')]));
          return li;
        }
        function redraw() {
          const list = checked.list(), view = ui.view();
          const key = JSON.stringify([list, view.order, [...view.numbers]]);
          if (key === drawn) return;
          drawn = key;
          const groups = new Map([[null, []]]);
          const slidesInPage = [...document.querySelectorAll(sel('slide'))].map(el => el.id);
          const unlisted = [...new Set(list.map(f => f.slide).filter(id => id && !F[id]))].sort((a, b) => slidesInPage.indexOf(a) - slidesInPage.indexOf(b));
          unlisted.concat(view.order.filter(x => typeof x === 'string')).forEach(id => groups.set(id, []));
          list.forEach(f => (groups.get(f.slide && groups.has(f.slide) ? f.slide : null)).push(f));
          const top = t.body.scrollTop;
          if (!list.length) {
            const clean = make('p', 'pres-ck-clean');
            clean.append(icon('ok'), make('span', null, 'No faults. The deck keeps every rule the check knows.'));
            t.body.replaceChildren(clean);
          } else {
            const ol = make('ol', 'pres-fgs');
            groups.forEach((faults, id) => { if (faults.length) ol.append(group(id, faults, view)); });
            t.body.replaceChildren(make('p', 'pres-ck-intro', 'Correct each error; correct or confirm each warning.'), ol);
          }
          t.body.scrollTop = top;
        }
        t.redraw = redraw;
        redraw();
        return t;
      });
    }
    // Save as PDF: the browser's own print, set by the stylesheet to one slide per page. Outside
    // Chromium the owner is told once, in a box beside the button, then the print opens.
    let pdfTold = false;
    function pdf(anchor) {
      if (navigator.userAgentData || pdfTold) { window.print(); return; }
      pdfTold = true;
      const box = make('div', 'pres-top-ask');
      box.append(make('div', 'pres-heading', 'Check the page size'),
        make('p', 'pres-top-text', 'Chrome and Edge save each slide as one page of its own size. This browser may use its own paper size instead: check it in the print dialog.'));
      popover(anchor, box);
      requestAnimationFrame(() => setTimeout(() => window.print()));   // after the box is painted
    }
    // Share: a menu button (WAI-ARIA APG, docs/research/accessibility-patterns.md). The menu lies
    // under the button's right edge; what an item copied is told in a box at the same place.
    let menuOpen = null;
    function told(anchor, heading, words) {
      const box = make('div', 'pres-top-ask');
      box.append(make('div', 'pres-heading', heading), make('p', 'pres-top-text', words));
      popover(anchor, box);
      underRight(anchor, box.parentElement);
    }
    function underRight(anchor, box) {
      if (!box || !box.isConnected) return;
      const a = anchor.getBoundingClientRect();
      box.style.left = clamp(a.right - box.offsetWidth, 8, Math.max(8, window.innerWidth - box.offsetWidth - 8)) + 'px';
      box.style.top = a.bottom + 12 + 'px';
      box.classList.add('pres-under-right');
    }
    function share(button, last) {
      if (openPopover && openPopover !== menuOpen) openPopover.close();   // a box an item opened gives way to the menu
      const menu = make('div', 'pres-share-menu');
      menu.id = 'pres-share-menu';
      menu.setAttribute('role', 'menu');
      menu.setAttribute('aria-label', 'Share');
      const close = () => { if (menuOpen) menuOpen.close(); };
      const fromFile = location.protocol === 'file:';
      const items = [
        menuItem('read', 'Read', 'The deck as one page, for someone you send the link to.', () => { close(); ui.tray(null); ui.show('read'); }),
        menuItem('link', 'Copy the link to Read', 'To paste into a message or an email.', () => {
          close();
          copyOut(button, location.href.split('#')[0] + '#read', 'link').then(done => {
            if (!done) return;
            ui.say('Link copied');
            told(button, 'Link copied', fromFile
              ? 'It names a file on this computer, so it opens only here. To share the deck, send its folder instead.'
              : 'Whoever opens it reads the deck as one page.');
          });
        }),
        // Only Chromium-based browsers expose userAgentData, and only they save the page at the slide's size.
        menuItem('pdf', 'Save as PDF', 'One slide per page, as the file is written.' + (navigator.userAgentData ? '' : ' The page size holds in Chrome and Edge only.'), () => { close(); pdf(button); }),
        menuItem('outline', 'Copy outline', 'The deck as Markdown, for a second reader.', () => {
          close();
          copyOut(button, outlineText(), 'outline').then(done => {
            if (!done) return;
            ui.say('Outline copied');
            told(button, 'Outline copied', 'The deck as Markdown, slide by slide, ready to paste for a second reader.');
          });
        }),
      ];
      items.forEach(b => { b.setAttribute('role', 'menuitem'); b.tabIndex = -1; });
      menu.append(...items);
      const open = popover(button, menu);
      if (openPopover !== open) { menuOpen = null; return; }   // Share pressed while its menu was open: it closed
      menuOpen = open;
      underRight(button, menu.parentElement);
      button.setAttribute('aria-expanded', 'true');
      button.setAttribute('aria-controls', menu.id);
      const was = open.close;
      open.close = () => {
        was();
        if (menuOpen === open) menuOpen = null;
        button.setAttribute('aria-expanded', 'false');
        button.removeAttribute('aria-controls');
      };
      if (last) items[items.length - 1].focus({ preventScroll: true });
      menu.addEventListener('keydown', e => {
        const i = items.indexOf(ui.root.activeElement), n = items.length;
        if (e.key === 'Tab') {
          // Tab closes the menu and moves on from Share, as if the focus had never left it.
          e.preventDefault();
          open.close();
          const all = [...ui.bar.querySelectorAll('button, [tabindex="0"]')].filter(b => !b.disabled && b.getClientRects().length && b.tabIndex >= 0);
          const next = all[all.indexOf(button) + (e.shiftKey ? -1 : 1)];
          (next || button).focus();
          return;
        }
        let to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
        if (to === undefined && e.key.length === 1 && /\S/.test(e.key)) {
          const k = e.key.toLowerCase();
          for (let s = 1; s <= n && to === undefined; s++) if (items[(i + s) % n].textContent.trim().toLowerCase().startsWith(k)) to = i + s;
        }
        if (to === undefined) return;
        e.preventDefault();
        items[(to + n) % n].focus();
      });
    }
    // The arrows on Share open its menu too: Down at the first item, Up at the last.
    ui.on('ready', () => {
      const button = ui.bar.querySelector('[aria-haspopup="menu"]');
      if (button) button.addEventListener('keydown', e => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        if (menuOpen) menuOpen.close();
        share(button, e.key === 'ArrowUp');
      });
    });
    return { check, review, share, pdf, noteWhat };
  });


  // ==========================================================================
  // 9. Slide
  // ==========================================================================
  // One slide large in the review's order (cut slides included, so a cut can be looked at and undone),
  // its notes and the check beside it, two fixed rows of review tools under it, the filmstrip. With
  // Note on an element, one element is picked and given a note, shown on the slide before it is added.
  ICON.pick = '<path d="M2.5 5.5v-3h3M10.5 2.5h3v3M13.5 10.5v3h-3M5.5 13.5h-3v-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6.4 6.4 12 8.3l-2.5 1.2-1.2 2.5z" fill="currentColor"/>';
  screen('slide', ui => {
    const { deck, F } = ui;
    const el = make('main', 'pres-screen pres-sl-screen'), inner = make('div', 'pres-in pres-sl-in');
    el.setAttribute('aria-label', 'Slide');
    // The screen's own size as a value and two classes. A container query would put style containment
    // above the slides, and a deck's counter (its slide number) would start again in every section.
    new ResizeObserver(() => {
      el.style.setProperty('--pres-sl-h', el.clientHeight + 'px');
      el.classList.toggle('pres-sl-narrow', el.clientWidth <= 1135);
      el.classList.toggle('pres-sl-tight', el.clientWidth <= 735);
    }).observe(el);
    const work = make('div', 'pres-sl-work pres-ui'), stage = make('div', 'pres-sl-stage');
    const marks = make('div', 'pres-sl-marks'), strike = make('span', 'pres-sl-x'), catcher = make('div', 'pres-sl-catch');
    strike.setAttribute('aria-hidden', 'true');
    catcher.setAttribute('role', 'application');
    catcher.hidden = true;
    stage.append(strike, marks, catcher);
    const film = make('nav', 'pres-sl-film');
    film.setAttribute('aria-label', 'Slides');
    const side = make('aside', 'pres-sl-side pres-ui pres-raised'), head = make('header', 'pres-sl-head'), parts = make('div', 'pres-sl-body');
    side.setAttribute('aria-label', 'Notes and the check');
    side.append(head, parts);

    // ---------- The two rows under the slide: one grid, so the kinds of note take a row of their own when narrow ----------
    const tools = make('div', 'pres-sl-tools');
    const approve = pill('Approve', { icon: 'check' }), noteTool = pill('Note on an element', { icon: 'pick' });
    noteTool.setAttribute('aria-pressed', 'false');
    const kinds = tabs('Kind of note', [['comment', 'Comment'], ['wording', 'New text'], ['remove', 'Remove'], ['move', 'Move']], 'comment', v => { kind = v; noteChanged(true); });
    kinds.el.classList.add('pres-sl-kinds');
    const row = make('div', 'pres-sl-row'), label = make('label', 'pres-sl-label'), say = make('p', 'pres-sl-say');
    const field = make('input', 'pres-field'), noteField = make('input', 'pres-field');
    field.type = noteField.type = 'text';
    field.id = 'pres-sl-say';
    field.placeholder = 'What should change on this slide?';
    noteField.id = 'pres-sl-note';
    const earlier = iconButton('Move the element earlier', 'left', () => moveStep(-1)), later = iconButton('Move the element later', 'right', () => moveStep(1));
    const moveGroup = tipGroup('Move the element', [earlier, later]);
    const add = pill('Add to review'), cancel = pill('Cancel', { click: () => leaveTool(true) });
    row.append(label, field, noteField, moveGroup, say, add, cancel);
    tools.append(approve, noteTool, kinds.el, row);
    work.append(stage, tools, film);
    inner.append(work, side);
    el.append(inner);
    const places = new Map();

    // ---------- The deck in the review's order; the slide's name in words ----------
    const review = () => deckView(deck, true);
    const orderOf = v => v.sections.flatMap((s, si) => s.ids.map(id => ({ id, s: si })));
    const NAMES = [['title', 'the title'], ['exhibit', 'the exhibit'], ['source', 'the source line']];
    const cap = s => s.replace(/^the /, 'The ');   // a tag name keeps its case
    function nameOf(node) {
      const known = NAMES.find(([a]) => node.hasAttribute(P + a));
      if (known) return known[1];
      const q = quoteOf(node);
      return node.localName + (q ? ' “' + q + '”' : '');
    }
    const pinName = (pin, slideEl) => { const t = slideEl && pinTarget(pin, slideEl); return t ? nameOf(t) : pin.tag + (pin.quote ? ' “' + pin.quote + '”' : ''); };
    const sectionName = (v, si) => collapse(v.sections[si] ? v.sections[si].name : '') || 'A section with no name';
    // A write from this screen: the deck turns to the review first, so its result shows (as in Deck).
    function act(write) {
      if (!ui.withReview()) ui.setWithReview(true);
      write();
    }

    // ---------- The review's new texts, removals and moves, shown in place on the slide shown ----------
    // The slide's own nodes are kept in previews and put back on leaving, on stepping and before print,
    // so the markup returns exactly as the file has it. Only what differs is touched.
    let showing = false, printing = false;
    function wantedPreviews() {
      const want = new Map(), id = ui.current();
      if (!showing || printing || !id || !F[id] || reviewStore.old(id)) return want;
      const pins = mode === 'note' ? draftPins() : reviewStore.get(id).pins, shape = shapeOf(F[id].el, pins);
      pins.forEach((p, i) => {
        const t = shape.targets[i], words = collapse(p.wording);
        if (t && words && !p.remove && onlyText(t)) want.set(t, words);
      });
      shape.orders.forEach(({ order }, parent) => {
        let i = 0;
        want.set(parent, (previews.get(parent) || [...parent.childNodes])
          .map(n => (n.nodeType === Node.ELEMENT_NODE ? order[i++] : n)).filter(n => !shape.removed.has(n)));
      });
      return want;
    }
    function showPreviews() {
      const want = wantedPreviews(), scrolls = [];
      [...previews.keys()].forEach(node => {
        if (want.has(node)) return;
        scrolls.push(...scrollsIn(node));
        node.replaceChildren(...previews.get(node));
        previews.delete(node);
      });
      want.forEach((show, node) => {
        if (!previews.has(node)) previews.set(node, [...node.childNodes]);
        if (typeof show === 'string') { if (node.textContent !== show) node.replaceChildren(document.createTextNode(show)); }
        else if (show.length !== node.childNodes.length || show.some((n, i) => n !== node.childNodes[i])) { scrolls.push(...scrollsIn(node)); node.replaceChildren(...show); }
      });
      putScrolls(scrolls);
    }
    window.addEventListener('beforeprint', () => { printing = true; showPreviews(); });
    window.addEventListener('afterprint', () => { printing = false; showPreviews(); });

    // ---------- Marks over the slide: open questions, the dashed edge of a change, the ring of a pick ----------
    let marksKey = '';
    function drawMarks() {
      const id = ui.current(), s = stage.getBoundingClientRect(), list = [];
      if (showing && id && F[id] && s.width) {
        const f = F[id], box = r => {
          const l = clamp(r.left, s.left, s.right), t = clamp(r.top, s.top, s.bottom);
          return [l - s.left, t - s.top, clamp(r.right, s.left, s.right) - l, clamp(r.bottom, s.top, s.bottom) - t].map(Math.round);
        };
        const shown = n => n && n.isConnected && f.el.contains(n) && n.getClientRects().length;
        const target = mode === 'note' ? picked : mode === 'pick' ? hovered : null;
        if (!reviewStore.old(id)) {
          const pins = mode === 'note' ? draftPins() : reviewStore.get(id).pins, shape = shapeOf(f.el, pins);
          pins.forEach((p, i) => {
            const t = shape.targets[i];
            if (!shown(t) || t === target || p.remove) return;
            if ((collapse(p.wording) && onlyText(t)) || movedTo(t, shape)) list.push(['edge', ...box(t.getBoundingClientRect())]);
          });
        }
        if (shown(target)) list.push(['ring', ...box(target.getBoundingClientRect())]);
        f.questions.forEach((q, i) => {
          if (q.el === f.el || !shown(q.el)) return;
          const r = q.el.getBoundingClientRect(), y = clamp(r.top + r.height / 2, s.top + 14, s.bottom - 14);
          const x = r.right + 32 <= s.right ? r.right + 18 : r.left - 32 >= s.left ? r.left - 18 : clamp(r.right - 14, s.left + 14, s.right - 14);
          list.push(['q', Math.round(x - s.left), Math.round(y - s.top), i]);
        });
      }
      const key = JSON.stringify(list);
      if (key === marksKey) return;
      marksKey = key;
      const had = ui.root.activeElement, focusedQ = had && marks.contains(had) ? had.dataset.q : null;
      marks.replaceChildren(...list.map(([kind, x, y, w, h]) => {
        const m = make('span', 'pres-sl-' + kind);
        m.style.left = x + 'px';
        m.style.top = y + 'px';
        if (kind !== 'q') { m.style.width = w + 'px'; m.style.height = h + 'px'; return m; }
        const text = collapse(F[id].questions[w].text);
        m.tabIndex = 0;
        m.dataset.q = String(w);
        m.setAttribute('role', 'img');
        m.setAttribute('aria-label', 'Open question: ' + text);
        m.append(icon('question'));
        hint(m, text);
        return m;
      }));
      const back = focusedQ != null && marks.querySelector('[data-q="' + focusedQ + '"]');
      if (back) back.focus({ preventScroll: true });
    }

    // ---------- Note on an element: pick, then write one kind of note; nothing is stored until Add ----------
    let mode = 'off', hovered = null, picked = null, kind = 'comment', basePins = [], movedPins = [], at = -1, ownText = '';
    const typed = { comment: '', wording: '' };
    const clonePins = pins => pins.map(p => ({ ...p }));
    // The slide's pins as they would be stored: one pin carries the comment, new text and move typed on
    // any tab, so switching tabs loses nothing; removal is kept to its own tab.
    function draftPins() {
      const list = clonePins(movedPins), p = list[at];
      if (!p) return list;
      p.comment = typed.comment;
      if (onlyText(picked)) p.wording = ownText && collapse(typed.wording) === ownText ? '' : typed.wording;
      if (kind === 'remove') p.remove = true;
      return list;
    }
    const sameAsStored = () => JSON.stringify(keptPins(draftPins())) === JSON.stringify(reviewStore.get(ui.current()).pins);
    // The innermost element of the slide under a point (an svg counts as a whole); null on its ground.
    const outermost = (node, slideEl) => {
      for (let s = node.closest('svg'); s && slideEl.contains(s); s = s.parentElement && s.parentElement.closest('svg')) node = s;
      return node;
    };
    function elementAt(x, y) {
      const slideEl = F[ui.current()].el;
      for (const node of document.elementsFromPoint(x, y)) {
        if (node === slideEl) return null;
        if (slideEl.contains(node)) return outermost(node, slideEl);
      }
      return null;
    }
    // What the arrow keys step through: every element of the slide shown now, in document order.
    function pickable() {
      const slideEl = F[ui.current()].el, s = stage.getBoundingClientRect();
      return [...slideEl.querySelectorAll('*')].filter(node => {
        if (outermost(node, slideEl) !== node || !node.getClientRects().length) return false;
        const r = node.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        return r.width > 0 && r.height > 0 && x >= s.left && x <= s.right && y >= s.top && y <= s.bottom && getComputedStyle(node).visibility === 'visible';
      });
    }
    function startTool() {
      const id = ui.current();
      if (!id || reviewStore.old(id) || review().removed.has(id)) return;
      mode = 'pick';
      hovered = picked = null;
      catcher.hidden = false;
      catcher.tabIndex = 0;
      catcher.setAttribute('aria-label', 'Choose an element of the slide. The arrow keys step through them, Enter picks, Escape stops.');
      syncRows();
      drawMarks();
      catcher.focus({ preventScroll: true });
    }
    // focus: the tool button takes the focus back (the owner left the tool, rather than stepping away).
    function leaveTool(focus) {
      if (mode === 'off') return;
      mode = 'off';
      hovered = picked = null;
      catcher.hidden = true;
      syncRows();
      showPreviews();
      drawMarks();
      if (focus) noteTool.focus({ preventScroll: true });
    }
    function pick(node) {
      const id = ui.current(), slideEl = F[id].el, selector = selectorFor(node, slideEl);
      if (!selector) {   // only in a deck whose ids repeat, which the check reports
        mode = 'pick';
        syncRows('That element cannot be told apart from another one (an id is used twice), so it takes no note.');
        return;
      }
      basePins = clonePins(reviewStore.get(id).pins);
      at = basePins.findIndex(p => p.selector === selector || pinTarget(p, slideEl) === node);   // one note per element, however it was named
      if (at < 0) { basePins.push({ selector, tag: node.localName, quote: quoteOf(node), comment: '', wording: '' }); at = basePins.length - 1; }
      movedPins = clonePins(basePins);
      ownText = onlyText(node) ? collapse(fileText(node)) : '';
      typed.comment = basePins[at].comment;
      typed.wording = collapse(basePins[at].wording) || ownText;
      mode = 'note';
      picked = node;
      hovered = null;
      kind = 'comment';
      kinds.set('comment');
      ui.say('Picked ' + nameOf(node));
      noteChanged(false);
      noteField.focus({ preventScroll: true });
    }
    // The element goes beside a sibling. Every placed element of the parent is given its slot in the
    // new order; a place the order keeps without is dropped, so moves that cancel leave none.
    function moveBy(pins, p, kids, order, by, step) {
      if (!by) return;
      const next = order.filter(k => k !== picked);
      next.splice(next.indexOf(by) + (step > 0 ? 1 : 0), 0, picked);
      const slideEl = F[ui.current()].el, targets = pins.map(q => pinTarget(q, slideEl));
      const mine = pins.map((q, j) => [q, targets[j]]).filter(([, k]) => k && kids.includes(k));
      mine.forEach(([q, k]) => { if (q === p || placeIn(q) != null) q.place = next.indexOf(k); });
      const placesNow = () => new Map(mine.filter(([q]) => placeIn(q) != null).map(([q, k]) => [k, q.place]));
      mine.forEach(([q]) => {
        if (placeIn(q) == null) return;
        const keep = q.place;
        delete q.place;
        if (finalOrder(kids, placesNow()).some((k, j) => k !== next[j])) q.place = keep;
      });
    }
    // The siblings the element can step past: the ones shown on the slide now, in the draft's order.
    function moveSteps() {
      const shape = shapeOf(F[ui.current()].el, movedPins), parent = fileParent(picked);
      const o = shape.orders.get(parent), kids = elementsOf(parent), order = o ? o.order : kids;
      const steps = order.filter(k => k === picked || (!shape.removed.has(k) && k.getClientRects().length > 0));
      return { shape, kids, order, steps, i: steps.indexOf(picked) };
    }
    function moveStep(step) {
      if (mode !== 'note' || kind !== 'move') return;
      const m = moveSteps();
      moveBy(movedPins, movedPins[at], m.kids, m.order, m.steps[m.i + step], step);
      noteChanged(false);
      const b = step < 0 ? earlier : later;
      if (b.disabled) (step < 0 ? later : earlier).focus({ preventScroll: true });
    }
    function noteChanged(focus) {
      syncRows();
      showPreviews();
      drawMarks();
      if (!focus) return;
      const to = kind === 'move' ? (earlier.disabled ? later : earlier) : !noteField.hidden ? noteField : null;
      if (to && !to.disabled) to.focus({ preventScroll: true });
    }
    function addNote() {
      const id = ui.current();
      if (mode === 'note') {
        if (sameAsStored()) return;
        const pins = draftPins();
        leaveTool(true);
        act(() => reviewStore.set(id, { pins }));
        ui.say('Note added to the review');
        return;
      }
      if (mode !== 'off' || !field.value.trim()) return;
      const had = reviewStore.get(id).comment, text = field.value;
      field.value = '';
      act(() => reviewStore.set(id, { comment: had.trim() ? had + '\n' + text : text }));
      ui.say('Comment added to the review');
    }

    catcher.addEventListener('pointermove', e => { if (mode === 'pick') { hovered = elementAt(e.clientX, e.clientY); drawMarks(); } });
    catcher.addEventListener('pointerleave', () => { if (mode === 'pick') { hovered = null; drawMarks(); } });
    catcher.addEventListener('click', e => { const node = elementAt(e.clientX, e.clientY); if (node) pick(node); });
    catcher.addEventListener('keydown', e => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (step) {
        const list = pickable(), now = mode === 'note' ? picked : hovered, i = list.indexOf(now);
        const next = list[i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length];
        if (next) { if (mode === 'note') leaveToPick(); hovered = next; drawMarks(); ui.say(cap(nameOf(next))); }
      } else if (e.key === 'Enter' || e.key === ' ') { if (hovered) pick(hovered); }
      else if (e.key === 'Escape') leaveTool(true);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    // The arrow keys on the slide while a note is being written go back to choosing an element.
    function leaveToPick() { mode = 'pick'; picked = null; syncRows(); showPreviews(); }
    noteTool.addEventListener('click', () => (mode === 'off' ? startTool() : leaveTool(true)));
    approve.addEventListener('click', () => {
      const id = ui.current();
      if (id) act(() => reviewStore.set(id, { approved: !reviewStore.get(id).approved }));
    });
    add.addEventListener('click', addNote);
    field.addEventListener('input', syncRows);
    noteField.addEventListener('input', () => {
      if (kind === 'comment') typed.comment = noteField.value; else typed.wording = noteField.value;
      noteChanged(false);
    });
    [field, noteField].forEach(f => f.addEventListener('keydown', e => { if (e.key === 'Enter' && !add.disabled) { e.preventDefault(); addNote(); } }));
    tools.addEventListener('keydown', e => { if (e.key === 'Escape' && mode !== 'off') { e.stopPropagation(); leaveTool(true); } });

    // ---------- The rows follow the tool and the review; each keeps its place whatever it holds ----------
    function syncRows(message) {
      const id = ui.current(), entry = id ? reviewStore.get(id) : null, held = !!(id && reviewStore.old(id));
      const cut = !!(id && review().removed.has(id)), inFile = !!(id && F[id].status === 'approved');
      approve.setAttribute('aria-pressed', String(!!id && (inFile || (entry.approved && !cut))));
      approve.disabled = !id || held || cut || (inFile && !entry.approved);
      noteTool.setAttribute('aria-pressed', String(mode !== 'off'));
      noteTool.disabled = !id || held || cut;
      kinds.el.hidden = mode !== 'note';
      const note = mode === 'note', name = picked ? cap(nameOf(picked)) : '';
      const words = { comment: 'comment', wording: 'new text', remove: 'remove', move: 'move' };
      label.textContent = mode === 'off' ? 'Comment for the agent' : note ? name + ', ' + words[kind] : 'Note on an element';
      label.htmlFor = mode === 'off' ? field.id : note ? noteField.id : '';
      hint(label, label.textContent, true);
      field.hidden = mode !== 'off';
      field.disabled = held;
      const textKind = note && (kind === 'comment' || (kind === 'wording' && !!ownText));
      noteField.hidden = !textKind;
      if (textKind) {
        const value = kind === 'comment' ? typed.comment : typed.wording;
        if (noteField.value !== value) noteField.value = value;
        noteField.placeholder = kind === 'comment' ? 'What should change here?' : 'The new text';
      }
      moveGroup.hidden = !(note && kind === 'move');
      let line = '';
      if (mode === 'pick') line = message || 'Click an element on the slide, or step with the arrow keys and press Enter.';
      else if (note && kind === 'wording' && !ownText) line = 'This element holds more than text, so it takes no new text here.';
      else if (note && kind === 'remove') line = 'The slide shows it removed until you add the note or cancel.';
      else if (note && kind === 'move') {
        const m = moveSteps(), to = placeIn(draftPins()[at]) != null && movedTo(picked, shapeOf(F[id].el, movedPins));
        earlier.disabled = !m.steps[m.i - 1];
        later.disabled = !m.steps[m.i + 1];
        line = to ? 'Now ' + to.side + ' ' + nameOf(to.el) : m.steps.length > 1 ? 'Not moved yet' : 'No sibling to move past';
      } else if (mode === 'off' && held) line = '';
      say.hidden = !line;
      say.textContent = line;
      hint(say, line, true);
      add.disabled = held || (mode === 'off' ? !field.value.trim() : mode === 'pick' || sameAsStored());
      cancel.hidden = mode === 'off';
    }

    // ---------- The column: the position, the notes, the source line, the questions, the check, the review ----------
    function chipsOf(id, v) {
      const f = F[id], held = reviewStore.why(id), out = [];
      if (v.removed.has(id)) out.push(chip('cut', 'Cut', 'cut'));
      else {
        const mine = approvedHere(f, id);
        out.push(f.status === 'approved' || mine ? chip('ok', mine ? 'Approved by you' : 'Approved', 'check') : chip('draft', 'Draft', 'dot'));
      }
      if (f.questions.length) {
        const q = chip('q', count(f.questions.length, 'open question'), 'question');
        q.tabIndex = 0;
        hint(q, f.questions.map(x => collapse(x.text)).join(' / '));
        out.push(q);
      }
      if (held) {
        const w = chip('warn', 'Notes held back', 'warning');
        w.tabIndex = 0;
        hint(w, 'Your notes on this slide were written before the ' + (held === 'slide' ? 'slide changed' : 'deck\'s order changed') + '. They are not in the review until you confirm them.');
        out.push(w);
      }
      return out;
    }
    const prev = iconButton('Previous slide', 'left', () => go(-1), 'Previous slide (Left arrow)');
    const next = iconButton('Next slide', 'right', () => go(1), 'Next slide (Right arrow)');
    const stepGroup = tipGroup('Step through the slides', [prev, next], true);
    const number = make('span', 'pres-no'), position = make('span', 'pres-sl-pos'), sts = make('span', 'pres-sts');
    const lines = make('p');
    lines.append(position, sts);
    head.append(number, lines, stepGroup);
    function part(title, glyph) {
      const sec = make('section', 'pres-sl-part'), h = make('h3');
      if (glyph) h.append(icon(glyph));
      h.append(title);
      sec.append(h);
      parts.append(sec);
      return sec;
    }
    function noteWords(n, v, slideEl, shape) {
      if (n.kind === 'cut') return 'Cut from the deck';
      if (n.kind === 'approval') return 'Approved';
      if (n.kind === 'comment') return 'Comment: ' + n.text;
      if (n.kind === 'move') {
        const to = n.to;
        return !to ? 'Moved' : to.id ? 'Moved ' + to.side + ' “' + (F[to.id].title || to.id) + '”' : 'Moved into “' + sectionName(v, to.section) + '”';
      }
      const p = n.pin, bits = [], t = shape && shape.targets[n.index];
      if (p.remove) bits.push('remove');
      else {
        const to = t && placeIn(p) != null && movedTo(t, shape);
        if (to) bits.push('move ' + to.side + ' ' + nameOf(to.el));
        if (collapse(p.wording)) bits.push('new text: ' + collapse(p.wording));
      }
      if (collapse(p.comment)) bits.push('comment: ' + collapse(p.comment));
      const who = pinName(p, slideEl);
      return (who.startsWith('the ') ? who.charAt(4).toUpperCase() + who.slice(5) : who) + ', ' + (bits.join('; ') || 'note');
    }
    function undoNote(n) {
      const id = n.id;
      act(() => {
        if (n.kind === 'cut') reviewStore.set(id, { remove: false });
        else if (n.kind === 'approval') reviewStore.set(id, { approved: false });
        else if (n.kind === 'comment') reviewStore.set(id, { comment: '' });
        else if (n.kind === 'move') reviewStore.set(id, { place: null });
        else reviewStore.set(id, { pins: reviewStore.get(id).pins.filter((p, i) => i !== n.index) });
      });
    }
    function renderSide() {
      const id = ui.current(), v = review(), had = ui.root.activeElement;
      const keep = had && side.contains(had) && had.dataset.keep ? had.dataset.keep : null;
      parts.replaceChildren();
      if (!id) {
        number.textContent = '';
        position.textContent = 'This page has no slide yet.';
        sts.replaceChildren();
        prev.disabled = next.disabled = true;
        return;
      }
      const f = F[id], order = orderOf(v), i = order.findIndex(o => o.id === id), n = v.numbers.get(id);
      number.textContent = n ? String(n) : '';
      position.textContent = sectionName(v, order[i] ? order[i].s : 0) + (n ? ', slide ' + n + ' of ' + v.shown.length : ', cut from the deck');
      sts.replaceChildren(...chipsOf(id, v));
      prev.disabled = i <= 0;
      next.disabled = i < 0 || i >= order.length - 1;

      const notes = part('Notes'), body = make('div', 'pres-sl-notes');
      if (f.notes) body.innerHTML = f.notes; else body.append(make('p', 'pres-sl-quiet', 'No speaker notes on this slide.'));
      notes.append(body);
      const sources = f.sources.map(s => collapse(fileText(s))).filter(Boolean);
      if (sources.length) part('Source line').append(...sources.map(t => make('p', null, t)));
      const on = node => node === f.el ? 'the slide' : NAMES.some(([n]) => node.hasAttribute(P + n)) || !quoteOf(node) ? nameOf(node) : '“' + quoteOf(node) + '”';
      f.questions.forEach(q => part('Open question, on ' + on(q.el), 'question').append(make('p', null, collapse(q.text))));
      const faults = checked.list().filter(x => x.slide === id), check = part('Check');
      if (faults.length) {
        const list = make('ul', 'pres-sl-faults');
        faults.forEach(x => {
          const li = make('li'), lv = make('span', 'pres-lv pres-' + (x.level === 'error' ? 'err' : 'warn'));
          lv.append(icon(x.level), x.level === 'error' ? 'Error' : 'Warning');
          li.append(lv, make('span', null, x.message));
          list.append(li);
        });
        check.append(list);
      } else {
        const clean = make('p', 'pres-sl-clean');
        clean.append(icon('ok'), 'Nothing to correct on this slide.');
        check.append(clean);
      }

      const mine = part('In your review'), held = reviewStore.why(id), list = ui.notes().filter(x => x.id === id);
      const slideEl = f.el, pins = reviewStore.get(id).pins, shape = asFile(() => shapeOf(slideEl, pins));
      if (!list.length) mine.append(make('p', 'pres-sl-quiet', 'No note on this slide yet. Approve it, note an element or comment for the agent under the slide.'));
      list.forEach((x, k) => {
        const line = make('div', 'pres-sl-mine');
        line.append(make('p', null, noteWords(x, v, slideEl, shape)));
        if (!held) {
          const undo = iconButton('Undo this note: ' + noteWords(x, v, slideEl, shape), 'undo', () => undoNote(x), 'Undo this note');
          undo.dataset.keep = 'undo:' + k;
          line.append(tipGroup('Note', [undo]));
        }
        mine.append(line);
      });
      if (held) {
        const box = make('div', 'pres-sl-held'), btns = make('div', 'pres-sl-btns');
        box.append(make('p', null, 'Written before ' + (held === 'slide' ? 'this slide changed' : 'the deck\'s order changed') + ', so these notes stay out of the review until you confirm them.'));
        const still = pill('Still applies', { click: () => reviewStore.set(id, {}) }), clear = pill('Clear', { click: () => reviewStore.set(id, { comment: '', approved: false, pins: [], remove: false, place: null }) });
        still.dataset.keep = 'still';
        clear.dataset.keep = 'clear';
        btns.append(still, clear);
        box.append(btns);
        mine.append(box);
      }
      if (keep) {
        const back = side.querySelector('[data-keep="' + keep + '"]') || [...side.querySelectorAll('[data-keep^="undo:"]')].pop();
        (back || (mode === 'off' ? noteTool : catcher)).focus({ preventScroll: true });
      }
    }

    // ---------- The filmstrip: the slides that fit around the current one, sections as gaps ----------
    const THUMB = 64, GAP = 8, SECTION_GAP = 24, MORE = 64;   // MORE: the width of "12 earlier" at an end
    let filmKey = '';
    function drawFilm() {
      const id = ui.current(), v = review(), order = orderOf(v), whole = film.clientWidth, i = order.findIndex(o => o.id === id);
      if (!whole || i < 0) { if (filmKey) { film.replaceChildren(); filmKey = ''; } return; }
      const width = (a, b) => { let w = 0; for (let k = a; k <= b; k++) w += THUMB + (k > a ? (order[k].s !== order[k - 1].s ? SECTION_GAP : GAP) : 0); return w; };
      // A deck too long for the strip keeps room at both ends to say how many slides lie beyond.
      const room = width(0, order.length - 1) <= whole ? whole : whole - 2 * (MORE + SECTION_GAP);
      let a = i, b = i, right = true;
      for (;;) {
        const canR = b + 1 < order.length && width(a, b + 1) <= room, canL = a > 0 && width(a - 1, b) <= room;
        if (!canR && !canL) break;
        if ((right && canR) || !canL) b++; else a--;
        right = !right;
      }
      const shown = order.slice(a, b + 1), after = order.length - 1 - b;
      const key = a + '<' + shown.map(o => o.id + ':' + o.s + ':' + (v.numbers.get(o.id) || 'x')).join(',') + '>' + after;
      const focused = film.contains(ui.root.activeElement);
      if (key !== filmKey) build(shown, v, a, after);
      filmKey = key;
      // Stepping inside the window only moves the mark, so the thumbnails are not cloned again.
      film.querySelectorAll('li').forEach(li => {
        const on = li.dataset.id === id, btn = li.firstChild;
        li.classList.toggle('pres-on', on);
        if (on) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
      });
      if (focused) { const cur = film.querySelector('[aria-current]'); if (cur) cur.focus({ preventScroll: true }); }
    }
    function build(shown, v, before, after) {
      const groups = [];
      shown.forEach((o, k) => {
        if (!k || o.s !== shown[k - 1].s) groups.push(make('ol'));
        const n = v.numbers.get(o.id), title = F[o.id].title || o.id, li = make('li', n ? null : 'pres-is-cut'), btn = make('button', 'pres-sl-fb');
        btn.type = 'button';
        li.dataset.id = o.id;
        btn.setAttribute('aria-label', (n ? 'Slide ' + n : 'Cut') + ': ' + title);
        hint(btn, (n ? n + '. ' : 'Cut: ') + title);
        const no = make('span', 'pres-sl-fn');
        if (n) no.textContent = String(n); else no.append(icon('cut'));
        btn.append(ui.picture(o.id, THUMB), no);
        btn.addEventListener('click', () => go(o.id));
        li.append(btn);
        groups[groups.length - 1].append(li);
      });
      film.replaceChildren(...groups);
      if (before) film.prepend(make('span', 'pres-sl-more', before + ' earlier'));
      if (after) film.append(make('span', 'pres-sl-more', after + ' later'));
    }

    // ---------- Showing a slide, stepping, and keeping it all current ----------
    function refresh() {
      if (ui.screen() !== 'slide') return;
      showPreviews();
      strike.hidden = !(ui.current() && review().removed.has(ui.current()));
      renderSide();
      syncRows();
      drawFilm();
      drawMarks();
    }
    // The page's address names the slide's id, so the browser scrolls the screen to the slide on
    // load; the screen opens at its top instead, where the stage keeps its margin.
    const toTop = () => { if (ui.screen() === 'slide') el.scrollTop = 0; };
    window.addEventListener('load', () => requestAnimationFrame(toTop));
    function enter(arg, was) {
      if (was !== 'slide') requestAnimationFrame(toTop);
      const order = orderOf(review()).map(o => o.id);
      const id = F[arg] ? arg : ui.current() && F[ui.current()] ? ui.current() : order[0];
      if (id !== ui.current()) leaveTool(false);
      showing = true;
      places.clear();
      if (id) { ui.setCurrent(id); places.set(id, stage); }
      field.value = '';
      refresh();
      ui.layout();
    }
    // by: a step through the review's order (-1 or 1), or the id of the slide to show.
    function go(by) {
      const order = orderOf(review()).map(o => o.id), i = order.indexOf(ui.current());
      const id = typeof by === 'string' ? by : order[i + by];
      if (!id || id === ui.current()) return;
      leaveTool(false);
      enter(id, 'slide');
      ui.rehash();
    }
    ui.on('review', () => {
      // A note being written survives a change that leaves this slide's stored pins as they were.
      if (mode === 'note' && JSON.stringify(reviewStore.get(ui.current()).pins) !== JSON.stringify(keptPins(basePins))) leaveTool(false);
      refresh();
    });
    ui.on('view', refresh);
    ui.on('check', () => { if (ui.screen() === 'slide') renderSide(); });
    ui.on('placed', () => { if (ui.screen() === 'slide') { drawFilm(); drawMarks(); } });
    return {
      el, inner, places, enter,
      leave() {
        leaveTool(false);
        showing = false;
        showPreviews();
        drawMarks();
      },
      hash: () => (ui.current() ? '#' + ui.current() : ''),
      key(e) {
        if (mode !== 'off') {
          if (e.key === 'Escape') { leaveTool(true); return true; }
          return false;
        }
        if (e.key === 'Escape') { ui.show('deck'); return true; }
        const order = orderOf(review()).map(o => o.id);
        if (e.key === 'Home' || e.key === 'End') { go(order[e.key === 'Home' ? 0 : order.length - 1]); return true; }
        const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
        if (!by) return false;
        go(by);
        return true;
      },
    };
  });


  // ==========================================================================
  // 10. Present, the presenter window and Read
  // ==========================================================================
  // A button that shows its key; label, when given, names an action whose button shows no words.
  function keyed(b, key, label) {
    const cap = make('kbd', 'pres-kbd', key);
    cap.setAttribute('aria-hidden', 'true');
    b.append(cap);
    b.setAttribute('aria-keyshortcuts', key === 'Esc' ? 'Escape' : key === '←' ? 'ArrowLeft' : key === '→' ? 'ArrowRight' : key);
    if (label) {
      b.setAttribute('aria-label', label);
      if (!b.querySelector('span')) hint(b, label);
    }
    return b;
  }
  // A pill whose words a narrow window hides shows them in the tooltip then, and only then.
  function tipWhenCut(b, words) {
    b.dataset.tip = words;
    const cut = () => !b.querySelector('span').offsetWidth;
    b.addEventListener('pointerenter', () => { if (cut()) showHint(b); });
    b.addEventListener('focus', () => { if (cut() && b.matches(':focus-visible')) showHint(b); });
    b.addEventListener('pointerleave', hideHint);
    b.addEventListener('blur', hideHint);
    return b;
  }
  // "Slide 2 of 9": the number in bold, the count after it.
  function position(el, lead, n, total) {
    el.replaceChildren(...(lead ? [lead + ' '] : []), make('b', null, n ? String(n) : '–'), ' ', make('span', null, 'of ' + total));
  }

  // Present: one slide filling the window, a strip while the pointer moves, a slide number typed,
  // the screen blanked, full screen, the presenter window kept in step through postMessage.
  screen('present', ui => {
    const { F, host } = ui, root = document.documentElement;
    const el = make('div', 'pres-present pres-dark'), fit = make('div', 'pres-present-fit');
    el.append(fit);
    const places = new Map();
    let at = null, from = 'deck', typed = '', blanked = false;
    // Started from Deck or Slide: the deck as the review leaves it, whatever Deck's switch shows. From
    // Read or a link: the file as written. Every step, count and message reads this one list.
    const order = () => deckView(ui.deck, from === 'deck' || from === 'slide').shown;
    const blank = make('div', 'pres-blank'), readout = make('div', 'pres-typed pres-ui pres-raised');
    blank.hidden = readout.hidden = true;
    readout.setAttribute('role', 'status');
    blank.addEventListener('pointerdown', () => setBlank(false));

    // ---------- The strip: shown while the pointer moves, gone two seconds after ----------
    const strip = make('div', 'pres-strip pres-ui pres-raised'), pos = make('p', 'pres-pos');
    strip.setAttribute('role', 'toolbar');
    strip.setAttribute('aria-label', 'Present');
    const keepFocus = b => { b.addEventListener('pointerdown', e => e.preventDefault()); return b; };   // Space still moves the slide
    const prev = keepFocus(iconButton('Previous slide', 'left', () => step(-1), 'Previous slide (Left arrow)'));
    const next = keepFocus(iconButton('Next slide', 'right', () => step(1), 'Next slide (Right arrow, Space)'));
    const presenter = keepFocus(keyed(pill('Presenter window', { icon: 'presenter', click: () => openPresenter() }), 'P'));
    const blankButton = keepFocus(keyed(pill(null, { icon: 'blank', click: () => setBlank(!blanked) }), 'B', 'Blank the screen'));
    blankButton.setAttribute('aria-pressed', 'false');
    const full = keepFocus(keyed(pill(null, { icon: 'full', click: () => fullScreen() }), 'F', 'Full screen'));
    const end = keepFocus(keyed(pill('End', { click: () => stop() }), 'Esc', 'End the presentation'));
    tipWhenCut(presenter, 'Presenter window').setAttribute('aria-label', 'Presenter window');   // its words go when the window is narrow
    const steps = make('div', 'pres-step');
    steps.append(tipGroup('Previous', [prev]), pos, tipGroup('Next', [next]));
    const sep = make('span', 'pres-sep');
    sep.setAttribute('aria-hidden', 'true');
    strip.append(steps, sep, presenter, blankButton, full, end);
    const notice = make('div', 'pres-notice pres-ui pres-raised'), noticeWords = make('span');
    const noticeClose = keepFocus(iconButton('Dismiss', 'close', () => { clearTimeout(noticeTimer); notice.hidden = true; }));
    noticeWords.setAttribute('role', 'status');
    notice.hidden = true;
    notice.append(noticeWords, tipGroup('Dismiss', [noticeClose], true));
    el.append(blank, readout, notice, strip);
    let idle = 0;
    const rest = () => {
      if (strip.matches(':hover') || strip.contains(ui.root.activeElement) || !notice.hidden) { idle = setTimeout(rest, 2000); return; }
      el.classList.remove('pres-awake');
      closeGroups();
    };
    const wake = () => {
      if (ui.screen() !== 'present') return;
      el.classList.add('pres-awake');
      clearTimeout(idle);
      idle = setTimeout(rest, 2000);
    };
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);   // a touch screen has no pointer to move
    strip.addEventListener('focusin', wake);
    let noticeTimer = 0;
    function say(words) {
      noticeWords.textContent = words;
      notice.hidden = false;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { notice.hidden = true; }, 6000);
      wake();
    }
    function sync() {
      const list = order();
      position(pos, '', list.indexOf(at) + 1, list.length);
      const words = document.fullscreenElement === host ? 'Leave full screen' : 'Full screen';
      full.setAttribute('aria-label', words);
      hint(full, words);
    }

    function showSlide(id, fromPresenter) {
      at = id;
      ui.setCurrent(id);
      ui.ids.forEach(f => F[f].el.classList.toggle('pres-current', f === id));
      places.clear();
      places.set(id, fit);
      ui.layout();
      ui.rehash();
      sync();
      if (!fromPresenter) tellPresenter();
    }
    function step(by) {
      const list = order(), i = list.indexOf(at);
      const to = by === -Infinity ? list[0] : by === Infinity ? list[list.length - 1] : list[clamp(i + by, 0, list.length - 1)];
      if (to && to !== at) showSlide(to);
    }
    // A link shows the file as written, so its way out is Read, at the slide where Present stopped.
    function stop() { if (from === 'deck') ui.show('deck'); else ui.show(from === 'slide' ? 'slide' : 'read', at); }
    function setTyped(digits) {
      typed = digits;
      readout.hidden = !typed;
      readout.textContent = 'Go to slide ' + typed;
    }
    function setBlank(on) { blanked = on; blank.hidden = !on; blankButton.setAttribute('aria-pressed', String(on)); tellPresenter(); }
    // The host holds the strip and the readout, so they come into full screen with the slide.
    function fullScreen() {
      // A browser refuses it without a key or click to answer, or has none (headless): the slide stays as it is.
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (host.requestFullscreen) host.requestFullscreen().catch(() => {});
    }
    document.addEventListener('fullscreenchange', sync);

    // ---------- The presenter window, kept in step both ways through postMessage ----------
    // A page opened from a file has the origin "null", so messages go to '*' and are taken only from a window this one opened.
    let presenterWin = null;
    function tellPresenter() {
      if (presenterWin && !presenterWin.closed) presenterWin.postMessage({ [MSG]: 'slide', id: at, list: order(), blank: blanked }, '*');
    }
    function openPresenter() {
      if (presenterWin && !presenterWin.closed) { presenterWin.focus(); tellPresenter(); return; }
      presenterWin = window.open(location.href.split('#')[0] + '#presenter:' + encodeURIComponent(at || ''), 'pres-presenter', 'popup,width=1100,height=700');
      if (!presenterWin) say('The browser blocked the presenter window. Allow pop-ups for this page, then press P again.');
    }
    window.addEventListener('message', e => {
      const d = e.data;
      if (!e.source || e.source === window || !d || typeof d !== 'object' || typeof d[MSG] !== 'string') return;
      // A presenter window opened before this page reloaded still writes to it: take it back.
      if (e.source !== presenterWin) { try { if (e.source.opener !== window) return; } catch { return; } presenterWin = e.source; tellPresenter(); }
      if (d[MSG] === 'ready') tellPresenter();
      else if (d[MSG] === 'hello') presenterWin.postMessage({ [MSG]: 'here' }, '*');
      else if (d[MSG] === 'blank' && ui.screen() === 'present') setBlank(!!d.on);
      else if (d[MSG] === 'end' && ui.screen() === 'present') stop();
      else if (d[MSG] === 'go' && F[d.id] && order().includes(d.id)) {
        if (ui.screen() !== 'present') ui.show('present', { id: d.id }); else if (d.id !== at) showSlide(d.id, true);
      }
    });
    ui.on('review', () => { if (ui.screen() === 'present') { sync(); tellPresenter(); } });

    const KEYS = { ArrowRight: 1, ArrowDown: 1, ' ': 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Home: -Infinity, End: Infinity };
    return {
      el, inner: el, places, cover: true, from: () => from,
      enter(arg, was) {
        if (was !== 'present') from = arg && ['deck', 'slide', 'read'].includes(arg.from) ? arg.from : arg && arg.link ? 'link' : was === 'slide' || was === 'read' ? was : 'deck';
        const shown = order();
        let id = arg && arg.id;
        if (!F[id] || !shown.includes(id)) id = shown[0];
        if (ui.root.activeElement) ui.root.activeElement.blur();   // a key must not press a control that is hidden now
        root.classList.add('pres-presenting');
        if (tipEl) tipEl.classList.add('pres-dark');   // the shell's one tooltip, over the projector's black
        if (id) showSlide(id);
      },
      leave() {
        setTyped('');
        if (blanked) setBlank(false);
        if (document.fullscreenElement === host) fullScreen();
        clearTimeout(idle);
        el.classList.remove('pres-awake');
        root.classList.remove('pres-presenting');
        if (tipEl) tipEl.classList.remove('pres-dark');
        ui.ids.forEach(f => F[f].el.classList.remove('pres-current'));
      },
      hash: () => (at ? '#present:' + at : ''),
      key(e, t) {
        // A control reached with Tab presses itself and the key does nothing else, but Enter after typed
        // digits jumps; either way no digits are left behind.
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (t instanceof Element && t.closest('button') && (key === 'Enter' || key === ' ') && !(typed && key === 'Enter' && !blanked)) { setTyped(''); return false; }
        if (blanked) setBlank(false);   // any key brings the slide back, and does only that
        else if (/^\d$/.test(key)) setTyped((typed + key).slice(-3));
        else if (typed && key === 'Backspace') setTyped(typed.slice(0, -1));
        else if (typed && key === 'Enter') { const list = order(), to = list[clamp(+typed, 1, list.length) - 1]; setTyped(''); if (to) showSlide(to); }
        else if (typed && key === 'Escape') setTyped('');
        else if (key in KEYS) { setTyped(''); step(KEYS[key]); }
        else if (key === 'Escape') stop();
        else if (key === 'b') setBlank(true);
        else if (key === 'f') fullScreen();
        else if (key === 'p') openPresenter();
        else return false;
        return true;
      },
    };
  });

  // Read: every slide down one page, numbered, section by section, with none of the review's tools.
  screen('read', ui => {
    const { F } = ui;
    const el = make('main', 'pres-screen'), inner = make('div', 'pres-in pres-read-in');
    el.setAttribute('aria-label', 'Read');
    const list = make('div');
    inner.append(list);
    el.append(inner);
    const places = new Map(), rows = new Map();
    let readAt = null;
    // The file as written: the owner's review stays in the owner's browser.
    function render() {
      const view = deckView(ui.deck, false);
      places.clear();
      rows.clear();
      list.replaceChildren(...view.sections.filter(s => s.ids.some(id => !view.removed.has(id))).map(s => {
        const sec = make('section', 'pres-read-sec pres-ui'), ol = make('ol', 'pres-list pres-read-list');
        sec.append(make('h2', null, collapse(s.name) || 'A section with no name'), ol);
        s.ids.filter(id => !view.removed.has(id)).forEach(id => {
          const li = make('li'), cell = make('div', 'pres-pic');
          cell.setAttribute('role', 'img');
          cell.setAttribute('aria-label', F[id].title || id);
          li.append(make('span', 'pres-no', String(view.numbers.get(id))), cell);
          places.set(id, cell);
          rows.set(id, li);
          ol.append(li);
        });
        return sec;
      }));
      ui.layout();
    }
    function readTo(id) {
      const li = rows.get(id);
      if (!li) return;
      readAt = id;
      el.scrollTop += li.getBoundingClientRect().top - el.getBoundingClientRect().top - 24;
      ui.rehash();
    }
    // A page key goes to the next or the previous slide, under its section's heading when it opens one,
    // so a slide lands whole whatever lies between two slides.
    function step(by) {
      const list = [...rows.values()], top = el.getBoundingClientRect().top, tall = list.length ? list[0].lastElementChild.offsetHeight : 0;
      // Several small slides to a window are paged through; one that fills most of it is stepped to.
      if (tall < el.clientHeight / 2 || tall > el.clientHeight - 100) return false;
      const stops = list.map((li, i) => !i ? 0 : el.scrollTop + ((!li.previousElementSibling && li.closest('section').querySelector('h2')) || li).getBoundingClientRect().top - top - 24);
      const to = by > 0 ? stops.find(s => s > el.scrollTop + 1) : stops.reverse().find(s => s < el.scrollTop - 1);
      el.scrollTop = to == null ? (by > 0 ? el.scrollHeight : 0) : to;
      return true;
    }
    return {
      el, inner, places,
      enter(id) {
        render();
        el.scrollTop = 0;
        readAt = null;
        if (id && F[id]) readTo(id);
      },
      hash: () => '#read' + (readAt ? ':' + readAt : ''),
      key(e) {
        const page = el.clientHeight - 80, paged = e.key === 'PageDown' || e.key === 'PageUp' || e.key === ' ';
        const by = { ArrowDown: 60, ArrowUp: -60, PageDown: page, ' ': e.shiftKey ? -page : page, PageUp: -page, Home: -Infinity, End: Infinity }[e.key];
        if (e.key === 'Escape') ui.show('deck');
        else if (by === Infinity || by === -Infinity) el.scrollTop = by > 0 ? el.scrollHeight : 0;
        else if (paged && step(by)) return true;
        else if (by) el.scrollBy({ top: by });
        else return false;
        return true;
      },
    };
  });

  // The presenter window: the same file opened at #presenter:<id>, always dark, with the slide on the
  // screen, the next one, the notes, a clock and the time elapsed. The real slides are placed, never copied.
  function startPresenter(firstId) {
    const deck = readDeck(), F = deck.slides;
    if (!deck.ids.length) return;
    const root = document.documentElement, W = 1920, H = 1080;
    const host = make('div', 'pres-host'), world = make('div', 'pres-world');
    document.querySelectorAll(sel('section')).forEach(s => { if (!s.parentElement.closest(sel('section'))) world.appendChild(s); });
    world.querySelectorAll(sel('slide')).forEach(el => { if (!F[el.id] || F[el.id].el !== el) el.classList.add('pres-skipped'); });
    host.appendChild(world);
    const shadow = host.attachShadow({ mode: 'open' }), link = make('link');
    link.rel = 'stylesheet';
    link.href = STYLESHEET;
    const defs = document.createElementNS(SVG, 'svg');
    defs.setAttribute('class', 'pres-svg-defs');
    defs.setAttribute('aria-hidden', 'true');
    defs.innerHTML = '<filter id="pres-goo" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/>'
      + '<feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"/></filter>';
    const shell = make('div', 'pres-shell pres-pv');
    shell.hidden = true;
    // The page keeps the owner's theme for the slides; the kit's own surface is dark in a darkened room.
    root.setAttribute(P + 'theme', prefs.get('theme', null) || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    host.setAttribute(P + 'theme', 'dark');
    // Opened by its address, with no Present behind it: it says where it comes from and offers the deck.
    const alone = !window.opener;

    const bar = make('header', 'pres-bar pres-ui pres-raised'), name = make('p', 'pres-name'), title = make('span', 'pres-dn', deck.title || 'Untitled deck');
    name.append(title, make('span', 'pres-file', 'Presenter window'));
    const pos = make('p', 'pres-pos pres-pv-pos'), clock = make('div', 'pres-pv-clock');
    const now = make('span', 'pres-pv-now'), elapsedLine = make('span', 'pres-pv-el'), elapsed = make('b');
    elapsedLine.append('Elapsed ', elapsed);
    const pause = iconButton('Pause the time', 'pause', () => setPaused(!paused));
    const restart = iconButton('Start the time again', 'restart', () => { spent = 0; started = Date.now(); tick(); });
    clock.append(now, elapsedLine, tipGroup('Time', [pause, restart], true));
    bar.append(name, pos, clock);
    if (alone) pos.hidden = clock.hidden = true;

    const main = make('div', 'pres-pv-main pres-ui'), left = make('div', 'pres-pv-left');
    const stage = make('div', 'pres-pv-stage'), nextFig = make('div', 'pres-pv-nextf');
    const caption = make('p', 'pres-pv-cap'), nextStage = make('div', 'pres-pv-stage pres-pv-next');
    nextFig.append(caption, nextStage);
    left.append(stage, nextFig);
    const notes = make('div', 'pres-pv-notes');
    notes.setAttribute('aria-label', 'Notes');
    main.append(left, notes);
    const foot = make('footer', 'pres-pv-f pres-ui'), state = make('p', 'pres-pv-state');
    state.setAttribute('role', 'status');
    const prevButton = keyed(pill('Previous', { icon: 'left', click: () => go(-1) }), '←');
    const nextButton = keyed(pill('Next', { after: 'right', primary: true, click: () => go(1) }), '→');
    const endButton = keyed(pill('End the presentation', { click: () => end() }), 'Esc');
    const NOTE_PX = [18, 22, 26, 32, 40];
    let notePx = clamp(prefs.get('notes', 1), 0, NOTE_PX.length - 1);
    const smaller = iconButton('Smaller notes', 'smaller', () => sizeNotes(-1)), larger = iconButton('Larger notes', 'larger', () => sizeNotes(1));
    function sizeNotes(by) {
      notePx = clamp(notePx + by, 0, NOTE_PX.length - 1);
      notes.style.fontSize = NOTE_PX[notePx] + 'px';
      smaller.disabled = notePx === 0;
      larger.disabled = notePx === NOTE_PX.length - 1;
      if (by) prefs.set('notes', notePx);
    }
    sizeNotes(0);
    foot.append(prevButton, nextButton, state, tipGroup('Notes size', [smaller, larger]), endButton);
    const lone = make('div', 'pres-pv-alone pres-ui');
    lone.append(make('p', null, 'This window shows the notes while you present: open it from Present by pressing P.'),
      pill('Open the deck', { primary: true, click: () => location.assign(location.href.split('#')[0]) }));   // no hash: a new page, not a jump
    const slides = make('div', 'pres-pv-slides');
    slides.appendChild(make('slot'));
    // A click leaves the focus where it was, so Space and Enter still move the slides.
    if (!alone) [pause, restart, prevButton, nextButton, smaller, larger, endButton].forEach(b => b.addEventListener('pointerdown', e => e.preventDefault()));
    // Alone, the slides still lie in the page, hidden and parked small, so the check can measure them.
    if (alone) shell.append(bar, lone, slides, defs);
    else shell.append(bar, main, foot, slides, defs);
    shadow.append(link, shell);
    document.body.appendChild(host);
    root.classList.add('pres-on', 'pres-presenter');
    if (alone) {
      deck.ids.forEach(f => { const st = F[f].el.style; st.left = st.top = '0'; st.transformOrigin = '0 0'; st.transform = 'scale(' + PARK + ')'; });
      const open = () => { shell.hidden = false; };
      link.addEventListener('load', open);
      link.addEventListener('error', open);
      return;
    }

    // The order and the slide come from Present; until it answers, the slide in the address.
    let list = [], at = null;
    const opener = () => (window.opener && !window.opener.closed ? window.opener : null);
    const tell = (type, more) => { const m = opener(); if (m) m.postMessage({ [MSG]: type, ...more }, '*'); };
    // In step only while the main window answers: it may have reloaded or left the deck. It is given a
    // moment to answer the first time; blankMain is the main window's B, as it last said.
    let heard = Date.now(), blankMain = false, typed = '';
    const linked = () => !!opener() && Date.now() - heard < 2500;
    // A slide placed over its stage: scaled to fit, at the stage's top left, at its own 1920 x 1080 inside.
    function place(id, box) {
      if (!id) return;
      const s = box.getBoundingClientRect(), k = Math.min(s.width / W, s.height / H), style = F[id].el.style;
      style.left = style.top = '0';
      style.transformOrigin = '0 0';
      style.transform = `translate(${s.left}px, ${s.top}px) scale(${k})`;
    }
    function show(id) {
      if (!F[id]) return;
      at = id;
      const i = list.indexOf(id), after = i >= 0 ? list[i + 1] : null;
      // Every other slide is parked small at the corner, hidden: the check still measures it, and it
      // never reaches past the window.
      deck.ids.forEach(f => {
        const el = F[f].el;
        el.classList.toggle('pres-current', f === id);
        el.classList.toggle('pres-next', f === after);
        if (f !== id && f !== after) { el.style.left = el.style.top = '0'; el.style.transformOrigin = '0 0'; el.style.transform = 'scale(' + PARK + ')'; }
      });
      position(pos, 'Slide', i + 1, list.length || '–');
      caption.textContent = after ? 'Next, slide ' + (i + 2) : i >= 0 ? 'Next: the end of the deck' : 'Next';
      notes.innerHTML = F[id].notes || '<p class="pres-pv-none">No notes on this slide.</p>';
      notes.scrollTop = 0;
      place(id, stage);
      place(after, nextStage);
    }
    function goTo(to) {
      if (!to || to === at) return;
      show(to);
      tell('go', { id: to });
    }
    const go = by => goTo(by === -Infinity ? list[0] : by === Infinity ? list[list.length - 1] : list[clamp(list.indexOf(at) + by, 0, list.length - 1)]);
    // Ends Present in the main window and closes this one, which the main window opened.
    function end() {
      if (linked()) tell('end');
      window.close();
    }
    // The slot at the foot: the slide being typed, else what needs the speaker's eye.
    function setTyped(digits) {
      typed = digits;
      say();
    }
    function say() {
      state.textContent = typed ? 'Go to slide ' + typed : !linked() ? 'Not in step with Present: the keys move this window only.'
        : blankMain ? 'The screen is blank. Any key brings the slide back.' : '';
      state.classList.toggle('pres-pv-typed', !!typed);
    }
    // The main window's keys, from here: they move both windows; B blanks the main one; Escape ends.
    // F and P stay there.
    const KEYS = { ArrowRight: 1, ArrowDown: 1, ' ': 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Home: -Infinity, End: Infinity };
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.composedPath()[0], key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      // A focused button presses itself and the key does nothing else, but Enter after typed digits
      // jumps; either way no digits are left behind.
      if (t instanceof Element && t.closest('button') && (key === ' ' || key === 'Enter') && !(typed && key === 'Enter')) { setTyped(''); return; }
      if (blankMain && linked()) tell('blank', { on: false });   // any key brings the slide back, and does only that
      else if (/^\d$/.test(key)) setTyped((typed + key).slice(-3));
      else if (typed && key === 'Backspace') setTyped(typed.slice(0, -1));
      else if (typed && key === 'Enter') { const to = list[clamp(+typed, 1, list.length) - 1]; setTyped(''); goTo(to); }
      else if (typed && key === 'Escape') setTyped('');
      else if (key in KEYS) { setTyped(''); go(KEYS[key]); }
      else if (key === 'b' && linked()) tell('blank', { on: true });
      else if (key === 'Escape') end();
      else return;
      e.preventDefault();
    });
    window.addEventListener('message', e => {
      const d = e.data;
      if (!window.opener || e.source !== window.opener || !d || typeof d !== 'object' || typeof d[MSG] !== 'string') return;
      heard = Date.now();
      if (d[MSG] === 'slide') {
        const was = list.join('\n');
        if (Array.isArray(d.list)) list = d.list.filter(id => F[id]);
        blankMain = d.blank === true;
        if (d.id !== at || list.join('\n') !== was) show(d.id);   // the same slide again keeps the notes where they were scrolled
      }
      tick();
    });

    // The time elapsed: spent before the last start, plus since it; paused, it stands still.
    let started = Date.now(), spent = 0, paused = false, wasLinked = null;
    function setPaused(on) {
      if (on === paused) return;
      if (on) spent += Date.now() - started; else started = Date.now();
      paused = on;
      pause.firstChild.replaceWith(icon(on ? 'play' : 'pause'));
      relabel(pause, on ? 'Go on with the time' : 'Pause the time');
      elapsedLine.classList.toggle('pres-pv-paused', on);
      tick();
    }
    const two = n => String(n).padStart(2, '0');
    function tick() {
      const s = Math.floor((spent + (paused ? 0 : Date.now() - started)) / 1000), h = Math.floor(s / 3600);
      now.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      elapsed.textContent = (h ? h + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(s % 60);
      say();
      // Chromium paints an svg's text at its unscaled size once the opener goes, its box still right:
      // when the link is lost or found, every svg is laid out again.
      if (wasLinked !== null && wasLinked !== linked()) world.querySelectorAll('svg').forEach(svg => {
        const d = svg.style.display;
        svg.style.display = 'none';
        svg.getBoundingClientRect();
        svg.style.display = d;
      });
      wasLinked = linked();
    }
    function begin() {
      if (!shell.hidden) return;
      shell.hidden = false;
      show(F[firstId] ? firstId : deck.ids[0]);
      tick();
      setInterval(() => { tell('hello'); tick(); }, 1000);
      new ResizeObserver(() => show(at)).observe(stage);
      const m = opener();
      if (m) m.postMessage({ [MSG]: 'ready' }, '*');
    }
    window.addEventListener('hashchange', () => { const id = decodeURIComponent(location.hash.replace(/^#presenter:/, '')); if (F[id]) show(id); });
    link.addEventListener('load', begin);
    link.addEventListener('error', begin);
  }


  // ==========================================================================
  // 11. Start
  // ==========================================================================
  function start() {
    takePrints();
    window.presCanvas = { version: VERSION, check, review: reviewText, outline: outlineText };
    checked.run(false);
    let hash = location.hash;
    try { hash = decodeURIComponent(hash); } catch { /* read as written */ }
    const ui = hash.startsWith('#presenter:') ? startPresenter(hash.slice(11)) : startCanvas();
    // The check is printed once the page, its fonts and the canvas are in, and again whenever an image
    // in a slide or a font arrives late and changes it.
    const loaded = new Promise(done => (document.readyState === 'complete' ? done() : window.addEventListener('load', done, { once: true })));
    const drawn = ui && new Promise(done => ui.on('ready', done));
    let settled = false;
    Promise.all([loaded, document.fonts && document.fonts.ready, drawn]).then(() => { settled = true; checked.run(true); });
    const late = e => { if (settled && e.target instanceof Element && e.target.closest(sel('slide'))) checked.run(true); };
    document.addEventListener('load', late, true);
    document.addEventListener('error', late, true);
    if (document.fonts) document.fonts.addEventListener('loadingdone', () => { if (settled) checked.run(true); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
