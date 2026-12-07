// The ONLY place where contract coords (x, y, z=height; cm) become Three.js coords (y-up).
export const toThree = ({ x, y, z = 0 }) => ({ x, y: z, z: y });
export const fromThree = ({ x, y, z }) => ({ x, y: z, z: y });

console.assert(
  toThree({ x: 1, y: 2, z: 3 }).y === 3 && toThree({ x: 1, y: 2, z: 3 }).z === 2,
  'z is up',
);
console.assert(fromThree(toThree({ x: 4, y: 5, z: 6 })).z === 6, 'round trip');
