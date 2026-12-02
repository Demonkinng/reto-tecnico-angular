export interface Product {
  id: string;
  name: string;
  description: string;
  logo: string;
  date_release: string;
  date_revision: string;
}

export function today(): string {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

export function revisionDate(release: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(release)) return '';
  const [year, month, day] = release.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year + 1, month, 0)).getUTCDate();
  return [year + 1, month, Math.min(day, lastDay)]
    .map(part => String(part).padStart(2, '0')).join('-');
}

export function displayDate(value: string): string {
  return value.slice(0, 10).split('-').reverse().join('/');
}
