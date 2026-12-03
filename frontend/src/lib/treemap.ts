export interface Tile<T> {
  item: T;
  /** Position and size in percent of the container. */
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How far the worst tile in a row is from a square (1 is square, higher is thinner). */
function worst(areas: number[], side: number) {
  const sum = areas.reduce((a, b) => a + b, 0);
  const max = Math.max(...areas);
  const min = Math.min(...areas);
  return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
}

/**
 * Squarified treemap (Bruls, Huizing, van Wijk): tiles with areas proportional to the
 * values, kept as close to square as possible so each one is easy to read and tap.
 * `aspect` is the container's width / height. Items with no value are left out.
 */
export function squarify<T>(items: T[], value: (item: T) => number, aspect = 1.6): Tile<T>[] {
  const width = 100 * aspect;
  const height = 100;
  const positive = items.filter((item) => value(item) > 0).sort((a, b) => value(b) - value(a));
  const total = positive.reduce((sum, item) => sum + value(item), 0);
  if (!total) return [];

  const queue = positive.map((item) => ({ item, area: (value(item) / total) * width * height }));
  const tiles: Tile<T>[] = [];
  const rect: Rect = { x: 0, y: 0, w: width, h: height };
  let row: typeof queue = [];

  const place = () => {
    const sum = row.reduce((s, r) => s + r.area, 0);
    if (rect.w >= rect.h) {
      // A column along the left side.
      const columnWidth = sum / rect.h;
      let y = rect.y;
      for (const r of row) {
        const h = r.area / columnWidth;
        tiles.push({ item: r.item, x: rect.x, y, w: columnWidth, h });
        y += h;
      }
      rect.x += columnWidth;
      rect.w -= columnWidth;
    } else {
      // A row along the top.
      const rowHeight = sum / rect.w;
      let x = rect.x;
      for (const r of row) {
        const w = r.area / rowHeight;
        tiles.push({ item: r.item, x, y: rect.y, w, h: rowHeight });
        x += w;
      }
      rect.y += rowHeight;
      rect.h -= rowHeight;
    }
    row = [];
  };

  while (queue.length) {
    const side = Math.min(rect.w, rect.h);
    const next = queue[0];
    const areas = row.map((r) => r.area);
    if (!row.length || worst([...areas, next.area], side) <= worst(areas, side)) {
      row.push(queue.shift()!);
    } else {
      place();
    }
  }
  if (row.length) place();

  return tiles.map((tile) => ({
    item: tile.item,
    x: (tile.x / width) * 100,
    y: (tile.y / height) * 100,
    w: (tile.w / width) * 100,
    h: (tile.h / height) * 100,
  }));
}
