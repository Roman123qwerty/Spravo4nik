export function fmt(n, digits = 4) {
  if (n == null || !isFinite(n)) return '';
  return String(Number(n.toFixed(digits)));
}

export function parseNum(str) {
  if (str == null) return null;
  const s = String(str).trim().replace(',', '.');
  if (s === '') return null;
  const n = parseFloat(s);
  return isFinite(n) ? n : null;
}

export function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function naturalCompare(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''), 'ru', {
    numeric: true,
    sensitivity: 'base',
  });
}
