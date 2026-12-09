// TEMPO's own silver/orange line artwork, independent of the device emoji font.
const artwork = {
  breakfast: '<path d="M10 23a10 10 0 0 1 20 0" fill="currentColor" fill-opacity=".14"/><g stroke="currentColor"><path d="M10 23a10 10 0 0 1 20 0M20 6V3M8 11 6 9m26 2 2-2M5 22H2m33 0h3"/></g><path d="M7 27h26M12 32h16" stroke="#d9dee7"/>',
  lunch: '<path d="M7 23h26c-1 8-6 12-13 12S8 31 7 23Z" fill="currentColor" fill-opacity=".12" stroke="#d9dee7"/><path d="M5 23h30M14 35h12" stroke="#d9dee7"/><path d="M13 16c-4-4 4-5 0-9m7 10c-4-4 4-6 0-11m7 10c-4-4 4-5 0-9" stroke="currentColor"/>',
  dinner: '<path d="M24 5a12 12 0 1 0 10 18A13 13 0 0 1 24 5Z" fill="currentColor" fill-opacity=".12" stroke="#d9dee7"/><path d="M31 7v6m-3-3h6M9 33h22" stroke="currentColor"/>',
  snack: '<path d="M20 15c-11-7-18 8-9 18 3 4 5 0 9 0s6 4 9 0c9-10 2-25-9-18Z" fill="currentColor" fill-opacity=".12" stroke="#d9dee7"/><path d="M20 15c0-5-2-7-4-9m5 4c1-6 5-7 9-6-1 5-4 7-9 6Z" stroke="currentColor"/>'
};
export function mealIcon(key) {
  const paths = Object.hasOwn(artwork, key) ? artwork[key] : '';
  return paths ? '<svg class="meal-art" viewBox="0 0 40 40" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+paths+'</svg>' : '';
}
