// 11 kurgu takim: ad, renkler, desen, numara
export const TEAMS = [
  ['kestrel', '#0B5FD9', '#FFFFFF', '#FF7A1A', 'sweep', 7], ['vespera', '#8E1524', '#F0C987', '#1A1412', 'split', 16], ['rheinwerk', '#B9BEC2', '#16181A', '#E0262B', 'stripe', 44], ['solaris', '#F5A300', '#1B1715', '#E4431B', 'block', 21],
  ['nordlys', '#0FA3A3', '#0E2A33', '#FFFFFF', 'fade', 9], ['montclair', '#5AA9E6', '#12233F', '#E8384F', 'chevron', 33], ['albion', '#0E6B45', '#D7F05B', '#FFFFFF', 'stripe', 88], ['kitsune', '#F2551C', '#FFFFFF', '#17130F', 'sweep', 5],
  ['erguvan', '#8C2F7B', '#F5C6DD', '#FFFFFF', 'split', 61], ['prairie', '#1C2B6B', '#FFFFFF', '#E23D3D', 'block', 12], ['jaguare', '#7BC043', '#14361F', '#FFD23F', 'chevron', 27],
];
export const PARTS = ['frontWing', 'floor', 'sidepod', 'rearWing', 'suspension', 'powerUnit'];
export const all = (n) => Object.fromEntries(PARTS.map((p) => [p, n]));
export const msg = (t, phase = 5, extra = {}) => ({ type: 'car', colors: { primary: t[1], secondary: t[2], accent: t[3] }, pattern: t[4], number: t[5], parts: typeof phase === 'number' ? all(phase) : phase, ...extra });
