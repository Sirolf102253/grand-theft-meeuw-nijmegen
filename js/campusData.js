export const CAMPUS_STORAGE_KEY = 'nijmegen3d.campus';

export const RU_STUDY = {
  id: 'ru-study',
  name: 'Radboud Universiteit — Studie & skills',
  x: 12020,
  z: 13235,
  radius: 7,
  color: '#e74c3c',
};
RU_STUDY.shop = [RU_STUDY.x, RU_STUDY.z, 0, 1, 0, 0, 'study', RU_STUDY.name];

export const STUDY_ITEMS = [
  {
    kind: 'upgrade', id: 'ru_conditie', name: 'College studentenconditie', icon: '🏃', price: 120, group: 'study',
    description: 'Permanent 10% sneller lopen en rennen. De vaardigheid blijft ook na een nieuwe browsersessie actief en stapelt met sportschoenen.',
  },
  {
    kind: 'upgrade', id: 'ru_focus', name: 'College focus & planning', icon: '🧠', price: 160, group: 'study',
    description: 'Eten en drinken geven 25% langer energie. Handig voor een lange wandeling, fietstocht of meeuwenvlucht.',
  },
  {
    kind: 'upgrade', id: 'ru_meeuw', name: 'College meeuwkunde', icon: '🕊️', price: 220, group: 'study',
    description: 'Maximale meeuwenergie +25 en 25% sneller opladen tijdens rust. De extra capaciteit laadt op tijdens rust.',
  },
];

export const GYM_LAYOUT = (() => {
  const ax = 11296.2, az = 10141.0, bx = 11292.0, bz = 10161.5;
  const len = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / len, tz = (bz - az) / len;
  let nx = -tz, nz = tx;
  if ((ax - 11265) * nx + (az - 10150) * nz < 0) { nx = -nx; nz = -nz; }
  const mx = ax + tx * len * 0.5 + nx * 0.25, mz = az + tz * len * 0.5 + nz * 0.25;
  const point = (along, offset) => ({ x: mx + tx * along + nx * offset, z: mz + tz * along + nz * offset });
  return { ax, az, bx, bz, len, tx, tz, nx, nz, mx, mz, entrance: point(4, 3), bikeStart: point(8, 4.5), bikeEnd: point(-10, 4.5) };
})();

export const GYM_EGGS = [
  {
    id: 'gym_steen', name: 'De steen met het geheime meeuwtje', icon: '🪨', ...GYM_LAYOUT.entrance, radius: 3.5,
    hint: 'de oude steen bij de entree bekijken', reward: 25, collectible: 'gym_steen',
    text: 'Onder het mos staat een klein meeuwtje met een diploma. De klassenfoto van 1964 bleek hier al die tijd achter te liggen.',
  },
  {
    id: 'gym_bell', name: 'De meeuwenfietsbel', icon: '🔔', ...GYM_LAYOUT.bikeStart, radius: 3.5,
    hint: 'de eerste fiets in de stalling proberen', reward: 15, collectible: 'gym_bell',
    text: 'De bel speelt geen gewone toon maar een korte meeuwenkrijt. Onder het zadel zit een goudkleurig etiket.',
  },
  {
    id: 'gym_diploma', name: 'Het vergeelde turndiploma', icon: '📜', ...GYM_LAYOUT.bikeEnd, radius: 3.5,
    hint: 'het papier bij de laatste fiets lezen', reward: 50, collectible: 'gym_diploma',
    text: 'Achter de laatste fiets ligt een diploma voor bijzonder moedig turnen. De handtekening is van de meeuw zelf.',
  },
];
