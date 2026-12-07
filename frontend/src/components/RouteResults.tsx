import React, { memo } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Bus01Icon, WalkingIcon } from "@hugeicons/core-free-icons";
import type { BoardAlightStop, FoundRoute } from "../types.ts";
import { formatWalk, formatWalkShort } from "../walk.ts";
import { routeKey, routeLabel } from "../route.ts";
import "./RouteResults.css";

/** Badge text longer than this gets the compact style (two lines, smaller type). */
const LONG_LINE_CHARS = 4;

function StopRow({ stop, kind }: { stop: BoardAlightStop; kind: "origin" | "dest" }) {
  const name = stop.name.trim();
  return (
    <div className="stop-row">
      <span className={`stop-dot ${kind}`} />
      <span className={`stop-name${name ? "" : " is-unnamed"}`} title={name || undefined}>
        {name || "Parada sin nombre"}
      </span>
      <span className="stop-walk">{formatWalk(stop)}</span>
    </div>
  );
}

interface RouteCardProps {
  route: FoundRoute;
  isSelected: boolean;
  onSelect: (line: string | null) => void;
}

const RouteCard = memo(function RouteCard({
  route,
  isSelected,
  onSelect,
}: RouteCardProps) {
  const line = route.line.trim();
  const description = (route.routeDesc || route.routeName).trim();
  // The backend falls back to the line when GTFS has no long name. The same
  // text twice says nothing.
  const showDescription = description !== "" && description !== line;
  return (
    <button
      className={`route-card ${isSelected ? "selected" : ""}`}
      onClick={() => onSelect(isSelected ? null : routeKey(route))}
      type="button"
      aria-pressed={isSelected}
      aria-label={routeLabel(route)}
    >
      <div className={`route-line-badge${line.length > LONG_LINE_CHARS ? " is-long" : ""}`}>
        {line || (
          <HugeiconsIcon icon={Bus01Icon} size={20} color="currentColor" strokeWidth={1.75} aria-hidden="true" />
        )}
      </div>

      <div className="route-info">
        {showDescription ? (
          <div className="route-name" title={description}>
            {description}
          </div>
        ) : null}

        <div className="route-stops">
          <StopRow stop={route.boardStop} kind="origin" />
          <div className="stop-connector" />
          <StopRow stop={route.alightStop} kind="dest" />
        </div>

        <div className="route-walk-total">
          <HugeiconsIcon icon={WalkingIcon} size={12} color="currentColor" strokeWidth={1.75} className="walk-icon" />
          <span>
            {formatWalkShort(route.boardStop)} al subir ·{" "}
            {formatWalkShort(route.alightStop)} al bajar
          </span>
        </div>
      </div>
    </button>
  );
});

interface RouteResultsProps {
  routes: FoundRoute[];
  selectedLine: string | null;
  onSelectLine: (line: string | null) => void;
}

function RouteResults({
  routes,
  selectedLine,
  onSelectLine,
}: RouteResultsProps) {
  return (
    <div className="route-results">
      <div className="results-header">
        <span className="results-count">
          {routes.length} línea{routes.length !== 1 ? "s" : ""}
        </span>
        <span className="results-hint">Tocá una para ver el recorrido</span>
      </div>
      <div className="results-list">
        {routes.map((route) => (
          <RouteCard
            key={routeKey(route)}
            route={route}
            isSelected={selectedLine === routeKey(route)}
            onSelect={onSelectLine}
          />
        ))}
      </div>
    </div>
  );
}

export default RouteResults;
