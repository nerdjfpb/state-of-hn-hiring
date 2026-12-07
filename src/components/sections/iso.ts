/**
 * Isometric drawing: where a point of a 3D grid lands on a flat picture.
 *
 * The grid has three axes. On the picture, x runs down to the right, y runs
 * down to the left, and z runs straight up. All three are drawn at the same
 * scale, which is what "isometric" means: a cube shows three equal faces.
 *
 *            z
 *            |
 *            |
 *           / \
 *         y     x
 *
 * Everything here is plain arithmetic on fixed numbers, so the server and the
 * browser work out the same picture to the last digit.
 */

/** Pixels of the picture for one step along an axis of the grid. */
export const UNIT = 60;
/** cos 30° and sin 30°: how far a step along x or y moves across and down the picture. */
const ACROSS = 0.8660254;
const DOWN = 0.5;

/** The size of the picture, and where the grid's zero point sits in it. */
export const VIEW = { width: 940, height: 450 };
const ZERO = { x: 94, y: 250 };

export type Point = [number, number];

const round = (value: number) => Math.round(value * 10) / 10;

/** A point of the grid, seen from the picture's zero point. */
export const offset = (x: number, y: number, z = 0): Point => [round((x - y) * ACROSS * UNIT), round((x + y) * DOWN * UNIT - z * UNIT)];

/** A point of the grid on the picture. */
export function at(x: number, y: number, z = 0): Point {
  const [across, down] = offset(x, y, z);
  return [round(ZERO.x + across), round(ZERO.y + down)];
}

/** Points as the `points` of a polygon. */
export const points = (list: Point[]) => list.map(([x, y]) => `${x},${y}`).join(" ");

export interface Faces {
  top: string;
  /** The side that faces down-left (the y side). */
  left: string;
  /** The side that faces down-right (the x side). */
  right: string;
}

/** The three faces of a box that can be seen, each as polygon points. `place` puts a point on the picture: `at` for the scene, `offset` for a thing that is moved about. */
export function box(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, place: (x: number, y: number, z?: number) => Point = at): Faces {
  return {
    top: points([place(x0, y0, z1), place(x1, y0, z1), place(x1, y1, z1), place(x0, y1, z1)]),
    left: points([place(x0, y1, z0), place(x1, y1, z0), place(x1, y1, z1), place(x0, y1, z1)]),
    right: points([place(x1, y0, z0), place(x1, y1, z0), place(x1, y1, z1), place(x1, y0, z1)]),
  };
}

/** A square on the ground, as polygon points. */
export const diamond = (x: number, y: number, half: number) => points([at(x - half, y - half), at(x + half, y - half), at(x + half, y + half), at(x - half, y + half)]);

export interface Disc {
  /** The curved side, as a path. */
  side: string;
  /** The top: an ellipse. */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** A flat cylinder. A circle on the ground is drawn as an ellipse, about 1.22 radii wide and 0.71 high. */
export function disc(x: number, y: number, radius: number, z0: number, z1: number): Disc {
  const rx = round(radius * UNIT * 1.2247);
  const ry = round(radius * UNIT * 0.7071);
  const [cx, top] = at(x, y, z1);
  const [, bottom] = at(x, y, z0);
  return { side: `M${round(cx - rx)} ${top}V${bottom}A${rx} ${ry} 0 0 0 ${round(cx + rx)} ${bottom}V${top}Z`, cx, cy: top, rx, ry };
}

/**
 * A face of a box as a flat sheet to draw on. Inside a group with one of these
 * as its `transform`, a drawing in plain pixels (x to the right, y down) lies
 * in that face. The corner given is the sheet's top-left.
 */
export function onLeft(x: number, y: number, z: number): string {
  const [e, f] = at(x, y, z);
  return `matrix(${ACROSS} ${DOWN} 0 1 ${e} ${f})`;
}
export function onRight(x: number, y: number, z: number): string {
  const [e, f] = at(x, y, z);
  return `matrix(${ACROSS} ${-DOWN} 0 1 ${e} ${f})`;
}
export function onTop(x: number, y: number, z: number): string {
  const [e, f] = at(x, y, z);
  return `matrix(${ACROSS} ${DOWN} ${-ACROSS} ${DOWN} ${e} ${f})`;
}
