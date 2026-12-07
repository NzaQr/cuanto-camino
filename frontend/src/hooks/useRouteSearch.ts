import useSWRMutation from 'swr/mutation';
import { fetchRoutes } from '../api/transport.ts';
import { devFixture } from '../dev/fixtures.ts';
import type {
  FoundRoute,
  RouteSearchParams,
  RouteSearchResult,
  RouteSuggestion,
  Stop,
  WalkArea,
} from '../types.ts';

async function searchRoutesMutator(
  _key: string,
  { arg }: { arg: RouteSearchParams },
): Promise<{ data: RouteSearchResult }> {
  return fetchRoutes(arg);
}

interface UseRouteSearchReturn {
  search: (arg: RouteSearchParams) => Promise<{ data: RouteSearchResult } | undefined>;
  routes: FoundRoute[] | null;
  originStops: Stop[];
  destStops: Stop[];
  originArea: WalkArea | null;
  destArea: WalkArea | null;
  suggestion: RouteSuggestion | null;
  loading: boolean;
  error: string | null;
  reset: () => void;
}

export function useRouteSearch(): UseRouteSearchReturn {
  const { trigger, data, error, isMutating, reset } = useSWRMutation<
    { data: RouteSearchResult },
    Error,
    string,
    RouteSearchParams
  >('/api/routes', searchRoutesMutator, {
    // Errors surface through `error`; callers never need to catch the trigger promise.
    throwOnError: false,
  });

  const fixture = import.meta.env.DEV ? devFixture() : null;
  if (fixture) {
    return {
      search: async () => undefined,
      routes: fixture.routes,
      originStops: [],
      destStops: [],
      originArea: null,
      destArea: null,
      suggestion: fixture.suggestion,
      loading: false,
      error: null,
      reset: () => {},
    };
  }

  const routes = data?.data?.routes ?? null;
  const originStops = data?.data?.originStops ?? [];
  const destStops = data?.data?.destStops ?? [];
  const originArea = data?.data?.originArea ?? null;
  const destArea = data?.data?.destArea ?? null;
  const suggestion = data?.data?.suggestion ?? null;

  return {
    search: trigger,
    routes,
    originStops,
    destStops,
    originArea,
    destArea,
    suggestion,
    loading: isMutating,
    error: error?.message ?? null,
    reset,
  };
}
