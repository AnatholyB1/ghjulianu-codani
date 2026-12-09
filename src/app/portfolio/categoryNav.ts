/**
 * Single entry point for switching category (contract C3, D-12).
 *
 * Today: client-side navigation + focus on the page title (D-13; the title lives in the persistent
 * portfolio layout, so it keeps the focus across the route change). Phase 16 wraps this function to play
 * the 3-photo transition before/while navigating: keep every caller going through it.
 */
export interface CategoryRouter {
  push: (href: string, options?: { scroll?: boolean }) => void;
}

export const PORTFOLIO_TITLE_ID = 'portfolio-title';

/** `slug` selects the category; the default category (EVENTS) lives at /portfolio, never /portfolio/<slug>. */
export function navigateToCategory(slug: string, router: CategoryRouter, isDefault = false): void {
  router.push(isDefault ? '/portfolio' : `/portfolio/${encodeURIComponent(slug)}`);
  if (typeof document !== 'undefined') {
    document.getElementById(PORTFOLIO_TITLE_ID)?.focus({ preventScroll: true });
  }
}
