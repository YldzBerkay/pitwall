/**
 * The people of the paddock. All invented.
 *
 * `face` is the portrait in `mobile/assets/cast`; the row here and the
 * portrait belong together (sex, look, rough age), so a name never changes
 * its face between leagues.
 */

export interface Person {
  face: string;
  name: string;
  nat: string;
  sex: 'f' | 'm';
  age: number;
}

const p = (face: string, name: string, nat: string, sex: 'f' | 'm', age: number): Person => ({ face, name, nat, sex, age });

/** Drivers. Skill does not live here: it is drawn anew for every league (`roster.ts`). */
export const DRIVER_POOL: readonly Person[] = [
  p('d01', 'Matteo Calvani', 'ITA', 'm', 27),
  p('d02', 'Elif Kayacan', 'TUR', 'f', 23),
  p('d03', 'Jonas Hallström', 'SWE', 'm', 29),
  p('d04', 'Rhys Penhallow', 'GBR', 'm', 31),
  p('d05', 'Noa Vandermeer', 'NED', 'f', 26),
  p('d06', 'Kenji Morimoto', 'JPN', 'm', 25),
  p('d07', 'Tiago Duarte', 'POR', 'm', 28),
  p('d08', 'Amara Osei', 'GHA', 'f', 24),
  p('d09', 'Lukas Brecht', 'GER', 'm', 33),
  p('d10', 'Santiago Ferreyra', 'ARG', 'm', 22),
  p('d11', 'Camille Rousselet', 'FRA', 'f', 28),
  p('d12', 'Callum Ashdown', 'GBR', 'm', 24),
  p('d13', 'Aino Lindqvist', 'FIN', 'f', 21),
  p('d14', 'Rafael Monteiro', 'BRA', 'm', 30),
  p('d15', 'Dylan McCready', 'USA', 'm', 26),
  p('d16', 'Mei Nakahara', 'JPN', 'f', 22),
  p('d17', 'Viktor Novák', 'CZE', 'm', 37),
  p('d18', 'Omar Benali', 'MAR', 'm', 25),
  p('d19', 'Ingrid Solheim', 'NOR', 'f', 30),
  p('d20', 'Théo Valmont', 'FRA', 'm', 23),
  p('d21', 'Priya Raman', 'IND', 'f', 24),
  p('d22', 'Diego Sandoval', 'MEX', 'm', 29),
  p('d23', 'Emre Tunalı', 'TUR', 'm', 27),
  p('d24', 'Isla Drummond', 'GBR', 'f', 20),
  p('d25', 'Marek Zielony', 'POL', 'm', 32),
  p('d26', 'Thabo Nkosi', 'RSA', 'm', 28),
  p('d27', 'Valentina Cordero', 'ESP', 'f', 25),
  p('d28', 'Henrik Aas', 'DEN', 'm', 21),
  p('d29', 'Hana Kovač', 'CRO', 'f', 27),
  p('d30', 'Lorenzo Baldi', 'ITA', 'm', 19),
  p('d31', 'Zane Whitlock', 'AUS', 'm', 34),
  p('d32', 'Chloe Tremblay', 'CAN', 'f', 23),
  p('d33', 'Baek Jin-ho', 'KOR', 'm', 24),
  p('d34', 'Nadia Haddad', 'LBN', 'f', 29),
  p('d35', 'Felix Achterberg', 'NED', 'm', 20),
  p('d36', 'Bruna Queiroz', 'BRA', 'f', 19),
  p('d37', 'Oskar Reinholt', 'GER', 'm', 22),
  p('d38', 'Leyla Arıcan', 'TUR', 'f', 26),
  p('d39', 'Nikolai Petrescu', 'ROU', 'm', 31),
  p('d40', 'Grace Okonkwo', 'NGA', 'f', 21),
  p('d41', 'Andrés Villalobos', 'COL', 'm', 20),
  p('d42', 'Freya Nygaard', 'DEN', 'f', 24),
  p('d43', 'Samuel Adeyemi', 'GBR', 'm', 18),
  p('d44', 'Yuki Tanabe', 'JPN', 'm', 40),
];
/** Who comes after them, a few every winter (`generations.ts`). */
export const NEWCOMERS: readonly Person[] = [
  p('d45', 'Arda Yalçınkaya', 'TUR', 'm', 18),
  p('d46', 'Maite Etxarri', 'ESP', 'f', 17),
  p('d47', 'Finley Thornbury', 'GBR', 'm', 18),
  p('d48', 'Zuri Kamau', 'KEN', 'f', 18),
  p('d49', 'Leonardo Vassari', 'ITA', 'm', 17),
  p('d50', 'Linh Dao', 'VIE', 'f', 19),
  p('d51', 'Mateus Falcão', 'BRA', 'm', 19),
  p('d52', 'Saga Björklund', 'SWE', 'f', 18),
  p('d53', 'Arjun Mehra', 'IND', 'm', 18),
  p('d54', 'Juliette Carnot', 'FRA', 'f', 17),
  p('d55', 'Tendai Moyo', 'ZIM', 'm', 18),
  p('d56', 'Nehir Soylu', 'TUR', 'f', 18),
  p('d57', 'Casper Winding', 'DEN', 'm', 17),
  p('d58', 'Riley Harmon', 'USA', 'f', 19),
  p('d59', 'Haruto Ishida', 'JPN', 'm', 18),
  p('d60', 'Paloma Arroyo', 'MEX', 'f', 18),
];

export const STAFF_POOL: readonly Person[] = [
  p('s01', 'Marta Kowalska', 'POL', 'f', 41),
  p('s02', 'Bilal Demirel', 'TUR', 'm', 38),
  p('s03', 'Astrid Holm', 'DEN', 'f', 35),
  p('s04', 'Giorgio Fabbri', 'ITA', 'm', 47),
  p('s05', 'Naomi Clarke', 'GBR', 'f', 33),
  p('s06', 'Kwame Boateng', 'GHA', 'm', 36),
  p('s07', 'Sven Lindgren', 'SWE', 'm', 44),
  p('s08', 'Ayşe Toprak', 'TUR', 'f', 31),
  p('s09', 'Pierre Lacombe', 'FRA', 'm', 50),
  p('s10', 'Rosa Iglesias', 'ESP', 'f', 39),
  p('s11', 'Takeshi Ono', 'JPN', 'm', 42),
  p('s12', 'Helen Carrick', 'IRL', 'f', 46),
  p('s13', 'Dmitri Vasile', 'ROU', 'm', 34),
  p('s14', 'Fatima Zahra', 'MAR', 'f', 29),
  p('s15', 'Bruno Teixeira', 'POR', 'm', 37),
  p('s16', 'Kate Lindholm', 'USA', 'f', 40),
  p('s17', 'Raj Malhotra', 'IND', 'm', 32),
  p('s18', 'Jana Weiss', 'GER', 'f', 45),
  p('s19', 'Luca Ferrante', 'ITA', 'm', 30),
  p('s20', 'Zeynep Acar', 'TUR', 'f', 28),
];

/** More names than portraits: these share a face with somebody above, never inside one team. */
export const STAFF_MORE: readonly Person[] = [
  p('s01', 'Ewa Nowicka', 'POL', 'f', 36), p('s02', 'Cem Aydın', 'TUR', 'm', 43), p('s03', 'Signe Madsen', 'DEN', 'f', 30), p('s04', 'Paolo Greco', 'ITA', 'm', 51),
  p('s05', 'Hannah Whitby', 'GBR', 'f', 38), p('s06', 'Joseph Mensah', 'GHA', 'm', 33), p('s07', 'Erik Bergman', 'SWE', 'm', 48), p('s08', 'Derya Koç', 'TUR', 'f', 34),
  p('s09', 'Antoine Mercier', 'FRA', 'm', 45), p('s10', 'Lucia Navarro', 'ESP', 'f', 42), p('s11', 'Hiroshi Endo', 'JPN', 'm', 39), p('s12', 'Orla Kinsella', 'IRL', 'f', 37),
  p('s13', 'Stefan Dragan', 'ROU', 'm', 40), p('s14', 'Salma Idrissi', 'MAR', 'f', 31), p('s15', 'Miguel Antunes', 'POR', 'm', 46), p('s16', 'Emily Hartman', 'USA', 'f', 35),
  p('s17', 'Arjun Kapoor', 'IND', 'm', 29), p('s18', 'Petra Vogel', 'GER', 'f', 49), p('s19', 'Marco Santini', 'ITA', 'm', 32), p('s20', 'Melis Ersoy', 'TUR', 'f', 33),
  p('s02', 'Kaan Yalçın', 'TUR', 'm', 35), p('s05', 'Ruth Ellison', 'GBR', 'f', 44), p('s07', 'Mikko Laine', 'FIN', 'm', 41), p('s10', 'Carmen Rivas', 'MEX', 'f', 33),
];

/** The two who present every race, and the voice that guides the player. */
export const PRESENTERS = {
  p1: p('p1', 'Defne Karaca', 'TUR', 'f', 34),
  p2: p('p2', 'Kerem Aslan', 'TUR', 'm', 41),
} as const;
export const ENGINEER = p('e1', 'Selin Duru', 'TUR', 'f', 32);

/** Who runs a team that no player has taken: the one who stands at its door in the lobby. */
export const BOSSES: Record<string, { name: string; face: string }> = {
  kestrel: { name: 'Audrey Fairclough', face: 's01' }, vespera: { name: 'Corrado Bellandi', face: 's09' }, rheinwerk: { name: 'Ilse Brandner', face: 's12' }, solaris: { name: 'Iker Zubiria', face: 's15' },
  nordlys: { name: 'Eirik Haugland', face: 's02' }, montclair: { name: 'Solange Verdier', face: 's18' }, albion: { name: 'Desmond Thorley', face: 's04' }, kitsune: { name: 'Naya Mori', face: 's14' },
  erguvan: { name: 'Aylin Saraç', face: 's05' }, prairie: { name: 'June Hollister', face: 's16' }, jaguare: { name: 'Caio Mendonça', face: 's19' },
};

/** What stands beside a name, so that nobody has to guess who is speaking. */
export const WHO: Record<string, string> = { p1: 'spiker', p2: 'yorumcu', e1: 'yarış mühendisin' };

export const lastName = (name: string): string => {
  const parts = name.split(' ');
  return name === 'Baek Jin-ho' ? 'Baek' : parts[parts.length - 1];
};
/** "M. Calvani" */
export const shortName = (name: string): string =>
  name === 'Baek Jin-ho' ? 'Baek J.' : `${name[0]}. ${lastName(name)}`;
/** Three letters for the timing tower. */
export const code = (name: string): string =>
  lastName(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .slice(0, 3)
    .toUpperCase();
