// A fixed pseudo-random number between 0 and 1 for any pair of numbers,
// so scenery looks scattered but is the same every time.
export function hash(a, b = 0) {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
