/** The next match of a cup, as the page begins it. */
import { castFor, rulesFor, sideFor, type Cup } from '../Game/cup.ts';
import { kitOf } from '../Game/kit.ts';
import { Match } from '../Game/match.ts';
import { loadMap } from '../Maps/registry.ts';

export const cupMatch = (c: Cup, town = 'sarai'): Match => new Match(loadMap(town), kitOf('qasqyr', 'tulki'), rulesFor(c)!, 3, null, 'Ернар', sideFor(c), castFor(c));
