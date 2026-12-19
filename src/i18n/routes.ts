import type { Locale, RouteKey } from './types';

export const ROUTE_PATHS: Record<RouteKey, Record<Locale, string>> = {
  home: {
    en: '/',
    id: '/id/',
  },
  experiments: {
    en: '/experiments',
    id: '/id/eksperimen',
  },
  workbench: {
    en: '/workbench',
    id: '/id/workbench',
  },
  notes: {
    en: '/notes',
    id: '/id/catatan',
  },
  about: {
    en: '/about',
    id: '/id/tentang',
  },
};

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned === '/id' ? '/id/' : cleaned;
}

export function getLocalizedPath(route: RouteKey, locale: Locale): string {
  return ROUTE_PATHS[route][locale];
}

export function getExperimentPath(slug: string, locale: Locale): string {
  return locale === 'id' ? `/id/eksperimen/${slug}` : `/experiments/${slug}`;
}

export function detectRouteKey(pathname: string): RouteKey {
  const normalized = normalizePath(pathname);
  if (
    normalized.startsWith('/experiments/') ||
    normalized.startsWith('/id/eksperimen/')
  ) {
    return 'experiments';
  }
  for (const [key, locales] of Object.entries(ROUTE_PATHS) as [
    RouteKey,
    Record<Locale, string>,
  ][]) {
    if (
      normalizePath(locales.en) === normalized ||
      normalizePath(locales.id) === normalized
    ) {
      return key;
    }
  }
  return 'home';
}

export function getAlternateLocalePath(
  currentPathname: string,
  targetLocale: Locale
): string {
  const normalized = normalizePath(currentPathname);
  const enExpMatch = normalized.match(/^\/experiments\/([^/]+)$/);
  if (enExpMatch) {
    return getExperimentPath(enExpMatch[1], targetLocale);
  }
  const idExpMatch = normalized.match(/^\/id\/eksperimen\/([^/]+)$/);
  if (idExpMatch) {
    return getExperimentPath(idExpMatch[1], targetLocale);
  }
  const routeKey = detectRouteKey(normalized);
  return getLocalizedPath(routeKey, targetLocale);
}
