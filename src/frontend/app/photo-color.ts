import type { PhotoAdjustment } from "./api";

export const photoFilters = ["Sin filtro", "Nítido", "Tarde cálida", "Suave"];

export function colorPixels(data: Uint8ClampedArray, view: PhotoAdjustment) {
  const filter = view.filter ?? 0;
  const saturation = filter === 3 ? .85 : 1;
  const contrast = 1 + (view.contrast ?? 0) / 100 + (filter === 1 ? .08 : filter === 3 ? -.04 : 0);
  const light = (view.brightness ?? 0) * 1.5 + (filter === 1 ? 5 : filter === 2 ? 3 : 0);
  const warmth = (view.warmth ?? 0) * .5 + (filter === 2 ? 6 : 0);
  const offset = 128 * (1 - contrast) + light;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const gray = (.2126 * r + .7152 * g + .0722 * b) * (1 - saturation);
    data[i] = (r * saturation + gray) * contrast + offset + warmth;
    data[i + 1] = (g * saturation + gray) * contrast + offset;
    data[i + 2] = (b * saturation + gray) * contrast + offset - warmth;
  }
}
