import { renderG65 } from './tabs/g65.js';
import { renderMcodes } from './tabs/mcodes.js';
import { renderGcodes } from './tabs/gcodes.js';
import { renderGeometry } from './tabs/geometry.js';
import { renderSettings } from './tabs/settings.js';
import { escapeHtml } from './utils.js';

const TABS = {
  g65: { render: renderG65 },
  mcodes: { render: renderMcodes },
  gcodes: { render: renderGcodes },
  geometry: { render: renderGeometry },
  settings: { render: renderSettings, noTab: true },
};

async function switchTab(name) {
  const tab = TABS[name];
  if (!tab) return;
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active', !tab.noTab && b.dataset.tab === name);
  });
  const view = document.getElementById('view');
  view.innerHTML = '';
  try {
    await tab.render(view);
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="result"><div class="error">Ошибка: ${escapeHtml(err.message)}</div></div>`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  });
  document.getElementById('btn-settings').addEventListener('click', () => switchTab('settings'));
  switchTab('g65');
});

// Строго как в эталоне
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW:', e));
  });
      }
