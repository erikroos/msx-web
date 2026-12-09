const E_THRESHOLD_HIGH = 1e15;
const E_THRESHOLD_LOW = 1e-4;

export function formatNumber(n: number): string {
  if (Number.isNaN(n)) return ' NaN ';
  if (n === Number.POSITIVE_INFINITY) return ' Infinity ';
  if (n === Number.NEGATIVE_INFINITY) return '-Infinity ';

  const normalized = Object.is(n, -0) ? 0 : n;
  const sign = normalized < 0 ? '-' : ' ';
  const absN = Math.abs(normalized);

  let body: string;
  if (absN === 0) {
    body = '0';
  } else if (absN >= E_THRESHOLD_HIGH || absN < E_THRESHOLD_LOW) {
    body = formatExponential(absN);
  } else {
    body = formatPlain(absN);
  }

  return `${sign}${body} `;
}

function formatPlain(absN: number): string {
  // Number.toString toont de kortste round-trip-representatie — precies wat
  // we willen om precisie-artefacten uit IEEE 754 zichtbaar te laten
  // (bv. 0.1 + 0.2 -> "0.30000000000000004") en tegelijk netjes ".5" te geven.
  // Voor waardes binnen [1e-4, 1e15) gebruikt toString nooit exponentiële vorm.
  let s = absN.toString();
  if (s.startsWith('0.')) s = s.slice(1);
  return s;
}

function formatExponential(absN: number): string {
  const exp = Math.floor(Math.log10(absN));
  const mantissa = absN / 10 ** exp;
  let mantissaStr = mantissa.toPrecision(15);
  if (mantissaStr.includes('.')) {
    mantissaStr = mantissaStr.replace(/0+$/, '');
    if (mantissaStr.endsWith('.')) mantissaStr = mantissaStr.slice(0, -1);
  }
  const expSign = exp >= 0 ? '+' : '-';
  const expAbs = Math.abs(exp).toString().padStart(2, '0');
  return `${mantissaStr}E${expSign}${expAbs}`;
}
