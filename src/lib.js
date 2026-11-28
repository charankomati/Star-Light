export const money = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(v || 0));
export const plural = (n, word) => `${n} ${word}${Number(n) === 1 ? '' : 's'}`;
export const listFrom = (r) => Array.isArray(r) ? r : r?.content || r?.data || [];

export const roomType = (room) => room?.roomType || room?.type || 'Signature Room';
export const roomPrice = (room) => Number(room?.pricePerNight ?? room?.price ?? room?.rate ?? 0);
export const roomCapacity = (room) => Number(room?.capacity || room?.maxGuests || 2);

// High-resolution Unsplash images. Every slot uses a different photo.
const unsplash = (id, width) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=85`;

export const roomPhotos = {
  single: unsplash('1631049307264-da0ec9d70304', 1600),
  double: unsplash('1566665797739-1674de7a421a', 1600),
  suite: unsplash('1505693416388-ac5ce068fe85', 1600),
  deluxe: unsplash('1590490360182-c33d57733427', 1600),
  default: unsplash('1631049552057-403cdb8f0658', 1600)
};

// Space imagery for the landing page and the sign-in / register panels.
export const spacePhotos = {
  hero: unsplash('1446941611757-91d2c3bd3d45', 2400), // crescent moon
  search: unsplash('1454789548928-9efd52dc4031', 2400), // astronaut above Earth
  compare: unsplash('1614732414444-096e5f1122d5', 2400), // Saturn
  reserve: unsplash('1630839437035-dac17da580d0', 2400), // Jupiter
  manage: unsplash('1614728894747-a83421e2b9c9', 2400), // Mars
  nebula: unsplash('1504333638930-c8787321eee0', 2400), // Orion nebula
  starField: unsplash('1505506874110-6a7a69069a08', 2400), // deep star field
  calmRoom: unsplash('1616594039964-ae9021a400a0', 1600), // bright modern bedroom
  login: unsplash('1522030299830-16b8d3d049fe', 2000), // full moon
  register: unsplash('1614730321146-b6fa6a46bcb4', 2000) // Earth
};

export function roomPhoto(type) {
  const name = String(type || '').toLowerCase();
  return roomPhotos[Object.keys(roomPhotos).find((key) => name.includes(key))] || roomPhotos.default;
}
