import { fmt, parseNum, escapeHtml } from '../utils.js';

export function renderGeometry(container) {
  container.innerHTML = `
    <div class="geometry">
      <div class="triangle-wrap">
        <svg viewBox="0 0 400 300" class="triangle" aria-hidden="true">
          <polygon points="50,250 350,250 50,50" fill="none" stroke="#6b7280" stroke-width="3"/>
          <polyline points="50,228 72,228 72,250" fill="none" stroke="#6b7280" stroke-width="2"/>
          <text x="200" y="282" text-anchor="middle" class="label">a</text>
          <text x="28" y="155" text-anchor="middle" class="label">b</text>
          <text x="215" y="138" text-anchor="middle" class="label">c</text>
          <text x="78" y="82" text-anchor="middle" class="label">α</text>
          <text x="322" y="238" text-anchor="middle" class="label">β</text>
        </svg>
      </div>

      <div class="fields">
        <label><span>a</span><input type="text" inputmode="decimal" id="geo-a" placeholder="катет"></label>
        <label><span>b</span><input type="text" inputmode="decimal" id="geo-b" placeholder="катет"></label>
        <label><span>c</span><input type="text" inputmode="decimal" id="geo-c" placeholder="гипотенуза"></label>
        <label><span>α</span><input type="text" inputmode="decimal" id="geo-alpha" placeholder="угол, °"></label>
        <label><span>β</span><input type="text" inputmode="decimal" id="geo-beta" placeholder="угол, °"></label>
      </div>

      <div class="actions">
        <button id="geo-calc" class="btn primary">Рассчитать</button>
        <button id="geo-clear" class="btn">Очистить</button>
      </div>

      <div id="geo-result" class="result"></div>
    </div>
  `;

  const $ = (id) => document.getElementById(id);
  const inputs = {
    a: $('geo-a'),
    b: $('geo-b'),
    c: $('geo-c'),
    alpha: $('geo-alpha'),
    beta: $('geo-beta'),
  };
  const out = $('geo-result');

  $('geo-calc').addEventListener('click', () => {
    const values = {};
    for (const k in inputs) values[k] = parseNum(inputs[k].value);
    try {
      const r = solve(values);
      out.innerHTML = renderResult(r);
    } catch (err) {
      out.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  });

  $('geo-clear').addEventListener('click', () => {
    for (const k in inputs) inputs[k].value = '';
    out.innerHTML = '';
    inputs.a.focus();
  });
}

function solve(v) {
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;

  const pairs = [
    ['a', 'b'], ['a', 'c'], ['b', 'c'],
    ['a', 'alpha'], ['a', 'beta'],
    ['b', 'alpha'], ['b', 'beta'],
    ['c', 'alpha'], ['c', 'beta'],
  ];

  if (v.alpha != null && (v.alpha <= 0 || v.alpha >= 90)) {
    throw new Error('α должно быть больше 0 и меньше 90°');
  }
  if (v.beta != null && (v.beta <= 0 || v.beta >= 90)) {
    throw new Error('β должно быть больше 0 и меньше 90°');
  }
  if (v.alpha != null && v.beta != null && Math.abs(v.alpha + v.beta - 90) > 0.01) {
    throw new Error('Сумма α и β должна быть 90°');
  }
  if (v.a != null && v.a <= 0) throw new Error('a должно быть > 0');
  if (v.b != null && v.b <= 0) throw new Error('b должно быть > 0');
  if (v.c != null && v.c <= 0) throw new Error('c должно быть > 0');

  const pair = pairs.find(([x, y]) => v[x] != null && v[y] != null);
  if (!pair) {
    if (v.alpha != null && v.beta != null) {
      throw new Error('Нужна хотя бы одна сторона (a, b или c)');
    }
    throw new Error('Заполните минимум два поля');
  }

  const computed = [];
  const push = (key, value, formula, expr, unit = '') => {
    if (v[key] == null) {
      v[key] = value;
      computed.push({ key, value, formula, expr, unit });
    }
  };

  const [x, y] = pair;

  if (x === 'a' && y === 'b') {
    push('c', Math.hypot(v.a, v.b), '√(a² + b²)', `√(${fmt(v.a)}² + ${fmt(v.b)}²)`);
    push('alpha', deg(Math.atan2(v.a, v.b)), 'arctan(a / b)', `arctan(${fmt(v.a)} / ${fmt(v.b)})`, '°');
    push('beta', 90 - v.alpha, '90° − α', `90° − ${fmt(v.alpha)}°`, '°');
  } else if (x === 'a' && y === 'c') {
    if (v.c <= v.a) throw new Error('Гипотенуза c должна быть больше катета a');
    push('b', Math.sqrt(v.c * v.c - v.a * v.a), '√(c² − a²)', `√(${fmt(v.c)}² − ${fmt(v.a)}²)`);
    push('alpha', deg(Math.asin(v.a / v.c)), 'arcsin(a / c)', `arcsin(${fmt(v.a)} / ${fmt(v.c)})`, '°');
    push('beta', 90 - v.alpha, '90° − α', `90° − ${fmt(v.alpha)}°`, '°');
  } else if (x === 'b' && y === 'c') {
    if (v.c <= v.b) throw new Error('Гипотенуза c должна быть больше катета b');
    push('a', Math.sqrt(v.c * v.c - v.b * v.b), '√(c² − b²)', `√(${fmt(v.c)}² − ${fmt(v.b)}²)`);
    push('beta', deg(Math.asin(v.b / v.c)), 'arcsin(b / c)', `arcsin(${fmt(v.b)} / ${fmt(v.c)})`, '°');
    push('alpha', 90 - v.beta, '90° − β', `90° − ${fmt(v.beta)}°`, '°');
  } else if (x === 'a' && y === 'alpha') {
    push('beta', 90 - v.alpha, '90° − α', `90° − ${fmt(v.alpha)}°`, '°');
    push('b', v.a / Math.tan(rad(v.alpha)), 'a / tan α', `${fmt(v.a)} / tan(${fmt(v.alpha)}°)`);
    push('c', v.a / Math.sin(rad(v.alpha)), 'a / sin α', `${fmt(v.a)} / sin(${fmt(v.alpha)}°)`);
  } else if (x === 'a' && y === 'beta') {
    push('alpha', 90 - v.beta, '90° − β', `90° − ${fmt(v.beta)}°`, '°');
    push('b', v.a * Math.tan(rad(v.beta)), 'a · tan β', `${fmt(v.a)} · tan(${fmt(v.beta)}°)`);
    push('c', v.a / Math.cos(rad(v.beta)), 'a / cos β', `${fmt(v.a)} / cos(${fmt(v.beta)}°)`);
  } else if (x === 'b' && y === 'alpha') {
    push('beta', 90 - v.alpha, '90° − α', `90° − ${fmt(v.alpha)}°`, '°');
    push('a', v.b * Math.tan(rad(v.alpha)), 'b · tan α', `${fmt(v.b)} · tan(${fmt(v.alpha)}°)`);
    push('c', v.b / Math.cos(rad(v.alpha)), 'b / cos α', `${fmt(v.b)} / cos(${fmt(v.alpha)}°)`);
  } else if (x === 'b' && y === 'beta') {
    push('alpha', 90 - v.beta, '90° − β', `90° − ${fmt(v.beta)}°`, '°');
    push('a', v.b / Math.tan(rad(v.beta)), 'b / tan β', `${fmt(v.b)} / tan(${fmt(v.beta)}°)`);
    push('c', v.b / Math.sin(rad(v.beta)), 'b / sin β', `${fmt(v.b)} / sin(${fmt(v.beta)}°)`);
  } else if (x === 'c' && y === 'alpha') {
    push('beta', 90 - v.alpha, '90° − α', `90° − ${fmt(v.alpha)}°`, '°');
    push('a', v.c * Math.sin(rad(v.alpha)), 'c · sin α', `${fmt(v.c)} · sin(${fmt(v.alpha)}°)`);
    push('b', v.c * Math.cos(rad(v.alpha)), 'c · cos α', `${fmt(v.c)} · cos(${fmt(v.alpha)}°)`);
  } else if (x === 'c' && y === 'beta') {
    push('alpha', 90 - v.beta, '90° − β', `90° − ${fmt(v.beta)}°`, '°');
    push('a', v.c * Math.cos(rad(v.beta)), 'c · cos β', `${fmt(v.c)} · cos(${fmt(v.beta)}°)`);
    push('b', v.c * Math.sin(rad(v.beta)), 'c · sin β', `${fmt(v.c)} · sin(${fmt(v.beta)}°)`);
  } else {
    throw new Error('Не удалось определить пару значений');
  }

  for (const k of ['a', 'b', 'c', 'alpha', 'beta']) {
    if (v[k] == null || !isFinite(v[k]) || v[k] <= 0) {
      throw new Error('Некорректный результат для ' + k);
    }
  }

  return { values: v, computed };
}

function renderResult({ values, computed }) {
  const order = ['a', 'b', 'c', 'alpha', 'beta'];
  const labels = { a: 'a', b: 'b', c: 'c', alpha: 'α', beta: 'β' };
  const isAngle = { alpha: true, beta: true };

  const valueRows = order.map((k) => {
    const unit = isAngle[k] ? '°' : '';
    return `<div class="value-row"><span class="key">${labels[k]}</span><span>${fmt(values[k])}${unit}</span></div>`;
  }).join('');

  const formulas = computed.map((c) => {
    const unit = c.unit || '';
    return `<div class="formula">${labels[c.key]} = ${c.formula} = ${c.expr} = <span class="result-value">${fmt(c.value)}${unit}</span></div>`;
  }).join('');

  return `
    <h3>Результат</h3>
    <div class="values">${valueRows}</div>
    ${formulas ? `<h4>Формулы</h4>${formulas}` : ''}
  `;
                     }
