// Each silhouette is shared by the board, setup screens and battle HUD.
import { side } from './rules.js'
const shapes = {
  p: '<path d="M18 36q0-4.5 3.8-7.5a11 11 0 1 1 12.4 0Q38 31.5 38 36l3 2H15z"/><path d="M18 36h20"/>',
  r: '<path d="M12 11h7v6h5v-6h8v6h5v-6h7v12l-5 4v9l3 3H14l3-3v-9l-5-4z"/><path d="M13 23h30M17 27h22M17 35h22"/>',
  n: '<path d="M12.5 39c0-8 9-9 12-17l-10 7-6-5 9-11 3-7 5 5 6-5 1 5q15 5 11 28z"/><path d="M29 15c8 4 10 10 9 18M13 24l1-1M21 16l-2 2"/>',
  b: '<path d="M13 39q3-5 10-6C7 20 24 18 28 8c4 10 21 12 5 25q7 1 10 6z"/><circle cx="28" cy="9" r="3"/><path d="M20 32h16M27.8 18v10m-4-5h8"/>',
  q: '<path d="M9 15l8 19-2 5h26l-2-5 8-19-12 10-7-14-7 14z"/><path d="M17 34q11-5 22 0M16 37q12-5 24 0"/><circle cx="9" cy="15" r="3"/><circle cx="47" cy="15" r="3"/><circle cx="28" cy="10" r="3"/>',
  k: '<path d="M28 6v11m-5-6h10M13 39l3-5C-2 20 17 14 24 22q4-14 8 0c7-8 26-2 8 12l3 5z"/><path d="M24 22l4 10 4-10M16 34q12-5 24 0M15 37q13-5 26 0"/>',
}
export const figure = (p) =>
  `<svg viewBox="0 0 56 56" aria-hidden="true" class="fig ${side(p)}" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.85">${shapes[p.toLowerCase()]}<path d="M14 39h28l3 5H11zM11 44h34l1 4H10z"/></svg>`
