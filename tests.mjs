import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { catalog, deal, fresh, move, seat, dex } from "./engine.mjs";
test("catalogo, salti, alternanza, budget e punteggi", () => {
  assert.equal(catalog.length, 1025);
  const s = fresh(4, "Completa");
  deal(s);
  const seen = new Set();
  while (s.phase === "play") {
    assert(!seen.has(s.id));
    seen.add(s.id);
    move(s, seat(s), 0);
    move(s, seat(s), 0);
  }
  assert.equal(seen.size, 1025);
  assert.equal(s.winner, -1);
  const a = fresh(2, "Classica");
  deal(a);
  assert.throws(() => move(a, 1, 1));
  assert.throws(() => move(a, 0, 101));
  move(a, 0, 100);
  for (let i = 0; i < 6; i++) move(a, 1, 2);
  assert.equal(a.phase, "end");
  assert.deepEqual(a.coins, [0, 88]);
  assert.equal(
    a.scores[1],
    a.teams[1].flatMap((id) => dex[id].stats).reduce((a, b) => a + b),
  );
});
test("amicizie e partite con account separati", async (t) => {
  const server = spawn(process.execPath, ["server.mjs"], {
    env: { PATH: process.env.PATH, PORT: "3189", TEST_DB: "1" },
    stdio: "inherit",
  });
  t.after(() => server.kill());
  const url = "http://localhost:3189/";
  for (let i = 0; i < 100; i++) {
    if (await fetch(url).catch(() => null)) break;
    await wait(100);
  }
  async function post(path, body, token) {
    const res = await fetch(url + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const j = await res.json();
    if (!res.ok) throw Error(j.error);
    return j;
  }
  const players = [];
  for (const nick of ["alfa", "beta", "gamma", "delta"]) {
    const { token } = await post("local", {
      email: nick + "@test.it",
      password: "abcdefgh",
      signup: true,
    });
    const call = (action, args) => post("api", { action, ...args }, token);
    const { me } = await call("profile", { nick, avatar: 1 });
    players.push({ ...me, call });
  }
  const [a, b] = players;
  await a.call("request", { nick: b.nick });
  assert.equal((await b.call("reject", { target: a.id })).edges.length, 0);
  for (const p of players.slice(1)) {
    await a.call("request", { nick: p.nick });
    assert.equal(
      (await a.call("accept", { target: p.id })).edges.find(
        (e) => e.recipient === p.id,
      ).accepted,
      false,
    );
    assert((await p.call("accept", { target: a.id })).edges[0].accepted);
  }
  for (const size of [2, 4]) {
    const { created: code } = await a.call("create", {
      size,
      mode: "Classica",
    });
    let rev = 0,
      r;
    const act = async (p, action, extra = {}) => {
      const d = await p.call(action, { code, rev, ...extra });
      r = d.rooms.find((x) => x.code === code);
      rev = r.rev;
    };
    await assert.rejects(act(b, "join"));
    for (const p of players.slice(1, size)) {
      await act(a, "invite", { target: p.id });
      await act(p, "join");
    }
    for (const p of players.slice(0, size)) await act(p, "ready");
    assert.equal(r.state.phase, "play");
    await assert.rejects(act(b, "move", { value: 1 }));
    const active = new Set();
    while (r.state.phase === "play") {
      assert(!r.state.scores);
      const p = players.find((p) => p.id === r.state.active);
      active.add(p.id);
      await act(p, "move", { value: r.state.bid ? 0 : 1 });
    }
    assert.equal(active.size, size);
    assert.equal(r.state.breakdown.length, 12);
    for (const p of players.slice(0, size)) await act(p, "again");
    assert.equal(r.state.phase, "play");
    assert.deepEqual(r.state.coins, [100, 100]);
  }
});

test('catalogo condiviso, foto opzionale e riavvio',async()=>{
 const {PGlite}=await import('@electric-sql/pglite')
 const {initializeCatalog,sharedCatalog}=await import('./catalog.mjs')
 const db=new PGlite()
 try{
  await initializeCatalog(db)
  const before=await sharedCatalog(db)
  assert.equal(before.length,1025)
  assert.equal(before[0].photo,undefined)
  await db.query('UPDATE porcemons.species SET photo=$1,revision=1 WHERE id=25',[Buffer.from('fixture')])
  await initializeCatalog(db)
  for(const client of [1,2]){
   const items=await sharedCatalog(db)
   assert.equal(items[24].photo,'/art/25?v=1')
   assert.equal(items[24].stats,undefined)
  }
 }finally{await db.close()}
})
