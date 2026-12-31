import type { LayerPath } from "./page-sheets";

/** Compares two layers, the losing one first. What no layer holds wins over any layer beside it. */
export function layerOrder(
  layers: readonly LayerPath[]
): (a: LayerPath, b: LayerPath) => number {
  const places = new Map<string, number>();
  for (const layer of layers) {
    for (let length = 1; length <= layer.length; length += 1) {
      const key = layer.slice(0, length).join(".");
      places.set(key, places.get(key) ?? places.size);
    }
  }
  return (a, b) => {
    const shared = a.findIndex((name, index) => name !== b[index]);
    const split = shared === -1 ? a.length : shared;
    const placeOf = (layer: LayerPath): number =>
      layer.length === split
        ? Number.MAX_SAFE_INTEGER
        : (places.get(layer.slice(0, split + 1).join(".")) ?? 0);
    return placeOf(a) - placeOf(b);
  };
}
