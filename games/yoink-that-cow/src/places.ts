import type { Field } from './field.ts';
import type { Hud } from './hud.ts';
import { lookOf } from './look.ts';
import type { Game } from './round.ts';
import type { Kind } from './rules/orders.ts';
import { ICON, NAME, OPEN, SHORT, isOpen, kinds, lockNote, opened, picks, playable, type PlaceId } from './rules/places.ts';
import { store } from './rules/save.ts';

/** The results card's place picker: a chip per built place, open or locked, plus progress toward the next unlock. */
export function placePicker(game: Game, land: Field, hud: Hud, need: (k: Kind[]) => Promise<void>): { go(id: PlaceId): Promise<boolean> } {
  const s = game.save; let busy = '', news = '', fail = '', why = '';
  const show = () => {
    const chips = picks(s.place, s.caught, s.best).map((p) => ({ ...p, label: `${p.locked ? '🔒' : ICON[p.id]} ${SHORT[p.id]}` }));
    const nextId = playable().find((id) => !isOpen(id, s.caught));
    const nextUnlock = nextId ? { label: `${ICON[nextId]} ${NAME[nextId]}`, have: s.caught, need: OPEN[nextId] } : null;
    hud.placeChips(chips, busy, fail || why || news, nextUnlock); hud.pauseMaps(chips, busy);
  };
  const go = async (id: PlaceId): Promise<boolean> => {
    if (busy || !isOpen(id, s.caught)) return false; busy = id; fail = why = ''; show();
    const [ok] = await Promise.all([land.setLook(lookOf(id)), need(kinds(id)).then(() => true, () => false)]).then(([look, rigs]) => [look && rigs]); busy = '';
    if (!ok) { fail = `Couldn't load ${NAME[id]}. Try again in a moment.`; show(); return false; }
    s.place = id; store(s); news = ''; game.restart(); show(); return true;
  };
  game.onFinish = (before) => { const n = opened(before, s.caught); news = n.length ? `${ICON[n[n.length - 1]]} ${NAME[n[n.length - 1]]} is open!` : ''; fail = why = ''; show(); };
  hud.onPlace = (id) => { const p = id as PlaceId; if (p === s.place) return; if (!isOpen(p, s.caught)) { why = lockNote(p, s.caught); show(); hud.nudgePlace(); return; } void go(p); };
  if (land.look !== lookOf(s.place)) { fail = `Couldn't load ${NAME[s.place as PlaceId]}, so here's ${NAME.farm}.`; s.place = 'farm'; }
  show(); return { go };
}
