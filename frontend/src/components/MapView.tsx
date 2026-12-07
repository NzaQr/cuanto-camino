import React from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  GeoJSON,
  Polyline,
  CircleMarker,
  Pane,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import type { LatLng, FoundRoute, WalkArea, WalkUnit } from "../types.ts";
import { formatWalk, estimatedRadiusMeters } from "../walk.ts";
import { prefersReducedMotion } from "../motion.ts";
import { routeKey, routeLabel } from "../route.ts";
import MapControls from "./MapControls.tsx";
import { useUserLocation, UserLocationLayer } from "./UserLocation.tsx";
import "./MapView.css";

const COORD_EPSILON = 1e-6;

function sameLatLng(a: LatLng, b: LatLng): boolean {
  return (
    Math.abs(a.lat - b.lat) < COORD_EPSILON &&
    Math.abs(a.lng - b.lng) < COORD_EPSILON
  );
}

interface WalkAreaLayerProps {
  center: LatLng;
  unit: WalkUnit;
  budget: number;
  /** Last search answer for this side. Used only when it matches center and minutes. */
  area: WalkArea | null;
  color: string;
}

/**
 * The walk area around a point. After a search with a walk provider this is
 * the real isochrone polygon. Before a search, or without a provider, it is a
 * circle sized from the walk budget at 4.5 km/h.
 */
function WalkAreaLayer({ center, unit, budget, area, color }: WalkAreaLayerProps) {
  const pathOptions = {
    color,
    fillColor: color,
    fillOpacity: 0.1,
    weight: 2,
    opacity: 0.85,
  };
  const current =
    area && area.unit === unit && area.budget === budget && sameLatLng(area.center, center)
      ? area
      : null;

  if (current?.polygon) {
    return (
      <GeoJSON
        key={`area-${center.lat}-${center.lng}-${unit}-${budget}`}
        data={current.polygon}
        style={pathOptions}
        interactive={false}
      />
    );
  }
  const radius = current?.radiusMeters ?? estimatedRadiusMeters(unit, budget);
  return (
    <Circle
      key={`circle-${center.lat}-${center.lng}-${radius}`}
      center={[center.lat, center.lng]}
      radius={radius}
      pathOptions={pathOptions}
      interactive={false}
    />
  );
}

const BA_CENTER: [number, number] = [-34.6037, -58.3816];
const ZOOM = 13;

function ZoomControlToTopRight() {
  const map = useMap();
  React.useEffect(() => {
    const zoomControl = L.control.zoom({ position: "topright" });
    zoomControl.addTo(map);
    return () => {
      map.removeControl(zoomControl);
    };
  }, [map]);
  return null;
}

/**
 * Leaflet measures container size once at init. If fonts, 100dvh, or the mobile
 * sheet settle after that, vector layers (Circle SVG paths / markers) can paint
 * at wrong pixel coords until a remount. Invalidate after layout + sheet motion.
 */
function MapLayoutSync({ panelOpen }: { panelOpen: boolean }) {
  const map = useMap();

  const syncSize = React.useCallback(() => {
    const container = map.getContainer();
    if (!container.clientWidth || !container.clientHeight) return;
    map.invalidateSize({ animate: false });
  }, [map]);

  React.useEffect(() => {
    syncSize();
    const raf = requestAnimationFrame(() => {
      syncSize();
      requestAnimationFrame(syncSize);
    });

    window.addEventListener("resize", syncSize);
    window.addEventListener("orientationchange", syncSize);
    const vv = window.visualViewport;
    vv?.addEventListener("resize", syncSize);

    void document.fonts?.ready?.then(() => {
      syncSize();
    });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", syncSize);
      window.removeEventListener("orientationchange", syncSize);
      vv?.removeEventListener("resize", syncSize);
    };
  }, [map, syncSize]);

  React.useEffect(() => {
    const t1 = window.setTimeout(syncSize, 40);
    const t2 = window.setTimeout(syncSize, 280);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [panelOpen, syncSize]);

  return null;
}

const ORIGIN_COLOR = "#0d9488";
const DEST_COLOR = "#e11d48";
/**
 * The route line is drawn in its own pane with `mix-blend-mode: multiply`,
 * so street names on the raster tiles stay readable through it. Multiply
 * keeps dark text dark, but it also turns a near-black line into a mask, so
 * the line needs a mid-tone colour.
 */
const ROUTE_COLOR = "#2563eb";

function createColoredIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: "map-pin",
    html: `<svg class="map-pin-glyph" width="28" height="36" viewBox="0 0 28 36" aria-hidden="true"><path fill="${color}" d="M14 0C7.373 0 2 5.373 2 12c0 8.25 12 24 12 24s12-15.75 12-24C26 5.373 20.627 0 14 0z"/><circle cx="14" cy="12" r="4.5" fill="#fff"/></svg>`,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    popupAnchor: [0, -30],
  });
}

const originIcon = createColoredIcon(ORIGIN_COLOR);
const destIcon = createColoredIcon(DEST_COLOR);

interface ClickHandlerProps {
  /** With origin and destination set, a tap only pans the map. */
  locked: boolean;
  onMapClick: (latlng: LatLng) => void;
}

function ClickHandler({ locked, onMapClick }: ClickHandlerProps) {
  useMapEvents({
    click(e) {
      if (locked) return;
      // A click on a control that React removed on that same click
      // reaches the map with a detached target. It is not a map tap.
      const target = e.originalEvent.target as Node | null;
      if (target && !target.isConnected) return;
      onMapClick(e.latlng);
    },
  });
  return null;
}

interface MapChromeProps {
  pointsLocked: boolean;
  onResetPoints: () => void;
}

/** Corner buttons plus the user's own position. Needs the map context. */
function MapChrome({ pointsLocked, onResetPoints }: MapChromeProps) {
  const { status, position, error, toggle } = useUserLocation();
  return (
    <>
      <MapControls
        locationStatus={status}
        locationError={error}
        onToggleLocation={toggle}
        pointsLocked={pointsLocked}
        onResetPoints={onResetPoints}
      />
      <UserLocationLayer position={position} />
    </>
  );
}

interface FitBoundsProps {
  origin: LatLng | null;
  destination: LatLng | null;
  selectedRoute: FoundRoute | null;
}

/** True when the point is out of view or something on top of the map hides it. */
function isHiddenOnMap(map: L.Map, point: LatLng): boolean {
  if (!map.getBounds().contains([point.lat, point.lng])) return true;
  const container = map.getContainer();
  const rect = container.getBoundingClientRect();
  const p = map.latLngToContainerPoint([point.lat, point.lng]);
  const top = document.elementFromPoint(rect.left + p.x, rect.top + p.y);
  return top !== null && !container.contains(top);
}

function FitBounds({ origin, destination, selectedRoute }: FitBoundsProps) {
  const map = useMap();

  React.useEffect(() => {
    if (origin && destination) {
      map.fitBounds(
        [
          [origin.lat, origin.lng],
          [destination.lat, destination.lng],
        ],
        {
          padding: [48, 72],
          maxZoom: 17,
          animate: !prefersReducedMotion(),
        },
      );
      // fitBounds can leave SVG overlays one frame stale on first pairing
      requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    } else if (origin && isHiddenOnMap(map, origin)) {
      // Origin from an address or "use my location" can be off screen
      // or under the panel.
      const zoom = Math.max(map.getZoom(), 15);
      // Reduced motion: jump there. A fly is a zoom-out, pan and zoom-in.
      if (prefersReducedMotion()) map.setView([origin.lat, origin.lng], zoom, { animate: false });
      else map.flyTo([origin.lat, origin.lng], zoom, { duration: 0.8 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoute, origin, destination]);

  return null;
}

interface RoutePolylinesProps {
  routes: FoundRoute[];
  selectedLine: string | null;
}

function RoutePolylines({ routes, selectedLine }: RoutePolylinesProps) {
  const selected = selectedLine
    ? routes.find((r) => routeKey(r) === selectedLine)
    : null;
  if (!selected || selected.shape.length === 0) return null;
  return (
    <Pane name="route" style={{ zIndex: 390, mixBlendMode: "multiply" }}>
      <Polyline
        key={selectedLine}
        positions={selected.shape}
        interactive={false}
        pathOptions={{ color: ROUTE_COLOR, weight: 6, opacity: 0.85 }}
      />
    </Pane>
  );
}

interface MapViewProps {
  origin: LatLng | null;
  destination: LatLng | null;
  walkUnit: WalkUnit;
  originBudget: number;
  destBudget: number;
  originArea: WalkArea | null;
  destArea: WalkArea | null;
  routes: FoundRoute[];
  selectedLine: string | null;
  panelOpen: boolean;
  onMapClick: (latlng: LatLng) => void;
  onResetPoints: () => void;
}

function MapView({
  origin,
  destination,
  walkUnit,
  originBudget,
  destBudget,
  originArea,
  destArea,
  routes,
  selectedLine,
  panelOpen,
  onMapClick,
  onResetPoints,
}: MapViewProps) {
  const pointsLocked = Boolean(origin && destination);
  const hasRoutes = routes && routes.length > 0;
  const selectedRoute = hasRoutes
    ? (routes.find((r) => routeKey(r) === selectedLine) ?? null)
    : null;

  const foundBoardStops = hasRoutes
    ? [...new Map(routes.map((r) => [r.boardStop.id, r.boardStop])).values()]
    : [];
  const foundAlightStops = hasRoutes
    ? [...new Map(routes.map((r) => [r.alightStop.id, r.alightStop])).values()]
    : [];

  const tileUrl = import.meta.env.VITE_STADIAMAPS_API_KEY
    ? `https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png?api_key=${import.meta.env.VITE_STADIAMAPS_API_KEY}`
    : "https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png";

  return (
    <MapContainer
      center={BA_CENTER}
      zoom={ZOOM}
      style={{ width: "100%", height: "100%" }}
      zoomControl={false}
    >
      <ZoomControlToTopRight />
      <MapLayoutSync panelOpen={panelOpen} />
      <TileLayer
        attribution='&copy; <a href="https://stadiamaps.com/" target="_blank">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'
        url={tileUrl}
      />
      <ClickHandler locked={pointsLocked} onMapClick={onMapClick} />
      <MapChrome pointsLocked={pointsLocked} onResetPoints={onResetPoints} />
      <FitBounds
        origin={origin}
        destination={destination}
        selectedRoute={selectedRoute}
      />

      {origin ? (
        <>
          <Marker
            position={[origin.lat, origin.lng]}
            icon={originIcon}
            zIndexOffset={200}
          >
            <Popup>
              <strong>Origen</strong>
              <br />
              {origin.lat.toFixed(5)}, {origin.lng.toFixed(5)}
            </Popup>
          </Marker>
          <WalkAreaLayer
            center={origin}
            unit={walkUnit}
            budget={originBudget}
            area={originArea}
            color={ORIGIN_COLOR}
          />
        </>
      ) : null}

      {destination ? (
        <>
          <Marker
            position={[destination.lat, destination.lng]}
            icon={destIcon}
            zIndexOffset={210}
          >
            <Popup>
              <strong>Destino</strong>
              <br />
              {destination.lat.toFixed(5)}, {destination.lng.toFixed(5)}
            </Popup>
          </Marker>
          <WalkAreaLayer
            center={destination}
            unit={walkUnit}
            budget={destBudget}
            area={destArea}
            color={DEST_COLOR}
          />
        </>
      ) : null}

      {hasRoutes ? (
        <RoutePolylines routes={routes} selectedLine={selectedLine} />
      ) : null}

      {foundBoardStops.map((s) => (
        <CircleMarker
          key={`board-${s.id}`}
          center={[s.lat, s.lng]}
          radius={4}
          pathOptions={{
            color: ORIGIN_COLOR,
            fillColor: ORIGIN_COLOR,
            fillOpacity: 0.75,
            weight: 1,
          }}
        >
          <Popup>
            {s.name.trim() || 'Parada sin nombre'}
            <br />
            <small>Subida | a {formatWalk(s)} del origen</small>
          </Popup>
        </CircleMarker>
      ))}

      {foundAlightStops.map((s) => (
        <CircleMarker
          key={`alight-${s.id}`}
          center={[s.lat, s.lng]}
          radius={4}
          pathOptions={{
            color: DEST_COLOR,
            fillColor: DEST_COLOR,
            fillOpacity: 0.75,
            weight: 1,
          }}
        >
          <Popup>
            {s.name.trim() || 'Parada sin nombre'}
            <br />
            <small>Bajada | a {formatWalk(s)} del destino</small>
          </Popup>
        </CircleMarker>
      ))}

      {selectedRoute ? (
        <>
          <CircleMarker
            center={[selectedRoute.boardStop.lat, selectedRoute.boardStop.lng]}
            radius={8}
            pathOptions={{
              color: ROUTE_COLOR,
              fillColor: "#ffffff",
              fillOpacity: 1,
              weight: 3,
            }}
          >
            <Popup>
              <strong>Subida | {routeLabel(selectedRoute)}</strong>
              <br />
              {selectedRoute.boardStop.name.trim() || 'Parada sin nombre'}
              <br />
              <small>
                A {formatWalk(selectedRoute.boardStop)} de tu origen
              </small>
            </Popup>
          </CircleMarker>
          <CircleMarker
            center={[
              selectedRoute.alightStop.lat,
              selectedRoute.alightStop.lng,
            ]}
            radius={8}
            pathOptions={{
              color: ROUTE_COLOR,
              fillColor: "#ffffff",
              fillOpacity: 1,
              weight: 3,
            }}
          >
            <Popup>
              <strong>Bajada | {routeLabel(selectedRoute)}</strong>
              <br />
              {selectedRoute.alightStop.name.trim() || 'Parada sin nombre'}
              <br />
              <small>
                A {formatWalk(selectedRoute.alightStop)} de tu destino
              </small>
            </Popup>
          </CircleMarker>
        </>
      ) : null}
    </MapContainer>
  );
}

export default MapView;
