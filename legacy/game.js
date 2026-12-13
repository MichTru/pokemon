const $ = s => document.querySelector(s)
const modal = $('dialog')
const players = ['Guada','Ricky']
const initial = [[373,1,25],[376,0,34],[94,1,15],[149,0,30],[448,1,10],[130,0,22],[248,1,14],[384],[445,1,14],[530,0,1],[491]]
const key = 'astaClub1'
let game
try {game = JSON.parse(localStorage.getItem(key))} catch {}
game ??= {mode:'Classica', log:initial.slice(), current:635}
const ids = Object.keys(dex).map(Number)
const total = id => dex[id].stats.reduce((a,b)=>a+b)
function team(i){
  const list=game.log.filter(row=>row[1]===i)
  const spent=list.reduce((sum,row)=>sum+row[2],0)
  return {list,spent,left:100-spent,limit:list.length===6?0:100-spent}
}
function draw(){
  const used=new Set(game.log.map(row=>row[0]))
  const pool=ids.filter(id=>!used.has(id))
  const pick=a=>a[Math.floor(Math.random()*a.length)]
  if(game.mode==='Completa') return pick(pool)
  const weights={Finale:70,Leggendario:20,Base:10}
  if(game.mode==='Solo base') return pick(pool.filter(id=>dex[id].category==='Base'))
  const groups=[]
  for(const [category,weight] of Object.entries(weights)){
    const options=pool.filter(id=>(dex[id].category==='Misterioso'?'Leggendario':dex[id].category)===category)
    if(options.length) groups.push(...Array(weight).fill(options))
  }
  return groups.length?pick(pick(groups)):null
}
function next(){
  game.current=players.some((_,i)=>team(i).limit>0)?draw():null
  render()
}
function award(i){
  const price=$('#price').valueAsNumber
  if(!Number.isInteger(price)||price<1||price>team(i).limit) return
  game.log.push([game.current,i,price])
  next()
}
function skipLot(){
  game.log.push([game.current])
  next()
}
function undo(){
  if(game.current && game.log.length) {
    game.current=game.log.pop()[0]
    render()
  }
}
function finish(){
  if(confirm('Chiudere l’asta e rivelare i punteggi?')){
    game.current=null
    render()
  }
}
function panel(i){
  const {list,spent,left}=team(i)
  return `<article class="p${i}"><h2>${players[i]} <small>${list.length}/6</small></h2>
  <div class="cash"><b>🪙 ${left}</b> crediti rimasti</div>
  <div class="meta">${spent} spesi · ${list.length===5?"1 posto libero":(6-list.length)+" posti liberi"}</div>
  ${Array.from({length:6},(_,n)=>{
    const row=list[n]
    return row?`<div class="row"><small>0${n+1}</small>${dex[row[0]].name}<b>${game.current?row[2]+' cr':total(row[0])+' pt'}</b></div>`:`<div class="empty">＋ Posto libero</div>`
  }).join('')}</article>`
}
function adjust(delta){
  const input=$('#price')
  input.value=Math.min(+input.max,Math.max(1,(input.valueAsNumber||0)+delta))
  checkPrice()
}
function checkPrice(){
  const price=$('#price').valueAsNumber
  players.forEach((_,i)=>$('#buy'+i).disabled=!Number.isInteger(price)||price<1||price>team(i).limit)
}
function lot(){
  const p=dex[game.current]
  return `<article class="lot"><div class="stage">
  <small>#${String(game.current).padStart(4,'0')}　 /　 GEN ${p.gen}</small>
  <svg viewBox="0 0 220 132" width="215" aria-hidden="true">
  <g stroke="#19182b" stroke-width="5" stroke-linejoin="round">
  <path fill="#f09950" d="M66 125v-10h8v-6h65v6h8v10z"/>
  <g transform="rotate(-32 107 54)">
  <rect x="94" y="46" width="112" height="17" rx="6" fill="#ed844e"/>
  <rect x="158" y="43" width="50" height="23" rx="7" fill="#ffca40"/>
  <rect x="68" y="19" width="56" height="71" fill="#ed844e"/>
  <path stroke="#ffda87" stroke-width="10" d="M82 21v65"/>
  <rect x="60" y="11" width="72" height="17" rx="5" fill="#ffce46"/>
  <rect x="60" y="80" width="72" height="17" rx="5" fill="#ffce46"/></g>
  <path fill="#fff" stroke-width="3" d="M27 41l5 13 12 4-12 5-5 13-5-13-12-5 12-4zM160 4l4 9 9 4-9 4-4 9-4-9-9-4 9-4z"/>
  <path d="M155 103l15-14m-9 23 19-4M53 109l-15-9"/></g></svg>
  <h1>${p.name}</h1><div>${p.types.map(t=>'<small>'+t+'</small>').join(' ')} <small>${p.category==='Finale'?'Evoluzione finale':p.category}</small></div></div>
  <label for="price">Prezzo di aggiudicazione · base 1 cr</label>
  <div class="step"><button onclick="adjust(-1)">−</button><input id="price" type="number" min="1" max="${Math.max(team(0).limit,team(1).limit)}" value="1" oninput="checkPrice()"><button onclick="adjust(1)">+</button></div>
  <div class="buyers">${players.map((name,i)=>`<button id="buy${i}" class="p${i}" onclick="award(${i})">A ${name}</button>`).join('')}</div>
  <button class="skip" onclick="skipLot()">Salta Pokémon　→</button></article>`
}
function result(){
  const scores=players.map((_,i)=>team(i).list.reduce((sum,[id])=>sum+total(id),0))
  const diff=scores[0]-scores[1]
  return `<article class="lot"><div class="stage"><h1>🏆<br>${diff?players[diff>0?0:1]+' vince!':'Pareggio!'}</h1>
  <h2>${scores.join(' – ')}</h2>${Math.abs(diff)} punti di distacco</div>
  <p>Guada contro Ricky</p><button onclick="details()">Statistiche complete</button> <button class="gold" onclick="setup()">Nuova asta</button></article>`
}
function render(){
  try {localStorage.setItem(key,JSON.stringify(game));$('#save').textContent='Salvato su questo dispositivo'}
  catch {$('#save').textContent='Salvataggio non disponibile'}
  $('#round').textContent=game.current?'● Asta '+game.mode.toLowerCase()+' · Turno '+(game.log.length+1):'Risultato finale'
  $('#undo').disabled=!game.log.length||!game.current
  $('#end').hidden=!game.current
  $('#board').innerHTML=panel(0)+(game.current?lot():result())+panel(1)
  if(game.current) checkPrice()
}
function show(title,body){
  $('section').innerHTML='<h2>'+title+'</h2>'+body
  modal.showModal()
  modal.scrollTop=0
}
function historyView(){
  show('Cronologia',game.log.map(([id,i,c],n)=>`<p>${n+1}. ${dex[id].name} — ${i==null?'Saltato':players[i]+' · '+c+' cr'}</p>`).reverse().join('')||'Nessun turno concluso.')
}
function details(){
  if(game.current)return
  show('Statistiche base',players.map((name,i)=>'<h3>'+name+'</h3>PS / Attacco / Difesa / Att. Sp. / Dif. Sp. / Velocità'+team(i).list.map(([id])=>`<p><b>${dex[id].name}</b><br>${dex[id].stats.join(' / ')} = ${total(id)}</p>`).join('')).join(''))
}
function catalog(){
  show('Pokédex · '+ids.length,'<input type="search" placeholder="Nome, numero o tipo" oninput="searchDex(this.value)"><div id="matches"></div>')
  searchDex('')
}
function searchDex(q){
  $('#matches').innerHTML=ids.filter(id=>[id,dex[id].name,...dex[id].types].join(' ').toLowerCase().includes(q.trim().toLowerCase())).map(id=>`<p>#${id} <b>${dex[id].name}</b> · ${dex[id].types.join('/')} · ${dex[id].category}</p>`).join('')
}
function setup(){
  show('Nuova asta',`<p>100 crediti a testa, 6 posti per squadra. Vince chi totalizza più punti nelle sei statistiche base.</p>
  <p>La nuova partita sostituirà quella salvata.</p>
  <p>Classica · 70% finali, 20% leggendari e misteriosi, 10% base.</p>
  <p>Completa · tutte le specie, incluse le fasi intermedie.</p>
  ${['Classica','Completa','Solo base','Riparti da Hydreigon'].map(mode=>`<button onclick="startGame('${mode}')">${mode}</button>`).join(' ')}`)
}
function startGame(mode){
  modal.close()
  if(mode.startsWith('Riparti')){
    game={mode:'Classica',log:initial.slice(),current:635}
    render()
  } else {
    game={mode,log:[]}
    next()
  }
}
render()
