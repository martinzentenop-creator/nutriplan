const pad = (n: number) => String(n).padStart(2, '0');
export const dstr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseD = (ds: string) => {
  const [y, m, d] = ds.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => dstr(new Date());
export const shift = (ds: string, n: number) => {
  const d = parseD(ds);
  d.setDate(d.getDate() + n);
  return dstr(d);
};
export function dayLabel(ds: string): string {
  if (ds === today()) return 'Hoy';
  if (ds === shift(today(), -1)) return 'Ayer';
  return parseD(ds).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
}
