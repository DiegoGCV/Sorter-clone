export const DEFAULT_APP_TITLE = 'Sorter-clone';
export const DEFAULT_APP_SUBTITLE = 'Client-side sorter';

export function slugifyTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'sorter-results';
}
