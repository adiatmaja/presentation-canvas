/* presentation-canvas 0.1.0 | MIT | the rules are in README.md beside this file */
(() => {
  'use strict';

  // ==========================================================================
  // 1. Contract
  // ==========================================================================
  const VERSION = '0.1.0';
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
    return {
      get: id => { const entry = { comment: '', approved: false, ...memory[id] }; entry.pins = keptPins(entry.pins); return entry; },
      set(id, patch) { write(id, patch); save(); },
      update(patches) { Object.keys(patches).forEach(id => write(id, patches[id])); save(); },
      why,
      old: id => !!why(id),
      all: () => table(JSON.parse(JSON.stringify(memory))),
      clear() { memory = table({}); save(); },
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

  function startCanvas() {
    const deck = readDeck();
    const F = deck.slides, ids = deck.ids;
    if (!ids.length) return null;
    const root = document.documentElement;

    // ---------- Shell: the slides stay in the page, everything the kit draws is in the shadow root ----------
    const host = make('div', 'pres-host'), world = make('div', 'pres-world');
    document.querySelectorAll(sel('section')).forEach(s => { if (!s.parentElement.closest(sel('section'))) world.appendChild(s); });
    // A slide the reader left out (no id, or an id already taken) has no place on the canvas.
    world.querySelectorAll(sel('slide')).forEach(el => { if (!F[el.id] || F[el.id].el !== el) el.classList.add('pres-skipped'); });
    host.appendChild(world);
    const shadow = host.attachShadow({ mode: 'open' });
    const link = make('link');
    link.rel = 'stylesheet';
    link.href = STYLESHEET;
    shell = make('div', 'pres-shell');
    shell.hidden = true;   // until the stylesheet has loaded
    const top = make('div', 'pres-top'), left = make('div', 'pres-left'), right = make('div', 'pres-right');
    const viewport = make('div', 'pres-viewport'), under = make('div', 'pres-under'), over = make('div', 'pres-over');
    const marks = make('div', 'pres-marks');
    over.appendChild(marks);
    viewport.append(under, make('slot'), over);
    shell.append(top, left, viewport, right);
    shadow.append(link, shell);
    document.body.appendChild(host);
    root.classList.add('pres-on');

    const listeners = {};
    const emit = (type, value) => (listeners[type] || []).forEach(fn => fn(value));
    let mode = 'canvas', selected = null, current = null, hovered = null, ready = false;
    let picking = null, draft = null, litPin = null;   // a pick under way; the inspector's pins of one slide; the pin pointed at there
    let cam = { x: 0, y: 0, k: 1 }, shownZoom = 0;

    // ---------- Theme, text size, Markers, panel widths ----------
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
      [0, 1, 2].forEach(i => shell.classList.toggle('pres-text-' + i, i === textSize));
      if (save) prefs.set('text', textSize);
    }
    setTextSize(prefs.get('text', 0), false);

    const shows = { markers: prefs.get('markers', true) !== false };
    function setShown(name, on, save) {
      shows[name] = !!on;
      shell.classList.toggle('pres-no-' + name, !shows[name]);
      if (save) prefs.set(name, shows[name]);
    }
    setShown('markers', shows.markers, false);

    // Both panels can be resized: drag the edge, or focus it and use the arrow keys; a double click resets.
    const WIDTH = { left: 248, right: 312 };
    [['left', left, 1], ['right', right, -1]].forEach(([side, panel, sign]) => {
      const handle = make('div', 'pres-handle pres-handle-' + side);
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
        handle.classList.add('pres-active');
        e.preventDefault();
      });
      handle.addEventListener('pointermove', e => { if (drag) set(drag.w + sign * (e.clientX - drag.x), false); });
      const end = () => { if (drag) set(panel.offsetWidth, true); drag = null; handle.classList.remove('pres-active'); };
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

    // ---------- What the kit draws for each slide, built once ----------
    const parts = Object.create(null);   // slide id -> { box, name, number, moved }
    const idOf = new WeakMap();
    ids.forEach(id => {
      const f = F[id];
      const box = make('div', 'pres-box'), name = make('div', 'pres-name'), number = make('span', 'pres-name-number'), moved = movedMark();
      name.title = f.title || id;
      name.append(statusMark(f.status), number, make('span', 'pres-name-text', f.title || id));
      if (attr(f.el, 'question')) name.appendChild(make('span', 'pres-ask', '?'));
      name.appendChild(moved);
      idOf.set(name, id);
      parts[id] = { box, name, number, moved, mine: false };
      over.append(box, name);
    });
    function syncApproved() {
      ids.forEach(id => {
        const o = parts[id], mine = approvedHere(F[id], id);
        if (o.mine !== mine) { o.mine = mine; o.name.firstChild.replaceWith(statusMark(F[id].status, mine)); }
      });
    }
    syncApproved();
    reviewStore.onChange(syncApproved);

    // ---------- Sections and where each slide stands ----------
    // A section is a block of rows, six slides to a row, in the order shown: with Markers on it is the
    // review's, and a slide the review removed leaves the board. Sizes are the slide's own pixels.
    const W = 1920, H = 1080, GAP = 160, ROW_GAP = 360, SECTION_GAP = 400, PAD = 280, PER_ROW = 6;
    const pos = Object.create(null);
    let view = deckView(deck, false), sheets = [], viewSig = '';
    const onBoard = id => !view.removed.has(id);
    const slideBox = id => ({ x: pos[id].x, y: pos[id].y, w: W, h: H });
    function allBox() {
      if (!sheets.length) return { x: 0, y: 0, w: W, h: H };
      const x = Math.min(...sheets.map(q => q.x)), y = Math.min(...sheets.map(q => q.y)) - 60;
      return { x, y, w: Math.max(...sheets.map(q => q.x + q.w)) - x, h: Math.max(...sheets.map(q => q.y + q.h)) - y };
    }
    // Read: one column, each slide at most its own size; its gaps are screen pixels, divided by the scale.
    const READ = { margin: 32, gap: 40, head: 56, section: 48 };
    const readScale = () => clamp((viewport.clientWidth - 2 * READ.margin) / W, 0.05, 1);
    let readK = 0;
    // Lays the board out again when the order shown has changed; true when it did.
    function layout() {
      view = deckView(deck, shows.markers);
      readK = mode === 'read' ? readScale() : 0;
      const sig = JSON.stringify([view.sections.map(s => s.ids), [...view.removed], [...view.moved.keys()], readK]);
      if (sig === viewSig) return false;
      viewSig = sig;
      sheets = [];
      let y = 0;
      view.sections.forEach(s => {
        const list = s.ids.filter(onBoard);
        if (!list.length) return;
        if (readK) {
          y += READ.head / readK;
          sheets.push({ name: s.name, x: 0, y, w: W, h: 0 });
          list.forEach(id => { pos[id] = { x: 0, y }; y += H + READ.gap / readK; });
          y += READ.section / readK;
          return;
        }
        list.forEach((id, i) => { pos[id] = { x: (i % PER_ROW) * (W + GAP), y: y + Math.floor(i / PER_ROW) * (H + ROW_GAP) }; });
        const cols = Math.min(PER_ROW, list.length), rows = Math.ceil(list.length / PER_ROW);
        const sheet = { name: s.name, x: -PAD, y: y - PAD, w: cols * W + (cols - 1) * GAP + 2 * PAD, h: rows * H + (rows - 1) * ROW_GAP + 2 * PAD };
        sheets.push(sheet);
        y = sheet.y + sheet.h + SECTION_GAP + PAD;
      });
      ids.forEach(id => {
        const gone = !onBoard(id), o = parts[id];
        if (!pos[id]) pos[id] = { x: 0, y: 0 };   // removed from the first view: out of sight, still measured by the check
        F[id].el.style.left = pos[id].x + 'px';
        F[id].el.style.top = pos[id].y + 'px';
        F[id].el.classList.toggle('pres-gone', gone);
        o.box.hidden = o.name.hidden = gone;
        o.box.style.cssText = `left:${pos[id].x}px;top:${pos[id].y}px;width:${W}px;height:${H}px`;
        o.name.style.cssText = `left:${pos[id].x}px;top:${pos[id].y}px;max-width:${W}px`;
        o.number.textContent = view.numbers.get(id) || '';
        o.moved.toggleAttribute('hidden', !view.moved.has(id));
      });
      shell.querySelectorAll('.pres-section, .pres-section-name').forEach(el => el.remove());
      sheets.forEach(b => {
        const el = make('div', 'pres-section'), name = make('div', 'pres-section-name', b.name);
        el.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
        name.style.cssText = `left:${b.x}px;top:${b.y}px`;
        over.appendChild(name);
        under.appendChild(el);
      });
      emit('view', view);
      return true;
    }
    // After a review or the Markers switch changed the order: a selected slide that moved is followed.
    function relayout() {
      if (!ready) return;
      const was = selected && { ...pos[selected] };
      const place = mode === 'read' && viewport.scrollTop / (viewport.scrollHeight || 1);
      if (!layout()) return;
      if (mode === 'present') { if (onBoard(current)) fitPresent(); else if (view.shown[0]) showSlide(view.shown[0]); return; }
      if (mode === 'read') { fitRead(); viewport.scrollTop = place * viewport.scrollHeight; return; }   // the same place in the text
      if (was && onBoard(selected) && (was.x !== pos[selected].x || was.y !== pos[selected].y)) fitBox(slideBox(selected), 80, true);
      else if (was && !onBoard(selected)) fitBox(allBox(), 60, true);   // the selected slide left the board: show the deck without it
    }

    // An element's box in world units. Measured against its own slide's box on screen, so a camera
    // that is still moving cannot skew it. Null when the element is not rendered.
    function rectIn(id, el) {
      if (!el.getClientRects().length) return null;
      const fr = F[id].el.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (!fr.width) return null;
      const k = fr.width / W;
      return { x: pos[id].x + (r.left - fr.left) / k, y: pos[id].y + (r.top - fr.top) / k, w: r.width / k, h: r.height / k };
    }
    // The part of the board an element of a slide can be seen through: its slide.
    const windowOf = id => slideBox(id);
    const inView = (r, w) => r.x + r.w / 2 >= w.x - 1 && r.x + r.w / 2 <= w.x + w.w + 1 && r.y + r.h / 2 >= w.y - 1 && r.y + r.h / 2 <= w.y + w.h + 1;

    // ---------- Marks on the slides: questions and pins ----------
    function mark(className, r, text) {
      const el = make('div', className, text);
      el.style.cssText = `left:${r.x}px;top:${r.y}px` + (r.w == null ? '' : `;width:${r.w}px;height:${r.h}px`);
      marks.appendChild(el);
      return el;
    }
    // A mark stands outside its element, never over its text, on the first side with room inside the
    // slide. ROOM is the mark's size in slide pixels at a fitted slide's zoom, so the side never changes with the zoom.
    const ROOM = 72;
    function drawMarks(id) {
      const s = slideBox(id), fits = (x, y) => x >= s.x && y >= s.y && x + ROOM <= s.x + s.w && y + ROOM <= s.y + s.h;
      F[id].questions.forEach(q => {
        if (q.el === F[id].el) return;   // a question on the slide itself sits beside its name
        const r = rectIn(id, q.el);
        if (!r || !inView(r, windowOf(id))) return;
        const mid = r.y + r.h / 2 - ROOM / 2;
        const side = fits(r.x + r.w, mid) ? 'right' : fits(r.x - ROOM, mid) ? 'left' : fits(r.x + r.w - ROOM, r.y - ROOM) ? 'top' : 'bottom';
        mark('pres-ask pres-at-' + side, { x: side === 'left' ? r.x : r.x + r.w, y: side === 'top' ? r.y : side === 'bottom' ? r.y + r.h : r.y + r.h / 2 }, '?');
      });
      // A comment on one element: a numbered pin outside one of its corners, while the element is
      // shown and is still the one the pin names.
      (draft && draft.id === id ? draft.pins : reviewStore.get(id).pins).forEach((p, i) => {
        const el = pinTarget(p, F[id].el), r = el && rectIn(id, el);
        if (!r || !inView(r, windowOf(id, el))) return;
        const isLit = !!litPin && litPin.id === id && litPin.index === i;
        if (isLit) mark('pres-spot pres-lit', r);
        const corner = [['nw', r.x - ROOM, r.y - ROOM], ['ne', r.x + r.w, r.y - ROOM], ['sw', r.x - ROOM, r.y + r.h], ['se', r.x + r.w, r.y + r.h]]
          .find(([, x, y]) => fits(x, y));
        const at = corner ? corner[0] : 'nw';
        mark('pres-pin pres-at-' + at + (isLit ? ' pres-lit' : ''), { x: at[1] === 'w' ? r.x : r.x + r.w, y: at[0] === 'n' ? r.y : r.y + r.h }, i + 1);
      });
    }
    // ---------- New texts, removals and moves, shown in place ----------
    // With Markers on the slides show the review's new texts, removals and moves; the own nodes are
    // kept and put back, so the markup returns exactly as the file has it. The file is never changed.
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
    // Only what differs is touched, so a draw leaves the slides' nodes, focus and scrolling alone.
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
      putScrolls(scrolls);
    }
    function draw() {
      queued = false;
      if (!ready || printing) return;
      showPreviews();   // first: a preview reflows its slide, and what follows is measured after it
      if (picking) showTarget(picking.el);
      marks.textContent = '';
      if (mode === 'canvas') ids.filter(onBoard).forEach(drawMarks);
    }
    let queued = false;
    const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

    // ---------- Camera ----------
    function apply(smooth) {
      const t = `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`;
      [world, under, over].forEach(el => { el.classList.toggle('pres-smooth', !!smooth); el.style.transform = t; });
      // The kit's own layers only: a property set above the slot would restyle every slide on each zoom.
      under.style.setProperty('--pres-k', cam.k);
      // Zoomed far out, the titles above the slides can no longer be read and step back; the numbers
      // and status marks stay and shrink with the board, or a row's numbers would cover the row above.
      over.style.setProperty('--pres-k', Math.max(cam.k, 0.1));
      over.classList.toggle('pres-tiny', cam.k < 0.08);
      if (cam.k !== shownZoom) { shownZoom = cam.k; emit('zoom', cam.k); }
    }
    // The part of the viewport the docked bar and panels leave uncovered; the stylesheet keeps it
    // at least 200 px wide, so it is never empty.
    function clearArea() {
      const v = viewport.getBoundingClientRect();
      const edge = (el, side) => (el.getClientRects().length ? el.getBoundingClientRect()[side] : null);
      const x = (edge(left, 'right') ?? v.left) - v.left, y = (edge(top, 'bottom') ?? v.top) - v.top;
      return { x, y, w: (edge(right, 'left') ?? v.right) - v.left - x, h: v.height - y };
    }
    // most: the largest scale; the canvas shows a slide at its own size at most, Present fills the window.
    function fitBox(b, margin, smooth, most = 1) {
      const a = clearArea(), w = a.w, h = a.h;
      if (!ready || w <= 0 || h <= 0) return;
      const k = clamp(Math.min(most, (w - 2 * margin) / b.w, (h - 2 * margin) / b.h), 0.03, most === 1 ? 4 : Infinity);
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
    // The whole deck when its titles can be read there; else the first section, whole: a slide
    // hidden behind a panel reads as a missing slide, a title that stepped back does not.
    function firstView() {
      fitBox(allBox(), 60, false);
      if (cam.k >= 0.08 || !sheets.length) return;
      const b = sheets[0];
      fitBox({ ...b, y: b.y - 60, h: b.h + 60 }, 40, false);
      // From the top, so the next sections follow on below instead of an empty band above.
      cam.y = clearArea().y + 72 - b.y * cam.k;
      apply();
    }

    // ---------- Selection, canvas and present ----------
    function writeHash() {
      const hash = mode === 'present' ? '#present:' + current : mode === 'read' ? '#read' + (readAt ? ':' + readAt : '') : selected ? '#' + selected : '';
      try { history.replaceState(null, '', location.pathname + location.search + hash); } catch { /* the address stays as it was */ }
    }
    function setHover(id) {
      if (hovered === id) return;
      [hovered, id].forEach((h, i) => { if (h && parts[h]) { parts[h].box.classList.toggle('pres-hover', !!i); parts[h].name.classList.toggle('pres-hover', !!i); } });
      hovered = id;
    }
    function select(id) {
      id = id && F[id] ? id : null;
      if (selected === id) return;
      if (picking) unpick();
      selected = id;
      ids.forEach(f => { parts[f].box.classList.toggle('pres-selected', f === id); parts[f].name.classList.toggle('pres-selected', f === id); });
      writeHash();
      redraw();
      emit('select', id);
    }
    function focus(id, smooth = true) {
      if (!F[id]) return;
      if (mode === 'present') { if (onBoard(id)) showSlide(id); return; }
      if (mode === 'read') { readTo(id); return; }
      if (openPopover) openPopover.close();
      select(id);
      if (onBoard(id)) fitBox(slideBox(id), 80, smooth);
    }
    // Present: one slide at a time, scaled to the window, on a dark ground.
    function fitPresent() { if (current) fitBox(slideBox(current), 0, false, Infinity); }
    // fromPresenter: the move came from the presenter window, which already shows it.
    function showSlide(id, fromPresenter) {
      current = id;
      ids.forEach(f => F[f].el.classList.toggle('pres-current', f === id));
      select(id);
      writeHash();
      fitPresent();
      if (!fromPresenter) tellPresenter();
      emit('slide', id);
    }
    function present(id) {
      if (!ready) return;
      if (mode === 'read') stop();
      if (!F[id] || !onBoard(id)) id = view.shown[0];
      if (!id) return;
      if (openPopover) openPopover.close();
      unpick();
      setHover(null);
      if (shadow.activeElement) shadow.activeElement.blur();   // a key press must not press a control that is hidden now
      mode = 'present';
      root.classList.add('pres-presenting');
      shell.classList.add('pres-presenting');
      showSlide(id);
      redraw();
      emit('mode', mode);
    }
    function step(by) {
      const list = view.shown, i = list.indexOf(current);
      const next = by === -Infinity ? list[0] : by === Infinity ? list[list.length - 1] : list[clamp(i + by, 0, list.length - 1)];
      if (next && next !== current) showSlide(next);
    }
    function stop() {
      if (mode === 'canvas') return;
      if (openPopover) openPopover.close();
      setTyped('');
      setBlank(false);
      if (document.fullscreenElement === host) fullScreen();
      const wasRead = mode === 'read';
      mode = 'canvas';
      current = readAt = null;
      root.classList.remove('pres-presenting');
      shell.classList.remove('pres-presenting', 'pres-read');
      ids.forEach(f => F[f].el.classList.remove('pres-current'));
      if (wasRead) { viewport.scrollTop = 0; layout(); }
      writeHash();
      if (selected && onBoard(selected)) fitBox(slideBox(selected), 80, false); else firstView();
      redraw();
      emit('mode', mode);
    }
    // The modes by name, for the top bar's switch: each starts on the selected slide.
    const MODES = { canvas: () => stop(), present: () => present(selected), read: () => read(selected) };

    // ---------- Read: every slide down one page, with none of the review's tools ----------
    let readAt = null;   // the slide a link or the switch opened Read at, kept in the address
    function fitRead() {
      cam = { k: readK, x: Math.max(0, (viewport.clientWidth - W * readK) / 2), y: READ.margin };
      apply(false);
    }
    function readTo(id) {
      if (!F[id] || !onBoard(id)) return;
      readAt = id;
      viewport.scrollTop = cam.y + pos[id].y * cam.k - READ.head;
      writeHash();
    }
    function read(id) {
      if (!ready) return;
      if (mode === 'present') stop();
      if (openPopover) openPopover.close();
      unpick();
      setHover(null);
      mode = 'read';
      shell.classList.add('pres-read');
      layout();
      fitRead();
      viewport.scrollTop = 0;
      readAt = null;
      if (id) readTo(id); else writeHash();
      redraw();
      emit('mode', mode);
    }

    // ---------- Present: a slide number typed, the screen blanked, full screen ----------
    let typed = '', blanked = false;
    const blank = make('div', 'pres-blank'), readout = make('div', 'pres-typed'), notice = make('div', 'pres-notice');
    const noticeWords = make('span'), noticeClose = make('button', 'pres-button pres-plain pres-top-step');
    blank.hidden = readout.hidden = notice.hidden = true;
    readout.setAttribute('role', 'status');
    noticeWords.setAttribute('role', 'status');
    noticeClose.type = 'button';
    noticeClose.setAttribute('aria-label', 'Dismiss');
    noticeClose.title = 'Dismiss';
    noticeClose.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';
    noticeClose.addEventListener('pointerdown', e => e.preventDefault());   // the focus stays where it was, so the keys still move the slide
    noticeClose.addEventListener('click', () => { clearTimeout(noticeTimer); notice.hidden = true; });
    notice.append(noticeWords, noticeClose);
    blank.addEventListener('pointerdown', () => setBlank(false));
    viewport.appendChild(blank);
    shell.append(readout, notice);
    function setTyped(digits) {
      typed = digits;
      readout.hidden = !typed;
      readout.textContent = 'Go to slide ' + typed;
    }
    function setBlank(on) { blanked = on; blank.hidden = !on; tellPresenter(); }
    function jumpTyped() {
      const list = view.shown, id = list[clamp(+typed, 1, list.length) - 1];
      setTyped('');
      if (id) showSlide(id);
    }
    let noticeTimer = 0;
    // The top bar moves the notice into Present's strip and keeps the strip shown while it is.
    function say(words) {
      noticeWords.textContent = words;
      notice.hidden = false;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { notice.hidden = true; }, 6000);
      emit('notice', words);
    }
    // The host holds the strip, the readout and the notice, so they come into full screen with the slide.
    function fullScreen() {
      // A browser refuses it without a key or click to answer, or has none (headless): the slide stays as it is.
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (host.requestFullscreen) host.requestFullscreen().catch(() => {});
    }
    document.addEventListener('fullscreenchange', () => emit('fullscreen', document.fullscreenElement === host));

    // ---------- The presenter window, kept in step both ways through postMessage ----------
    // A page opened from a file has the origin "null", so messages go to '*' and are taken only from a window this one opened.
    let presenterWin = null;
    function tellPresenter() {
      if (presenterWin && !presenterWin.closed) presenterWin.postMessage({ [MSG]: 'slide', id: current, list: view.shown, blank: blanked }, '*');
    }
    function openPresenter() {
      if (presenterWin && !presenterWin.closed) { presenterWin.focus(); tellPresenter(); return; }
      presenterWin = window.open(location.href.split('#')[0] + '#presenter:' + encodeURIComponent(current || ''), 'pres-presenter', 'popup,width=1100,height=700');
      if (!presenterWin) say('The browser blocked the presenter window. Allow pop-ups for this page, then press P again.');
    }
    window.addEventListener('message', e => {
      const d = e.data;
      if (!e.source || e.source === window || !d || typeof d !== 'object' || typeof d[MSG] !== 'string') return;
      // A presenter window opened before this page reloaded still writes to it: take it back.
      if (e.source !== presenterWin) { try { if (e.source.opener !== window) return; } catch { return; } presenterWin = e.source; tellPresenter(); }
      if (d[MSG] === 'ready') tellPresenter();
      else if (d[MSG] === 'hello') presenterWin.postMessage({ [MSG]: 'here' }, '*');
      else if (d[MSG] === 'blank' && mode === 'present') setBlank(!!d.on);
      else if (d[MSG] === 'go' && F[d.id] && onBoard(d.id)) {
        if (mode !== 'present') present(d.id); else if (d.id !== current) showSlide(d.id, true);
      }
    });

    // ---------- Clicks on the slides: on the canvas a click selects, and never leaves the deck ----------
    viewport.addEventListener('click', e => {
      if (!(e.target instanceof Element) || mode !== 'canvas') return;
      const slideEl = e.target.closest(sel('slide'));
      if (!slideEl || !F[slideEl.id] || F[slideEl.id].el !== slideEl) return;
      select(slideEl.id);
      if (e.target.closest('a[href], button, summary, label')) e.preventDefault();
    });

    // ---------- Pointer, wheel and keyboard ----------
    let drag = null, space = false;
    const slideAt = t => {
      if (!(t instanceof Element)) return null;
      const el = t.closest(sel('slide'));
      if (el) return F[el.id] && F[el.id].el === el ? el.id : null;
      const part = t.closest('.pres-name');
      return part ? idOf.get(part) : null;
    };
    viewport.addEventListener('pointerdown', e => {
      if (mode !== 'canvas') return;
      const t = e.target, onSlide = t.closest(sel('slide'));
      // While picking, a press lands on the catcher: it picks when it does not move, and pans when it does.
      const press = !!picking && e.button === 0 && !space;
      if (!(press || e.button === 1 || space || (e.button === 0 && !onSlide))) return;
      drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, press, pick: !press && e.button === 0 && !space ? slideAt(t) : undefined };
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add('pres-dragging');
      e.preventDefault();
    });
    viewport.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 4) return;
      drag.moved = true;
      cam.x = drag.cx + e.clientX - drag.x;
      cam.y = drag.cy + e.clientY - drag.y;
      apply();
    });
    const release = e => {
      // A press that did not move is a click: on a title it selects that slide, on the ground it deselects.
      if (drag && !drag.moved && drag.pick !== undefined) select(drag.pick);
      if (drag && !drag.moved && drag.press && picking) pickAt(e.clientX, e.clientY);
      if (drag && drag.moved) {   // the click that ends a drag must not press what is under the pointer
        const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); };
        window.addEventListener('click', swallow, true);
        setTimeout(() => window.removeEventListener('click', swallow, true));
      }
      drag = null;
      viewport.classList.remove('pres-dragging');
    };
    viewport.addEventListener('pointerup', release);
    viewport.addEventListener('pointercancel', () => { drag = null; viewport.classList.remove('pres-dragging'); });
    // The press captured the pointer, so the event's target is the viewport: ask what lies under the pointer.
    viewport.addEventListener('dblclick', e => {
      const under = viewport.getRootNode().elementFromPoint(e.clientX, e.clientY);
      const name = under && under.closest('.pres-name');
      if (name) focus(idOf.get(name));
    });
    viewport.addEventListener('pointerover', e => setHover(mode === 'canvas' ? slideAt(e.target) : null));
    viewport.addEventListener('pointerleave', () => setHover(null));
    viewport.addEventListener('wheel', e => {
      if (mode === 'read') return;   // Read scrolls as a page does
      e.preventDefault();
      if (mode !== 'canvas') return;   // Present keeps its slide fitted
      if (e.ctrlKey || e.metaKey) {
        const r = viewport.getBoundingClientRect();
        return zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)), e.clientX - r.left, e.clientY - r.top);
      }
      const f = e.deltaMode ? 30 : 1;
      cam.x -= (e.shiftKey ? e.deltaY : e.deltaX) * f;
      if (!e.shiftKey) cam.y -= e.deltaY * f;
      apply();
    }, { passive: false });
    const PRESENT_KEYS = { ArrowRight: 1, ArrowDown: 1, ' ': 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Home: -Infinity, End: Infinity };
    window.addEventListener('keydown', e => {
      // The element really typed into, also inside the shadow root: a text box must not pan or zoom.
      const t = e.composedPath()[0];
      if (t instanceof Element && (t.matches('input, textarea, select') || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (mode === 'present') {
        // A control of the strip reached with Tab presses itself; the key must not also move the slide.
        if (t instanceof Element && t.closest('.pres-strip') && (e.key === 'Enter' || e.key === ' ')) return;
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (blanked) setBlank(false);   // any key brings the slide back, and does only that
        else if (/^\d$/.test(key)) setTyped((typed + key).slice(-3));
        else if (typed && key === 'Backspace') setTyped(typed.slice(0, -1));
        else if (typed && key === 'Enter') jumpTyped();
        else if (typed && key === 'Escape') setTyped('');
        else if (key in PRESENT_KEYS) { setTyped(''); step(PRESENT_KEYS[key]); }
        else if (key === 'Escape') stop();
        else if (key === 'b') setBlank(true);
        else if (key === 'f') fullScreen();
        else if (key === 'p') openPresenter();
        else return;
        e.preventDefault();
        return;
      }
      if (mode === 'read') {
        const page = viewport.clientHeight - 80;
        const by = { ArrowDown: 60, ArrowUp: -60, PageDown: page, ' ': e.shiftKey ? -page : page, PageUp: -page, Home: -Infinity, End: Infinity }[e.key];
        if (e.key === 'Escape') stop();
        else if (by === Infinity || by === -Infinity) viewport.scrollTop = by > 0 ? viewport.scrollHeight : 0;
        else if (by) viewport.scrollBy({ top: by });
        else return;
        e.preventDefault();
        return;
      }
      if (e.code === 'Space') { space = true; viewport.classList.add('pres-grab'); if (t === document.body) e.preventDefault(); }
      else if (e.key === 'Escape') select(null);
      else if (e.shiftKey && e.code === 'Digit1') fitBox(allBox(), 60, true);
      else if (e.shiftKey && e.code === 'Digit2') { if (selected && onBoard(selected)) fitBox(slideBox(selected), 80, true); }
      else if (e.key === '+' || e.key === '=') zoomAt(1.25);
      else if (e.key === '-') zoomAt(0.8);
    });
    window.addEventListener('keyup', e => { if (e.code === 'Space') { space = false; viewport.classList.remove('pres-grab'); } });
    window.addEventListener('blur', () => { space = false; viewport.classList.remove('pres-grab'); });

    // ---------- Picking one element of a slide, for a comment on it ----------
    // A clear layer takes every press, so a pick fires nothing on a slide, not even a disabled control
    // (browsers differ in what one lets through); the element under the pointer comes from elementsFromPoint.
    const catcher = make('div', 'pres-catch'), said = make('div', 'pres-said');
    const target = make('div', 'pres-target'), targetName = make('span', 'pres-target-name');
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
    // The inside of an svg counts as the svg: the outermost one inside the slide stands for it.
    const outermost = (el, slideEl) => {
      for (let s = el.closest('svg'); s && slideEl.contains(s); s = s.parentElement && s.parentElement.closest('svg')) el = s;
      return el;
    };
    // The innermost element of the slide under a point; null on the slide's own ground, undefined off the slide.
    function elementAt(x, y) {
      const slideEl = F[picking.id].el;
      for (const el of document.elementsFromPoint(x, y)) {
        if (el === slideEl) return null;
        if (slideEl.contains(el)) return outermost(el, slideEl);
      }
      return undefined;
    }
    // What the arrow keys step through: every element of the slide that is shown now, in document order.
    function pickable(id) {
      const slideEl = F[id].el;
      return [...slideEl.querySelectorAll('*')].filter(el => {
        if (outermost(el, slideEl) !== el) return false;
        const r = rectIn(id, el);
        return !!r && r.w > 0 && r.h > 0 && getComputedStyle(el).visibility === 'visible' && inView(r, windowOf(id));
      });
    }
    // The outline covers only what the slide shows of the element; it keeps the element while a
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
      if (!ready || !F[id] || id !== selected || !onBoard(id)) return;
      if (openPopover) openPopover.close();
      picking = { id, opener, done, ended, el: null };
      catcher.hidden = false;
      catcher.setAttribute('aria-label', 'Choose an element of ' + F[id].name + '. The arrow keys step through them, Enter picks, Escape stops.');
      shell.classList.add('pres-picking');
      catcher.focus({ preventScroll: true });
      if (pointer) showTarget(elementAt(pointer.x, pointer.y));
      emit('pick', id);
    }
    // left: the viewer chose to stop (Escape, or a press off the slide), so ended() moves the focus.
    function unpick(left) {
      if (!picking) return;
      const p = picking;
      picking = null;
      catcher.hidden = target.hidden = true;
      targetName.textContent = said.textContent = '';
      shell.classList.remove('pres-picking');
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
    // Taken before the canvas's own keys: Escape here leaves the pick, not the selection.
    window.addEventListener('keydown', e => {
      if (!picking) return;
      const t = e.composedPath()[0];
      if (t instanceof Element && (t.matches('input, textarea, select') || t.isContentEditable)) return;
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (step) {
        const list = pickable(picking.id), i = list.indexOf(picking.el);
        const next = list[i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length];
        if (next) showTarget(next);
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
    reviewStore.onChange(relayout);
    window.addEventListener('load', redraw);   // a picture that arrives late moves what is drawn over it
    const resized = new ResizeObserver(() => { if (ready && mode === 'present') fitPresent(); else if (ready && mode === 'read') relayout(); });
    [viewport, top, left, right].forEach(el => resized.observe(el));

    // ---------- Print: the file as written ----------
    // The stylesheet lays every slide out at full size in the file's order, whatever the review shows;
    // the review's new texts and removed or moved elements are put back here for the print.
    let printing = false;
    F[ids[0]].el.classList.add('pres-first');   // every other slide starts a page: no empty page after the last
    window.addEventListener('beforeprint', () => { printing = true; previews.forEach((own, el) => el.replaceChildren(...own)); });
    window.addEventListener('afterprint', () => { printing = false; draw(); });

    // ---------- Links: #slide-id selects a slide, #present:slide-id presents it ----------
    function openLink() {
      let hash = location.hash.slice(1);
      try { hash = decodeURIComponent(hash); } catch { /* read as written */ }
      if (hash.startsWith('present:') && F[hash.slice(8)]) { present(hash.slice(8)); return true; }
      if (hash === 'read' || (hash.startsWith('read:') && F[hash.slice(5)])) { read(hash.slice(5)); return true; }
      if (!F[hash]) return false;
      if (mode !== 'canvas') stop();
      focus(hash, false);
      return true;
    }
    window.addEventListener('hashchange', openLink);

    // The first layout needs the kit's stylesheet inside the shadow root: until it has loaded the
    // regions are hidden and nothing is measured. A stylesheet that fails to load still shows the deck.
    function begin() {
      if (ready) return;
      shell.hidden = false;
      ready = true;
      layout();
      if (!openLink()) firstView();
      draw();
      emit('theme', theme);
      emit('ready');
    }
    link.addEventListener('load', begin);
    link.addEventListener('error', begin);

    return {
      root: shadow, top, left, right, deck,
      mode: () => mode,
      setMode(name) { if (MODES[name]) MODES[name](); },
      current: () => current,
      step: by => { if (mode === 'present') step(by); },
      fullScreen,
      presenter: () => openPresenter(),
      selected: () => selected,
      view: () => view,
      select,
      focus: id => focus(id),
      zoom: () => cam.k,
      zoomBy: f => zoomAt(f),
      fit() { if (mode === 'present') fitPresent(); else fitBox(allBox(), 60, true); },
      markers(on) {
        if (on !== undefined) { setShown('markers', on, true); relayout(); redraw(); emit('markers', shows.markers); }
        return shows.markers;
      },
      theme(name) { if (name !== undefined) setTheme(name, true); return theme; },
      textSize(n) { if (n !== undefined) setTextSize(n, true); return textSize; },
      pick, unpick: () => unpick(),
      picking: () => (picking ? picking.id : null),
      // The pins the inspector holds for a slide, the ones just picked included; null gives the stored ones back.
      showPins(id, pins) { draft = id == null ? null : { id, pins }; redraw(); },
      highlightPin(id, index) { litPin = id == null ? null : { id, index }; redraw(); },
      on(type, fn) { (listeners[type] ||= []).push(fn); },
    };
  }



  // ==========================================================================
  // 5. Top bar
  // ==========================================================================
  // Everything the bar shows is read back from ui and the review store, never kept here: Escape, a
  // link or a panel can change the mode, the zoom or the review behind the bar.
  function renderTopBar(ui) {
    const deck = ui.deck;
    const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
    const button = (text, className) => {
      const b = make('button', 'pres-button' + (className ? ' ' + className : ''), text);
      b.type = 'button';
      return b;
    };
    const part = (...children) => { const el = make('div', 'pres-top-part'); el.append(...children); return el; };
    const set = (label, ...buttons) => {
      const el = make('div', 'pres-top-set');
      el.setAttribute('role', 'group');
      el.setAttribute('aria-label', label);
      el.style.setProperty('--pres-n', buttons.length);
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
    const tip = make('div', 'pres-tip'), hints = new WeakMap();
    let tipFor = null;
    tip.hidden = true;
    tip.setAttribute('aria-hidden', 'true');
    ui.top.parentNode.appendChild(tip);
    // Centred under its control, or over it at the foot of the window; placed again when its words change.
    const placeTip = el => {
      const a = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = clamp(a.left + a.width / 2 - w / 2, 8, Math.max(8, window.innerWidth - w - 8)) + 'px';
      tip.style.top = (a.bottom + 8 + h > window.innerHeight - 8 ? a.top - 8 - h : a.bottom + 8) + 'px';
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

    // ---------- The deck's name and the mode ----------
    const title = make('h1', 'pres-top-title', deck.title || 'Untitled deck');
    title.title = title.textContent;
    // The modes in the switch's order: a name the canvas knows, its words, its hint, its sign.
    const MODES = [
      ['canvas', 'Canvas', 'Every slide, in its section (Escape)', null],
      ['present', 'Present', 'One slide at a time, filling the window', '<path d="M4 2.2v11.6L13.8 8z" fill="currentColor"/>'],
      ['read', 'Read', 'Every slide down one page, as someone sent the link reads it', null],
    ];
    const modeButtons = MODES.map(([name, words, tip, glyph]) => {
      const b = button(words);
      if (glyph) b.prepend(sign('pres-top-glyph', glyph));
      hint(b, tip);
      b.addEventListener('click', () => ui.setMode(name));
      return b;
    });
    const modeSet = set('Mode', ...modeButtons);

    // ---------- What the canvas shows ----------
    const toggle = (text, name, words) => {
      const label = make('label', 'pres-switch'), input = make('input');
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.addEventListener('change', () => ui[name](input.checked));
      label.append(input, text);
      hint(label, words);   // after the append: the description goes on the switch itself
      return { label, input };
    };
    const markers = toggle('Markers', 'markers', 'The pins, question marks, new texts, removals and moves of your review; off, the slides and their order are as the file has them');

    const sizeButtons = ['Small', 'Medium', 'Large'].map((name, i) => {
      const b = button('');
      b.appendChild(make('span', null, 'A'));
      b.setAttribute('aria-label', name + ' text in the side panels');
      hint(b, name + ' text in the side panels');
      b.addEventListener('click', () => { ui.textSize(i); sync(); });
      return b;
    });
    const sizeSet = set('Text size of the side panels', ...sizeButtons);
    sizeSet.classList.add('pres-top-sizes');

    const themeButton = button('', 'pres-top-theme');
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
      const b = button('', 'pres-top-step');
      b.setAttribute('aria-label', label);
      hint(b, label + ' (' + keyName + ')');
      b.appendChild(sign('', shapes));
      b.addEventListener('click', () => ui.zoomBy(factor));
      return b;
    };
    const zoomOut = step('Zoom out', '-', 0.8, '<path d="M3.5 8h9"/>');
    const zoomIn = step('Zoom in', '+', 1.25, '<path d="M3.5 8h9M8 3.5v9"/>');
    const zoom = make('span', 'pres-top-zoom');
    hint(zoom, 'Zoom: Control and scroll, or + and -');
    // Save as PDF: the browser's own print, set by the stylesheet to one slide per page.
    const pdfButton = button('', 'pres-top-theme');
    pdfButton.setAttribute('aria-label', 'Save as PDF');
    pdfButton.appendChild(sign('pres-top-pdf', '<path d="M4 1.8h5.2L12.5 5v9.2H4z"/><path d="M9 1.8V5.2h3.4M8.2 7.4v4.4M6.3 9.9l1.9 1.9 1.9-1.9"/>'));
    pdfButton.appendChild(make('span', 'pres-top-pdf-words', 'Save as PDF'));
    // Outside Chromium the owner is told once, in a box that stays beside the button, then the print opens.
    let pdfTold = false;
    pdfButton.addEventListener('click', () => {
      if (navigator.userAgentData || pdfTold) { window.print(); return; }
      pdfTold = true;
      const box = make('div', 'pres-top-ask');
      box.append(make('div', 'pres-heading', 'Check the page size'),
        make('p', 'pres-top-text', 'Chrome and Edge save each slide as one page of its own size. This browser may use its own paper size instead: check it in the print dialog.'));
      popover(pdfButton, box);
      requestAnimationFrame(() => setTimeout(() => window.print()));   // after the box is painted
    });
    // Only Chromium-based browsers expose userAgentData, and only they save the page at the slide's size.
    const PDF_HINT = 'Save as PDF: every slide, one to a page, as the file has them' + (navigator.userAgentData ? '' : '. The page size is reliable in Chrome and Edge');
    const syncPdf = () => {
      const view = deckView(deck, true);
      hint(pdfButton, PDF_HINT + (view.removed.size || view.moved.size ? '. The PDF is the file as written: your review\'s removed and moved slides stand as the file has them' : ''));
    };
    syncPdf();
    reviewStore.onChange(syncPdf);
    const fitButton = button('Fit');
    hint(fitButton, 'Fit to the window (Shift+1)');
    fitButton.addEventListener('click', () => ui.fit());


    function sync() {
      const at = Math.max(0, MODES.findIndex(([name]) => name === ui.mode())), dark = ui.theme() === 'dark';
      modeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === at)));
      modeSet.style.setProperty('--pres-at', at);
      markers.input.checked = ui.markers();
      sizeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(ui.textSize() === i)));
      sizeSet.style.setProperty('--pres-at', ui.textSize());
      // The sign shows what a press gives; the name says it in words, and the tooltip shows them.
      themeButton.setAttribute('aria-label', dark ? 'Light theme' : 'Dark theme');
      hint(themeButton, dark ? 'Light theme' : 'Dark theme');
      themeSign.innerHTML = dark ? SUN : MOON;
      zoom.textContent = Math.round(ui.zoom() * 100) + '%';
      // The camera clamps the zoom to 3 % and 400 %: at a limit its button can do nothing.
      zoomOut.disabled = ui.zoom() <= 0.03;
      zoomIn.disabled = ui.zoom() >= 4;
    }
    ['mode', 'zoom', 'theme', 'markers'].forEach(type => ui.on(type, sync));

    // ---------- The check ----------
    // Counts with signs in a slot of fixed width, so the bar never moves with the check's result; the words are in the hint.
    const badge = button('', 'pres-top-badge'), badgeNone = make('span', null, 'No faults');
    const errorCount = make('span', 'pres-top-tally'), warningCount = make('span', 'pres-top-tally');
    errorCount.append(sign('', '<circle cx="8" cy="8" r="6.2"/><path d="M8 4.6v4M8 11.2v.2"/>'), make('span'));
    warningCount.append(sign('', '<path d="M8 1.9 14.6 13.6H1.4z"/><path d="M8 6.2v3.4M8 11.6v.2"/>'), make('span'));
    badge.append(badgeNone, errorCount, warningCount);
    badge.setAttribute('aria-haspopup', 'true');
    function syncFaults(faults) {
      const errors = faults.filter(f => f.level === 'error').length, warnings = faults.length - errors;
      const words = faults.length ? count(errors, 'error') + ', ' + count(warnings, 'warning') : 'No faults';
      errorCount.lastChild.textContent = errors;
      warningCount.lastChild.textContent = warnings;
      errorCount.classList.toggle('pres-top-error', errors > 0);
      badgeNone.hidden = !!faults.length;
      errorCount.hidden = warningCount.hidden = !faults.length;
      badge.setAttribute('aria-label', words);
      hint(badge, words + ': what the deck\'s check of itself found');
    }
    checked.onChange(syncFaults);
    syncFaults(checked.list());
    badge.addEventListener('click', () => {
      const faults = checked.list(), box = make('div', 'pres-top-faults');
      box.appendChild(make('div', 'pres-heading', faults.length ? 'Faults in this deck' : 'No faults'));
      if (!faults.length) box.appendChild(make('p', 'pres-top-text', 'Every slide sits in a section with one id and one title, nothing is cut off, and every rule of a good slide holds.'));
      faults.forEach(f => {
        const known = !!(f.slide && deck.slides[f.slide]);
        const line = make(known ? 'button' : 'div', (known ? 'pres-row ' : '') + 'pres-top-fault');
        const words = make('span', 'pres-top-words', f.message);
        if (f.slide) words.appendChild(make('span', 'pres-top-where' + (known ? ' pres-top-go' : ''), known ? 'Go to ' + f.slide : f.slide));
        line.append(make('span', 'pres-top-level' + (f.level === 'error' ? ' pres-top-error' : ''), f.level === 'error' ? 'Error' : 'Warning'), words);
        if (known) {
          line.type = 'button';
          line.addEventListener('click', () => { open.close(); ui.focus(f.slide); });
        }
        box.appendChild(line);
      });
      const open = popover(badge, box);
    });

    // ---------- The review ----------
    const copyButton = button('', 'pres-strong'), copyWords = make('span', null, 'Copy review'), copyCount = make('span', 'pres-top-count');
    copyWords.setAttribute('aria-live', 'polite');
    copyButton.append(copyWords, copyCount);
    const COPY_HINT = 'Copy every comment and approval as text, to hand back to the agent that writes the deck';
    const clearButton = button('', 'pres-plain pres-top-step');
    clearButton.setAttribute('aria-label', 'Clear review');
    clearButton.appendChild(sign('', '<path d="M2.8 4.2h10.4M6.2 4.2V2.6h3.6v1.6M4.2 4.2l.7 9.2h6.2l.7-9.2M6.8 6.8v4M9.2 6.8v4"/>'));
    hint(clearButton, 'Clear review: remove every comment and approval typed on this deck');
    // Copy counts what goes into the text; Clear counts everything it removes, held back or not.
    const stored = () => Object.keys(reviewStore.all());
    const reviewed = () => stored().filter(id => !reviewStore.old(id)).length;
    function syncReview() {
      const n = reviewed(), held = stored().length - n;
      copyCount.textContent = '(' + n + ')';
      hint(copyButton, COPY_HINT + ' (' + count(n, 'slide') + ' with a comment or an approval'
        + (held ? '; ' + count(held, 'slide') + ' changed since and held back' : '') + ')');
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
      const box = make('div', 'pres-top-ask'), actions = make('div', 'pres-top-actions');
      const keep = button('Keep the review'), go = button('Clear the review', 'pres-strong');
      box.append(make('div', 'pres-heading', 'Clear the review of ' + count(stored().length, 'slide') + '?'),
        make('p', 'pres-top-text', 'Every comment and approval typed on this deck is removed. This cannot be undone.'), actions);
      actions.append(keep, go);
      const open = popover(clearButton, box);
      keep.addEventListener('click', () => open.close());
      go.addEventListener('click', () => { reviewStore.clear(); open.close(); copyButton.focus(); });
    });

    // ---------- Present's strip: shown while the pointer moves, gone two seconds after ----------
    const strip = make('div', 'pres-strip'), stripCount = make('span', 'pres-strip-count');
    strip.setAttribute('role', 'toolbar');
    strip.setAttribute('aria-label', 'Present');
    const stripButton = (words, label, act, shapes) => {
      const b = button(words);
      if (shapes) { b.classList.add('pres-top-step'); b.setAttribute('aria-label', label); b.appendChild(sign('', shapes)); }
      hint(b, label);
      b.addEventListener('pointerdown', e => e.preventDefault());   // a click leaves the focus where it was, so Space still moves the slide
      b.addEventListener('click', act);
      return b;
    };
    const fullButton = stripButton('', 'Full screen (F)', () => ui.fullScreen(), '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>');
    strip.append(
      stripButton('', 'Previous slide (Left arrow)', () => ui.step(-1), '<path d="M10 3.5 5.5 8l4.5 4.5"/>'), stripCount,
      stripButton('', 'Next slide (Right arrow)', () => ui.step(1), '<path d="M6 3.5 10.5 8 6 12.5"/>'),
      stripButton('Presenter', 'The presenter window: notes, the next slide, a clock (P)', () => ui.presenter()), fullButton, stripButton('Exit', 'Back to the canvas (Escape)', () => ui.setMode('canvas')));
    ui.top.parentNode.appendChild(strip);
    const shellEl = ui.top.parentNode;
    let idle = 0;
    const notice = ui.root.querySelector('.pres-notice');
    strip.prepend(notice);
    const rest = () => {
      if (strip.matches(':hover') || strip.contains(ui.root.activeElement) || !notice.hidden) { idle = setTimeout(rest, 2000); return; }
      shellEl.classList.remove('pres-awake');
      tip.hidden = true;
    };
    const wake = () => {
      if (ui.mode() !== 'present') return;
      shellEl.classList.add('pres-awake');
      clearTimeout(idle);
      idle = setTimeout(rest, 2000);
    };
    window.addEventListener('pointermove', wake);
    ui.on('notice', wake);
    strip.addEventListener('focusin', wake);
    function syncStrip() {
      const list = ui.view().shown;
      stripCount.textContent = (list.indexOf(ui.current()) + 1) + ' / ' + list.length;
      fullButton.setAttribute('aria-pressed', String(document.fullscreenElement === ui.root.host));
    }
    ui.on('slide', syncStrip);
    ui.on('fullscreen', syncStrip);
    ui.on('mode', mode => { if (mode !== 'present') { clearTimeout(idle); shellEl.classList.remove('pres-awake'); } });

    const main = make('div', 'pres-top-main'), tools = make('div', 'pres-top-tools');
    main.append(title);
    // Read keeps only the theme and Save as PDF, last in the bar; the review's tools keep their room
    // there, so nothing in the bar moves between the modes.
    const review = [markers.label, part(make('span', 'pres-top-label', 'Text'), sizeSet), part(zoomOut, zoom, zoomIn, fitButton), badge, part(copyButton, clearButton)];
    review.forEach(el => el.classList.add('pres-top-review'));
    tools.append(...review, themeButton, pdfButton);
    ui.top.append(main, modeSet, tools);
    sync();
    syncReview();
  }


  // ==========================================================================
  // 6. Left panel: the storyline
  // ==========================================================================
  // The deck's argument, read top to bottom: each section, and under it the number and title of each
  // of its slides in the order shown. Titles come from the deck's markup, so they are set as text.
  function renderStoryline(ui) {
    const deck = ui.deck, F = deck.slides;
    const block = heading => {
      const el = make('div', 'pres-left-block');
      el.appendChild(make('h2', 'pres-heading', heading));
      ui.left.appendChild(el);
      return el;
    };
    const story = block('Storyline'), list = make('div', 'pres-left-list');
    story.appendChild(list);
    let rows = Object.create(null);
    // Built again whenever what it shows changes: the order, the review, the check.
    function build() {
      const view = ui.view(), faults = checked.list();
      list.textContent = '';
      rows = Object.create(null);
      view.sections.forEach(section => {
        const name = make('h3', 'pres-left-section', section.name);
        name.title = section.name;
        list.appendChild(name);
        section.ids.forEach(id => {
          const f = F[id], gone = view.removed.has(id), moved = view.moved.has(id), old = reviewStore.old(id);
          const mine = faults.filter(x => x.slide === id);
          const row = rows[id] = make('button', 'pres-row pres-left-slide' + (gone ? ' pres-left-gone' : ''));
          row.type = 'button';
          const marks = make('span', 'pres-left-marks');
          if (mine.length) marks.appendChild(faultMark(mine));
          if (moved) marks.appendChild(movedMark('Moved in your review'));
          if (old) marks.appendChild(changedMark('Changed since your review'));
          const byYou = approvedHere(f, id);
          marks.appendChild(statusMark(f.status, byYou));
          row.append(make('span', 'pres-left-number', view.numbers.get(id) || ''), make('span', 'pres-left-name', f.title || id), marks);
          row.title = (f.title || id) + ' (' + [f.status, byYou && 'approved in your review', gone && 'removed in your review', moved && 'moved in your review',
            old && 'changed since your review', mine.length && (mine.length === 1 ? '1 fault' : mine.length + ' faults')].filter(Boolean).join('; ') + ')';
          row.addEventListener('click', () => ui.focus(id));
          list.appendChild(row);
        });
      });
      follow(ui.selected());
    }

    const legend = block('Legend');
    const line = (mark, name, meaning) => {
      const el = make('div', 'pres-left-line'), words = make('span', 'pres-left-words');
      words.append(make('span', 'pres-left-term', name), make('span', 'pres-quiet', ' ' + meaning));
      el.append(mark, words);
      return el;
    };
    legend.append(
      line(statusMark('draft'), 'Draft', 'not agreed yet'),
      line(statusMark('approved'), 'Approved', 'agreed, and so marked in the file'),
      line(statusMark('draft', true), 'Approved by you', 'in this review; the file says so once the agent applies it'),
      line(faultMark(null), 'Faults', 'what the check lists on the slide'),
      line(movedMark(), 'Moved', 'placed elsewhere by your review'));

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
    ui.on('select', follow);
    ui.on('view', build);
    checked.onChange(build);
    reviewStore.onChange(build);
    build();
  }


  // ==========================================================================
  // 7. Inspector
  // ==========================================================================
  function renderInspector(ui) {
    const deck = ui.deck, F = deck.slides;
    const STATUS_WORDS = { draft: 'Draft', approved: 'Approved' };
    const panel = make('div', 'pres-in');
    ui.right.appendChild(panel);
    let live = null;   // the parts of the selected slide's notes that are kept current in place

    const add = (parent, tag, className, text) => parent.appendChild(make(tag, className, text));
    function block(title, count) {
      const el = add(panel, 'section', 'pres-in-block');
      const heading = add(el, 'h2', 'pres-heading', title);
      if (count != null) { heading.append(' '); add(heading, 'span', 'pres-quiet', count); }
      return el;
    }
    function jump(id) {
      const b = make('button', 'pres-button pres-quiet', F[id].name);
      b.type = 'button';
      b.addEventListener('click', () => ui.focus(id));
      return b;
    }
    const cut = text => (text.length > 40 ? text.slice(0, 39) + '…' : text);
    // The check's faults as lines: the level, then the message.
    function faultLines(parent, faults) {
      const list = add(parent, 'ul', 'pres-in-faults');
      faults.forEach(f => {
        const li = add(list, 'li');
        add(li, 'span', 'pres-top-level' + (f.level === 'error' ? ' pres-top-error' : ''), f.level === 'error' ? 'Error' : 'Warning');
        add(li, 'span', 'pres-top-words', f.message);
      });
    }

    function renderDeck() {
      const ids = deck.ids;
      const head = add(panel, 'section', 'pres-in-block');
      add(head, 'h1', 'pres-in-title', deck.title || 'Untitled deck');
      add(head, 'p', 'pres-in-lead', ids.length + (ids.length === 1 ? ' slide in ' : ' slides in ')
        + deck.sections.length + (deck.sections.length === 1 ? ' section' : ' sections'));
      const changed = ids.filter(id => reviewStore.old(id));
      if (changed.length) {
        const el = block('Changed since your review', changed.length);
        el.classList.add('pres-in-changed');
        el.firstChild.prepend(changedMark());
        add(el, 'p', 'pres-in-line', 'What you wrote on these slides is from before they, or the deck\'s order, changed, so it is left out of Copy review. Open each one to confirm or clear it.');
        const list = add(el, 'ul', 'pres-in-ways');
        changed.forEach(id => add(list, 'li').appendChild(jump(id)));
      }
      const counts = add(block('Slides by status'), 'ul', 'pres-in-counts');
      STATUSES.forEach(status => {
        const li = add(counts, 'li');
        li.append(statusMark(status), make('span', '', STATUS_WORDS[status]),
          make('span', 'pres-in-count', ids.filter(id => F[id].status === status).length));
      });
      const faults = checked.list().filter(f => !f.slide);
      if (faults.length) faultLines(block('Faults in the deck', faults.length), faults);
      const hand = block('Outline');
      add(hand, 'p', 'pres-in-line', 'The deck as text, slide by slide: each title, the words on the slide, its source line and its notes, for a second reader of the copy or for the speaker.');
      const outlineButton = add(hand, 'button', 'pres-button'), outlineWords = add(outlineButton, 'span', null, 'Copy outline');
      outlineButton.type = 'button';
      outlineWords.setAttribute('aria-live', 'polite');
      outlineButton.addEventListener('click', () => copyOut(outlineButton, outlineText(), 'outline').then(done => {
        if (!done) return;
        outlineButton.style.minWidth = outlineButton.getBoundingClientRect().width + 'px';   // the button keeps its width while it answers
        outlineWords.textContent = 'Copied';
        setTimeout(() => { outlineWords.textContent = 'Copy outline'; }, 1600);
      }));
      const how = block('Moving around');
      ['Click a slide to read its notes here and to review it.',
        'Drag or scroll to pan. Hold Control and scroll to zoom, or press + and -.',
        'Shift+1 fits the whole deck, Shift+2 the selected slide. Escape deselects.',
      ].forEach(line => add(how, 'p', 'pres-in-line', line));
    }

    function renderSlide(id) {
      const f = F[id];
      const head = add(panel, 'section', 'pres-in-block');
      add(head, 'h1', 'pres-in-title', f.title || 'A slide with no title');
      const facts = add(head, 'dl', 'pres-in-facts');
      const fact = (name, ...value) => { add(facts, 'dt', 'pres-quiet', name); const dd = add(facts, 'dd'); dd.append(...value); return dd; };
      const placeFact = fact('Slide');
      fact('Section', f.section);
      const statusFact = fact('Status');
      const words = f.title ? f.title.split(' ').length : 0;
      fact('Title', words + (words === 1 ? ' word' : ' words'));
      const faultsBlock = add(panel, 'section', 'pres-in-block');
      if (f.notes) add(block('Notes'), 'div', 'pres-in-note').innerHTML = f.notes;
      const sources = f.sources.map(s => collapse(fileText(s))).filter(Boolean);
      if (sources.length) { const el = block('Source line'); sources.forEach(text => add(el, 'p', 'pres-in-line', text)); }
      if (f.questions.length) {
        const list = add(block('Open questions', f.questions.length), 'ul', 'pres-in-questions');
        f.questions.forEach(q => {
          const li = add(list, 'li');
          add(li, 'span', 'pres-in-ask', '?').setAttribute('aria-hidden', 'true');
          add(li, 'span', '', q.text);
        });
      }

      // The review box stands at the foot of the panel whatever is above it. It is built once per
      // selection and then only patched, so the caret never moves while the viewer types.
      const entry = reviewStore.get(id);
      // Comments on elements stand in their own block above the box, so the box stays short; a pin
      // with neither a comment nor a new text is not stored.
      const pinBlock = make('section', 'pres-in-block pres-in-pins');
      const review = add(panel, 'section', 'pres-in-review');
      // Written before the slide (or the deck's order) changed: shown as stored, held back until confirmed or cleared.
      let held = null;
      if (reviewStore.old(id)) {
        held = add(review, 'div', 'pres-in-held');
        const n = entry.pins.length;
        const parts = [entry.comment.trim() && 'comment', entry.approved && 'approval', entry.remove === true && 'removal', placeIn(entry) != null && 'move',
          n && (n === 1 ? 'comment on one element' : 'comments on ' + n + ' elements')].filter(Boolean);
        const many = parts.length > 1 || n > 1;
        const what = 'Your ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]);
        const heading = add(held, 'p', 'pres-in-held-head');
        heading.append(changedMark(), make('span', '', reviewStore.why(id) === 'deck' ? 'Written before the deck\'s slides changed' : 'Written before this slide changed'));
        add(held, 'p', 'pres-in-held-text', what + (many ? ' are' : ' is') + ' left out of Copy review until you confirm ' + (many ? 'them.' : 'it.'));
        const actions = add(held, 'div', 'pres-in-held-actions');
        const keep = add(actions, 'button', 'pres-button', 'Still applies'), drop = add(actions, 'button', 'pres-button pres-plain', 'Clear');
        keep.type = drop.type = 'button';
        keep.addEventListener('click', () => reviewStore.set(id, {}));
        drop.addEventListener('click', () => reviewStore.set(id, { comment: '', approved: false, pins: [], remove: false, place: null }));
      }
      const field = add(review, 'label', 'pres-in-field');
      add(field, 'span', 'pres-in-label', 'Comment for the agent');
      const box = add(field, 'textarea', 'pres-in-comment');
      box.rows = 3;
      box.placeholder = 'What should change on this slide?';
      box.value = entry.comment;
      box.addEventListener('input', () => reviewStore.set(id, { comment: box.value }));
      const pickRow = add(review, 'div', 'pres-in-pick');
      const pickButton = add(pickRow, 'button', 'pres-button');
      pickButton.type = 'button';
      pickButton.append(pinGlyph(), 'Comment on an element');
      const pickNote = add(pickRow, 'p', 'pres-in-pick-note');
      // The slide itself: taken out of the deck, or moved one place at a time, across a section's edge too.
      const cutSwitch = add(review, 'label', 'pres-switch pres-in-pin-cut pres-in-slide-cut');
      const cutBox = add(cutSwitch, 'input');
      cutBox.type = 'checkbox';
      cutSwitch.append('Remove this slide');
      cutBox.addEventListener('change', () => reviewStore.set(id, cutBox.checked ? { remove: true, approved: false } : { remove: false }));
      const moveRow = add(review, 'div', 'pres-in-pin-move');
      const steps = [['Move slide earlier', -1, 'M7.5 2.5 4 6l3.5 3.5'], ['Move slide later', 1, 'M4.5 2.5 8 6 4.5 9.5']].map(([label, by, d]) => {
        const b = add(moveRow, 'button', 'pres-button pres-in-pin-step');
        b.type = 'button';
        b.innerHTML = `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        b.append(label);
        b.setAttribute('aria-label', label + ': ' + id);
        b.addEventListener('click', () => {
          const s = stepsOf(id), to = by < 0 ? s.earlier : s.later;
          if (!to) return;
          moveSlide(id, s.view, to, by);
          // the focus stays on the control pressed, or goes to the other step once this one has no place left
          const other = steps[by < 0 ? 1 : 0];
          if (b.disabled) (other.disabled ? cutBox : other).focus();
        });
        return b;
      });
      const where = add(review, 'p', 'pres-in-pin-where pres-in-slide-where');
      const approve = add(review, 'label', 'pres-switch');
      const tick = add(approve, 'input');
      tick.type = 'checkbox';
      tick.checked = entry.approved;
      tick.addEventListener('change', () => reviewStore.set(id, { approved: tick.checked }));
      approve.append(f.status === 'approved' ? 'Approved in the file' : 'Approve this slide');
      live = { id, box, tick, approve, cutBox, steps, where, placeFact, statusFact, faultsBlock, held, pinBlock, pickButton, pickNote, pins: entry.pins, quiet: false };
      live.sig = pinSig(id);
      pickButton.addEventListener('click', () => {
        if (ui.picking() === id) { ui.unpick(); syncPick(); return; }
        ui.pick(id, pickButton, picked, () => { if (pickButton.isConnected) pickButton.focus(); });
      });
      drawPins();
      syncPick();
      syncSlide();
      syncFaults();
    }

    // ---------- The slide's own place: removed, or moved among the slides ----------
    // The steps a slide can take in the review's order: past the next slide still in the deck, or past
    // a section's head into the neighbouring section; never in front of the first section.
    function stepsOf(id) {
      const view = deckView(deck, true);
      const steps = view.order.filter(t => typeof t !== 'string' || t === id || !view.removed.has(t));
      const at = steps.indexOf(id), first = steps.findIndex(t => typeof t !== 'string');
      return { view, earlier: at > 0 && at - 1 !== first ? steps[at - 1] : null, later: steps[at + 1] || null };
    }
    // The slide goes beside a token. Every placed slide is given its place in the new order; a place the
    // order keeps without is dropped, so moves that cancel leave none.
    function moveSlide(id, view, by, step) {
      const next = view.order.filter(t => t !== id);
      next.splice(next.indexOf(by) + (step > 0 ? 1 : 0), 0, id);
      const current = deck.ids.filter(s => !reviewStore.old(s));
      const placed = new Map(current.filter(s => s === id || placeIn(reviewStore.get(s)) != null).map(s => [s, next.indexOf(s)]));
      [...placed.keys()].forEach(s => {
        const keep = placed.get(s);
        placed.delete(s);
        if (finalOrder(view.kids, placed).some((t, j) => t !== next[j])) placed.set(s, keep);
      });
      const patches = Object.create(null);
      current.forEach(s => {
        const had = placeIn(reviewStore.get(s)), now = placed.has(s) ? placed.get(s) : null;
        if (had !== now) patches[s] = { place: now };
      });
      reviewStore.update(patches);
    }
    // The slide's controls follow the review, wherever it changed; the line under the steps says where
    // the slide stands, in the same place whatever it says, so no control shifts.
    function syncSlide() {
      if (!live) return;
      const id = live.id, entry = reviewStore.get(id), old = reviewStore.old(id), removed = entry.remove === true;
      const s = stepsOf(id), to = s.view.moved.get(id), shown = ui.view();
      live.cutBox.checked = removed;
      live.cutBox.disabled = old;
      live.steps[0].disabled = old || removed || !s.earlier;
      live.steps[1].disabled = old || removed || !s.later;
      // A slide the file approves has nothing to approve: the switch stays on and still, unless the
      // review still holds an approval of it, which it must be able to withdraw.
      const inFile = F[id].status === 'approved', mine = approvedHere(F[id], id), still = inFile && !entry.approved;
      live.tick.checked = inFile || (entry.approved && !removed);
      live.tick.disabled = still || removed;   // a slide that is to go cannot be approved
      live.approve.classList.toggle('pres-in-off', still || removed);
      live.statusFact.replaceChildren(statusMark(F[id].status, mine), make('span', 'pres-in-status', mine ? 'Approved by you' : STATUS_WORDS[F[id].status]));
      const said = removed ? 'Removed from the deck' : to ? 'Now ' + to.side + ' “' + cut(F[to.id].title || to.id) + '”' : 'Not moved';
      live.where.textContent = said + ((removed || to) && !ui.markers() ? '. Markers is off, so the board shows the file.' : '');
      live.where.title = live.where.textContent;
      const n = shown.numbers.get(id);
      live.placeFact.textContent = n ? n + ' of ' + shown.shown.length : 'Removed in your review';
    }
    // The selected slide's faults, kept current as the check runs again.
    function syncFaults() {
      if (!live) { if (!ui.selected()) render(null); return; }
      const mine = checked.list().filter(f => f.slide === live.id), el = live.faultsBlock;
      el.textContent = '';
      el.hidden = !mine.length;
      if (!mine.length) return;
      const heading = add(el, 'h2', 'pres-heading', 'Faults');
      heading.append(' ');
      add(heading, 'span', 'pres-quiet', mine.length);
      faultLines(el, mine);
    }

    // ---------- Comments on single elements ----------
    // The pin of a comment on one element: the same drop as on the slide, holding its number.
    function pinGlyph(number) {
      const el = make('span', 'pres-in-pin-mark' + (number == null ? ' pres-in-pin-sign' : ''), number == null ? null : number);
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
      if (!selector) {   // only in a deck whose ids repeat, which the check reports
        live.pickNote.textContent = 'That element cannot be told apart from another one in the deck (an id is used twice), so it cannot take a comment.';
        live.pickNote.hidden = false;   // the pick that just ended hid the note
        live.pickButton.focus();
        return;
      }
      let pin = live.pins.find(p => p.selector === selector);
      if (!pin) live.pins.push(pin = { selector, tag: el.localName, quote: quoteOf(el), comment: '', wording: '' });
      drawPins();
      syncPick();
      const item = live.pinBlock.querySelectorAll('.pres-in-pin')[live.pins.indexOf(pin)];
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
      const review = panel.querySelector('.pres-in-review');
      if (!pinBlock.isConnected) panel.insertBefore(pinBlock, review);
      // The review box stands over the foot of the panel: a pin field scrolled to is brought clear of it.
      ui.right.style.scrollPaddingBottom = review.offsetHeight + 12 + 'px';
      const heading = add(pinBlock, 'h2', 'pres-heading', 'Comments on elements');
      heading.append(' ');
      add(heading, 'span', 'pres-quiet', pins.length);
      // With Markers off the slides show the file, so what is typed or marked here does not appear there.
      live.markersOff = add(pinBlock, 'p', 'pres-in-pins-off', 'Markers is off, so the slide shows the file: no pins, new texts, removals or moves.');
      live.markersOff.hidden = ui.markers();
      const list = add(pinBlock, 'ol', 'pres-in-pins-list');
      const shape = shapeOf(f.el, pins);
      pins.forEach((p, i) => {
        const el = shape.targets[i];
        const li = add(list, 'li', 'pres-in-pin' + (p.remove ? ' pres-in-pin-out' : ''));
        li.appendChild(pinGlyph(i + 1));
        const body = add(li, 'div', 'pres-in-pin-body');
        const head = add(body, 'div', 'pres-in-pin-head');
        const what = add(head, 'div', 'pres-in-pin-what');
        add(what, 'span', 'pres-in-label', p.quote ? '“' + p.quote + '”' : p.tag);
        add(what, 'span', 'pres-quiet', p.quote ? p.tag : p.selector);
        const words = (p.quote ? p.tag + ' “' + p.quote + '”' : p.tag);
        if (!old) {
          const remove = add(head, 'button', 'pres-button pres-plain pres-in-pin-remove');
          remove.type = 'button';
          remove.setAttribute('aria-label', 'Remove the comment on ' + words);
          remove.title = 'Remove';
          remove.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
          remove.addEventListener('click', () => {
            live.pins.splice(live.pins.indexOf(p), 1);
            savePins();
            drawPins();
            const next = live.pinBlock.querySelectorAll('.pres-in-pin-remove')[Math.min(i, live.pins.length - 1)];
            (next || live.pickButton).focus();
          });
        }
        if (!el) {
          const lost = add(body, 'p', 'pres-in-pin-lost');
          lost.append(changedMark(), make('span', '', 'No longer found on this slide'));
        }
        // A text field per thing said, or, while the entry is held back, the words as stored.
        const text = el && onlyText(el) ? collapse(fileText(el)) : '';
        const area = (label, className, value, placeholder, onInput) => {
          if (old) {
            if (collapse(value)) add(body, 'p', 'pres-in-pin-said', (label === 'New text' ? 'New text: ' : '') + collapse(value));
            return;
          }
          const field = add(body, 'label', 'pres-in-field pres-in-pin-field');
          add(field, 'span', 'pres-in-pin-label', label);
          const input = add(field, 'textarea', className);
          input.rows = label === 'New text' && collapse(value).length <= 32 ? 1 : 2;   // a short label needs no second line
          input.value = value;
          if (placeholder) input.placeholder = placeholder;
          input.addEventListener('input', () => { onInput(input.value); savePins(); });
        };
        if (el && !old && shape.gone(fileParent(el))) add(body, 'p', 'pres-in-pin-said', 'Inside a removed element, so the review leaves it out.');
        area('Comment', 'pres-in-pin-comment', p.comment, 'What should change here?', v => { p.comment = v; });
        if (old) {
          if (p.remove) add(body, 'p', 'pres-in-pin-said', 'To be removed');
          else if (placeIn(p) != null) add(body, 'p', 'pres-in-pin-said', 'To be moved among its siblings');
        } else if (el) editControls(p, el, shape, body, words);
        // The element's own words are no new text. A removed element takes none: its field is last in
        // the block, so nothing above it moves when it goes.
        if ((text || collapse(p.wording)) && !(p.remove && !old)) area('New text', 'pres-in-pin-wording', collapse(p.wording) || old ? p.wording : text, '',
          v => { p.wording = text && collapse(v) === text ? '' : v; });
        const on = () => ui.highlightPin(id, live.pins.indexOf(p)), off = () => ui.highlightPin(null);
        li.addEventListener('mouseenter', on);
        li.addEventListener('mouseleave', off);
        li.addEventListener('focusin', on);
        li.addEventListener('focusout', off);
      });
    }
    // Moves step past the siblings shown on the slide now; the where-line keeps one place whatever
    // it says, so no control shifts when a value changes.
    function editControls(p, el, shape, body, words) {
      const o = shape.orders.get(fileParent(el)), kids = elementsOf(fileParent(el)), order = o ? o.order : kids;
      const steps = order.filter(k => k === el || (!shape.removed.has(k) && k.getClientRects().length > 0));
      const at = steps.indexOf(el);
      const toggle = add(body, 'label', 'pres-switch pres-in-pin-cut');
      const tick = add(toggle, 'input');
      tick.type = 'checkbox';
      tick.checked = !!p.remove;
      toggle.append('Remove this element');
      tick.addEventListener('change', () => {
        if (tick.checked) p.remove = true; else delete p.remove;
        edited(p, '.pres-in-pin-cut input');
      });
      const row = add(body, 'div', 'pres-in-pin-move');
      [['Move element earlier', -1, 'M7.5 2.5 4 6l3.5 3.5'], ['Move element later', 1, 'M4.5 2.5 8 6 4.5 9.5']].forEach(([label, step, d]) => {
        const b = add(row, 'button', 'pres-button pres-in-pin-step');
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
      add(body, 'p', 'pres-in-pin-where', p.remove ? 'Removed from this slide'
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
      const item = live.pinBlock.querySelectorAll('.pres-in-pin')[live.pins.indexOf(p)];
      if (!item) return;
      let target = item.querySelector(control);
      if (target && target.disabled) target = [...item.querySelectorAll('.pres-in-pin-step')].find(b => !b.disabled) || item.querySelector('.pres-in-pin-cut input');
      if (target) target.focus();
    }
    // The pick control: pressed while a pick is on, and not offered while the entry is held back or
    // while the slide is off the board.
    function syncPick() {
      if (!live) return;
      const on = ui.picking() === live.id, old = reviewStore.old(live.id), off = ui.view().removed.has(live.id);
      live.pickButton.setAttribute('aria-pressed', String(on));
      live.pickButton.disabled = old || off;
      live.pickNote.textContent = old ? 'Confirm or clear the note above first, then comment on an element.'
        : off ? 'This slide is removed in your review, so it is not on the board to point at.'
          : on ? 'Click an element on the slide, or step through them with the arrow keys and press Enter. Escape stops.' : '';
      live.pickNote.hidden = !live.pickNote.textContent;
    }

    function render(id) {
      ui.highlightPin(null);   // a line that is removed never reports the pointer leaving it
      ui.showPins(null);
      live = null;
      panel.textContent = '';
      ui.right.scrollTop = 0;
      if (id && F[id]) renderSlide(id); else renderDeck();
    }
    ui.on('select', render);
    ui.on('pick', syncPick);
    ui.on('markers', on => { if (live && live.markersOff) live.markersOff.hidden = on; });
    ui.on('view', () => { syncSlide(); syncPick(); });
    checked.onChange(syncFaults);
    // The review changed here or from the top bar. The text box and the pin fields are never redrawn
    // while typed in; a held note that goes hands its focus to the comment box.
    reviewStore.onChange(() => {
      if (!live) {
        if (panel.querySelector('.pres-in-changed') || Object.keys(F).some(id => reviewStore.old(id))) render(ui.selected());
        return;
      }
      const entry = reviewStore.get(live.id);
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
      }
      live.sig = sig;
      syncSlide();
      syncPick();
    });
    render(ui.selected());
  }


  // ==========================================================================
  // 8. The presenter window
  // ==========================================================================
  // The same file opened at #presenter:<id>: the current slide, the next one smaller, the notes, a
  // clock and the time elapsed. The real slides are placed (never copied: an id must stay unique).
  // It moves with the window that opened it; opened alone it moves through the file's slides alone.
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
    const shell = make('div', 'pres-shell pres-pv');
    shell.hidden = true;
    const theme = prefs.get('theme', null) || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    root.setAttribute(P + 'theme', theme);
    host.setAttribute(P + 'theme', theme);

    const button = (text, label) => {
      const b = make('button', 'pres-button', text);
      b.type = 'button';
      if (label) { b.setAttribute('aria-label', label); b.title = label; }
      return b;
    };
    const bar = make('div', 'pres-pv-bar'), state = make('p', 'pres-pv-state');
    const clock = make('span', 'pres-pv-clock'), elapsed = make('span', 'pres-pv-time'), reset = button('Reset', 'Start the time elapsed again');
    const timeGroup = make('div', 'pres-pv-times');
    timeGroup.append(clock, make('span', 'pres-pv-label', 'Elapsed'), elapsed, reset);
    bar.append(state, timeGroup);
    const now = make('div', 'pres-pv-now'), side = make('div', 'pres-pv-side');
    const nextHead = make('div', 'pres-pv-head'), next = make('div', 'pres-pv-next'), end = make('p', 'pres-pv-end', 'End of the deck');
    nextHead.append(make('h2', 'pres-pv-label', 'Next'));
    next.appendChild(end);
    const notesHead = make('div', 'pres-pv-head'), count = make('span', 'pres-pv-count');
    const smaller = button('A−', 'Smaller notes'), larger = button('A+', 'Larger notes'), sizes = make('div', 'pres-pv-sizes');
    sizes.append(smaller, larger);
    notesHead.append(make('h2', 'pres-pv-label', 'Notes'), count, sizes);
    const notes = make('div', 'pres-pv-notes');
    side.append(nextHead, next, notesHead, notes);
    const slides = make('div', 'pres-pv-slides');
    slides.appendChild(make('slot'));
    const readout = make('div', 'pres-typed');
    readout.hidden = true;
    readout.setAttribute('role', 'status');
    shell.append(bar, now, side, slides, readout);
    shadow.append(link, shell);
    document.body.appendChild(host);
    root.classList.add('pres-on', 'pres-presenter');

    const NOTE_PX = [18, 22, 26, 32, 40];
    let notePx = clamp(prefs.get('notes', 2), 0, NOTE_PX.length - 1);
    function sizeNotes(by) {
      notePx = clamp(notePx + by, 0, NOTE_PX.length - 1);
      notes.style.fontSize = NOTE_PX[notePx] + 'px';
      smaller.disabled = notePx === 0;
      larger.disabled = notePx === NOTE_PX.length - 1;
      if (by) prefs.set('notes', notePx);
    }
    sizeNotes(0);
    smaller.addEventListener('click', () => sizeNotes(-1));
    larger.addEventListener('click', () => sizeNotes(1));

    // Alone, the order is the file's with the review as the main window last showed it.
    let list = deckView(deck, prefs.get('markers', true) !== false).shown, at = null;
    const opener = () => (window.opener && !window.opener.closed ? window.opener : null);
    const tell = (type, more) => { const main = opener(); if (main) main.postMessage({ [MSG]: type, ...more }, '*'); };
    // In step only while the main window answers: it may have reloaded or left the deck. Opened by it, it
    // is given a moment to answer the first time; blankMain is the main window's B, as it last said.
    let heard = opener() ? Date.now() : 0, blankMain = false, typed = '';
    const linked = () => !!opener() && Date.now() - heard < 2500;
    // A slide placed over a stage: scaled to fit it, centred, at its own 1920 x 1080 inside.
    function place(id, stage) {
      if (!id) return;
      const s = stage.getBoundingClientRect(), k = Math.min(s.width / W, s.height / H), style = F[id].el.style;
      style.left = style.top = '0';
      style.transformOrigin = '0 0';
      style.transform = `translate(${s.left + (s.width - W * k) / 2}px, ${s.top + (s.height - H * k) / 2}px) scale(${k})`;
    }
    function show(id) {
      if (!F[id]) return;
      at = id;
      const i = list.indexOf(id), after = i >= 0 ? list[i + 1] : null;
      deck.ids.forEach(f => { F[f].el.classList.toggle('pres-current', f === id); F[f].el.classList.toggle('pres-next', f === after); });
      end.hidden = !!after;
      count.textContent = i >= 0 ? (i + 1) + ' / ' + list.length : '';
      notes.innerHTML = F[id].notes || '<p class="pres-pv-none">No notes on this slide.</p>';
      notes.scrollTop = 0;
      place(id, now);
      place(after, next);
    }
    function goTo(to) {
      if (!to || to === at) return;
      show(to);
      tell('go', { id: to });
    }
    const go = by => goTo(by === -Infinity ? list[0] : by === Infinity ? list[list.length - 1] : list[clamp(list.indexOf(at) + by, 0, list.length - 1)]);
    function setTyped(digits) {
      typed = digits;
      readout.hidden = !typed;
      readout.textContent = 'Go to slide ' + typed;
    }
    // The main window's keys, from here: they move both windows; B blanks the main one. F and P stay there.
    const KEYS = { ArrowRight: 1, ArrowDown: 1, ' ': 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Home: -Infinity, End: Infinity };
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.composedPath()[0];
      if (t instanceof Element && t.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (blankMain && linked()) tell('blank', { on: false });   // any key brings the slide back, and does only that
      else if (/^\d$/.test(key)) setTyped((typed + key).slice(-3));
      else if (typed && key === 'Backspace') setTyped(typed.slice(0, -1));
      else if (typed && key === 'Enter') { const to = list[clamp(+typed, 1, list.length) - 1]; setTyped(''); goTo(to); }
      else if (typed && key === 'Escape') setTyped('');
      else if (key in KEYS) { setTyped(''); go(KEYS[key]); }
      else if (key === 'b' && linked()) tell('blank', { on: true });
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

    let started = Date.now(), wasLinked = null;
    reset.addEventListener('click', () => { started = Date.now(); tick(); });
    const two = n => String(n).padStart(2, '0');
    function tick() {
      const s = Math.floor((Date.now() - started) / 1000), h = Math.floor(s / 3600);
      clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      elapsed.textContent = (h ? h + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(s % 60);
      state.textContent = !opener() ? 'Not connected: the keys move this window only. Open it with P while presenting.'
        : !linked() ? 'Not connected: the window you present from does not answer. The keys move this window only.'
          : blankMain ? 'The window you present from is blank. Any key brings the slide back.' : 'In step with the window you present from';
      state.classList.toggle('pres-pv-alone', !linked() || blankMain);   // both need the speaker's eye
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
      show(F[firstId] ? firstId : list[0] || deck.ids[0]);
      tick();
      setInterval(() => { tell('hello'); tick(); }, 1000);
      new ResizeObserver(() => show(at)).observe(now);
      const main = opener();
      if (main) main.postMessage({ [MSG]: 'ready' }, '*');
    }
    window.addEventListener('hashchange', () => { const id = decodeURIComponent(location.hash.replace(/^#presenter:/, '')); if (F[id]) show(id); });
    link.addEventListener('load', begin);
    link.addEventListener('error', begin);
  }


  // ==========================================================================
  // 9. Start
  // ==========================================================================
  function start() {
    takePrints();
    window.presCanvas = { version: VERSION, check, review: reviewText, outline: outlineText };
    checked.run(false);
    let hash = location.hash;
    try { hash = decodeURIComponent(hash); } catch { /* read as written */ }
    const ui = hash.startsWith('#presenter:') ? startPresenter(hash.slice(11)) : startCanvas();
    if (ui) { renderTopBar(ui); renderStoryline(ui); renderInspector(ui); }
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
