import { looks, wishlistSizes } from './catalog.js';
import { ringPose, classicPose, advanceClassic, spring, clamp, mod, count } from './motion.js';
import { addToBag, price } from './bag.js';

const mobile = matchMedia('(max-width:749px)');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const fine = matchMedia('(hover:hover) and (pointer:fine)');
const sheet = document.querySelector('#sizes');
const arrow = dir => `<svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${dir < 0 ? 'M25 7H1M7 1L1 7l6 6' : 'M1 7h24M19 1l6 6-6 6'}"/></svg>`;
const n = i => String(i + 1).padStart(2, '0');
const model = (look, index, lazy = false) => look.image ?
  `<span class="shadow"></span><span class="art"><img src="assets/models/${look.image}" width="${look.width}" height="${look.height}" srcset="assets/models/${look.image} 640w, assets/models/${look.master ?? look.image} 1080w" sizes="(min-width:1800px) 540px, (min-width:750px) 420px, 320px" alt="" decoding="async" loading="${lazy ? 'lazy' : 'eager'}" draggable="false"></span>` :
  `<span class="missing"><small>LOOK ${n(index)}</small>${look.name}<span>Fotografia em falta</span></span>`;

class Runway extends HTMLElement {
  index = 0;
  target = 0;
  movement = { position: reduced.matches ? 0 : -1.15, velocity: 0 };
  selected = new Map();
  saved = new Set();
  visible = false;
  frameId = 0;

  connectedCallback() {
    this.events = new AbortController();
    const on = (target, event, handler, options) =>
      target.addEventListener(event, handler, { ...options, signal: this.events.signal });
    this.innerHTML = `
      <div class="left">
        <div class="intro"><h1>Try the Look.</h1><p>Explora seis looks adidas Originals, peça a peça.</p><span class="sr" role="status"></span></div>
        <div class="stage" tabindex="0" role="region" aria-roledescription="carrossel" aria-label="Looks. Usa as setas ou desliza para mudar de look.">
          <div class="actors">${Array.from({ length: count }, (_, i) => {
      const lookIndex = i % looks.length;
      return `<button class="body" data-body="${i}" tabindex="-1" aria-label="Look ${n(lookIndex)}: ${looks[lookIndex].name}">${model(looks[lookIndex], lookIndex, i >= looks.length)}</button>`;
    }).join('')}</div>
          <button class="hero" data-action="zoom"></button><div class="sweep" aria-hidden="true"></div>
          ${fine.matches ? '<span class="cursor" aria-hidden="true"><span>Drag</span></span>' : ''}
          <span class="walk" aria-hidden="true"></span>
        </div>
        <div class="controls">
          <div class="ticks">${looks.map((look, i) => `<button class="tick" data-look="${i}" aria-label="Look ${n(i)}: ${look.name}"><span class="track"></span><span>${n(i)} <span class="tick-name">${look.name}</span></span></button>`).join('')}</div>
        </div>
        <section class="popup" aria-label="Ver look" hidden>
          <div class="popup-stage"></div>
          <div class="popup-top"><div><small></small><h2></h2></div><button class="icon" data-action="close-zoom" aria-label="Fechar look">×</button></div>
          <p class="popup-hint">Toca num ponto para veres a peça</p>
        </section>
      </div>
      <aside class="panel" aria-label="Peças do look">
        <div class="panel-head"><h2>Neste look</h2><span>3 peças</span></div>
        <div class="mobile-head"></div>
        <div class="items"></div>
        <div class="bundle"><p role="status" class="message"></p><div class="bundle-copy"><span><strong>Completa o look</strong><small>Preços de referência</small></span><strong class="bundle-total"></strong></div><button class="cta" data-action="bundle">Guardar look completo ${arrow(1)}</button></div>
      </aside>`;
    this.stage = this.querySelector('.stage');
    this.hero = this.querySelector('.hero');
    this.popup = this.querySelector('.popup');
    this.items = this.querySelector('.items');
    this.cursor = this.querySelector('.cursor');
    this.bodies = [...this.querySelectorAll('.body')];
    this.classic = this.bodies.map((_, index) => {
      const goal = mod(index - this.movement.position, count);
      return { goal, follow: goal, position: goal, velocity: 0, from: null };
    });
    this.feet = new Map();
    looks.forEach((look, index) => { if (look.image) this.probeFeet(index); });

    on(this, 'click', event => this.click(event));
    on(this, 'click', event => {
      if (performance.now() < (this.suppressUntil || 0) && this.stage.contains(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true });
    on(this, 'change', event => this.changeSize(event));
    on(this, 'keydown', event => this.keys(event));
    on(document, 'keydown', event => {
      if (event.key === 'Escape' && !this.popup.hidden && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        this.closeZoom();
      }
    });
    on(this.stage, 'pointerdown', event => this.startDrag(event));
    on(this.stage, 'pointermove', event => this.pointerMove(event));
    on(this.stage, 'pointerup', event => this.endDrag(event));
    on(this.stage, 'pointercancel', event => this.endDrag(event, true));
    on(this.stage, 'pointerleave', event => {
      this.cursor?.classList.remove('visible');
      if (this.drag && !this.drag.active) this.endDrag(event, true);
    });
    on(this.stage, 'wheel', event => this.wheel(event), { passive: false });
    const panel = this.querySelector('.panel');
    on(panel, 'pointerover', event => {
      const row = event.target.closest('.piece');
      if (row && event.pointerType === 'mouse') this.highlight(Number(row.dataset.row));
    });
    on(panel, 'pointerout', event => {
      const row = event.target.closest('.piece');
      if (row && !row.contains(event.relatedTarget)) this.highlight(this.pinned ?? -1);
    });
    on(sheet, 'change', event => this.changeSize(event));
    on(sheet, 'click', event => {
      if (event.target === sheet || event.target.closest('[data-sheet-close]')) sheet.close();
      const button = event.target.closest('[data-confirm]');
      if (button) this.confirm(Number(button.dataset.confirm), true);
    });
    on(mobile, 'change', () => {
      if (sheet.open) sheet.close();
      this.closeZoom(false, true);
      this.movement.position = this.target;
      this.movement.velocity = 0;
      this.classic.forEach((body, index) => advanceClassic(body, index, this.target, 0, false, true));
      this.measure();
    });
    on(reduced, 'change', () => this.kick());
    on(document, 'visibilitychange', () => { this.lastFrame = 0; this.kick(); });
    this.resize = new ResizeObserver(() => this.measure());
    this.resize.observe(this.stage);
    this.visibility = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.lastFrame = 0;
      this.kick();
    });
    this.visibility.observe(this);
    this.refresh();
    this.measure();
  }

  disconnectedCallback() {
    this.events.abort();
    this.resize.disconnect();
    this.visibility.disconnect();
    cancelAnimationFrame(this.frameId);
    this.popupAnimation?.cancel();
    if (sheet.open) sheet.close();
  }

  async probeFeet(index) {
    const image = new Image();
    image.src = 'assets/models/' + looks[index].image;
    try {
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = Math.round(48 * image.height / image.width);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let last = canvas.height - 1;
      while (last > 0 && !pixels.subarray(last * 192, (last + 1) * 192).some((value, i) => i % 4 === 3 && value > 40)) last--;
      const offset = clamp((canvas.height - 1 - last) / canvas.height, 0, .4);
      this.feet.set(index, offset);
      this.bodies.forEach((body, i) => { if (i % looks.length === index) body.style.setProperty('--foot', offset); });
      if (index === this.index) this.hero.style.setProperty('--foot', offset);
    } catch { }
  }

  measure() {
    this.width = this.stage.clientWidth;
    this.height = this.stage.clientHeight;
    const phone = mobile.matches;
    const modelHeight = Math.max(200, Math.round(phone ? this.height - 42 : (this.height - 52) / 1.08));
    this.stage.style.setProperty('--model-h', modelHeight + 'px');
    this.modelWidth = modelHeight * .5625;
    this.unit = phone ? Math.max(90, this.width * .512) : Math.max(120, this.width * .3);
    this.draw(false);
    this.kick();
  }

  refresh() {
    const look = looks[this.index];
    this.hero.innerHTML = model(look, this.index);
    this.hero.style.setProperty('--foot', this.feet.get(this.index) ?? 0);
    this.hero.setAttribute('aria-label', 'Ver look ' + look.name);
    this.querySelector('.sr').textContent = 'Look ' + n(this.index) + ': ' + look.name;
    this.querySelector('.mobile-head').textContent = look.name;
    this.style.setProperty('--look-progress', (this.index + 1) / looks.length);
    this.querySelectorAll('.tick').forEach((tick, i) => {
      tick.setAttribute('aria-current', String(i === this.index));
      tick.classList.toggle('past', i < this.index);
    });
    this.items.innerHTML = look.pieces.map((item, index) => this.row(item, index)).join('');
    this.items.scrollTo(0, 0);
    this.updateBundle();
    const amounts = look.pieces.map(item => item.price);
    this.querySelector('.bundle-total').textContent = amounts.every(Number.isFinite) ? price({ price: amounts.reduce((sum, amount) => sum + amount, 0) }) : '';
    this.message(look.pieces.every(item => item.verifiedMatch) ? '' : 'Look incompleto. Peças por confirmar.');
    this.pinned = undefined;
  }

  row(item, index) {
    const added = this.saved.has(item.sku);
    const label = item.verifiedMatch ? price(item) : item.url ? 'Correspondência por confirmar' : 'Referência por confirmar';
    return `<article class="piece" data-row="${index}" style="--row:${index}">
      <div class="thumb">${item.image ? `<img src="${item.image}" alt="" width="368" height="460" loading="lazy" decoding="async">` : ''}<span>${index + 1}</span></div>
      <div class="piece-info"><small>adidas Originals${item.color ? ` · ${item.color}` : ''}</small>
        ${item.url ? `<a href="${item.url}" target="_blank" rel="noopener">${item.name}</a>` : `<strong>${item.name}</strong>`}<span>${label}</span>
      </div>
      <button class="icon plus" data-picker="${index}" aria-label="${added ? 'Guardado: ' : 'Escolher tamanho: '}${item.name}" aria-controls="picker-${index}" aria-expanded="false" ${item.verifiedMatch && !added ? '' : 'disabled'}>${added ? '✓' : '+'}</button>
      <div class="picker" id="picker-${index}" hidden></div>
    </article>`;
  }

  go(target) {
    this.closeZoom(false, true);
    if (sheet.open) sheet.close();
    this.target = Math.round(target);
    const next = mod(this.target, looks.length);
    if (next !== this.index) {
      this.index = next;
      this.refresh();
      if (!reduced.matches) {
        const sweep = this.querySelector('.sweep');
        sweep.classList.remove('running');
        void sweep.offsetWidth;
        sweep.classList.add('running');
      }
    }
    this.kick();
  }

  kick() {
    if (!this.frameId && this.visible && !document.hidden) {
      this.frameId = requestAnimationFrame(time => this.frame(time));
    }
  }

  frame(time) {
    this.frameId = 0;
    if (!this.visible || document.hidden) return;
    const dt = this.lastFrame ? Math.min(.034, (time - this.lastFrame) / 1000) : 1 / 60;
    this.lastFrame = time;
    let moving = false;
    if (mobile.matches) {
      this.classic.forEach((body, index) => {
        moving = advanceClassic(body, index, this.target, dt, this.drag?.active, reduced.matches) || moving;
      });
    } else if (reduced.matches) {
      this.movement.position = this.target;
      this.movement.velocity = 0;
    } else {
      moving = spring(this.movement, this.target, dt);
    }
    const cursorMoved = this.draw(moving || this.drag?.active);
    if (moving || cursorMoved) this.kick();
    else this.lastFrame = 0;
  }

  draw(moving) {
    const phone = mobile.matches;
    this.hero.classList.toggle('settled', !moving);
    this.hero.tabIndex = moving ? -1 : 0;
    const base = mod(Math.round(this.target), count);
    this.bodies.forEach((body, index) => {
      const pose = phone ? classicPose(this.classic[index], this.width) :
        ringPose(index, this.movement.position, this.width, this.height);
      const rank = phone ? mod(index - base, count) : mod(index - base + 6, count) - 6;
      const extent = this.modelWidth * pose.scale / 2;
      const visible = pose.opacity >= .01 && pose.x + extent >= -4 &&
        pose.x - extent <= this.width + 4 && (moving || rank !== 0) && (looks[index % 6].image || rank === 0);
      body.style.transform = `translate3d(${pose.x}px,${-pose.bottom}px,0) translateX(-50%) scale(${pose.scale})`;
      body.style.opacity = pose.opacity.toFixed(3);
      const blur = Math.round(pose.blur * 10) / 10;
      body.style.filter = blur > .05 ? `blur(${blur}px)` : '';
      body.style.zIndex = pose.z;
      body.style.visibility = visible ? 'visible' : 'hidden';
      body.style.pointerEvents = visible && pose.opacity >= .5 ? '' : 'none';
      const focusable = visible && pose.opacity >= .5 && Math.abs(rank) <= (phone ? 3 : 2);
      body.tabIndex = focusable ? 0 : -1;
      body.setAttribute('aria-hidden', String(!focusable));
    });
    if (!this.point || !this.cursor?.classList.contains('visible')) return false;
    const point = this.point;
    const factor = reduced.matches ? 1 : .18;
    point.x += (point.tx - point.x) * factor;
    point.y += (point.ty - point.y) * factor;
    this.cursor.style.transform = `translate3d(${point.x}px,${point.y}px,0)`;
    return Math.hypot(point.tx - point.x, point.ty - point.y) > .2;
  }

  startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, base: Math.round(this.target), samples: [[event.clientX, event.timeStamp]], active: false };
  }

  pointerMove(event) {
    if (this.cursor && event.pointerType === 'mouse') {
      const bounds = this.stage.getBoundingClientRect();
      const tx = event.clientX - bounds.left;
      const ty = event.clientY - bounds.top;
      if (!this.cursor.classList.contains('visible')) this.point = { x: tx, y: ty, tx, ty };
      Object.assign(this.point, { tx, ty });
      this.cursor.classList.add('visible');
      const viewing = !this.drag?.active && !!event.target.closest('.hero');
      this.cursor.firstElementChild.textContent = viewing ? 'View' : 'Drag';
      this.cursor.classList.toggle('link', !this.drag?.active && !!event.target.closest('.body'));
      this.kick();
    }
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    if (event.pointerType === 'mouse' && !event.buttons) { this.endDrag(event); return; }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dx) <= 8 || Math.abs(dx) <= 1.2 * Math.abs(dy)) {
        if (Math.abs(dy) > 10) this.drag = null;
        return;
      }
      drag.active = true;
      this.stage.setPointerCapture(event.pointerId);
      this.stage.classList.add('dragging');
    }
    drag.samples.push([event.clientX, event.timeStamp]);
    if (drag.samples.length > 6) drag.samples.shift();
    this.target = drag.base - dx / this.unit;
    this.kick();
  }

  endDrag(event, cancelled = false) {
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    this.drag = null;
    this.stage.classList.remove('dragging');
    if (!drag.active) return;
    this.suppressUntil = performance.now() + 60;
    const dx = event.clientX - drag.x;
    const [firstX, firstTime] = drag.samples[0];
    const vx = (event.clientX - firstX) / Math.max(1, event.timeStamp - firstTime);
    let target = drag.base;
    if (!cancelled && mobile.matches) {
      if (Math.abs(dx) > 30 || Math.abs(vx) > .3) target -= Math.sign(dx || vx);
    } else if (!cancelled) {
      target = Math.round(this.target - vx * 160 / this.unit);
      if (target === drag.base && Math.abs(vx) > .3) target -= Math.sign(vx);
      target = clamp(target, drag.base - 2, drag.base + 2);
    }
    this.go(target);
  }

  wheel(event) {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    if (event.timeStamp < (this.wheelLock || 0)) return;
    this.wheelDistance = (this.wheelDistance || 0) + event.deltaX;
    if (Math.abs(this.wheelDistance) <= 45) return;
    this.go(Math.round(this.target) + Math.sign(this.wheelDistance));
    this.wheelDistance = 0;
    this.wheelLock = event.timeStamp + 520;
  }

  keys(event) {
    if (event.target !== this.stage || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    this.go(this.target + (event.key === 'ArrowRight' ? 1 : -1));
  }

  click(event) {
    const target = event.target;
    if (target === this.popup.querySelector('.popup-stage')) { this.closeZoom(); return; }
    const button = target.closest('button');
    if (!button) return;
    const { action, look, body, pin, picker, confirm } = button.dataset;
    if (look !== undefined) {
      const delta = mod(Number(look) - this.index, looks.length);
      this.go(Math.round(this.target) + (delta > 3 ? delta - 6 : delta));
    }
    if (body !== undefined) {
      const delta = mod(Number(body) - Math.round(this.target) + 6, count) - 6;
      if (delta) this.go(Math.round(this.target) + delta);
      else this.openZoom(button);
    }
    if (action === 'zoom') this.openZoom(button);
    if (action === 'close-zoom') this.closeZoom();
    if (pin !== undefined) {
      this.pinned = Number(pin);
      this.highlight(this.pinned, true);
    }
    if (picker !== undefined) this.openPicker(Number(picker));
    if (confirm !== undefined) this.confirm(Number(confirm));
    if (action === 'bundle') this.bundle();
  }

  openZoom(opener) {
    if (!this.popup.hidden) return;
    this.popupAnimation?.cancel();
    this.zoomOpener = opener;
    const look = looks[this.index];
    const stage = this.popup.querySelector('.popup-stage');
    stage.innerHTML = `<div class="popup-model" style="--aspect:${look.image ? look.width / look.height : .5625};--foot:${this.feet.get(this.index) ?? 0}">
      ${model(look, this.index)}${(look.pins ?? []).map(([x, y], i) => `<button class="pin" data-pin="${i}" data-tip="${look.pieces[i].name}" aria-label="${i + 1}: ${look.pieces[i].name}" aria-pressed="false" style="left:${x}%;top:${y}%;--pin:${i}"><span>${i + 1}</span></button>`).join('')}</div>`;
    this.popup.querySelector('small').textContent = 'Look ' + n(this.index);
    this.popup.querySelector('h2').textContent = look.name;
    const hint = this.popup.querySelector('.popup-hint');
    hint.hidden = !look.pins?.length;
    hint.textContent = 'Toca num ponto para veres a peça' + (look.editorial ? ' · Imagem ' + look.editorial : '');
    this.popup.hidden = false;
    this.classList.add('zoomed');
    this.popup.classList.remove('closing');
    this.stage.inert = true;
    const figure = stage.firstElementChild;
    if (!reduced.matches && look.image) {
      this.popupAnimation = figure.animate([{ transform: this.flipTransform(figure, opener) }, { transform: 'none' }],
        { duration: 950, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    this.popup.querySelector('button[data-action]').focus({ preventScroll: true });
  }

  flipTransform(figure, opener) {
    const a = opener.querySelector('.art').getBoundingClientRect();
    const b = figure.querySelector('.art').getBoundingClientRect();
    return `translate3d(${a.left - b.left}px,${a.bottom - b.bottom}px,0) scale(${a.height / b.height})`;
  }

  closeZoom(restore = true, immediate = false) {
    if (this.popup.hidden) return;
    const figure = this.popup.querySelector('.popup-model');
    const opener = this.zoomOpener;
    const transform = getComputedStyle(figure).transform;
    this.popupAnimation?.cancel();
    this.stage.inert = false;
    this.classList.remove('zoomed');
    if (restore) opener.focus({ preventScroll: true });
    else if (this.popup.contains(document.activeElement)) this.stage.focus({ preventScroll: true });
    this.popup.classList.add('closing');
    this.pinned = undefined;
    this.highlight(-1);
    if (immediate || reduced.matches || !looks[this.index].image) {
      this.popup.hidden = true;
      return;
    }
    this.popupAnimation = figure.animate([{ transform }, { transform: this.flipTransform(figure, opener) }],
      { duration: 950, easing: 'cubic-bezier(.16,1,.3,1)' });
    this.popupAnimation.onfinish = () => { this.popup.hidden = true; };
  }

  highlight(index, scroll = false) {
    this.querySelectorAll('[data-pin]').forEach(pin => pin.setAttribute('aria-pressed', String(Number(pin.dataset.pin) === index)));
    this.items.querySelectorAll('.piece').forEach(row => row.classList.toggle('hot', Number(row.dataset.row) === index));
    const row = this.items.querySelector(`[data-row="${index}"]`);
    if (scroll && row) {
      const behavior = reduced.matches ? 'instant' : 'smooth';
      if (mobile.matches) this.items.scrollTo({ left: row.offsetLeft - 20, behavior });
      else this.items.scrollTo({ top: row.offsetTop - 12, behavior });
    }
  }

  showOptions(item, index) {
    return `<fieldset><legend>Tamanho pretendido</legend><div class="options">${wishlistSizes(item).map(size =>
      `<label><input type="radio" name="size-${index}" data-size="${index}" value="${size}" ${this.selected.get(item.sku) === size ? 'checked' : ''}><span>${size}</span></label>`).join('')}</div></fieldset>
      <p class="muted">Preferência para a seleção local.</p>
      <button class="cta confirm" data-confirm="${index}" ${this.selected.has(item.sku) ? '' : 'disabled'}>Guardar na sacola<span class="sr"> · ${item.name}</span></button><p class="message" role="status"></p>`;
  }

  openPicker(index, force = false, focus = true) {
    const item = looks[this.index].pieces[index];
    if (!item?.verifiedMatch || this.saved.has(item.sku)) return;
    const trigger = this.querySelector(`[data-picker="${index}"]`);
    if (mobile.matches) {
      sheet.innerHTML = `<div class="dialog-head">
        <img src="${item.image}" width="52" height="56" alt="">
        <div><h2 id="sizes-title">${item.name}</h2><span class="muted">${price(item)}</span></div>
        <button class="icon" data-sheet-close aria-label="Fechar tamanhos">×</button>
      </div>${this.showOptions(item, index)}`;
      if (!sheet.open) sheet.showModal();
      (sheet.querySelector('input:checked') ?? sheet.querySelector('input')).focus();
      return;
    }
    const picker = this.querySelector('#picker-' + index);
    if (!picker.hidden && !force) {
      picker.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      return;
    }
    picker.hidden = false;
    picker.innerHTML = this.showOptions(item, index);
    trigger.setAttribute('aria-expanded', 'true');
    if (focus) {
      picker.scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'instant' : 'smooth' });
      (picker.querySelector('input:checked') ?? picker.querySelector('input')).focus({ preventScroll: true });
    }
  }

  changeSize(event) {
    const input = event.target;
    if (input.dataset.size === undefined) return;
    const index = Number(input.dataset.size);
    this.selected.set(looks[this.index].pieces[index].sku, input.value);
    const picker = input.closest('.picker') ?? sheet;
    picker.querySelector('[data-confirm]').disabled = false;
  }

  message(text) { this.querySelector('.bundle .message').textContent = text; }

  markSaved(index) {
    const item = looks[this.index].pieces[index];
    this.saved.add(item.sku);
    const button = this.querySelector(`[data-picker="${index}"]`);
    const hadFocus = this.items.querySelector('#picker-' + index).contains(document.activeElement) ||
      document.activeElement === button;
    button.textContent = '✓';
    button.setAttribute('aria-label', 'Guardado: ' + item.name);
    button.removeAttribute('aria-expanded');
    button.disabled = true;
    button.classList.add('added');
    this.querySelector('#picker-' + index).hidden = true;
    if (hadFocus) this.items.querySelector(`[data-row="${index}"] a`)?.focus();
  }

  confirm(index, inSheet = false) {
    const item = looks[this.index].pieces[index];
    if (this.saved.has(item.sku)) return;
    if (!addToBag([{ sku: item.sku, size: this.selected.get(item.sku) }])) {
      (inSheet ? sheet : this.querySelector('#picker-' + index)).querySelector('.message').textContent = 'A sacola atingiu o limite.';
      return;
    }
    if (inSheet) sheet.close();
    this.markSaved(index);
    this.updateBundle();
  }

  updateBundle() {
    const pieces = looks[this.index].pieces;
    const button = this.querySelector('[data-action=bundle]');
    const complete = pieces.every(item => this.saved.has(item.sku));
    button.disabled = complete || !pieces.every(item => item.verifiedMatch);
    button.innerHTML = (complete ? 'Look guardado na sacola' : 'Guardar look completo') + arrow(1);
  }

  bundle() {
    const pieces = looks[this.index].pieces;
    if (!pieces.every(item => item.verifiedMatch)) return;
    const needed = pieces.map((item, index) => ({ ...item, index, size: this.selected.get(item.sku) })).filter(item => !this.saved.has(item.sku));
    if (!needed.length) return;
    const ready = needed.filter(item => item.size);
    if (ready.length && !addToBag(ready)) { this.message('A sacola atingiu o limite.'); return; }
    ready.forEach(item => this.markSaved(item.index));
    const pending = needed.filter(item => !item.size);
    if (pending.length) {
      this.message('Escolhe o tamanho das peças restantes.');
      (mobile.matches ? pending.slice(0, 1) : pending).forEach((item, index) => this.openPicker(item.index, true, index === 0));
    } else {
      this.message('Look guardado na sacola.');
      this.updateBundle();
    }
  }
}
customElements.define('runway-section', Runway);
