/**
 * Single entry point for switching category (contract C3, D-12).
 *
 * Client-side navigation + focus on the page title (D-13; the title lives in the persistent portfolio layout, so
 * it keeps the focus across the route change). Phase 16 wraps this function: when a transition interceptor is
 * registered (`CategoryTransitionProvider`, mounted by the portfolio layout) it may take over and play the
 * 3-photo transition, calling `go` once the screen is covered. Without an interceptor (no JS, transition off,
 * reduced motion, images not ready) the navigation is exactly the plain one. Keep every caller going through it.
 */
export interface CategoryRouter {
  push: (href: string, options?: { scroll?: boolean }) => void;
}

export const PORTFOLIO_TITLE_ID = 'portfolio-title';

export interface CategoryNavRequest {
  slug: string;
  isDefault: boolean;
  /** Target URL (the default category lives at /portfolio, never /portfolio/<slug>). */
  href: string;
  /** Performs the real navigation (push + focus on the title). Call it exactly once. */
  go: () => void;
}

/** Returns true when it took over the navigation (and will call `go` itself). */
export type CategoryNavInterceptor = (req: CategoryNavRequest) => boolean;

let interceptor: CategoryNavInterceptor | null = null;

/** Registers (or clears, with null) the transition. Returns an unregister function. */
export function setCategoryNavInterceptor(fn: CategoryNavInterceptor | null): () => void {
  interceptor = fn;
  return () => {
    if (interceptor === fn) interceptor = null;
  };
}

/** `slug` selects the category; the default category (EVENTS) lives at /portfolio, never /portfolio/<slug>. */
export function navigateToCategory(slug: string, router: CategoryRouter, isDefault = false): void {
  const href = isDefault ? '/portfolio' : `/portfolio/${encodeURIComponent(slug)}`;
  const go = () => {
    router.push(href);
    if (typeof document !== 'undefined') {
      document.getElementById(PORTFOLIO_TITLE_ID)?.focus({ preventScroll: true });
    }
  };
  let handled = false;
  if (interceptor) {
    try {
      handled = interceptor({ slug, isDefault, href, go });
    } catch {
      handled = false; // a bug in the transition must never block the navigation
    }
  }
  if (!handled) go();
}
