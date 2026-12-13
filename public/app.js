const $ = (q) => document.querySelector(q),
  modal = $("dialog");
const { url, key, catalog, localStorageOnly } = await (await fetch("/config")).json();
const auth = url && supabase.createClient(url, key).auth;
let token = auth
  ? (await auth.getSession()).data.session?.access_token
  : localStorage.clubToken;
if (auth)
  auth.onAuthStateChange((_, session) => (token = session?.access_token));
let data = {},
  page = "Arena",
  code,
  practice,
  busy = false,
  offset = 0,
  timer,
  selected = 0,
  size = 2;
const icon = (n) =>
  `<svg class="icon" aria-hidden="true"><use href="/icons.svg#${n}"/></svg>`;
const button = (text, action, cl = "", disabled = false) =>
  `<button class="${cl}" data-action="${action}" ${disabled ? "disabled" : ""}>${text}</button>`;
const symbols = ["flame", "ghost", "crown", "rocket", "zap", "diamond"];
const avatar = (i) => `<span class="avatar a${i}">${icon(symbols[i])}</span>`;
const user = (id) =>
  data.users?.find((u) => u.id === id) || { nick: "Ospite", avatar: 0 };
const person = (id) => avatar(user(id).avatar) + "<b>" + user(id).nick + "</b>";
const current = () => practice || data.rooms?.find((r) => r.code === code);
const friends = () => data.edges?.filter((e) => e.accepted).map(other) || [];
function other(e) {
  return e.sender === data.me.id ? e.recipient : e.sender;
}
function toast(text) {
  (modal.open ? modal : document.body).append($("#toast"));
  $("#toast").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3600);
}
function popup(title, body, mandatory = false) {
  document.body.append($("#toast"));
  modal.innerHTML = `${mandatory ? "" : button(icon("x"), "close", "close")}<h2>${title}</h2>${body}`;
  modal.oncancel = (e) => {
    if (mandatory) e.preventDefault();
  };
  if (!modal.open) modal.showModal();
}
async function post(path, body) {
  const res = await fetch("/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (res.status === 401) {
    localStorage.removeItem("clubToken");
    token = null;
    data = {};
    render();
  }
  if (!res.ok) throw Error(json.error);
  return json;
}
async function sync(action, extra = {}) {
  if (!token) return render();
  if (!action && busy) return;
  const ticket = ++seq;
  if (action) busy = true;
  try {
    const fresh = await post("api", { action, ...extra });
    if (ticket !== seq) return;
    offset = fresh.now - Date.now();
    if (
      !action &&
      JSON.stringify({ ...fresh, now: 0 }) ===
        JSON.stringify({ ...data, now: 0 })
    )
      return;
    data = fresh;
    if (data.setup) {
      profile();
      return;
    }
    if (data.created || action === "join") {
      code = data.created || extra.code;
      page = "Arena";
      practice = null;
    }
    if (action) modal.close();
    render();
  } finally {
    if (ticket === seq) busy = false;
  }
}
let seq = 0;
function login(signup = false) {
  popup(
    signup ? "Crea account" : "Accedi",
    `
 ${url ? (localStorageOnly ? '<p class="notice">Account Supabase · Profili e partite salvati sul server di anteprima.</p>' : "") : '<p class="notice">Server di prova locale · Usa credenziali di test.</p>'}
 <form id="${signup ? "signup" : "login"}"><label>Email<input type="email" name="email" required autocomplete="email"></label>
 <label>Password<input type="password" name="password" minlength="8" required autocomplete="${signup ? "new" : "current"}-password" placeholder="Almeno 8 caratteri"></label>
 <button class="primary">${signup ? "Registrati" : "Accedi"}</button></form>
 ${button(signup ? "Hai un account? Accedi" : "Crea un account", "auth:" + Number(!signup), "link")}`,
  );
}
function profile() {
  const completed =
    data.rooms?.filter(
      (r) => r.state.phase === "end" && r.members.includes(data.me?.id),
    ) || [];
  const wins = completed.filter(
    (r) => r.members.indexOf(data.me.id) % 2 === r.state.winner,
  ).length;
  selected = data.me?.avatar || 0;
  popup(
    "Il tuo profilo",
    `${data.me ? "<p>" + completed.length + " stanze concluse · " + wins + " vinte</p>" : ""}<form id="profile"><label>Nickname<input name="nick" required pattern="[a-zA-Z0-9_]{3,16}" value="${data.me?.nick || ""}" placeholder="es. guada"></label><p>Scegli il tuo simbolo</p><div class="line avatars">${symbols.map((_, i) => button(avatar(i), "avatar:" + i, i === selected ? "chosen" : "")).join("")}</div>
 <button class="primary">Salva profilo</button></form>${button("Esci", "logout", "link")}`,
    !data.me,
  );
}
document.onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target,
    fields = Object.fromEntries(new FormData(form)),
    submit = form.querySelector("button.primary");
  submit.disabled = true;
  try {
    if (form.id === "profile")
      return await sync("profile", {
        nick: fields.nick.trim().toLowerCase(),
        avatar: selected,
      });
    if (form.id === "request") {
      await sync("request", { nick: fields.nick.trim().toLowerCase() });
      return toast("Richiesta inviata");
    }
    if (form.id === "create")
      return await sync("create", { size, mode: fields.mode });
    const signup = form.id === "signup";
    if (auth) {
      const { data: result, error } =
        await auth[signup ? "signUp" : "signInWithPassword"](signup ? { ...fields, options: { emailRedirectTo: location.origin + "/" } } : fields);
      if (error) throw error;
      if (!result.session) {
        login();
        return toast("Conferma la tua email, poi accedi");
      }
      token = result.session.access_token;
    } else {
      token = (await post("local", { ...fields, signup })).token;
      localStorage.clubToken = token;
    }
    modal.close();
    await sync();
  } catch (err) {
    toast(err.message);
  } finally {
    submit.disabled = false;
  }
};
function setup(n) {
  size = n;
  popup(
    n === 2 ? "Duello 1 vs 1" : "Squadre 2 vs 2",
    `<p>${n === 2 ? "Invita un amico e sfidalo in tempo reale." : "Il primo invitato sarà avversario. Il terzo posto è del tuo compagno. Vi alternate ogni due lotti e condividete il budget."}</p>
 <form id="create">${["Classica", "Completa", "Solo base"].map((m, i) => `<label class="choice"><input type="radio" name="mode" value="${m}" ${i ? "" : "checked"}><span><b>${m}</b><br>${["70% finali · 20% leggendari e misteriosi · 10% base", "Tutte le 1.025 specie", "Solo specie al primo stadio"][i]}</span></label>`).join("")}<button class="primary">Crea stanza</button></form>`,
  );
}
function rules() {
  popup(
    "Come si gioca",
    `<h3>01　Costruisci la squadra</h3><p>Hai 100 crediti e 6 posti. Ogni specie esce una sola volta. In coppia condividete la rosa e vi alternate ogni due lotti.</p>
 <h3>02　Rilancia o passa</h3><p>Si parte da 1 credito. Hai 30 secondi online, poi passi. Se passi dopo un’offerta, vince chi l’ha fatta. Due passi senza offerte saltano il lotto. Se nessuno può rilanciare, l’acquisto è immediato.</p>
 <h3>03　Vinci ai punti</h3><p>Quando entrambe le squadre finiscono posti o crediti, si sommano le sei statistiche base. In caso di parità, pareggio.</p>`,
  );
}
function header() {
  const count = data.me
    ? data.edges.filter((e) => !e.accepted && e.recipient === data.me.id)
        .length +
      data.rooms.filter((r) => r.invites.includes(data.me.id)).length
    : 0;
  $("header").innerHTML =
    `<div class="wrap line"><button class="logo" data-action="nav:Arena"><i>${icon("zap")}</i>PORCE<span>MONS</span></button>
 <nav>${["Arena", "Amici", "Pokédex"].map((p, i) => button(icon(["swords", "users", "book-open"][i]) + p + (i === 1 && count ? " • " + count : ""), "nav:" + p, page === p ? "on" : "")).join("")}</nav>
 <div class="line account">${data.me ? button(person(data.me.id) + icon("chevron-down"), "profile") : button("Accedi", "auth:0") + button("Registrati", "auth:1", "primary")}</div></div>`;
}
function home() {
  const rooms = data.rooms?.filter((r) => r.members.includes(data.me.id)) || [];
  return `<div class="title"><div><div class="eyebrow"><em></em> ARENA DI GIOCO</div><h1>Scegli la sfida<span>.</span></h1></div>
 ${button(icon("circle-help") + "Come si gioca", "rules", "outline")}</div>
 <div class="modes">${["Duello", "Squadre"]
   .map(
     (name, i) => `
 <button class="card ${i ? "purple" : ""}" data-action="mode:${i ? 4 : 2}">
 <img src="/${i ? "ravens" : "wolf"}.svg" alt="">
 <small>${icon(i ? "users" : "sword")}${name}</small>
 <strong>${i + 1}<i>VS</i>${i + 1}</strong>
 <p>${i ? "Un alleato, due rivali." : "Tu contro un amico."}</p>
 <div class="cta">Crea stanza ${icon("arrow-up-right")}</div></button>`,
   )
   .join("")}</div>
 <div class="training line"><div class="bot">${icon("bot")}</div><div><h3>Allenamento</h3><p>Affronta il computer senza limiti di tempo.</p></div>${button("Gioca ora" + icon("arrow-right"), "practice", "outline")}</div>
 ${rooms.length ? "<h2>Le tue partite</h2>" + rooms.map((r) => `<div class="box line">${icon("swords")} ${r.state.size / 2}vs${r.state.size / 2} · ${r.state.mode} <p>${r.members.map((id) => user(id).nick).join(", ")}</p>${button(r.state.phase === "end" ? "Risultati" : "Riprendi", "room:" + r.code, "outline")}</div>`).join("") : ""}
 <footer>PORCEMONS　 /　 100 CREDITI　 ·　 6 POSTI　 ·　 1.025 SPECIE</footer>`;
}
function social() {
  if (!data.me)
    return (
      "<h1>Amici</h1><p>Accedi per aggiungere amici e ricevere inviti.</p>" +
      button("Accedi", "auth:0", "primary")
    );
  const id = data.me.id;
  return `<div class="title"><h1>Amici<span>.</span></h1>${button(icon("user-plus") + "Aggiungi", "add", "primary")}</div>
 ${data.rooms
   .filter((r) => r.invites.includes(id))
   .map(
     (r) =>
       `<div class="box line">${person(r.members[0])} ti invita · ${r.state.size / 2}vs${r.state.size / 2}${button("Entra", "join:" + r.code, "primary")}${button("Rifiuta", "decline:" + r.code)}</div>`,
   )
   .join("")}
 ${data.edges.map((e) => `<div class="box line">${person(other(e))}${e.accepted ? button("Sfida", "challenge:" + other(e), "outline") : e.sender === id ? "<p>Richiesta inviata</p>" : button("Accetta", "accept:" + other(e), "primary") + button("Rifiuta", "reject:" + other(e))}</div>`).join("") || "<p>Cerca un amico con il suo nickname esatto.</p>"}`;
}
function lobby(r) {
  const s = r.state,
    host = r.members[0] === data.me.id;
  return `<h1>Stanza ${s.size / 2}vs${s.size / 2}</h1><p>${s.mode} · I posti vengono assegnati in ordine di ingresso. Quando tutti sono pronti, si parte.</p>
 ${Array.from({ length: s.size }, (_, i) => `<div class="box line"><b class="team${i % 2}">${i % 2 ? "VIOLA" : "MENTA"}</b> ${r.members[i] ? person(r.members[i]) : "Posto libero"} ${s.ready.includes(r.members[i]) ? "✓ Pronto" : ""}</div>`).join("")}
 ${r.invites.map((id) => `<div class="line box">${person(id)} Invito inviato ${host ? button("Annulla", "cancel:" + id) : ""}</div>`).join("")}
 ${
   host && r.members.length + r.invites.length < s.size
     ? "<h3>Invita amici</h3>" +
       friends()
         .filter((id) => ![...r.members, ...r.invites].includes(id))
         .map(
           (id) =>
             `<div class="line box">${person(id)}${button("Invita", "invite:" + id, "outline")}</div>`,
         )
         .join("") +
       button("Aggiungi amico", "add")
     : ""
 }
 <div class="line">${button(s.ready.includes(data.me.id) ? "Annulla pronto" : "Sono pronto", "ready", "primary", r.members.length < s.size)}${button("Lascia stanza", "leave")}</div>`;
}
const species = (id) => catalog[id - 1];
const typeIcons = {
  Normale: "circle",
  Lotta: "swords",
  Volante: "feather",
  Veleno: "skull",
  Terra: "mountain",
  Roccia: "gem",
  Coleottero: "bug",
  Spettro: "ghost",
  Acciaio: "shield",
  Fuoco: "flame",
  Acqua: "droplets",
  Erba: "leaf",
  Elettro: "zap",
  Psico: "eye",
  Ghiaccio: "snowflake",
  Drago: "origami",
  Buio: "moon",
  Folletto: "sparkles",
};
const photos = new Map();
const photo = (id, cls) => photos.has(id)
  ? `<img class="portrait ${cls}" loading="${cls === "hero" ? "eager" : "lazy"}" alt="${species(id).name}" src="${photos.get(id)}">`
  : "";
const photoDB = new Promise((resolve, reject) => {
  const request = indexedDB.open("porcemons-art", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("images");
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const db = request.result;
    const cursor = db.transaction("images").objectStore("images").openCursor();
    cursor.onerror = () => reject(cursor.error);
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) {
        resolve(db);
        if (photos.size) render();
        return;
      }
      photos.set(row.key, URL.createObjectURL(row.value));
      row.continue();
    };
  };
});
photoDB.catch(() => {});
async function savePhoto(id, file) {
  const db = await photoDB;
  let blob;
  if (file) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw Error();
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", .9));
    if (!blob) throw Error();
  }
  await new Promise((resolve,reject) => {
    const tx = db.transaction("images","readwrite");
    const store = tx.objectStore("images");
    if (blob) store.put(blob,id);
    else store.delete(id);
    tx.oncomplete = resolve;
    tx.onabort = reject;
  });
  if (photos.has(id)) URL.revokeObjectURL(photos.get(id));
  if (blob) photos.set(id, URL.createObjectURL(blob));
  else photos.delete(id);
}
document.addEventListener("change", async ({target}) => {
  if (!target.matches(".artFile")) return;
  const files = Array.from(target.files);
  let count = 0;
  for (const file of files) {
    const id = Number(target.dataset.id || file.name.match(/^#?(\d+)\./)?.[1]);
    if (!species(id)) continue;
    try { await savePhoto(id,file); count++; } catch {}
  }
  render();
  toast(`Foto salvate su questo dispositivo · ${count}/${files.length}`);
});
function picker(id) {
  return `<label class="photoButton">${id ? photos.has(id) ? "Cambia foto" : "Aggiungi foto" : "Importa foto numerate"}<input class="artFile" type="file" accept="image/png,image/jpeg,image/webp" ${id ? 'data-id="'+id+'"' : 'multiple'}></label>`;
}

function arena(r) {
  const s = r.state;
  if (s.phase === "lobby") return lobby(r);
  const ended = s.phase === "end",
    mine = practice || s.active === data.me?.id,
    p = species(s.id);
  const names = (i) =>
    practice
      ? ["Tu", "CPU"][i]
      : r.members
          .filter((_, k) => k % 2 === i)
          .map((id) => user(id).nick)
          .join(" + ");
  const last = s.log.at(-1);
  const panel = (
    i,
  ) => `<section class="box team${i}"><h3>${names(i)}</h3><div class="line">${icon("coins")}${s.coins[i]} cr · ${s.teams[i].length}/6</div><p>${100 - s.coins[i]} spesi · ${6 - s.teams[i].length} liberi</p>
 ${s.log
   .filter((l) => l.win === i)
   .map(
     (l) =>
       `<div class="pick">${photo(l.id,"mini")}<span>${species(l.id).name}</span> <b>${l.price} cr</b></div>`,
   )
   .join("")}${ended ? "<h2>" + s.scores[i] + " pt</h2>" : ""}</section>`;
  return `<div class="title"><h3>${practice ? "Allenamento" : s.mode} / ${ended ? "Risultato" : "Turno " + (s.log.length + 1)}</h3>${button(icon("history") + "Cronologia", "log", "outline")}</div>
 <div class="board">${panel(0)}<section class="box lot">${
   ended
     ? `
 ${icon("trophy")}<h2>${s.winner < 0 ? "Pareggio" : names(s.winner) + " " + (practice && s.winner === 0 ? "vinci!" : "vince!")}</h2>
 <p>${s.forfeit != null ? "Per abbandono" : Math.abs(s.scores[0] - s.scores[1]) + " punti di distacco"}</p>
 ${button("Statistiche", "stats", "outline")} ${button(icon("share-2") + "Condividi", "share", "outline")}
 ${practice ? button("Rigioca", "practice", "primary") : button("Rivincita " + s.again.length + "/" + s.size, "again", "primary", s.again.includes(data.me.id))}`
     : `
 <div class="eyebrow team${s.turn}">${mine ? "TOCCA A TE" : "TOCCA A " + user(s.active).nick.toUpperCase()} <span id="clock"></span></div>
 ${photo(p.id,"hero") || `<div class="badge">${icon(typeIcons[p.types[0]])}</div>`}
 <small>#${p.id}　·　GEN ${p.gen}　·　${p.category}</small><h2>${p.name}</h2><p>${p.types.join(" / ")}</p>
 <p>${s.bid ? names(1 - s.turn) + " offre " + s.bid + " cr" : "Base d’asta 1 cr"}</p>
 ${
   mine
     ? `<div class="step line">${button("−", "step:-1")}<input aria-label="Crediti" id="amount" type="number" min="${s.bid + 1}" max="${s.coins[s.turn]}" value="${s.bid + 1}">${button("+", "step:1")}</div>
 <div class="line">${button("Passa", "pass", "outline")}${button("Offri" + icon("gavel"), "bid", "primary")}</div>`
     : "In attesa dell’offerta…"
 }`
 }</section>${panel(1)}</div>
 <p>${last ? "Ultimo lotto · " + species(last.id).name + " — " + (last.win === null ? "saltato" : names(last.win) + " per " + last.price + " cr") : ""}</p>
 ${!practice && !ended ? button("Abbandona", "leave") : ""}`;
}
function render() {
  const oldSearch = $("#search")?.value;
  const oldAmount = $("#amount")?.value;
  const focus = document.activeElement?.id;
  const previous = $("main").dataset.round;
  const key =
    code +
    "-" +
    current()?.rev +
    "-" +
    current()?.state.id +
    "-" +
    current()?.state.bid;
  $("main").dataset.round = key;
  header();
  const r = current();
  $("main").innerHTML =
    page === "Amici"
      ? social()
      : page === "Pokédex"
        ? `<h1>Pokédex</h1><p>Le foto restano in questo browser. Per importarne più di una usa il numero Pokédex come nome del file, ad esempio 025.png.</p>${picker()}<input type="search" placeholder="Nome, numero o tipo" id="search"><div id="list"></div>`
        : r
          ? arena(r)
          : home();
  if ($("#search")) search(($("#search").value = oldSearch || ""));
  if (oldAmount && previous === key && $("#amount"))
    $("#amount").value = oldAmount;
  if (focus === "search" || focus === "amount")
    document.getElementById(focus)?.focus();
  tick();
}
function search(q) {
  $("#list").innerHTML = catalog
    .filter((p) =>
      [p.id, p.name, ...p.types]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
    )
    .map(
      (p) =>
        `<div class="box"><small>#${p.id} · ${p.category}</small>${photo(p.id,"dex")}<h3>${p.name}</h3>${p.types.join(" / ")}<div class="photoTools">${picker(p.id)}${photos.has(p.id)?button("Rimuovi","removePhoto:"+p.id):""}</div></div>`,
    )
    .join("");
}
document.oninput = (e) => {
  if (e.target.id === "search") search(e.target.value);
};
async function train(value) {
  busy = true;
  try {
    practice = await post(
      "practice",
      value === undefined ? {} : { token: practice.token, value },
    );
    code = null;
    render();
  } finally {
    busy = false;
  }
}
document.onclick = async (e) => {
  const el = e.target.closest("button[data-action]");
  if (!el) return;
  e.preventDefault();
  if (busy) return;
  const [a, v] = el.dataset.action.split(":"),
    r = current(),
    s = r?.state;
  const room = (action, extra = {}) =>
    sync(action, { code, rev: r.rev, seats: r.members, ...extra });
  try {
    switch (a) {
      case "close":
        return modal.close();
      case "auth":
        return login(+v);
      case "avatar":
        selected = +v;
        document
          .querySelectorAll(".avatars button")
          .forEach((b, i) => b.classList.toggle("chosen", i === selected));
        return;
      case "profile":
        return profile();
      case "logout":
        if (auth) await auth.signOut();
        else await post("api", { action: "logout" });
        localStorage.removeItem("clubToken");
        return location.reload();
      case "nav":
        page = v;
        code = practice = null;
        render();
        return scrollTo(0, 0);
      case "room":
        code = v;
        practice = null;
        return render();
      case "removePhoto":
        await savePhoto(+v,null);
        render();
        return;
      case "rules":
        return rules();
      case "mode":
        return data.me ? setup(+v) : login(true);
      case "practice":
        return await train();
      case "add":
        return popup(
          "Aggiungi amico",
          '<form id="request"><label>Nickname<input name="nick" required placeholder="es. ricky"></label><button class="primary">Invia richiesta</button></form>',
        );
      case "accept":
      case "reject":
        return await sync(a, { target: v });
      case "challenge":
        await sync("create", { size: 2, mode: "Classica" });
        return await sync("invite", { code, rev: 0, target: v });
      case "join":
      case "decline":
        return await sync(a, { code: v });
      case "invite":
      case "cancel":
        return await room(a, { target: v });
      case "ready":
      case "again":
        return await room(a);
      case "leave":
        if (
          confirm(
            s.phase === "play"
              ? "La tua squadra perderà a tavolino. Confermi?"
              : "Lasciare la stanza?",
          )
        )
          await room(a);
        return;
      case "step": {
        const input = $("#amount");
        input.value = Math.min(
          +input.max,
          Math.max(+input.min, +input.value + Number(v)),
        );
        return;
      }
      case "pass":
      case "bid": {
        const value = a === "pass" ? 0 : $("#amount").valueAsNumber;
        if (
          a === "bid" &&
          (!Number.isInteger(value) ||
            value <= s.bid ||
            value > s.coins[s.turn])
        )
          return toast("Offerta fuori limite");
        return await (practice ? train(value) : room("move", { value }));
      }
      case "log":
        return popup(
          "Cronologia",
          s.log
            .map(
              (l) =>
                `<p>${species(l.id).name} · ${l.win === null ? "Saltato" : ["Menta", "Viola"][l.win] + " · " + l.price + " cr"}</p>`,
            )
            .reverse()
            .join("") || "Nessun lotto concluso",
        );
      case "share":
        return await shareResult(r);
      case "stats":
        return popup(
          "Punteggi",
          "PS / Att. / Dif. / Att. Sp. / Dif. Sp. / Vel." +
            s.breakdown
              .map(
                (p) =>
                  `<p>${species(p.id).name}<br>${p.stats.join(" / ")} = ${p.stats.reduce((a, b) => a + b)}</p>`,
              )
              .join(""),
        );
    }
  } catch (err) {
    toast(err.message);
  }
};
function tick() {
  if (!practice && $("#clock"))
    $("#clock").textContent =
      " · " +
      Math.max(
        0,
        Math.ceil((current().state.deadline - Date.now() - offset) / 1000),
      ) +
      "s";
}
render();
await sync().catch((e) => toast(e.message));
setInterval(tick, 250);
setInterval(() => {
  if (token && !busy && !document.hidden) sync().catch((e) => toast(e.message));
}, 1800);

async function shareResult(r) {
  const s = r.state;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
  bg.addColorStop(0, "#103233");
  bg.addColorStop(0.5, "#10121b");
  bg.addColorStop(1, "#36224d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.textAlign = "center";
  const text = (
    label,
    x,
    y,
    color = "#fafaff",
    font = "40px Inter",
    max = 900,
  ) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(label, x, y, max);
  };
  text("PORCEMONS", 540, 125, "#69f8d3", "80px Barlow");
  text(
    practice
      ? "ALLENAMENTO"
      : s.size / 2 + " VS " + s.size / 2 + "   /   " + s.mode.toUpperCase(),
    540,
    190,
    "#bcc2cc",
    "28px Inter",
  );
  for (const i of [0, 1]) {
    const x = i ? 790 : 290,
      color = i ? "#c09bff" : "#69f8d3";
    const name = practice
      ? ["Tu", "CPU"][i]
      : r.members
          .filter((_, k) => k % 2 === i)
          .map((id) => user(id).nick)
          .join(" + ");
    text(name, x, 320, color, "44px Inter", 440);
    text(s.scores[i], x, 490, "white", "168px Barlow", 430);
    s.teams[i].forEach((id, j) =>
      text(species(id).name, x, 580 + j * 54, "#e1e4ff", "34px Inter", 435),
    );
  }
  text(
    s.winner === -1
      ? "PAREGGIO"
      : s.forfeit != null
        ? "VITTORIA PER ABBANDONO"
        : Math.abs(s.scores[0] - s.scores[1]) + " PUNTI DI DISTACCO",
    540,
    985,
    "white",
    "54px Barlow",
  );
  const blob = await new Promise((resolve) => canvas.toBlob(resolve));
  const file = new File([blob], "porcemons.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] }))
    return navigator.share({ files: [file] });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
