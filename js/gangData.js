export const GANG_STORAGE_KEY = 'nijmegen3d.gangs';
export const SAFE_HOUSE_STORAGE_KEY = 'nijmegen3d.safehouse';
export const RESUME_STORAGE_KEY = 'nijmegen3d.resume';

export const GANGS = [
  {
    id: 'rooie-dorp', name: 'Rooie Dorp', short: 'ROD', icon: '🔴',
    color: '#c8102e', accent: '#ffd400', x: 13420, z: 11255, entryX: 13405.6, entryZ: 11247.6, radius: 170,
    motto: 'Rode daken, eigen regels.',
    members: [
      { name: 'Jeffrey', role: 'baas', offset: [-4, 0], shirt: '#c8102e', trousers: '#251b1b' },
      { name: 'Jerry', role: 'uitkijk', offset: [4, 2], shirt: '#a51f2d', trousers: '#20242c' },
      { name: 'Rickey', role: 'fixer', offset: [0, 6], shirt: '#e04b3a', trousers: '#2d3440' },
    ],
    lines: [
      'Je staat in ons dorpie. Gedraag je een beetje.',
      'Die rode pannen hebben we zelf gelegt, hoor.',
      'Kom je voor de winkels of voor de bende?',
    ],
  },
  {
    id: 'wolfskuil', name: 'Wolfskuil Bende', short: 'WSK', icon: '🔵',
    color: '#2878b5', accent: '#f2d14b', x: 10428, z: 11083, entryX: 10446.72, entryZ: 11068.74, radius: 190,
    motto: 'Wij vergeten de Kuul niet.',
    members: [
      { name: 'Wesley', role: 'baas', offset: [-4, 0], shirt: '#2878b5', trousers: '#172b4d' },
      { name: 'Yannick', role: 'uitkijk', offset: [4, -3], shirt: '#1e5aa8', trousers: '#20242c' },
      { name: 'Jayden', role: 'fixer', offset: [0, 6], shirt: '#4b9b62', trousers: '#2d3440' },
    ],
    lines: [
      'De Kuul is van ons. Je hebt het gezien.',
      'Wolfskuul, Wolfskuil, wij noemen het gewoon de Kuul.',
      'Rustig aan, jong. We zijn niet boos.',
    ],
  },
  {
    id: 'kakkers', name: 'Kakkersbende Heilig Landstichting', short: 'KAK', icon: '🟣',
    color: '#7b4fa0', accent: '#f2d14b', x: 14013, z: 13391, entryX: 13994.41, entryZ: 13386.01, radius: 220,
    motto: 'Chic van buiten, kakkers van binnen.',
    members: [
      { name: 'Jort', role: 'baas', offset: [-4, 0], shirt: '#7b4fa0', trousers: '#e8e0d0' },
      { name: 'Floris', role: 'uitkijk', offset: [4, 2], shirt: '#b78bc2', trousers: '#2d3440' },
      { name: 'Milan', role: 'fixer', offset: [0, 6], shirt: '#4b9b62', trousers: '#e8e0d0' },
    ],
    lines: [
      'Dit is Heilig Landstichting. Hier wordt netjes gekakkerd.',
      'Je kleding is niet helemaal dorpsproof.',
      'De Kakkersbende accepteert alleen contant en goede manieren.',
    ],
  },
  {
    id: 'dukenburg', name: 'Dukenburgse Duivers', short: 'DUK', icon: '🟠',
    color: '#e67e22', accent: '#fff3cd', x: 7118, z: 13434, entryX: 7118, entryZ: 13434, radius: 190,
    motto: 'Dukenburg blijft ons dorps.',
    members: [
      { name: 'Sem', role: 'baas', offset: [-4, 0], shirt: '#e67e22', trousers: '#20242c' },
      { name: 'Moos', role: 'uitkijk', offset: [4, 2], shirt: '#f2a71a', trousers: '#172b4d' },
      { name: 'Yori', role: 'fixer', offset: [0, 6], shirt: '#d35400', trousers: '#2d3440' },
    ],
    lines: [
      'Dukenburg is groot, maar ons plein is nog groter.',
      'Die duif op het winkelcentrum werkt voor ons.',
      'Parkeergarage waar? Wij kennen elke uitgang.',
    ],
  },
  {
    id: 'lindenberg', name: 'Lindenbergse Lintjes', short: 'LIN', icon: '🌸',
    color: '#d63384', accent: '#ffd400', x: 12150, z: 10140, entryX: 12150, entryZ: 10140, radius: 160,
    motto: 'Elke trede krijgt een lintje.',
    members: [
      { name: 'Lotte', role: 'baas', offset: [-4, 0], shirt: '#d63384', trousers: '#20242c' },
      { name: 'Bram', role: 'uitkijk', offset: [4, 2], shirt: '#e84393', trousers: '#172b4d' },
      { name: 'Noor', role: 'fixer', offset: [0, 6], shirt: '#b83280', trousers: '#2d3440' },
    ],
    lines: [
      'De Lindenberg heeft veel trappen. Wij kennen alle shortcuts.',
      'Zonder lintje kom je niet op het dak.',
      'Bram heeft de muziek geregeld. Jij regelt de snacks.',
    ],
  },
  {
    id: 'goffert', name: 'Goffertse Grijpers', short: 'GOF', icon: '🟢',
    color: '#138a72', accent: '#f2d14b', x: 9925, z: 12985, entryX: 9925, entryZ: 12985, radius: 220,
    motto: 'Groen gras, gele kaarten, eigen regels.',
    members: [
      { name: 'Ties', role: 'baas', offset: [-4, 0], shirt: '#138a72', trousers: '#20242c' },
      { name: 'Fien', role: 'uitkijk', offset: [4, 2], shirt: '#16a085', trousers: '#172b4d' },
      { name: 'Mo', role: 'fixer', offset: [0, 6], shirt: '#0e6655', trousers: '#2d3440' },
    ],
    lines: [
      'Op het veld wordt gevoetbald. Daarbuiten wordt gegrist.',
      'NEC speelt vandaag. Jij kunt de friet halen.',
      'Die honkbalknuppel blijft uit het strafschopgebied.',
    ],
  },
];

export const SAFE_HOUSES = [
  {
    id: 'jelmer', name: 'Jelmers huis', x: 10079.95, z: 11265.02, entryH: 0, radius: 5.5,
    color: '#58d68d', description: 'Fictieve safe house in de Wolfskuil', fictional: true,
  },
  {
    id: 'lijsterbesstraat-111', name: 'Lijsterbesstraat 111', x: 13912.74, z: 11871.52, entryH: 0,
    houseX: 13912.61, houseZ: 11858.68, radius: 5.5, color: '#58d68d',
    description: 'Safe house aan de Lijsterbesstraat in Hengstdal', address: 'Lijsterbesstraat 111, Nijmegen',
  },
];

export function gangAt(x, z) {
  let best = null, bestD = Infinity;
  for (const gang of GANGS) {
    const d = Math.hypot(x - gang.x, z - gang.z);
    if (d <= gang.radius && d < bestD) { best = gang; bestD = d; }
  }
  return best;
}

export function clampReputation(value) {
  return Math.max(-100, Math.min(100, Number.isFinite(value) ? value : 0));
}

export function reputationLabel(value) {
  if (value >= 25) return 'bevriend';
  if (value <= -25) return 'vijandig';
  return 'neutraal';
}
