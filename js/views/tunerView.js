import { h } from '../ui/dom.js';
import { createTunerPanel } from '../components/tunerPanel.js';

export function tunerView(root) {
  const t = createTunerPanel();
  root.replaceChildren(h('section', { class: 'view' }, h('h1', {}, 'Stämapparat'),
    h('p', { class: 'hint' }, 'Standardstämning E A D G B E. Nålen visar ±50 cent; inom ±5 cent blir den grön. Mikrofonen kräver att du tillåter den.'), t.el));
  return () => t.destroy();
}
