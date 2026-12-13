import { readFileSync } from "node:fs";
import { randomInt } from "node:crypto";
export const dex = JSON.parse(
  readFileSync("dex.js", "utf8").trim().slice(12, -1),
);
export const catalog = Object.entries(dex).map(([id, { stats, ...info }]) => ({
  id: +id,
  ...info,
}));
export function ensure(ok, message = "Mossa non valida") {
  if (!ok) throw Object.assign(new Error(message), { status: 400 });
}
export function fresh(size, mode) {
  ensure(
    [2, 4].includes(size) &&
      ["Classica", "Completa", "Solo base"].includes(mode),
  );
  return {
    size,
    mode,
    phase: "lobby",
    log: [],
    coins: [100, 100],
    teams: [[], []],
    ready: [],
    again: [],
  };
}
const pool = (cat) =>
  catalog.filter(
    (p) =>
      p.category === cat ||
      (cat === "Leggendario" && p.category === "Misterioso"),
  );
const pools = [pool("Finale"), pool("Leggendario"), pool("Base")];
export function finish(s, forfeit) {
  s.phase = "end";
  s.scores = s.teams.map((team) =>
    team.reduce((sum, id) => sum + dex[id].stats.reduce((a, b) => a + b), 0),
  );
  s.winner =
    forfeit === undefined
      ? Math.sign(s.scores[1] - s.scores[0]) === 0
        ? -1
        : Number(s.scores[1] > s.scores[0])
      : 1 - forfeit;
  s.forfeit = forfeit;
  s.breakdown = s.teams.flat().map((id) => ({ id, stats: dex[id].stats }));
}
function eligible(s, i) {
  return s.coins[i] > 0 && s.teams[i].length < 6;
}
export function deal(s) {
  const used = new Set(s.log.map((l) => l.id));
  const available = (p) => !used.has(p.id);
  const n = randomInt(10);
  let cards = (
    s.mode === "Completa"
      ? catalog
      : s.mode === "Solo base"
        ? pools[2]
        : pools[n < 7 ? 0 : n < 9 ? 1 : 2]
  ).filter(available);
  if (!cards.length && s.mode === "Classica")
    cards = pools.flat().filter(available);
  if (!cards.length || ![0, 1].some((i) => eligible(s, i))) return finish(s);
  const first = s.log.length % 2;
  Object.assign(s, {
    phase: "play",
    id: cards[randomInt(cards.length)].id,
    turn: eligible(s, first) ? first : 1 - first,
    bid: 0,
    passes: 0,
    deadline: Date.now() + 30000,
  });
}
export function seat(s) {
  return s.turn + 2 * (Math.floor(s.log.length / 2) % (s.size / 2));
}
export function move(s, index, value) {
  ensure(s.phase === "play" && index === seat(s), "Non è il tuo turno");
  const i = s.turn;
  if (value !== 0) {
    ensure(
      Number.isInteger(value) && value > s.bid && value <= s.coins[i],
      "Offerta fuori limite",
    );
    s.bid = value;
  } else s.passes++;
  s.turn = 1 - i;
  if (
    !eligible(s, s.turn) ||
    s.coins[s.turn] <= s.bid ||
    (value === 0 && (s.bid || s.passes === 2))
  ) {
    const win = s.bid ? (value ? i : s.turn) : null;
    if (win !== null) {
      s.coins[win] -= s.bid;
      s.teams[win].push(s.id);
    }
    s.log.push({ id: s.id, win, price: s.bid });
    deal(s);
  } else s.deadline = Date.now() + 30000;
}
