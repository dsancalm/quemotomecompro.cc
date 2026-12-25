const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });

export const formatNumber = (value: number) => number.format(value);

/** Minúsculas, sin tildes y con los números en formato de código: "1,60" es 1.60 y "5.000" es 5000. */
export function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)\s*mil\b/g, '$1000')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Trozos de letras o de cifras: "MT-07" y "mt7" dan ["mt", "7"]. */
export function atoms(text: string): string[] {
  const parts = normalize(text).match(/[a-z]+|\d+/g) ?? [];
  return parts.map((part) => part.replace(/^0+(?=\d)/, ''));
}

export function joinList(items: string[]): string {
  const last = items.at(-1) ?? '';
  if (items.length < 2) return last;
  const and = /^h?i(?!e)/i.test(last) ? 'e' : 'y';
  return `${items.slice(0, -1).join(', ')} ${and} ${last}`;
}
