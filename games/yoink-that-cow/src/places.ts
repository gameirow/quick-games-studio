import { portalSdk } from '../../../shared/portalSdk.ts';
import type { Field } from './field.ts';
import type { Hud } from './hud.ts';
import { lookOf } from './look.ts';
import type { Game } from './round.ts';
import type { Kind } from './rules/orders.ts';
import { ICON, NAME, OPEN, SHORT, isOpen, kinds, lockNote, opened, picks, type PlaceId } from './rules/places.ts';
import { store } from './rules/save.ts';

/** The results card's place picker: a chip per open place, shown once there are two to choose from. Locked places stay a surprise until they open. */
export function placePicker(game: Game, land: Field, hud: Hud, need: (k: Kind[]) => Promise<void>): { go(id: PlaceId): Promise<boolean> } {
  const s = game.save; let busy = '', news = '', fail = '', why = '', teaser = '';
  const show = () => {
    const all = picks(s.place, s.caught, s.best).map((p) => ({ ...p, label: `${ICON[p.id]} ${SHORT[p.id]}`, tip: p.locked ? lockNote(p.id, s.caught) : '' }));
    const open = all.filter((p) => !p.locked);
    hud.placeChips(open.length > 1 ? open : [], busy, fail || why || news || teaser, null);
    hud.pauseMaps(all, busy, fail || why);
  };
  const go = async (id: PlaceId): Promise<boolean> => {
    if (busy || !isOpen(id, s.caught)) return false; busy = id; fail = why = ''; show();
    const [ok] = await Promise.all([land.setLook(lookOf(id)), need(kinds(id)).then(() => true, () => false)]).then(([look, rigs]) => [look && rigs]); busy = '';
    if (!ok) { fail = `Couldn't load ${NAME[id]}. Try again in a moment.`; show(); return false; }
    s.place = id; store(s); news = teaser = ''; game.restart(); show(); return true;
  };
  game.onFinish = (before, celebrate = false) => {
    const n = opened(before, s.caught), next = before > 0 && !n.length ? picks(s.place, s.caught, s.best).find((p) => p.locked) : undefined;
    if (celebrate || n.length) portalSdk.happyTime();
    const fresh = n.length ? n[n.length - 1] : null;
    hud.setUnlockCta(fresh ? { id: fresh, label: `${ICON[fresh]} ${SHORT[fresh].toUpperCase()}` } : null);
    news = fresh ? `${ICON[fresh]} ${NAME[fresh]} is open!` : '';
    teaser = next ? `Next: ${ICON[next.id]} ${NAME[next.id]} (${s.caught}/${OPEN[next.id]})` : '';
    fail = why = ''; show();
  };
  hud.onPlace = (id) => { const p = id as PlaceId; if (p === s.place) return; if (!isOpen(p, s.caught)) { why = lockNote(p, s.caught); show(); hud.nudgePlace(); return; } void go(p); };
  if (land.look !== lookOf(s.place)) { fail = `Couldn't load ${NAME[s.place as PlaceId]}, so here's ${NAME.farm}.`; s.place = 'farm'; }
  show(); return { go };
}
