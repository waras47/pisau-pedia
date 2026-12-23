"use client";

import { useEffect, useRef, useState } from "react";

import { project } from "./projection";
import { ORIGIN, type SalesMapPoint } from "./sales-map";
import { REGION_COLORS } from "./region-colors";
import { WORLD_MAP, type MapRegion } from "./world-map-data";

const [OX, OY] = project(ORIGIN.lat, ORIGIN.lng);

// The generated canvas (0–462) is taller than the land it holds: the dots span
// y≈10–431, so crop the empty bands at top and bottom (marker pulse is ~9px).
const VB_Y = 2;
const VB_H = 432;

/** Gentle upward curve from the workshop to a customer location. */
function arcPath(x: number, y: number): string {
  const mx = (OX + x) / 2;
  const my = (OY + y) / 2;
  const lift = Math.min(160, Math.hypot(x - OX, y - OY) * 0.3);
  return `M${OX.toFixed(1)} ${OY.toFixed(1)}Q${mx.toFixed(1)} ${(my - lift).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
}

export function placeLabel(p: Pick<SalesMapPoint, "city" | "country">): string {
  return [p.city, p.country].filter(Boolean).join(", ");
}

/** Dotted world map with the workshop, an arc and a pulsing marker per location. */
export function WorldMapSvg({ points, label }: { points: SalesMapPoint[]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  // Markers are drawn in viewBox units; on a narrow screen the map shrinks,
  // so grow them (up to 2.4×) to stay visible and tappable.
  const svgRef = useRef<SVGSVGElement>(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry?.contentRect.width ?? 0;
      if (w > 0) setK(Math.min(2.4, Math.max(1, 900 / w)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const projected = points.map((p) => ({ ...p, xy: project(p.lat, p.lng) }));
  const activePoint = active !== null ? projected[active] : null;

  return (
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 ${VB_Y} ${WORLD_MAP.width} ${VB_H}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={`${label}: ${projected.map(placeLabel).join("; ")}`}
        >
          {(Object.keys(WORLD_MAP.dotsByRegion) as MapRegion[]).map((region) => (
            <path
              key={region}
              d={WORLD_MAP.dotsByRegion[region]}
              stroke={REGION_COLORS[region]}
              strokeOpacity={0.5}
              strokeWidth={3.4}
              strokeLinecap="round"
            />
          ))}

          <g fill="none" className="stroke-copper/45" strokeWidth={1.2 * k} strokeDasharray={`${3 * k} ${4 * k}`}>
            {projected.map((p, i) => (
              <path key={`arc-${i}`} d={arcPath(p.xy[0], p.xy[1])} className={active === i ? "stroke-copper" : undefined} />
            ))}
          </g>

          {projected.map((p, i) => (
            <g
              key={`pt-${i}`}
              transform={`translate(${p.xy[0].toFixed(1)} ${p.xy[1].toFixed(1)})`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive((cur) => (cur === i ? null : cur))}
              className="cursor-default"
            >
              <circle r={14 * k} fill="transparent" />
              <circle
                r={9 * k}
                className="fill-copper/30 motion-safe:animate-ping"
                style={{ transformBox: "fill-box", transformOrigin: "center", animationDuration: "2.4s" }}
              />
              <circle r={4.5 * k} className="fill-copper stroke-surface" strokeWidth={1.5 * k} />
              <title>{placeLabel(p)}</title>
            </g>
          ))}

          {/* Workshop */}
          <g transform={`translate(${OX.toFixed(1)} ${OY.toFixed(1)})`}>
            <circle r={6 * k} className="fill-foreground stroke-surface" strokeWidth={2 * k} />
            <title>Pisaupedia — Bekasi, Indonesia</title>
          </g>
        </svg>

        {activePoint ? (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded bg-foreground px-2.5 py-1 text-xs font-medium text-background shadow"
            style={{
              left: `${(activePoint.xy[0] / WORLD_MAP.width) * 100}%`,
              top: `calc(${((activePoint.xy[1] - VB_Y) / VB_H) * 100}% - 12px)`,
            }}
          >
            {placeLabel(activePoint)}
          </div>
        ) : null}
      </div>

  );
}
