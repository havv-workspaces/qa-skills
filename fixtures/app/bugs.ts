// Single source of truth for the injected bugs. docs/bugs.md mirrors this list (checked by test/docs.spec.ts).
export type BugKind = 'ui' | 'logic' | 'validation' | 'a11y' | 'navigation' | 'api';

export interface BugInfo {
  id: string;
  kind: BugKind;
  layer: 'FE' | 'BE';
  title: string;
}

export const BUGS: BugInfo[] = [
  { id: 'B01', kind: 'ui', layer: 'FE', title: 'Cart badge does not update after Add to cart' },
  { id: 'B02', kind: 'logic', layer: 'BE', title: 'Cart total ignores quantity' },
  { id: 'B03', kind: 'validation', layer: 'FE', title: 'Quantity below 1 shows no error message' },
  { id: 'B04', kind: 'validation', layer: 'BE', title: 'Register accepts passwords shorter than 8 characters' },
  { id: 'B05', kind: 'a11y', layer: 'FE', title: 'Search input has no accessible label' },
  { id: 'B06', kind: 'a11y', layer: 'FE', title: 'Product images have no alt text' },
  { id: 'B07', kind: 'navigation', layer: 'FE', title: 'Cart nav link points to /carts (404)' },
  { id: 'B08', kind: 'navigation', layer: 'FE', title: 'Login redirects to / instead of /account' },
  { id: 'B09', kind: 'api', layer: 'BE', title: 'Products pagination ignores page parameter' },
  { id: 'B10', kind: 'api', layer: 'BE', title: 'Adding an unknown product returns 200 instead of 404' },
];

export const BUG_IDS = BUGS.map((b) => b.id);

export function parseBugs(spec: string | undefined): Set<string> {
  if (!spec || spec === 'none') return new Set();
  if (spec === 'all') return new Set(BUG_IDS);
  const ids = spec.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
  for (const id of ids) {
    if (!BUG_IDS.includes(id)) throw new Error(`Unknown bug id: ${id}`);
  }
  return new Set(ids);
}
