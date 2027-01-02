import { WORLD_MAP } from "./world-map-data";

/**
 * Natural Earth projection (same formula as d3-geo's geoNaturalEarth1), with
 * the scale/translate the dotted map was generated with — so a marker lands
 * on the right dot. Returns viewBox coordinates.
 */
export function project(lat: number, lng: number): [number, number] {
  const l = (lng * Math.PI) / 180;
  const p = (lat * Math.PI) / 180;
  const p2 = p * p;
  const p4 = p2 * p2;
  const x = l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)));
  const y = p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)));
  return [WORLD_MAP.translate[0] + WORLD_MAP.scale * x, WORLD_MAP.translate[1] - WORLD_MAP.scale * y];
}
