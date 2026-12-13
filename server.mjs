import express from "express";
import { rateLimit } from "express-rate-limit";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { ensure, catalog, fresh, finish, seat, deal, move } from "./engine.mjs";
const hosted = process.env.VERCEL === "1";
const {
  SUPABASE_URL: url = hosted ? "https://kuichaanmmrebtmcduhi.supabase.co" : undefined,
  SUPABASE_PUBLISHABLE_KEY: key = hosted ? "sb_publishable_hFqcxlOylTrHjqMtw811LA_RTUAtj81" : undefined,
  DATABASE_URL: connectionString,
  SUPABASE_DB_PASSWORD: password,
  PORT = 3000,
} = process.env;
const database = connectionString ? { connectionString } : hosted && password ? {
  host: "aws-1-eu-west-1.pooler.supabase.com",
  port: 5432,
  user: "postgres.kuichaanmmrebtmcduhi",
  database: "postgres",
  password,
  ssl: { rejectUnauthorized: true, ca: `-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----
` }
} : null;
const cloud = !!url;
if (cloud !== Boolean(key) || (database && !cloud) ||
    ((hosted || process.env.NODE_ENV === "production") && !(cloud && database)))
  throw Error("Configurazione Supabase incompleta");
if (cloud && (!key.startsWith("sb_publishable_") || new URL(url).protocol !== "https:"))
  throw Error("Usa una chiave pubblicabile e un URL HTTPS");
const db = database
  ? new pg.Pool({ ...database, max: 2, connectionTimeoutMillis: 10000 })
  : new PGlite(process.env.TEST_DB ? "memory://" : cloud ? ".data-auth/" + new URL(url).hostname : ".data");
if (!database) await db.exec(readFileSync("schema.sql", "utf8"));
if (!cloud)
  await db.exec(`
create table if not exists local_users(id uuid primary key,email text unique,hash bytea);
create table if not exists local_sessions(token text primary key,id uuid,expires timestamptz);`,
  );
const auth =
  cloud &&
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth;
const query = async (sql, ...args) => (await db.query(sql, args)).rows;
const one = async (...args) => (await query(...args))[0];
import {initializeCatalog,sharedCatalog} from "./catalog.mjs";
let ready;
async function loadCatalog(){
  ready ??= initializeCatalog(db).catch(e=>{ready=null;throw e});
  await ready;
  return sharedCatalog(db);
}
const app = express();
if (hosted) app.set("trust proxy", 1);
app.get("/health", async (_, res) => {
  res.set("Cache-Control", "no-store");
  try {
    await query("select 1 from club_profiles, club_edges, club_rooms limit 0");
    const items=await loadCatalog();
    res.json({ ok: true, species: items.length, photos: items.filter(p=>p.photo).length, storage: database ? "postgres" : "local" });
  } catch (error) {
    console.error("Database readiness", error.code);
    res.status(503).json({ ok: false });
  }
});
app.use(express.json({ limit: "64kb" }));
app.get("/", (_, res) => res.redirect("/index.html"));
app.use(express.static("public"));
app.use("/fonts", express.static("node_modules/@fontsource"));
app.get("/icons.svg", (_, r) =>
  r.sendFile("node_modules/lucide-static/sprite.svg", { root: "." }),
);
app.get("/auth.js", (_, r) =>
  r.sendFile("node_modules/@supabase/supabase-js/dist/umd/supabase.js", {
    root: ".",
  }),
);
app.get("/config", async (_, r) => {
  r.set("Cache-Control","no-store");
  let items;
  try { items=await loadCatalog(); }
  catch(e){ console.error("Catalog",e.code); items=catalog; }
  r.json({ url, key, catalog:items, localStorageOnly: !database });
});
app.get("/art/:id",async(req,res)=>{
  const id=Number(req.params.id);
  if(!Number.isInteger(id)||!catalog[id-1])return res.sendStatus(404);
  const row=await one("SELECT photo FROM porcemons.species WHERE id=$1",id);
  if(!row?.photo)return res.sendStatus(404);
  res.set("Cache-Control","public, max-age=86400").type("image/webp").send(Buffer.from(row.photo));
});
if (!cloud)
  app.post(
    "/local",
    rateLimit({ windowMs: 60000, limit: 30 }),
    async (req, res) => {
      const { email, password, signup } = req.body;
      ensure(
        typeof email === "string" &&
          /^.+@.+\..+$/.test(email) &&
          typeof password === "string" &&
          password.length >= 8,
        "Verifica email e password (minimo 8 caratteri)",
      );
      const address = email.toLowerCase();
      let user = await one("select * from local_users where email=$1", address);
      const id = user?.id || randomUUID();
      const hash = await promisify(scrypt)(password, id, 64);
      if (signup) {
        ensure(!user, "Email già registrata");
        await query(
          "insert into local_users values ($1,$2,$3)",
          id,
          address,
          hash,
        );
      } else
        ensure(user && timingSafeEqual(hash, user.hash), "Credenziali errate");
      const token = randomBytes(32).toString("hex");
      await query(
        "insert into local_sessions values ($1,$2,now()+interval '7 days')",
        token,
        id,
      );
      res.json({ token });
    },
  );
const profile = (id) => one("select * from club_profiles where id=$1", id);
const pair = (a, b) => [a, b].sort().join("/");
async function save(room) {
  const { code, rev, members, invites, state } = room;
  ensure(
    await one(
      "update club_rooms set rev=rev+1,members=$1,invites=$2,state=$3 where code=$4 and rev=$5 returning rev",
      members,
      invites,
      JSON.stringify(state),
      code,
      rev,
    ),
    "Turno aggiornato, riprova",
  );
  room.rev++;
}
async function roomAction(id, b) {
  const room = await one("select * from club_rooms where code=$1", b.code);
  ensure(room, "Stanza non trovata");
  const { members, invites, state: s } = room;
  const i = members.indexOf(id);
  if (b.action === "join" && i < 0) {
    ensure(
      invites.includes(id) && s.phase === "lobby" && members.length < s.size,
      "Invito necessario o stanza piena",
    );
    members.push(id);
    room.invites = invites.filter((x) => x !== id);
    s.ready = [];
    return save(room);
  }
  ensure(i >= 0);
  if (s.phase === "play" && s.deadline <= Date.now()) {
    move(s, seat(s), 0);
    await save(room);
    return;
  }
  const sameSeats = Array.isArray(b.seats) && members.join() === b.seats.join();
  ensure(
    b.rev === room.rev || (sameSeats && ["ready", "again"].includes(b.action)),
    "Turno aggiornato, riprova",
  );
  if (b.action === "invite") {
    ensure(
      i === 0 &&
        s.phase === "lobby" &&
        members.length + invites.length < s.size &&
        !members.includes(b.target) &&
        !invites.includes(b.target),
    );
    ensure(
      await one(
        "select pair from club_edges where pair=$1 and accepted",
        pair(id, b.target),
      ),
      "Invita un amico confermato",
    );
    invites.push(b.target);
  } else if (b.action === "cancel") {
    ensure(i === 0 && s.phase === "lobby");
    room.invites = invites.filter((x) => x !== b.target);
  } else if (b.action === "ready") {
    ensure(s.phase === "lobby" && members.length === s.size);
    s.ready = s.ready.includes(id)
      ? s.ready.filter((x) => x !== id)
      : [...s.ready, id];
    if (s.ready.length === s.size) deal(s);
  } else if (b.action === "leave") {
    if (s.phase === "play") finish(s, i % 2);
    else {
      ensure(s.phase === "lobby");
      members.splice(i, 1);
      s.ready = [];
      if (!members.length) s.phase = "closed";
    }
  } else if (b.action === "move") move(s, i, b.value);
  else if (b.action === "again") {
    ensure(s.phase === "end" && !s.again.includes(id));
    s.again.push(id);
    if (s.again.length === s.size) {
      room.state = fresh(s.size, s.mode);
      room.state.history = [...(s.history || []), s.winner];
      deal(room.state);
    }
  } else ensure(false);
  await save(room);
}
app.post("/api", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const token = req.get("authorization")?.split(" ")[1];
  const id =
    token &&
    (cloud
      ? (await auth.getUser(token)).data.user?.id
      : (
          await one(
            "select id from local_sessions where token=$1 and expires>now()",
            token,
          )
        )?.id);
  if (!id) return res.status(401).json({ error: "Accedi di nuovo" });
  const b = req.body;
  if (b.action === "logout" && !cloud)
    await query("delete from local_sessions where token=$1", token);
  if (b.action === "profile") {
    ensure(
      /^[a-z0-9_]{3,16}$/.test(b.nick) &&
        typeof b.nick === "string" &&
        Number.isInteger(b.avatar) &&
        b.avatar >= 0 &&
        b.avatar < 6,
      "Nome da 3 a 16 caratteri, lettere, numeri o _",
    );
    await query(
      "insert into club_profiles values ($1,$2,$3) on conflict(id) do update set nick=$2,avatar=$3",
      id,
      b.nick,
      b.avatar,
    );
  }
  const me = await profile(id);
  if (!me) return res.json({ setup: true });
  if (b.action === "request") {
    const target = await one(
      "select id from club_profiles where nick=$1",
      b.nick,
    );
    ensure(target && target.id !== id, "Profilo non trovato");
    await query(
      "insert into club_edges values ($1,$2,$3,false)",
      pair(id, target.id),
      id,
      target.id,
    );
  } else if (["accept", "reject"].includes(b.action)) {
    await query(
      (b.action === "accept"
        ? "update club_edges set accepted=true"
        : "delete from club_edges") +
        " where recipient=$1 and sender=$2 and not accepted",
      id,
      b.target,
    );
  } else if (b.action === "create") {
    b.code = randomBytes(5).toString("hex");
    await query(
      "insert into club_rooms values ($1,0,$2,$3,$4)",
      b.code,
      [id],
      [],
      JSON.stringify(fresh(b.size, b.mode)),
    );
  } else if (b.action === "decline") {
    await query(
      "update club_rooms set invites=array_remove(invites,$1), rev=rev+1 where code=$2 and $1=any(invites)",
      id,
      b.code,
    );
  } else if (b.code && b.action) {
    try {
      await roomAction(id, b);
    } catch (e) {
      if (
        !["ready", "again"].includes(b.action) ||
        !b.seats ||
        e.message !== "Turno aggiornato, riprova"
      )
        throw e;
      const latest = await one(
        "select state from club_rooms where code=$1 and $2=any(members)",
        b.code,
        id,
      );
      if (
        latest?.state.phase === (b.action === "ready" ? "lobby" : "end") &&
        !latest.state[b.action].includes(id)
      )
        await roomAction(id, b);
    }
  }
  const edges = await query(
    "select * from club_edges where sender=$1 or recipient=$1",
    id,
  );
  const rooms = await query(
    "select * from club_rooms where ($1=any(members) or $1=any(invites)) and state->>'phase'<>'closed' order by (state->>'phase'='end'),rev desc",
    id,
  );
  for (const r of rooms) {
    const s = r.state;
    if (s.phase === "play" && s.deadline <= Date.now()) {
      move(s, seat(s), 0);
      await save(r);
    }
    if (s.phase === "play") s.active = r.members[seat(s)];
  }
  const people = [
    ...new Set([
      id,
      ...edges.flatMap((e) => [e.sender, e.recipient]),
      ...rooms.flatMap((r) => r.members.concat(r.invites)),
    ]),
  ];
  const users = await query(
    "select * from club_profiles where id=any($1::uuid[])",
    people,
  );
  res.json({
    me,
    users,
    edges,
    rooms,
    created: b.action === "create" ? b.code : null,
    now: Date.now(),
  });
});
const practice = new Map();
setInterval(() => {
  for (const [k, v] of practice)
    if (Date.now() - v.time > 3600000) practice.delete(k);
}, 60000).unref();
app.post(
  "/practice",
  rateLimit({ windowMs: 60000, limit: 160, validate: { forwardedHeader: !hosted } }),
  (req, res) => {
    const { token = randomUUID(), value } = req.body;
    let state = practice.get(token)?.state;
    ensure(!req.body.token || state, "Allenamento scaduto");
    if (!state) {
      state = fresh(2, "Classica");
      deal(state);
    } else {
      ensure(
        JSON.stringify(state).length < 60000 &&
          state.phase === "play" &&
          seat(state) === 0,
      );
      move(state, 0, value);
    }
    while (state.phase === "play" && seat(state) === 1) {
      const max = Math.min(
        state.coins[1],
        Math.ceil(
          (state.coins[1] / (6 - state.teams[1].length)) *
            (0.55 + Math.random()),
        ),
      );
      move(
        state,
        1,
        state.bid >= max
          ? 0
          : Math.min(max, state.bid + 1 + Math.floor(Math.random() * 4)),
      );
    }
    practice.set(token, { state, time: Date.now() });
    res.json({ state, token });
  },
);
app.use((err, req, res, next) => {
  if (!err.status && err.code !== "23505") console.error(err.message);
  res
    .status(err.status || 400)
    .json({
      error: err.status
        ? err.message
        : err.code === "23505"
          ? "Nome o richiesta già presente"
          : "Operazione non riuscita",
    });
});
export default app;
if (!hosted) app.listen(PORT, "0.0.0.0", () =>
  console.log("PORCEMONS", PORT, database ? "Supabase" : cloud ? "Supabase Auth + archivio locale" : "locale"),
);
