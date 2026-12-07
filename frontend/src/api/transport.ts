import type { RouteSearchParams, RouteSearchResult } from '../types.ts';

const API_BASE = import.meta.env.VITE_API_URL || '';

export async function fetchRoutes({
  origin,
  destination,
  unit,
  originBudget,
  destBudget,
}: RouteSearchParams): Promise<{ data: RouteSearchResult }> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/routes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin, destination, unit, originBudget, destBudget }),
    });
  } catch {
    // The browser's own text ("Failed to fetch", "Load failed") is English
    // and differs per browser. The user sees one Spanish sentence instead.
    throw new Error('Sin conexión con el servidor. Revisá tu conexión y probá de nuevo.');
  }
  if (!res.ok) {
    // The backend answers in English ("Failed to find routes") or with a
    // bare status. Neither is for the user.
    throw new Error(
      res.status === 400
        ? 'Faltan el origen o el destino.'
        : 'No se pudieron buscar las líneas. Probá de nuevo en un momento.',
    );
  }
  return res.json() as Promise<{ data: RouteSearchResult }>;
}
