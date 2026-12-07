import type { FoundRoute } from './types.ts';

/**
 * Identity of a found route. GTFS `route_short_name` can be empty, and the
 * same short name can belong to two agencies, so the line alone is not unique.
 */
export function routeKey(route: FoundRoute): string {
  return `${route.line}\u0000${route.routeName}`;
}

/** "Línea 152", or the long name when the route has no short name. */
export function routeLabel(route: FoundRoute): string {
  const line = route.line.trim();
  return line ? `Línea ${line}` : route.routeName.trim() || 'Línea sin número';
}
