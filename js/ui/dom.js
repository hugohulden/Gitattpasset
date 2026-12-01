// Små DOM-hjälpare.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected') el[k] = !!v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) { while (el.firstChild) el.firstChild.remove(); return el; }

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtMinutes(sec) {
  const m = Math.round(sec / 60);
  return m === 1 ? '1 minut' : `${m} minuter`;
}

let toastTimer = null;
export function toast(msg, ms = 2600) {
  let el = document.getElementById('toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/** Select med alternativ [{value,label}] eller [[value,label]]. */
export function select(options, value, onChange, attrs = {}) {
  const el = h('select', attrs, options.map((o) => {
    const [v, l] = Array.isArray(o) ? o : [o.value, o.label];
    return h('option', { value: v, selected: String(v) === String(value) }, l);
  }));
  el.addEventListener('change', () => onChange(el.value));
  return el;
}

export function field(label, control, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint ? h('small', { class: 'hint' }, hint) : null);
}

/** Stort sifferval med − och +. */
export function stepper({ value, min = 0, max = 999, step = 1, bigStep = null, label = '', onChange, unit = '' }) {
  let v = value;
  const out = h('output', { class: 'stepper-value', 'aria-live': 'polite' });
  const set = (nv) => { v = Math.max(min, Math.min(max, nv)); out.textContent = `${v}${unit}`; onChange?.(v); };
  out.textContent = `${v}${unit}`;
  const btn = (txt, d, aria) => h('button', { class: 'btn round', type: 'button', 'aria-label': aria, onclick: () => set(v + d) }, txt);
  const el = h('div', { class: 'stepper', role: 'group', 'aria-label': label },
    bigStep ? btn(`−${bigStep}`, -bigStep, `Minska ${bigStep}`) : null,
    btn('−', -step, `Minska ${label}`), out, btn('+', step, `Öka ${label}`),
    bigStep ? btn(`+${bigStep}`, bigStep, `Öka ${bigStep}`) : null);
  el.set = (nv) => { v = nv; out.textContent = `${v}${unit}`; };
  el.get = () => v;
  return el;
}
