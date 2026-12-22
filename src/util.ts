export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const mod360 = (h: number) => ((h % 360) + 360) % 360;
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const round = (x: number, places: number) => +x.toFixed(places);

export type Vec3 = [number, number, number];

export const mul = (m: number[][], [x, y, z]: Vec3): Vec3 => [
  m[0][0] * x + m[0][1] * y + m[0][2] * z,
  m[1][0] * x + m[1][1] * y + m[1][2] * z,
  m[2][0] * x + m[2][1] * y + m[2][2] * z,
];
