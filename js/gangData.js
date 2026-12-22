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
  {
    id: 'lent', name: 'Lentse Brugwachters', short: 'LNT', icon: '🌉',
    color: '#e84a5f', accent: '#fff3cd', x: 11768, z: 8050, entryX: 11768, entryZ: 8050, radius: 180,
    motto: 'Vanuit Lent houden we alles in de gaten.',
    members: [
      { name: 'Daan', role: 'baas', offset: [-4, 0], shirt: '#e84a5f', trousers: '#20242c' },
      { name: 'Fenna', role: 'uitkijk', offset: [4, 2], shirt: '#ff6b81', trousers: '#172b4d' },
      { name: 'Roos', role: 'fixer', offset: [0, 6], shirt: '#c93650', trousers: '#2d3440' },
    ],
    lines: [
      'Vanaf de brug zien wij wie er het dorp in komt.',
      'De Waal stroomt door, maar onze regels blijven hier.',
      'Een brug is pas af als de wachters het zeggen.',
    ],
  },
  {
    id: 'oosterhout', name: 'Oosterhoutse Knooppunters', short: 'OOS', icon: '🧶',
    color: '#8e44ad', accent: '#f1c40f', x: 9086, z: 6457, entryX: 9086, entryZ: 6457, radius: 190,
    motto: 'Elke draad loopt via Oosterhout.',
    members: [
      { name: 'Thijs', role: 'baas', offset: [-4, 0], shirt: '#8e44ad', trousers: '#20242c' },
      { name: 'Lisa', role: 'uitkijk', offset: [4, 2], shirt: '#b57edc', trousers: '#172b4d' },
      { name: 'Noud', role: 'fixer', offset: [0, 6], shirt: '#6c3483', trousers: '#2d3440' },
    ],
    lines: [
      'Wij kennen alle knooppunten, ook die op de kaart niet staan.',
      'Eén verkeerde draad en heel het dorp staat in brand.',
      'Brei je mee of loop je alleen maar in de weg?',
    ],
  },
  {
    id: 'elst', name: 'Elsterse Appelaars', short: 'ELS', icon: '🍎',
    color: '#c0392b', accent: '#f7dc6f', x: 10504, z: 2310, entryX: 10504, entryZ: 2310, radius: 200,
    motto: 'Van boom tot bodem, wij regelen het.',
    members: [
      { name: 'Joris', role: 'baas', offset: [-4, 0], shirt: '#c0392b', trousers: '#20242c' },
      { name: 'Sanne', role: 'uitkijk', offset: [4, 2], shirt: '#e74c3c', trousers: '#172b4d' },
      { name: 'Tim', role: 'fixer', offset: [0, 6], shirt: '#96281b', trousers: '#2d3440' },
    ],
    lines: [
      'De mooiste appels van de Betuwe komen uit ónze kratten.',
      'Een appel valt niet ver van de stam, behalve als wij hem schudden.',
      'Proeven is geloven, maar betalen is ook fijn.',
    ],
  },
  {
    id: 'beuningen', name: 'Beuningse Baksteencowboys', short: 'BEU', icon: '🧱',
    color: '#d35400', accent: '#ffe5b4', x: 5082, z: 9028, entryX: 5082, entryZ: 9028, radius: 190,
    motto: 'Wij leggen de basis van het dorp.',
    members: [
      { name: 'Kees', role: 'baas', offset: [-4, 0], shirt: '#d35400', trousers: '#20242c' },
      { name: 'Lara', role: 'uitkijk', offset: [4, 2], shirt: '#e67e22', trousers: '#172b4d' },
      { name: 'Sven', role: 'fixer', offset: [0, 6], shirt: '#a04000', trousers: '#2d3440' },
    ],
    lines: [
      'Zonder ons blijft heel Beuningen een hoop losse stenen.',
      'Deze muur hebben we zelf gelegd. Ja, die scheve hoort zo.',
      'De cowboys komen van ver, de bakstenen komen uit de fabriek.',
    ],
  },
  {
    id: 'wijchen', name: 'Wijchense Kasteelgeesten', short: 'WIJ', icon: '🏰',
    color: '#5d6d7e', accent: '#f4d03f', x: 2609, z: 14624, entryX: 2609, entryZ: 14624, radius: 200,
    motto: 'Rond het kasteel spoken wij alleen op zondag.',
    members: [
      { name: 'Mats', role: 'baas', offset: [-4, 0], shirt: '#5d6d7e', trousers: '#20242c' },
      { name: 'Yara', role: 'uitkijk', offset: [4, 2], shirt: '#85929e', trousers: '#172b4d' },
      { name: 'Finn', role: 'fixer', offset: [0, 6], shirt: '#34495e', trousers: '#2d3440' },
    ],
    lines: [
      'Je hebt ons niet gezien. Dat is precies de bedoeling.',
      'Het kasteel heeft genoeg kamers, maar geen parkeervoorziening voor bezems.',
      'Wij zijn alleen eng als je de rondleiding niet hebt betaald.',
    ],
  },
  {
    id: 'ooijpolder', name: 'Persingse Polderpiraten', short: 'POL', icon: '🏴‍☠️',
    color: '#117a65', accent: '#f9e79f', x: 15689, z: 10760, entryX: 15689, entryZ: 10760, radius: 180,
    motto: 'De polder is ons schip, de dijk ons dek.',
    members: [
      { name: 'Piet', role: 'baas', offset: [-4, 0], shirt: '#117a65', trousers: '#20242c' },
      { name: 'Anne', role: 'uitkijk', offset: [4, 2], shirt: '#148f77', trousers: '#172b4d' },
      { name: 'Jesse', role: 'fixer', offset: [0, 6], shirt: '#0b5345', trousers: '#2d3440' },
    ],
    lines: [
      'Overal water, overal dijk en overal onze vlaggetjes.',
      'Een piraat zonder polder is alleen maar een nat iemand.',
      'De schat ligt begraven. Neem zelf een schep mee.',
    ],
  },
];

export const SAFE_HOUSES = [
  {
    id: 'jelmer', name: 'Jelmers huis', x: 11834.008, z: 7603.005, entryH: 0,
    houseX: 11839.782, houseZ: 7633.798, radius: 5.5, color: '#58d68d',
    description: 'Safe house aan de Frankrijkstraat in Lent', address: 'Frankrijkstraat 1, 6663MB Lent',
  },
  {
    id: 'lijsterbesstraat-111', name: 'Lijsterbesstraat 111', x: 13912.74, z: 11871.52, entryH: 0,
    houseX: 13912.61, houseZ: 11858.68, radius: 5.5, color: '#58d68d',
    description: 'Safe house aan de Lijsterbesstraat in Hengstdal', address: 'Lijsterbesstraat 111, Nijmegen',
  },
  {
    id: 'berg-en-dalseweg-196', name: 'Berg en Dalseweg 196', x: 13274.4, z: 11255, entryH: 0,
    houseX: 13254.314, houseZ: 11268.245, radius: 5.5, color: '#58d68d',
    description: 'Safe house aan de Berg en Dalseweg in Nijmegen-Oost', address: 'Berg en Dalseweg 196, 6522CD Nijmegen',
  },
  {
    id: 'platolaan-494', name: 'Platolaan 494', x: 12180.568, z: 13013.794, entryH: 0,
    houseX: 12178.875, houseZ: 13028.014, radius: 5.5, color: '#58d68d',
    description: 'Safe house aan de Platolaan in Heijendaal', address: 'Platolaan 494, 6525KG Nijmegen',
  },
  {
    id: 'henriette-roland-holstlaan-50', name: 'Henriëtte Roland Holstlaan 50', x: 10621.31, z: 2815.718, entryH: 0,
    houseX: 10627.395, houseZ: 2801.787, radius: 5.5, color: '#58d68d',
    description: 'Safe house aan de Henriëtte Roland Holstlaan in Elst', address: 'Henriëtte Roland Holstlaan 50, 6662LC Elst',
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
