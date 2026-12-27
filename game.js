"use strict";
const $ = id => document.getElementById(id);
const W = 1300, H = 960, RIVER = 830, SAVE = "keys-of-lisbon-1";

// Landmarks: x,y = top-left of footprint. Each grants strength and points once.
const BUILDINGS = [
  {id:"se", name:"Sé Cathedral", x:700,y:520,w:130,h:100,type:"church", str:3,pts:100, lore:"Among the cold stones of the Sé, the canons bless your sword."},
  {id:"bicos", name:"Casa dos Bicos", x:950,y:650,w:130,h:90,type:"bicos", str:3,pts:150, lore:"Behind the pointed stones a merchant opens his strongbox and arms you with fine steel."},
  {id:"belem", name:"Belém Tower", x:90,y:660,w:80,h:120,type:"tower", str:4,pts:200, lore:"From the tower you watch caravels on the Tagus. The garrison drills you until dusk."},
  {id:"jero", name:"Jerónimos Monastery", x:80,y:430,w:190,h:90,type:"monastery", str:4,pts:250, lore:"In the carved cloister the monks teach you patience, and patience wins duels."},
  {id:"carmo", name:"Carmo Convent", x:390,y:310,w:140,h:100,type:"arches", str:5,pts:300, lore:"Under the great arches you find the armour of an old champion."},
  {id:"castle", name:"São Jorge Castle", x:890,y:120,w:230,h:150,type:"castle", str:5,pts:1000, lore:"The banner rises over the hill. Lisbon is yours to guard."}
];
const FOES = [
  {id:"se", name:"Friar Afonso", x:640,y:690,color:"#6b4a2b", hp:30,atk:5, say:"None enters the cathedral untested, child!"},
  {id:"bicos", name:"Duarte the Fisherman", x:860,y:780,color:"#2f6d7a", hp:45,atk:8, say:"You want my key? Catch it, if you can stand."},
  {id:"belem", name:"Navigator Inês", x:310,y:760,color:"#1f3f73", hp:60,atk:11, say:"I have fought storms. You are a drizzle."},
  {id:"jero", name:"Brother Jerónimo", x:340,y:470,color:"#d8d0c0", hp:75,atk:13, say:"Silence! Or let steel speak."},
  {id:"carmo", name:"Dom Nuno, the Knight", x:450,y:480,color:"#9aa3ad", hp:100,atk:17, say:"Prove your honour before the Carmo."},
  {id:"castle", name:"The Black Captain", x:1000,y:350,color:"#1c1712", hp:150,atk:23, say:"The Castle is mine. Come and die trying."}
];
const HOUSES = [[60,90],[150,70],[250,110],[120,210],[300,240],[560,90],[650,150],[720,70],[600,260],[760,300],[640,380],[860,430],[960,460],[1090,420],[1180,520],[1190,330],[1180,110],[560,670],[500,600],[180,610],[260,590],[1190,700]].map(([x,y])=>({x,y,w:62,h:52}));
const TREES = [[420,100],[450,140],[390,180],[830,100],[850,300],[1160,230],[1230,260],[60,330],[100,360],[360,610],[1100,560],[790,200],[220,350]];
const solids = [...BUILDINGS, ...HOUSES];

let S, robbers, battle = null, near = null, target = null, walkPhase = 0;
const held = new Set();
const fresh = () => ({x:620,y:770,str:5,hp:60,pts:0,pot:2,keys:[],entered:[],won:false});
const maxHp = () => 40 + S.str * 4;
function save(){ try{ localStorage.setItem(SAVE, JSON.stringify(S)); }catch(e){} }
function load(){ try{ const d = JSON.parse(localStorage.getItem(SAVE)); if(d && Array.isArray(d.keys)) return d; }catch(e){} return null; }
const rand = n => Math.floor(Math.random() * n);
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const door = b => ({x:b.x+b.w/2, y:b.y+b.h+16});
function spawnRobbers(){ return [[520,200],[760,450],[220,680]].map(([x,y])=>({x,y,hx:x,hy:y,t:Math.random()*6,dead:0,cool:true})); }

function hud(){
  $("hp").textContent = S.hp + "/" + maxHp();
  $("hpbar").style.width = 100 * S.hp / maxHp() + "%";
  $("str").textContent = S.str; $("pts").textContent = S.pts; $("pot").textContent = S.pot;
  $("keys").innerHTML = BUILDINGS.map(b => {
    const inside = S.entered.includes(b.id), key = S.keys.includes(b.id);
    const foe = FOES.find(f => f.id === b.id);
    return `<li class="${inside?"done":""}">${inside?"🏰":key?"🗝️":"🔒"} <b>${b.name}</b>: ${inside?"conquered":key?"you hold the key":"key held by "+foe.name}</li>`;
  }).join("");
}

/* ---------- dialogs ---------- */
function show(html, buttons){
  held.clear(); target = null;
  $("box").innerHTML = html + '<div class="row"></div>';
  const row = $("box").querySelector(".row");
  buttons.forEach(([label, fn, off]) => {
    const b = document.createElement("button");
    b.className = "btn"; b.textContent = label; b.disabled = !!off; b.onclick = fn; row.appendChild(b);
  });
  $("modal").hidden = false;
  const first = row.querySelector("button:not(:disabled)"); if(first) first.focus({preventScroll:true});
}
function close(){ $("modal").hidden = true; battle = null; hud(); save(); }

function meet(foe){
  show(`<h2>${foe.name}</h2><p>“${foe.say}”</p><p>Foe health ${foe.hp}, attack ${foe.atk}. Your strength ${S.str}.</p>`,
    [["Fight", () => startBattle(foe)], ["Walk away", close]]);
}
function startBattle(foe){
  battle = {foe, ehp:foe.hp, guard:false, log:"Steel is drawn."};
  drawBattle();
}
function drawBattle(){
  const b = battle;
  show(`<h2>Duel: ${b.foe.name}</h2>
   <div class="fighters"><div>You<br><b>${S.hp}/${maxHp()}</b><i class="bar"><i style="width:${100*S.hp/maxHp()}%"></i></i></div>
   <div>Foe<br><b>${b.ehp}/${b.foe.hp}</b><i class="bar"><i style="width:${100*b.ehp/b.foe.hp}%"></i></i></div></div>
   <p class="log">${b.log}</p>`,
   [["Strike", () => turn("strike")], ["Heavy blow", () => turn("heavy")], ["Shield", () => turn("shield")],
    [`Potion (${S.pot})`, () => turn("potion"), S.pot < 1], ["Flee", close]]);
}
function turn(act){
  const b = battle; if(!b) return;
  let msg = "";
  if(act === "strike" || act === "heavy"){
    let dmg = S.str + 1 + rand(6) + (b.guard ? 4 : 0);
    if(act === "heavy") dmg = Math.random() < .65 ? Math.round(dmg * 1.8) : 0;
    b.guard = false; b.ehp = Math.max(0, b.ehp - dmg);
    msg = dmg ? `You deal ${dmg} damage.` : "Your heavy blow misses!";
  } else if(act === "potion"){
    S.pot--; S.hp = Math.min(maxHp(), S.hp + Math.round(maxHp() * .5)); msg = "You drink and recover.";
  } else { b.guard = true; msg = "You raise your shield. Your next strike is stronger."; }
  if(b.ehp <= 0) return victory();
  let hit = b.foe.atk + rand(5);
  if(act === "shield") hit = Math.round(hit * .3);
  S.hp = Math.max(0, S.hp - hit);
  b.log = `${msg} ${b.foe.name} hits you for ${hit}.`;
  hud();
  if(S.hp <= 0) return defeat();
  drawBattle();
}
function victory(){
  const f = battle.foe; battle = null;
  let text;
  if(f.robber){
    f.robber.dead = performance.now(); S.str += 1; S.pts += 20;
    const found = Math.random() < .5 && S.pot < 5; if(found) S.pot++;
    text = `You gain 1 strength and 20 points.${found ? " He dropped a potion." : ""}`;
  } else {
    S.keys.push(f.id); S.pts += 50;
    text = `${f.name} yields and hands you the key to <b>${BUILDINGS.find(x=>x.id===f.id).name}</b>. +50 points.`;
  }
  hud(); save();
  show(`<h2>Victory</h2><p>${text}</p>`, [["Continue", close]]);
}
function defeat(){
  battle = null; S.pts = Math.max(0, S.pts - 30); S.hp = maxHp(); S.pot = Math.max(S.pot, 1);
  S.x = 620; S.y = 770; hud(); save();
  show("<h2>Defeated</h2><p>You wake by the river, 30 points poorer. Grow stronger by fighting bandits or entering landmarks, then return.</p>", [["Rise again", close]]);
}
function arrive(b){
  if(!S.keys.includes(b.id)){
    const foe = FOES.find(f => f.id === b.id);
    return show(`<h2>${b.name}</h2><p>The iron door is locked. ${foe.name} holds the key.</p>`, [["Step back", close]]);
  }
  if(S.entered.includes(b.id)){
    return show(`<h2>${b.name}</h2><p>You are welcome here. Rest and refill your flask.</p>`,
      [["Rest", () => { S.hp = maxHp(); S.pot = Math.max(S.pot, 2); close(); }], ["Leave", close]]);
  }
  show(`<h2>${b.name}</h2><p>Your key turns in the old lock.</p>`, [["Enter", () => {
    S.entered.push(b.id); S.str += b.str; S.pts += b.pts; S.hp = maxHp(); S.pot = Math.min(5, S.pot + 1);
    if(b.id === "castle") S.won = true;
    hud(); save();
    show(`<h2>${b.name}</h2><p>${b.lore}</p><p><b>+${b.str} strength, +${b.pts} points, +1 potion</b></p>${S.won && b.id==="castle" ? `<p><b>You won the quest with ${S.pts} points!</b></p>` : ""}`,
      [["Continue", close]]);
  }], ["Not yet", close]]);
}

/* ---------- movement ---------- */
function blocked(x,y){
  if(x < 16 || x > W-16 || y < 30 || y > RIVER-4) return true;
  return solids.some(s => x > s.x-9 && x < s.x+s.w+9 && y > s.y && y < s.y+s.h+4);
}
function update(dt, now){
  if(!$("modal").hidden) return;
  let dx = (held.has("right")?1:0) - (held.has("left")?1:0);
  let dy = (held.has("down")?1:0) - (held.has("up")?1:0);
  if(dx || dy) target = null;
  else if(target){
    dx = target.x - S.x; dy = target.y - S.y;
    if(Math.hypot(dx,dy) < 5){ target = null; dx = dy = 0; }
  }
  const len = Math.hypot(dx,dy);
  if(len){
    const step = 170 * dt, mx = dx/len*step, my = dy/len*step;
    let moved = false;
    if(mx && !blocked(S.x+mx, S.y)){ S.x += mx; moved = true; }
    if(my && !blocked(S.x, S.y+my)){ S.y += my; moved = true; }
    if(moved) walkPhase += dt*12; else target = null;
  }
  for(const r of robbers){
    if(r.dead){ if(now - r.dead > 20000){ r.dead = 0; r.cool = true; } continue; }
    r.t += dt * .6; r.x = r.hx + Math.cos(r.t)*55; r.y = r.hy + Math.sin(r.t*1.3)*30;
    const d = dist(S,r);
    if(d > 70) r.cool = false;
    else if(d < 28 && !r.cool){ r.cool = true; return meet({name:"Road Bandit", say:"Your purse or your skin!", hp:14+S.str*2, atk:3+Math.floor(S.str*.5), robber:r}); }
  }
  // Each meeting or door triggers once until the player walks away
  const spots = [...FOES.filter(f=>!S.keys.includes(f.id)).map(f=>({p:f, key:"f"+f.id, go:()=>meet(f)})),
                 ...BUILDINGS.map(b=>({p:door(b), key:"b"+b.id, go:()=>arrive(b)}))];
  const hit = spots.find(s => dist(S,s.p) < 28);
  if(!hit) near = null;
  else if(near !== hit.key){ near = hit.key; hit.go(); }
}

/* ---------- drawing ---------- */
const cv = $("map"), ctx = cv.getContext("2d");
const bg = document.createElement("canvas"); bg.width = W; bg.height = H;
let view = {w:800,h:500,x:0,y:0,scale:1};

/* ---------- images ---------- */
const IMG = {};
["map","house","tree","boat","hero","bandit",...BUILDINGS.map(b=>"building-"+b.id),...FOES.map(f=>"foe-"+f.id)].forEach(n => {
  const i = new Image(); i.onload = () => paintMap(); i.src = "images/" + n + ".png"; IMG[n] = i;
});
// PNGs are stored at twice their size on the map so they stay sharp
function sprite(c,name,x,y){ const i = IMG[name]; if(i.complete && i.naturalWidth) c.drawImage(i, x, y, i.naturalWidth/2, i.naturalHeight/2); }
function label(c,text,x,y){
  c.font = "600 15px Cinzel, Georgia, serif"; c.textAlign="center";
  const w = c.measureText(text).width + 12;
  c.fillStyle="#2a1a0fd9"; c.fillRect(x-w/2,y-14,w,20);
  c.fillStyle="#f3e2b8"; c.fillText(text,x,y+1);
}
function paintMap(){
  const c = bg.getContext("2d");
  c.fillStyle="#d9c28c"; c.fillRect(0,0,W,H);
  if(IMG.map.complete && IMG.map.naturalWidth) c.drawImage(IMG.map,0,0,W,H);
  c.font="italic 34px 'IM Fell English', Georgia, serif"; c.fillStyle="#e8f0e8"; c.textAlign="center"; c.fillText("Rio Tejo",660,912);
  for(const [x,y] of [[360,890],[1040,900]]) sprite(c,"boat",x-42,y-52);
  for(const [x,y] of TREES) sprite(c,"tree",x-19,y-25);
  for(const h of HOUSES) sprite(c,"house",h.x-6,h.y-6);
  for(const b of BUILDINGS) sprite(c,"building-"+b.id,b.x-20,b.y-50);
}
function person(x,y,name,bob){
  ctx.fillStyle="#0004"; ctx.beginPath(); ctx.ellipse(x,y+13,11,4,0,0,7); ctx.fill();
  sprite(ctx,name,x-16,y-30+bob);
}
function draw(now){
  const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  const pw = Math.round(r.width*dpr), ph = Math.round(r.height*dpr);
  if(cv.width!==pw || cv.height!==ph){ cv.width=pw; cv.height=ph; }
  const scale = Math.max(r.width/W, r.height/H, Math.min(1, r.width/560));
  view = {scale, w:r.width/scale, h:r.height/scale};
  view.x = Math.max(0, Math.min(W-view.w, S.x-view.w/2));
  view.y = Math.max(0, Math.min(H-view.h, S.y-view.h/2));
  ctx.setTransform(dpr*scale,0,0,dpr*scale,-view.x*dpr*scale,-view.y*dpr*scale);
  ctx.drawImage(bg,0,0);
  for(const b of BUILDINGS){
    const d = door(b);
    label(ctx, (S.entered.includes(b.id)?"★ ":S.keys.includes(b.id)?"🗝 ":"🔒 ")+b.name, b.x+b.w/2, b.type==="castle"?b.y-48:b.y-20);
    ctx.strokeStyle = S.keys.includes(b.id) ? "#ffd34d" : "#8c2318"; ctx.lineWidth=3;
    ctx.beginPath(); ctx.ellipse(d.x,d.y,16,8,0,0,7); ctx.stroke();
  }
  for(const f of FOES){
    const beaten = S.keys.includes(f.id);
    ctx.globalAlpha = beaten ? .5 : 1;
    person(f.x,f.y,"foe-"+f.id,0);
    ctx.globalAlpha = 1;
    label(ctx, beaten ? f.name : "⚔ "+f.name, f.x, f.y-36);
  }
  for(const b of robbers) if(!b.dead){ person(b.x,b.y,"bandit",Math.sin(now/120)*2); label(ctx,"Bandit",b.x,b.y-36); }
  const moving = held.size || target;
  person(S.x,S.y,"hero",moving?Math.sin(walkPhase)*2.5:0);
  label(ctx,"You",S.x,S.y-36);
  $("hint").textContent = S.won ? "Lisbon is free. Keep exploring or start a new quest."
    : S.keys.length === 0 ? "Friar Afonso, just above the river, is a good first duel."
    : "Unlock doors to grow stronger. Bandits give extra strength.";
}

/* ---------- input ---------- */
const KEYMAP = {ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",w:"up",s:"down",a:"left",d:"right"};
addEventListener("keydown", e => {
  const d = KEYMAP[e.key.length===1 ? e.key.toLowerCase() : e.key];
  if(d && $("modal").hidden){ held.add(d); e.preventDefault(); }
});
addEventListener("keyup", e => held.delete(KEYMAP[e.key.length===1 ? e.key.toLowerCase() : e.key]));
addEventListener("blur", () => held.clear());
document.querySelectorAll("[data-d]").forEach(btn => {
  const d = btn.dataset.d;
  btn.addEventListener("pointerdown", e => { e.preventDefault(); if($("modal").hidden) held.add(d); });
  ["pointerup","pointerleave","pointercancel"].forEach(t => btn.addEventListener(t, () => held.delete(d)));
  btn.addEventListener("contextmenu", e => e.preventDefault());
});
cv.addEventListener("pointerdown", e => {
  if(!$("modal").hidden) return;
  const r = cv.getBoundingClientRect();
  target = {x:view.x+(e.clientX-r.left)/view.scale, y:view.y+(e.clientY-r.top)/view.scale};
});

function intro(){
  show("<h2>The year of the lost keys</h2><p>The Black Captain has seized São Jorge Castle, and the doors of Lisbon are locked.</p><p>Beat each keeper in a duel to win a key. Each door you open makes you stronger.</p>",
    [["Begin the quest", close]]);
}
function newGame(){ S = fresh(); robbers = spawnRobbers(); near = null; paintMap(); hud(); intro(); }
let armed = 0;
$("reset").onclick = () => {
  if(Date.now() - armed > 3000){ armed = Date.now(); $("reset").textContent = "Tap again to erase progress"; setTimeout(()=>$("reset").textContent="New quest",3000); return; }
  $("reset").textContent = "New quest"; newGame(); save();
};

const saved = load();
if(saved){ S = saved; robbers = spawnRobbers(); paintMap(); hud(); } else newGame();
if(document.fonts) document.fonts.ready.then(paintMap);
let last = performance.now();
(function loop(now){
  const dt = Math.min(.05, Math.max(0,(now-last)/1000)); last = now;
  update(dt, now); draw(now); requestAnimationFrame(loop);
})(last);
