// Latas fictícias. r/h em cm. label: arte plana que envolve a lata (assets/labels/<id>.jpg).
const SIZES = {
  std:  { r: 3.3, h: 12 },
  slim: { r: 2.7, h: 13.4 },
  tall: { r: 3.3, h: 16.5 },
  wide: { r: 4.3, h: 10.5 },
  mini: { r: 2.7, h: 9 },
  flat: { r: 4.6, h: 3.5 },
};

const can = (id, brand, sub, category, size, colors, metal = 'alu', unlock = 1) => ({
  id, brand, sub, category, size, ...SIZES[size],
  colors, // [fundo, destaque, texto]
  metal, unlock, label: `assets/labels/${id}.jpg`,
});

export const CANS = [
  can('ruby-cola',        'Ruby Cola',     'Classic Taste',     'soda',    'std',  ['#c8101e', '#ffffff', '#ffffff'], 'alu', 1),
  can('polar-cola',       'Polar Wave',    'Cola',              'soda',    'std',  ['#0a3ea8', '#e0242c', '#ffffff'], 'alu', 2),
  can('lima-splash',      'Lima Splash',   'Lemon Lime',        'soda',    'std',  ['#1f9e3a', '#f4e21a', '#ffffff'], 'alu', 1),
  can('solaro-orange',    'Solaro',        'Orange Burst',      'soda',    'mini', ['#f57c0b', '#ffd23a', '#ffffff'], 'alu', 2),
  can('verdant-lager',    'Verdant',       'Premium Lager',     'beer',    'std',  ['#0b7a35', '#d21f2b', '#ffffff'], 'alu', 3),
  can('bradwell-lager',   'Bradwell',      'Crown of Lagers',   'beer',    'std',  ['#e9e9ea', '#c41224', '#14213d'], 'alu', 4),
  can('cobbler-xpa',      "Cobbler's",     'Family Brewed XPA', 'beer',    'tall', ['#6a1b9a', '#ffffff', '#ffffff'], 'alu', 3),
  can('aurea-pils',       'Aurea',         'Golden Pilsner',    'beer',    'tall', ['#c9a227', '#161310', '#161310'], 'alu', 5),
  can('voltrage',         'Voltrage',      'Energy',            'energy',  'tall', ['#0d0d0f', '#8cff1f', '#ffffff'], 'alu', 4),
  can('ram-rush',         'Ram Rush',      'Energy Drink',      'energy',  'slim', ['#1b2f8a', '#c9ced6', '#e8262f'], 'alu', 3),
  can('sunleaf-tea',      'Sunleaf',       'Peach Iced Tea',    'tea',     'slim', ['#f3a878', '#0f7f7a', '#ffffff'], 'alu', 2),
  can('mango-grove',      'Mango Grove',   'Real Juice',        'juice',   'slim', ['#ffb000', '#2f7d32', '#3a2200'], 'alu', 4),
  can('nonna-tomato',     'Nonna Rosa',    'Peeled Tomatoes',   'food',    'wide', ['#b3261e', '#f3e3b5', '#ffffff'], 'tin', 2),
  can('marbella-sardine', 'Marbella',      'Sardines',          'food',    'flat', ['#12608f', '#f2c14e', '#ffffff'], 'tin', 3),
  can('roadking-oil',     'Road King',     'Motor Oil 1952',    'vintage', 'wide', ['#15323f', '#e8a317', '#f6ecd2'], 'tin', 5),
  can('granny-cocoa',     "Granny Maple's", 'Breakfast Cocoa',  'vintage', 'std',  ['#6b3a1f', '#e9d6a8', '#f8eed2'], 'tin', 4),
];

export const CAN_BY_ID = Object.fromEntries(CANS.map((c) => [c.id, c]));
