import {looks, wishlistSizes} from './catalog.js';

const key = 'adidas-originals-runway-mgl-shortlist';
const bag = document.querySelector('#bag');
const counter = document.querySelector('#bag-count');
const known = new Map(looks.flatMap(look => look.pieces).filter(item => item.verifiedMatch).map(item => [item.sku, item]));
const money = new Intl.NumberFormat('pt-PT', {style:'currency', currency:'EUR'});
let entries = [];
let noticeTimer;
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (Array.isArray(saved)) entries = saved.filter(row => row && known.has(row.sku) &&
    wishlistSizes(known.get(row.sku)).includes(row.size) && Number.isInteger(row.quantity) &&
    row.quantity > 0 && row.quantity <= 20).slice(0, 50);
} catch {}

export const price = item => Number.isFinite(item.price) ? money.format(item.price) :
  item.url ? 'Ver no site oficial' : 'Referência por confirmar';

function persist() {
  try { localStorage.setItem(key, JSON.stringify(entries)); } catch {}
  counter.textContent = entries.reduce((sum, item) => sum + item.quantity, 0);
}

export function addToBag(selection) {
  if (!selection.length || selection.some(({sku, size}) => !known.has(sku) || !wishlistSizes(known.get(sku)).includes(size))) return false;
  const next = entries.map(row => ({...row}));
  for (const {sku, size} of selection) {
    const match = next.find(row => row.sku === sku && row.size === size);
    if (match) {
      if (match.quantity >= 20) return false;
      match.quantity++;
    } else {
      if (next.length >= 50) return false;
      next.push({sku,size,quantity:1});
    }
  }
  entries = next;
  persist();
  const notice = document.querySelector('#notice');
  notice.textContent = selection.length === 1 ? 'Peça guardada na sacola.' : 'Look guardado na sacola.';
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 2500);
  return true;
}

function render() {
  const priced = entries.filter(row => Number.isFinite(known.get(row.sku).price));
  const subtotal = priced.reduce((sum, row) => sum + known.get(row.sku).price * row.quantity, 0);
  bag.innerHTML = `<div class="dialog-head"><h2 id="bag-title">A tua sacola de styling</h2><button class="icon" data-close aria-label="Fechar sacola">×</button></div>
  <p class="muted">A seleção fica guardada neste navegador. Consulta a disponibilidade na adidas Portugal.</p>
  ${entries.map((row, index) => {
    const item = known.get(row.sku);
    return `<article class="bag-row"><div class="bag-media">${item.image ? `<img src="${item.image}" alt="" width="60" height="80">` : ''}</div><div><a href="${item.url}" target="_blank" rel="noopener">${item.name} ↗</a><p>Tamanho ${row.size} · ${price(item)}</p></div>
    <div class="quantity"><button data-step="-1" data-row="${index}" aria-label="Diminuir quantidade">−</button><span>${row.quantity}</span><button data-step="1" data-row="${index}" aria-label="Aumentar quantidade">+</button></div>
    <button class="icon" data-step="0" data-row="${index}" aria-label="Remover ${item.name}">×</button></article>`;
  }).join('') || '<p>A sacola está vazia.</p>'}
  ${priced.length ? `<p class="subtotal">Subtotal dos preços verificados <strong>${money.format(subtotal)}</strong></p>` : ''}
  <button class="cta" data-export ${entries.length ? '' : 'disabled'}>Descarregar seleção</button>`;
}

document.querySelector('#open-bag').addEventListener('click', () => {
  render();
  bag.showModal();
});
bag.addEventListener('click', event => {
  if (event.target === bag || event.target.closest('[data-close]')) bag.close();
  const change = event.target.closest('[data-step]');
  if (change) {
    const index = Number(change.dataset.row);
    const row = entries[index];
    const step = Number(change.dataset.step);
    row.quantity = Math.min(20, row.quantity + step);
    if (!step || row.quantity < 1) entries.splice(index, 1);
    persist();
    render();
    (bag.querySelector(`[data-row="${index}"][data-step="${step}"]`) ?? bag.querySelector('[data-close]')).focus();
  }
  if (event.target.closest('[data-export]')) {
    const content = ['ADIDAS ORIGINALS · SELEÇÃO MGL', ...entries.map(({sku, size, quantity}) => {
      const item = known.get(sku);
      return `${item.name} · ${sku} · Tamanho ${size} · Quantidade ${quantity}\n${item.url}`;
    })].join('\n\n');
    const url = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}));
    Object.assign(document.createElement('a'), {href:url, download:'selecao-originals.txt'}).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});
persist();
