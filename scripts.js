
// ===================== STATE & SEED =====================
const DEFAULT_MENU = [];
// ===================== APP VERSION & RELEASE NOTES =====================
// ===================== VERSION CHECK & UPDATE MANAGEMENT =====================
const APP_VERSION = "1.0.16";
const APP_BUILD_ID = "0f1e86b3a47f92a8fd50667d42863520b4b7d186";
const RELEASE_NOTES = [
  {date:"2027-01-02", version:"1.0.3", title:"Reliable update detection and unpaid order safety", details:[
    "Added version checking against the deployed version manifest.",
    "The header Update button appears only when a newer build is available.",
    "After Update Now loads the new build, the button hides automatically; later pushes trigger it again.",
    "Header New Order clears only the entry panel and leaves unpaid dine-in orders saved and visible."
  ]},
  {date:"2027-01-02", version:"1.0.2", title:"Unpaid dine-in order persistence", details:[
    "Fixed unpaid dine-in checks disappearing after printing a customer bill and clicking New Order.",
    "Unpaid orders remain in Billing until payment succeeds or Day End closes them.",
    "Paid orders continue to move to History; day-closed orders leave the active list."
  ]},
  {date:"2027-01-02", version:"1.0.1", title:"Update centre added", details:[
    "Added Settings → Updates with dated release notes and short change details.",
    "Added Update Now to reload the POS without intentionally clearing saved data."
  ]}
];
let REMOTE_RELEASE = null;
let UPDATE_AVAILABLE = false;
let _updateCheckRunning = false;
function hasUnappliedUpdate(){ return UPDATE_AVAILABLE; }
function openUpdatePanel(){
  const latest = REMOTE_RELEASE || RELEASE_NOTES[0];
  const details = Array.isArray(latest.details) ? latest.details : [];
  openModal(
    "<div class=\"d-flex align-items-start justify-content-between gap-3 mb-3\">" +
      "<div><h5 class=\"fw-bold mb-1\">POS Update</h5><div class=\"small mute\">Installed version v" + esc(APP_VERSION) + "</div></div>" +
      "<button class=\"btn btn-sm btn-outline-secondary\" onclick=\"closeModal()\">✕</button>" +
    "</div>" +
    "<div class=\"card-box mb-3\">" +
      "<div class=\"d-flex justify-content-between gap-2\"><b>v" + esc(latest.version || APP_VERSION) + " · " + esc(latest.title || "POS update") + "</b><span class=\"small mute\">" + esc(latest.date || "") + "</span></div>" +
      "<ul class=\"small mt-2 mb-0\">" + details.map(d => "<li>" + esc(d) + "</li>").join("") + "</ul>" +
    "</div>" +
    "<div class=\"small mute mb-3\">Update reloads the POS code. Saved POS data is not intentionally cleared.</div>" +
    "<div class=\"d-flex gap-2 justify-content-end\"><button class=\"btn btn-outline-secondary\" onclick=\"closeModal()\">Later</button><button class=\"btn btn-primary\" onclick=\"updateNow()\">Update Now</button></div>"
  );
}
function syncUpdateButton(){
  const actions = document.querySelector(".hdr-actions");
  if(!actions) return;
  let button = actions.querySelector("#pos-update-button");
  if(UPDATE_AVAILABLE){
    if(!button){
      button = document.createElement("button");
      button.type = "button";
      button.id = "pos-update-button";
      button.className = "btn btn-sm btn-warning hdr-cta";
      button.innerHTML = "↻ <span>Update</span>";
      button.addEventListener("click", openUpdatePanel);
      const anchor = actions.querySelector(".hdr-ico-btn");
      actions.insertBefore(button, anchor || null);
    }
    button.title = "Update available: v" + String(REMOTE_RELEASE?.version || "new");
  } else if(button){ button.remove(); }
}
async function checkForUpdates(){
  if(location.protocol === "file:" || _updateCheckRunning) return;
  _updateCheckRunning = true;
  const previousBuild = REMOTE_RELEASE?.buildId || "";
  const previousAvailable = UPDATE_AVAILABLE;
  try{
    const response = await fetch("./version.json?check=" + Date.now(), {cache:"no-store"});
    if(!response.ok) throw new Error("Version manifest unavailable");
    const release = await response.json();
    if(release && release.version && release.buildId){
      REMOTE_RELEASE = release;
      UPDATE_AVAILABLE = String(release.version) !== String(APP_VERSION) || String(release.buildId) !== String(APP_BUILD_ID);
    }
  }catch(e){
    // Keep the last known update state during temporary network errors.
  }finally{
    _updateCheckRunning = false;
  }
  syncUpdateButton();
  if(view === "Settings" && setTab === "updates" && (previousAvailable !== UPDATE_AVAILABLE || previousBuild !== (REMOTE_RELEASE?.buildId || ""))){
    _navSig = "";
    draw();
  }
}
async function updateNow(){
  const button = document.querySelector("#modal .btn-primary");
  if(button){ button.disabled = true; button.textContent = "Checking latest build…"; }
  let release;
  try{
    const response = await fetch("./version.json?check=" + Date.now(), {cache:"no-store"});
    if(!response.ok) throw new Error("Unable to reach the update manifest");
    release = await response.json();
    if(String(release.buildId) === String(APP_BUILD_ID) && String(release.version) === String(APP_VERSION)){
      REMOTE_RELEASE = release;
      UPDATE_AVAILABLE = false;
      syncUpdateButton();
      closeModal();
      toast("This POS is already up to date.", "ok");
      return;
    }
  }catch(e){
    if(button){ button.disabled = false; button.textContent = "Update Now"; }
    toast("Could not check for updates. Check the internet connection and try again.", "bad");
    return;
  }
  try{
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if(reg) await reg.update();
  }catch(e){}
  const updateUrl = new URL(location.href);
  updateUrl.searchParams.set("_pos_update", String(Date.now()));
  location.replace(updateUrl.toString());
}

const DEFAULT_SET = {
  // Restaurant & branding
  name:"Taste of Madurai",
  tagline:"Tradition in every bite",
  addr:"",
  phone:"",
  email:"",
  taxNo:"",
  hours:"10:00 AM – 10:00 PM",
  // Currency & billing
  cur:"Rs",
  curPos:"before",
  rounding:"whole",
  defType:"Dine in",
  defPay:"Cash",
  sc:10,
  scAll:false,
  tax:0,
  taxMode:"exclusive",
  loyRate:100,
  // Receipts & Kitchen
  foot:"Thank you, come again!",
  w:80,
  rcptFs:12,
  showLogo:true,
  showAddr:true,
  showPhone:true,
  showTaxNo:true,
  showCust:true,
  showServer:true,
  showItemNotes:true,
  autoBill:true,
  autoKot:true,
  printAgentKey:"",
  billPrinter:"",
  kotPrinter:"",
  botPrinter:"",
  detectedPrinters:[],
  kotWarn:10,
  kotUrgent:20,
  lowDef:5,
  // Appearance & Navigation
  accent:"#0f766e",
  size:156,
  baseFs:14,
  density:"normal",
  navSize:"lg",
  navBadges:true,
  sound:true,
  hide:[]
};

const DEFAULT_CATS = [{n:"General",e:"🍴"}];

const seed = () => ({
  menu: JSON.parse(JSON.stringify(DEFAULT_MENU)),
  cats: JSON.parse(JSON.stringify(DEFAULT_CATS)),
  orders: [],
  set: {...DEFAULT_SET},
  seq: 101,
  inv: [],
  staff: [],
  cust: [],
  sup: [],
  inc: [],
  exp: [],
  promo: [],
  book: [],
  got: [],
  shift: null,
  closes: [],
  tables: []
});

let S = seed();
function load(){
  try{
    const raw = JSON.parse(localStorage.getItem("tom_pos"));
    if(raw){
      const base = seed();
      S = {...base, ...raw, set:{...DEFAULT_SET, ...(raw.set||{})}};
      if(!Array.isArray(S.closes)) S.closes = [];
      if(S.shift===undefined) S.shift = null;
      if(!Array.isArray(S.inc)) S.inc = [];
      if(!Array.isArray(S.cats) || !S.cats.length) S.cats = JSON.parse(JSON.stringify(DEFAULT_CATS));
      if(!Array.isArray(S.set.hide)) S.set.hide = [];
      S.menu.forEach(m=>{ if(m.veg===undefined) m.veg = m.c==="Drinks"||m.c==="Desserts"; if(!m.prep) m.prep=12; });
    }
  }catch(e){}
}
load();

function save(redraw=true){
  try{ localStorage.setItem("tom_pos", JSON.stringify(S)); }
  catch(e){ toast("Storage full! Remove large photos or export a backup.","bad"); }
  if(redraw) draw();
}

// ===================== UI STATE =====================
let view = "Dashboard", cat = "All", filt = "All", tblFilt = "All";
let moreOpen = false, lastDone = null;
let cart = {}, itemNotes = {}, type = S.set.defType||"Dine in", table = 1;
let disc = 0, discFlat = 0, tipPct = 0, tipCustom = 0;
let pay = S.set.defPay||"Cash", got = "", card_ = "", cust = "", by = "", delPhone = "", delAddr = "", note = "", promo = "";
let editing = null, msg = "", ask = 0, ed = null;
let takeawayCheckoutOrderId = null;
let dashPeriod = "today", dashStart = "", dashEnd = "";
let histSearch = "", histStatus = "All", histType = "All";
let menuCat = "All", menuSearch = "", menuMode = "grid";
let invSearch = "", invFilt = "All", custSearch = "";
let repPeriod = "today", setTab = "general";
let finPeriod = "month", finSearch = "";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const roundVal = n => {
  const v = +n || 0, mode = S.set.rounding || "whole";
  if(mode==="2dec") return +v.toFixed(2);
  if(mode==="5") return Math.round(v/5)*5;
  if(mode==="10") return Math.round(v/10)*10;
  return Math.round(v);
};
const rs = n => {
  const v = roundVal(n);
  const txt = S.set.rounding==="2dec" ? v.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}) : Math.round(v).toLocaleString();
  return S.set.curPos==="after" ? `${txt} ${S.set.cur}` : `${S.set.cur} ${txt}`;
};
const tn = id => esc(S.tables.find(t=>t.id==id)?.n ?? id);
const who = (k,id) => esc(S[k].find(r=>r.id==id)?.v[0] || "-");
const station = l => {
  const explicit=String(l.st||"").trim().toUpperCase();
  if(explicit==="KOT"||explicit==="BOT") return explicit;
  const hint=`${l.c||""} ${l.n||""}`;
  return /drink|beverage|tea|coffee|juice|soft\s*drink|water|lassi|milkshake|falooda|soda/i.test(hint) ? "BOT" : "KOT";
};
function moveStock(lines, sign){
  lines.forEach(l=>{
    const m = S.menu.find(x=>x.id==l.id);
    const uses = m?.recipe || S.inv.filter(r=>String(r.v[0]).toLowerCase()===l.n.toLowerCase()).map(r=>[r.id,1]);
    uses.forEach(([id,q])=>{ const r=S.inv.find(x=>x.id==id); if(r) r.v[1]=Math.max(0, +((+r.v[1]||0)+sign*q*l.qty).toFixed(3)); });
  });
}
const busy = id => S.orders.find(o=>o.type==="Dine in" && o.table==id && !o.paid && !o.parked && !o.voided && !o.noTable && !o.kdsArchivedAt);
const freeTable = () => S.tables.find(t=>!busy(t.id) && !t.res)?.id || S.tables[0]?.id || 0;
const ageMin = t => Math.max(0, Math.floor((Date.now() - t)/60000));
const ageTxt = o => { const m = ageMin(o.at); return m<1?"Just now":m<60?`${m}m ago`:`${Math.floor(m/60)}h ${m%60}m ago`; };

// ===================== UPGRADED LUCIDE-STYLE ICONS =====================
const IPATHS = {
  // Navigation
  Dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.8"/><rect x="14" y="3" width="7" height="5" rx="1.8"/><rect x="14" y="12" width="7" height="9" rx="1.8"/><rect x="3" y="16" width="7" height="5" rx="1.8"/>',
  POS: '<path d="M4 3v18l2-1.5L8 21l2-1.5L12 21l2-1.5L16 21l2-1.5L20 21V3l-2 1.5L16 3l-2 1.5L12 3l-2 1.5L8 3L6 4.5z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  Tables: '<rect x="3" y="6" width="18" height="4" rx="1.2"/><path d="M6 10v9M18 10v9M9 14h6"/>',
  KOT: '<path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V20H6z"/><path d="M6 17h12"/>',
  BOT: '<path d="M8 22h8M12 11v11M19 3l-7 8-7-8z"/><path d="M7.5 6h9"/>',
  History: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3.5 2"/>',
  Menu: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  Inventory: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
  Staff: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  Customers: '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  Suppliers: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  Expenses: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  Finance: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  Promotions: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none"/>',
  Bookings: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  Reports: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  Settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  // UI Actions
  Search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  Sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  Moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  Plus: '<path d="M12 5v14M5 12h14"/>',
  Vol: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  VolX: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/>',
  Download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  Print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  TrendUp: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  Wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  Clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const ico = (k, sz=18) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IPATHS[k]||""}</svg>`;

// ===================== HELPERS =====================
function beep(){
  if(!S.set.sound) return;
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 660;
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.24);
  }catch(e){}
}
let toastTimer;
function toast(t, kind="info"){
  const el = $("#toast"); if(!el) return;
  el.className = kind; el.textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{ el.textContent=""; el.className=""; }, 3200);
}
const pageHead = (title, sub, iconKey, actions="") => `
  <div class="page-hdr">
    <div class="page-hdr-left">
      <div class="page-ico">${ico(iconKey, 23)}</div>
      <div><h2 class="h4 fw-bold mb-0">${title}</h2><div class="small mute">${sub}</div></div>
    </div>
    ${actions?`<div class="d-flex flex-wrap gap-2">${actions}</div>`:""}
  </div>`;
const emptyBox = (iconKey, title, sub="") => `
  <div class="empty-state">
    <div class="empty-ico">${ico(iconKey, 22)}</div>
    <div class="fw-semibold" style="color:var(--ink-2)">${title}</div>
    ${sub?`<div class="small mute mt-1">${sub}</div>`:""}
  </div>`;
const delBtn = (key, call, label="Delete") => `<button class="btn btn-sm btn-outline-danger" onclick="${call}">${ask===key?"Confirm?":label}</button>`;
function sure(key){
  if(ask!==key){ ask=key; draw(); setTimeout(()=>{ if(ask===key){ ask=0; draw(); } }, 4000); return false; }
  ask=0; load(); return true;
}
function closeModal(){ $("#modal").innerHTML = ""; }
function openModal(html){ $("#modal").innerHTML = `<div class="modal-box">${html}</div>`; }
function edit(k, id, vals){
  ed = {k, id}; draw();
  vals.forEach(([sel, val])=>{ const el=$(sel); if(el) el.value = val; });
  $(vals[0][0])?.focus();
}

function custom(){
  const a = S.set.accent || "#0f766e";
  const dark = isDark();
  const st = document.documentElement.style;
  st.setProperty("--teal", a);
  st.setProperty("--soft", `color-mix(in srgb,${a} ${dark?24:13}%,var(--card))`);
  st.setProperty("--card-min", (+S.set.size || 156) + "px");
  st.setProperty("--base-fs", (+S.set.baseFs || 14) + "px");
  const ns = {md:[20,11,62], lg:[23,11.5,68], xl:[30,12.5,82]}[S.set.navSize||"lg"] || [23,11.5,68];
  st.setProperty("--nav-ico", ns[0]+"px");
  st.setProperty("--nav-fs", ns[1]+"px");
  st.setProperty("--nav-h", ns[2]+"px");
  document.body.className = `density-${S.set.density||"normal"}`;
  document.documentElement.setAttribute("data-bs-theme", dark ? "dark" : "light");
}
function setLook(k, v){ load(); S.set[k]=v; save(); }
function toggleView(v){
  const h = S.set.hide || [];
  setLook("hide", h.includes(v) ? h.filter(x=>x!==v) : [...h, v]);
}
function isDark(){
  const e = document.documentElement;
  return e.dataset.theme ? e.dataset.theme==="dark" : matchMedia("(prefers-color-scheme:dark)").matches;
}
function setThemeMode(mode){
  const e = document.documentElement;
  if(mode==="system"){ delete e.dataset.theme; try{ localStorage.removeItem("posTheme"); }catch(x){} }
  else { e.dataset.theme = mode; try{ localStorage.setItem("posTheme", mode); }catch(x){} }
  draw();
}
function theme(){ setThemeMode(isDark() ? "light" : "dark"); }
try{ const t = localStorage.getItem("posTheme"); if(t) document.documentElement.dataset.theme = t; }catch(x){}

function downloadFile(name, content, mime){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], {type:mime}));
  a.download = name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1500);
}
const csvCell = v => `"${String(v ?? "").replace(/"/g,'""')}"`;
function exportCSV(name, headers, rows){
  downloadFile(name, [headers.map(csvCell).join(","), ...rows.map(r=>r.map(csvCell).join(","))].join("\n"), "text/csv;charset=utf-8");
  toast(`Exported ${name}`, "ok");
}

// ===================== CART & ORDER LOGIC =====================
function cartLines(){
  return Object.entries(cart).map(([id,qty])=>{
    const m = S.menu.find(x=>x.id==id);
    return m ? {...m, qty, note:itemNotes[id]||"", img:undefined} : null;
  }).filter(Boolean);
}
function normPromo(r){
  if(!r) return null;
  return {
    id: r.id,
    name: r.v?.[0] || r.name || "Promo",
    type: r.type || "pct",
    val: r.val !== undefined ? +r.val : (+r.v?.[1] || 0),
    min: r.min !== undefined ? +r.min : (+r.v?.[2] || 0),
    buy: +r.buy || 1,
    get: +r.get || 1,
    minQty: +r.minQty || 2,
    scope: r.scope || "all",
    target: r.target || "",
    start: r.start || "14:00",
    end: r.end || "18:00",
    active: r.active !== false
  };
}
function promoLabel(r){
  const p = normPromo(r); if(!p) return "";
  const sc = p.scope==="cat" ? ` (${p.target})` : p.scope==="item" ? ` (${p.target})` : "";
  if(p.type==="bogo") return `Buy 1 Get 1 Free${sc}`;
  if(p.type==="bxgy") return `Buy ${p.buy} Get ${p.get} Free${sc}`;
  if(p.type==="flat") return `${rs(p.val)} OFF${sc}`;
  if(p.type==="combo") return `${rs(p.val)} OFF on ${p.minQty}+ items${sc}`;
  if(p.type==="happy") return `${p.val}% Happy Hour (${p.start}–${p.end})${sc}`;
  return `${p.val}% OFF${sc}`;
}
function calcPromo(lines, sub, prRec){
  const p = normPromo(prRec);
  if(!p || !p.active || sub < p.min) return {amt:0, label:""};
  const elig = lines.filter(l => p.scope==="all" ? true : p.scope==="cat" ? l.c===p.target : l.n===p.target);
  if(!elig.length) return {amt:0, label:""};
  const eligSub = elig.reduce((a,l)=>a+l.p*l.qty, 0);
  if(p.type==="bogo" || p.type==="bxgy"){
    const buy = p.type==="bogo" ? 1 : Math.max(1, p.buy);
    const get = p.type==="bogo" ? 1 : Math.max(1, p.get);
    const grp = buy + get;
    let units = [];
    elig.forEach(l=>{ for(let i=0;i<l.qty;i++) units.push(l.p); });
    units.sort((a,b)=>a-b);
    const freeCount = Math.floor(units.length / grp) * get;
    const discAmt = units.slice(0, freeCount).reduce((a,v)=>a+v, 0);
    return {amt:discAmt, label: freeCount>0 ? `${p.name} (${freeCount} free)` : ""};
  }
  if(p.type==="flat") return {amt:Math.min(eligSub, Math.max(0, p.val)), label:p.name};
  if(p.type==="combo"){
    const totalQty = elig.reduce((a,l)=>a+l.qty, 0);
    return totalQty >= p.minQty ? {amt:Math.min(eligSub, Math.max(0, p.val)), label:p.name} : {amt:0, label:""};
  }
  if(p.type==="happy"){
    const now = new Date(), cur = now.getHours()*60 + now.getMinutes();
    const toM = t => { const [h,m]=(t||"0:0").split(":").map(Number); return (h||0)*60+(m||0); };
    const sM = toM(p.start), eM = toM(p.end);
    const inWin = sM<=eM ? (cur>=sM && cur<=eM) : (cur>=sM || cur<=eM);
    return inWin ? {amt:eligSub*Math.min(100,p.val)/100, label:`${p.name} (Happy Hour)`} : {amt:0, label:""};
  }
  // pct
  return {amt:eligSub*Math.min(100,p.val)/100, label:p.name};
}
function totals(){
  const ln = cartLines();
  const sub = ln.reduce((a,l)=>a+l.p*l.qty, 0);
  const pr = S.promo.find(r=>r.id==promo && r.active!==false);
  const prRes = calcPromo(ln, sub, pr);
  const manualD = sub*(Math.min(100,Math.max(0,+disc||0))/100) + Math.max(0,+discFlat||0);
  const d = Math.min(sub, prRes.amt + manualD);
  const afterD = Math.max(0, sub - d);
  const applySC = S.set.scAll || type==="Dine in";
  const sc = applySC ? afterD * (+S.set.sc||0) / 100 : 0;
  const taxRate = (+S.set.tax||0)/100;
  const tax = S.set.taxMode==="inclusive" ? (afterD+sc) - (afterD+sc)/(1+taxRate) : (afterD+sc)*taxRate;
  const tip = tipCustom>0 ? +tipCustom : afterD*(+tipPct||0)/100;
  const rawTotal = S.set.taxMode==="inclusive" ? (afterD + sc + tip) : (afterD + sc + tax + tip);
  return {sub, d, prAmt:prRes.amt, prLabel:prRes.label, sc, tax, tip, total: roundVal(rawTotal)};
}
function renderPOS(){
  const top = $(".cart-body")?.scrollTop || 0;
  $("#app").innerHTML = posView();
  const body = $(".cart-body"); if(body) body.scrollTop = top;
}
function setOrderType(v){
  type = v;
  msg = "";
  if(view==="POS") renderPOS();
  else draw();
}
function add(id, n){
  const m = S.menu.find(x=>x.id==id);
  if(n>0 && m?.out) return toast("Item is sold out.", "warn");
  cart[id] = (cart[id]||0) + n;
  if(cart[id]<1){ delete cart[id]; delete itemNotes[id]; }
  msg = "";
  if(view==="POS") renderPOS();
  else draw();
}
function removeLine(id){
  if(!Object.prototype.hasOwnProperty.call(cart,id)) return;
  delete cart[id];
  delete itemNotes[id];
  msg = "";
  if(view==="POS") renderPOS();
  else draw();
}
function selectOrderCustomer(value){
  if(value === "__new__"){
    openNewOrderCustomerModal();
    return;
  }
  cust = value || "";
  if(view === "POS") renderPOS(); else draw();
}
function openNewOrderCustomerModal(){
  openModal(`
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div><h5 class="fw-bold mb-0">New Customer</h5><div class="small mute">Save customer details and attach them to this order.</div></div>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="closeNewCustomerModal()">✕</button>
    </div>
    <div class="d-grid gap-3">
      <div><label class="form-label small mute mb-1">Customer name *</label><input id="newcust_name" class="form-control" placeholder="Enter customer name" autocomplete="name" required></div>
      <div><label class="form-label small mute mb-1">Phone number</label><input id="newcust_phone" class="form-control" placeholder="Enter phone number" inputmode="tel" autocomplete="tel"></div>
      <div><label class="form-label small mute mb-1">Address</label><textarea id="newcust_address" class="form-control" rows="2" placeholder="Enter address" autocomplete="street-address"></textarea></div>
      <div><label class="form-label small mute mb-1">Birthday</label><input id="newcust_birthday" type="date" class="form-control"></div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4">
      <button type="button" class="btn btn-outline-secondary" onclick="closeNewCustomerModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="saveNewOrderCustomer()">Save Customer</button>
    </div>
  `);
  setTimeout(()=>$("#newcust_name")?.focus(), 30);
}
function closeNewCustomerModal(){
  closeModal();
  if(view === "POS") renderPOS(); else draw();
}
function saveNewOrderCustomer(){
  const name = ($("#newcust_name")?.value || "").trim();
  const phone = ($("#newcust_phone")?.value || "").trim();
  const address = ($("#newcust_address")?.value || "").trim();
  const birthday = ($("#newcust_birthday")?.value || "").trim();
  if(!name){ toast("Enter the customer name.", "warn"); $("#newcust_name")?.focus(); return; }
  load();
  // Avoid creating a duplicate when the same phone number already exists.
  let existing = phone ? S.cust.find(r => String(r.v?.[1]||"").replace(/\D/g, "") === phone.replace(/\D/g, "")) : null;
  if(existing){
    cust = String(existing.id);
    toast("Customer already exists; linked to this order.", "ok");
  } else {
    const id = Math.max(Date.now(), ...S.cust.map(r => (+r.id||0)+1), 1);
    const customer = {id, v:[name, phone, address, birthday], pts:0, spent:0, due:0};
    S.cust.push(customer);
    cust = String(id);
    toast("Customer saved and linked to this order.", "ok");
  }
  closeModal();
  save(false);
  if(view === "POS") renderPOS(); else draw();
}

function reset(){
  cart={}; itemNotes={}; editing=null; disc=0; discFlat=0; tipPct=0; tipCustom=0;
  got=""; card_=""; cust=""; by=uid||""; delPhone=""; delAddr=""; note=""; promo="";
  type = S.set.defType||"Dine in"; pay = S.set.defPay||"Cash"; msg="";
}
function open_(id){
  const o = S.orders.find(x=>x.id==id);
  if(!o || o.paid || o.voided) return;
  delete o.kdsArchivedAt; delete o.kdsArchiveReason; delete o.dayClosedAt;
  editing=id; type=o.type; table=o.table; disc=o.disc||0; discFlat=o.discFlat||0;
  tipPct=o.tipPct||0; tipCustom=o.tipCustom||0;
  cust=o.cust||""; by=o.by||""; delPhone=o.delPhone||""; delAddr=o.delAddr||"";
  note=o.note||""; promo=o.promo||"";
  cart={}; itemNotes={};
  o.lines.forEach(l=>{ cart[l.id]=l.qty; if(l.note) itemNotes[l.id]=l.note; });
  view="POS"; msg=""; draw();
}
function openOrderForPayment(id){
  const o = S.orders.find(x=>x.id==id);
  if(!o || o.paid || o.voided || o.dayClosedAt) return;
  // Clear the stale bill-draft flag; this is an existing unpaid check, not a new order.
  o.billDraft = false;
  delete o.kdsArchivedAt;
  delete o.kdsArchiveReason;
  save(false);
  open_(id);
  setTimeout(()=>{
    const input = document.querySelector(".cart-panel .cash-row input");
    if(input){ input.focus(); input.scrollIntoView({block:"nearest",behavior:"smooth"}); }
    else document.querySelector(".cart-panel .cart-actions .pay")?.focus();
  },80);
}
async function printCurrentBill(){
  const ln = cartLines();
  if(!ln.length){ msg="Add at least one item before printing the bill."; return renderPOS(); }
  const t = totals();
  load();
  let o = S.orders.find(x=>x.id==editing);
  if(o && (o.paid || o.voided)){
    msg="This order is already closed. Start a new order to print another bill.";
    return renderPOS();
  }

  /* Save an unpaid draft so that a printed preview and later payment use the same order ID. */
  if(!o){
    o={id:S.seq++,at:Date.now(),status:"Pending Payment",paid:false,parked:false,billDraft:true};
    S.orders.unshift(o);
    editing=o.id;
  }
  const preview = Object.assign({},o,{
    promo,note,delPhone,delAddr,sum:t,got:0,cust,by,parts:null,
    type,table,disc,discFlat,tipPct,tipCustom,lines:ln,total:t.total,
    paid:false,method:"",paidAt:0,voided:false,parked:false
  });
  Object.assign(o,preview,{
    status:o.parked || !o.status || o.status==="Parked" ? "Pending Payment" : o.status,
    parked:false,billDraft:true,fresh:[]
  });
  // For dine-in, printing is not checkout. Keep the saved check live and unpaid.
  if(type==="Dine in" && !o.paid && !o.voided && !o.dayClosedAt){
    o.billDraft=false;
    delete o.kdsArchivedAt;
    delete o.kdsArchiveReason;
  }
  save(false);

  showBill(o.id,"BILL",false,preview);
}
function parkOrder(){
  const ln = cartLines();
  if(!ln.length){ msg="Add an item first to hold."; return draw(); }
  const t = totals(); load();
  let o = S.orders.find(x=>x.id==editing);
  if(!o){ o={id:S.seq++, at:Date.now(), status:"Parked", parked:true}; S.orders.unshift(o); }
  Object.assign(o,{parked:true,status:"Parked",paid:false,billDraft:false,lines:ln,sum:t,total:t.total,type,table,disc,discFlat,tipPct,tipCustom,cust,by,delPhone,delAddr,note,promo});
  toast(`Order #${o.id} held.`, "ok"); reset(); save();
}
function takeawayPay(){
  const ln = cartLines();
  if(!ln.length){ msg="Add at least one item first."; return draw(); }
  const t = totals();
  if(pay==="Cash" && +got<t.total){ msg=`Enter cash received (at least ${rs(t.total)}).`; return draw(); }
  if(pay==="Credit" && !cust){ msg="Select a customer for Credit payment."; return draw(); }
  if(pay==="Split" && !(+card_>0 && +card_<t.total)){ msg=`Card amount must be between 1 and ${rs(t.total-1)}.`; return draw(); }
  // Takeaway checkout: print the customer bill before recording payment as complete.
  printCurrentBill();
  if(!editing) return;
  takeawayCheckoutOrderId = editing;
  const actions = $("#bill .noprint");
  if(actions){
    actions.insertAdjacentHTML("beforeend", `<button type="button" id="confirmTakeawayPayment" class="btn btn-success" disabled onclick="takeawayCheckoutOrderId=null;submit(true)">Confirm Paid &amp; Finish</button>`);
    const hint = document.createElement("div");
    hint.className = "noprint small text-center mt-2";
    hint.id = "takeawayPrintHint";
    hint.textContent = "Print the bill first. After closing the print dialog, confirm payment to finish this takeaway order.";
    actions.parentElement?.appendChild(hint);
  }
}

function submit(paid){
  const ln = cartLines();
  if(!ln.length){ msg="Add at least one item first."; return draw(); }
  const t = totals();
  if(paid && pay==="Cash" && +got<t.total){ msg=`Enter cash received (at least ${rs(t.total)}).`; return draw(); }
  if(paid && pay==="Credit" && !cust){ msg="Select a customer for Credit payment."; return draw(); }
  if(paid && pay==="Split" && !(+card_>0 && +card_<t.total)){ msg=`Card amount must be between 1 and ${rs(t.total-1)}.`; return draw(); }
  const parts = pay==="Split" ? {Card:+card_, Cash:roundVal(t.total-(+card_))} : {[pay]:t.total};

  load();
  let o = S.orders.find(x=>x.id==editing);
  if(o && o.paid){ msg="Already paid."; reset(); return draw(); }
  if(type==="Dine in" && !(o?.noTable && o.table==table)){
    if(!S.tables.some(x=>x.id==table)){ msg="Choose a free table."; return draw(); }
    const b = busy(table);
    if(b && b.id!=editing){ msg="That table is occupied."; return draw(); }
    const tb = S.tables.find(x=>x.id==table); if(tb) tb.res=false;
  }
  const prev = (o?.parked || o?.billDraft) ? [] : (o?.lines||[]);
  // Only positive quantity differences are new items for this Send Print action.
  const freshLines = ln.map(l=>({...l, qty:l.qty-(prev.find(x=>x.id==l.id)?.qty||0)})).filter(l=>l.qty>0);
  const changed = !o || o.parked || o.billDraft || JSON.stringify(prev.map(l=>[l.id,l.qty,l.note||""])) !== JSON.stringify(ln.map(l=>[l.id,l.qty,l.note||""]));
  if(!o){ o={id:S.seq++, at:Date.now(), status:"In Kitchen"}; S.orders.unshift(o); }
  if(changed && freshLines.length){
    o.status="In Kitchen";
    o.checks = o.checks || {};
  }
  o.parked = false;
  if(type!=="Dine in" || o.table!=table) o.noTable = false;

  if(paid){
    if(!o.stocked) moveStock(ln,-1);
    o.stocked = true;
    if(cust){
      const c = S.cust.find(r=>r.id==cust);
      if(c){
        if(pay==="Credit") c.due=(c.due||0)+t.total;
        const rate = Math.max(1, +S.set.loyRate||100);
        c.pts=(c.pts||0)+Math.floor(t.total/rate);
        c.spent=(c.spent||0)+t.total;
      }
    }
  }
  o.fresh = freshLines.map(l=>({...l}));
  // Keep an incremental queue per station. Existing order lines stay on the parent
  // order, while KOT/BOT receive only the newly-added quantities on each Send Print.
  o.kdsPending = o.kdsPending || {};
  ["KOT","BOT"].forEach(st=>{
    if(!Array.isArray(o.kdsPending[st])) o.kdsPending[st] = (prev.length ? prev.filter(l=>station(l)===st).map(l=>({...l})) : []);
    freshLines.filter(l=>station(l)===st).forEach(l=>{
      const existing = o.kdsPending[st].find(x=>x.id===l.id && (x.note||"")===(l.note||""));
      if(existing) existing.qty += l.qty;
      else o.kdsPending[st].push({...l});
    });
  });
  Object.assign(o,{promo,note,delPhone,delAddr,sum:t,got:paid&&pay==="Cash"?+got:0,cust,by,parts:paid?parts:null,type,table,disc,discFlat,tipPct,tipCustom,lines:ln,total:t.total,paid,method:paid?pay:"",paidAt:paid?Date.now():0,billDraft:false});
  const orderId = o.id;
  const orderTotal = t.total;
  const change = paid && pay==="Cash" ? (+got - t.total) : 0;
  const freshToPrint = (o.fresh||[]).map(l=>({...l}));
  const wasPayment = !!paid;
  const orderType = type;
  const method = pay;
  const paidWhen = new Date(o.paidAt||Date.now()).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});

  reset(); save();

  /* Send Print uses the browser print dialog. If the order has both KOT and BOT items,
     both separate ticket slips appear in the same print preview; otherwise only the
     relevant station ticket is shown. Pay never prints a bill automatically. */
  if(!wasPayment){
    showBill(orderId,"TICKETS",true);
  }

  if(wasPayment){
    openModal(`
      <div class="payment-success text-center">
        <div class="payment-success-icon">✓</div>
        <div class="small fw-bold text-success text-uppercase mb-1">Payment completed</div>
        <h4 class="fw-bold mb-1">Order Paid</h4>
        <div class="small mute mb-3">Order #${orderId} • ${esc(method)} • ${paidWhen}</div>
        <div class="payment-success-total">${rs(orderTotal)}</div>
        ${change>0?`<div class="small mute mt-1">Change: <b>${rs(change)}</b></div>`:""}
        <div class="chip ok mt-3">PAID</div>
        ${orderType==="Takeaway" || orderType==="Delivery" ? `<button type="button" class="btn btn-outline-primary w-100 mt-3" onclick="closeModal();showBill(${orderId},'BILL',false)">${ico("Print",16)} Print Bill</button>` : ""}
        <button type="button" class="btn btn-primary w-100 mt-4" onclick="startNewOrderFromPaid()">${ico("Plus",16)} New Order</button>
        <button type="button" class="btn btn-outline-secondary w-100 mt-2" onclick="closeModal()">Close</button>
      </div>
    `);
  } else {
    toast(`Order #${orderId} sent to kitchen!`, "ok");
    if(freshToPrint.length) beep();
  }
}
function step(id, st){
  load(); const o = S.orders.find(x=>x.id==id); if(!o) return;
  o.done = o.done||{};
  if(o.status==="Ready") o.status="Served";
  else { o.done[st]=true; if(o.lines.every(l=>o.done[station(l)])) o.status="Ready"; }
  save();
}
function toggleCheck(id, idx){
  load(); const o = S.orders.find(x=>x.id==id); if(!o) return;
  o.checks = o.checks||{}; o.checks[idx]=!o.checks[idx]; save();
}
function transferTableModal(orderId){
  const free = S.tables.filter(t=>!busy(t.id));
  if(!free.length) return toast("No free tables available.", "warn");
  openModal(`
    <h5 class="fw-bold mb-2">Transfer Order #${orderId}</h5>
    <p class="small mute mb-3">Move this open order to another free table.</p>
    <select id="tr_tbl" class="form-select mb-3">${free.map(t=>`<option value="${t.id}">Table ${esc(t.n)} (${t.seats} seats)</option>`).join("")}</select>
    <div class="d-flex justify-content-end gap-2">
      <button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="doTransfer(${orderId})">Transfer Table</button>
    </div>
  `);
}
function doTransfer(orderId){
  const toId = +$("#tr_tbl").value; load();
  const o = S.orders.find(x=>x.id==orderId);
  if(o){ o.table=toId; o.noTable=false; const tb=S.tables.find(t=>t.id==toId); if(tb) tb.res=false; }
  closeModal(); save(); toast(`Moved to Table ${tn(toId)}.`, "ok");
}
function voidOrderModal(id){
  if(!isBoss()) return toast("Ask a manager to void this order.","bad");
  openModal(`
    <h5 class="fw-bold mb-2">Void / Refund Order #${id}</h5>
    <p class="small mute mb-3">Stock and customer credit will be reversed.</p>
    <input id="vr" class="form-control mb-3" placeholder="Reason (e.g. cancelled)">
    <div class="d-flex justify-content-end gap-2">
      <button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="doVoid(${id})">Confirm Void</button>
    </div>
  `);
}
function doVoid(id){
  if(!isBoss()) return;
  const reason = ($("#vr")?.value||"").trim() || "Voided by staff"; load();
  const o = S.orders.find(x=>x.id==id); if(!o||o.voided) return closeModal();
  if(o.paid){
    moveStock(o.lines,1); o.stocked=false;
    const c = S.cust.find(r=>r.id==o.cust);
    if(c){ if(o.parts?.Credit) c.due=Math.max(0,(c.due||0)-o.parts.Credit); c.spent=Math.max(0,(c.spent||0)-o.total); }
  }
  o.voided=true; o.paid=false; o.status="Voided"; o.voidReason=reason; o.voidAt=Date.now();
  if(editing==id) reset(); closeModal(); save(); toast(`Order #${id} voided.`, "ok");
}
function delOrder(id){
  if(!isBoss()) return toast("Ask a manager to delete this order.","bad");
  if(!sure("o"+id)) return;
  const o = S.orders.find(x=>x.id==id); if(!o) return;
  if(o.paid && !o.voided){
    moveStock(o.lines,1);
    const c = S.cust.find(r=>r.id==o.cust); if(c&&o.parts?.Credit) c.due=Math.max(0,(c.due||0)-o.parts.Credit);
  }
  if(editing==id) reset(); S.orders = S.orders.filter(x=>x.id!==id); save(); toast("Order deleted.", "ok");
}

// ===================== RECEIPTS =====================
function showBill(id, kind, fresh, orderOverride=null){
  const o = orderOverride || S.orders.find(x=>x.id==id); if(!o) return;
  const s = S.set;
  const where = o.type==="Dine in" ? `Table ${tn(o.table)}` : o.type;
  const row = (a,b) => `<div class="slip-row"><span>${a}</span><span>${b}</span></div>`;
  const slip = h => `<div class="slip" style="width:${+s.w||80}mm;font-size:${+s.rcptFs||12}px">${h}</div>`;
  const head = t => `<h3>${t}</h3><center>Order #${o.id} • ${where}<br>${new Date(o.paidAt||o.at).toLocaleString()}</center><hr>`;
  const ticket = st => {
    const l = (fresh?(o.fresh||[]):o.lines).filter(x=>station(x)===st);
    if(!l.length) return "";
    return slip(head(st)
      + l.map(x=>`<div><b>${x.qty} × ${esc(x.n)}</b>${s.showItemNotes&&x.note?`<div style="padding-left:14px">↳ ${esc(x.note)}</div>`:""}</div>`).join("")
      + (o.note?`<hr><b>Note:</b> ${esc(o.note)}`:"")
      + (s.showServer&&o.by?`<hr>Server: ${who("staff",o.by)}`:""));
  };
  const u = o.sum || {sub:o.total,d:0,sc:0,tax:0,tip:0};
  const bill = () => slip(
    (s.showLogo?`<center><img src="logo.webp" alt="Taste of Madurai" style="display:block;width:48px;height:48px;border-radius:50%;object-fit:cover;margin:0 auto 5px"></center>`:"")
    + `<h3>${esc(s.name)}</h3>`
    + `<center>${s.tagline?esc(s.tagline)+"<br>":""}${s.showAddr&&s.addr?esc(s.addr)+"<br>":""}${s.showPhone&&s.phone?"Tel: "+esc(s.phone)+"<br>":""}${s.showTaxNo&&s.taxNo?"Tax ID: "+esc(s.taxNo)+"<br>":""}Order #${o.id} • ${where}<br>${new Date(o.paidAt||o.at).toLocaleString()}</center>`
    + (o.type==="Delivery"&&(o.delPhone||o.delAddr)?`<hr><div><b>Delivery:</b> ${esc(o.delPhone)} ${esc(o.delAddr)}</div>`:"")
    + (s.showCust&&o.cust?`<div><b>Customer:</b> ${who("cust",o.cust)}</div>`:"")
    + (s.showServer&&o.by?`<div><b>Served by:</b> ${who("staff",o.by)}</div>`:"")
    + `<hr>`
    + o.lines.map(l=>row(`${l.qty} × ${esc(l.n)}`, rs(l.p*l.qty)) + (s.showItemNotes&&l.note?`<div style="font-size:.9em;padding-left:12px">↳ ${esc(l.note)}</div>`:"")).join("")
    + `<hr>` + row("Subtotal", rs(u.sub))
    + (u.d?row("Discount","-"+rs(u.d)):"")
    + (u.sc?row(`Service (${s.sc}%)`, rs(u.sc)):"")
    + (u.tax?row(`Tax${s.taxMode==="inclusive"?" (incl.)":""} (${s.tax}%)`, rs(u.tax)):"")
    + (u.tip?row("Tip", rs(u.tip)):"")
    + `<hr>` + row("<b>TOTAL</b>", `<b>${rs(o.total)}</b>`)
    + (o.voided?`<hr><center><b>*** VOIDED ***</b><br>${esc(o.voidReason||"")}</center>`:
      (o.paid?Object.entries(o.parts||{}).map(([k,v])=>row(k,rs(v))).join("")+(o.got?row("Received",rs(o.got))+row("Change",rs(o.got-(o.parts?.Cash||0))):""):row("Status","UNPAID")))
    + `<hr><center>${esc(s.foot)}</center>`
  );
  const slips = kind==="BILL" ? bill()
    : kind==="KOT" ? ticket("KOT")
    : kind==="BOT" ? ticket("BOT")
    : kind==="TICKETS" ? ticket("KOT")+ticket("BOT") : bill()+ticket("KOT")+ticket("BOT");
  const printActions = kind==="TICKETS"
    ? `<button type="button" class="btn btn-primary" onclick="printStationSeparately(${o.id},'KOT')">${ico("Print",16)} Print KOT</button>
       <button type="button" class="btn btn-primary" onclick="printStationSeparately(${o.id},'BOT')">${ico("Print",16)} Print BOT</button>`
    : `<button type="button" class="btn btn-primary" onclick="printPreviewAndArchive(${o.id},'${kind}')">${ico("Print",16)} Print</button>`;
  $("#bill").innerHTML = slips
    + `<div class="noprint d-flex gap-2 mt-2 justify-content-center flex-wrap">
        ${printActions}
        <button type="button" class="btn btn-light" onclick="$('#bill').innerHTML=''">Close</button>
      </div>`;
}


// ===================== BROWSER PRINT WORKFLOW =====================
/* A bill print attempt archives this order from the live KOT/BOT screens.
   The order itself remains in History with its original paid/unpaid status. */
function printPreviewAndArchive(orderId, kind){
  const onAfterPrint = () => {
    window.removeEventListener("afterprint", onAfterPrint);
    if(kind === "BILL"){
      load();
      const order = S.orders.find(x=>x.id==orderId);
      // Treat the bill as a preview for every unpaid dine-in check. Printing must
      // never close, archive, or remove the check; only a successful Pay may do that.
      // trim()/case normalization also protects orders created by older app versions.
      const isUnpaidDineIn = order &&
        String(order.type || "").trim().toLowerCase() === "dine in" &&
        !order.paid && !order.voided;
      if(isUnpaidDineIn){
        order.billDraft = false;
        delete order.kdsArchivedAt;
        delete order.kdsArchiveReason;
        delete order.dayClosedAt;
        order.status = order.status || "Pending Payment";
        save(false);
        if(view === "POS" || view === "KOT" || view === "BOT" || view === "Tables") draw();
      } else if(order && !order.kdsArchivedAt){
        // Preserve the existing takeaway/delivery bill-print workflow.
        order.kdsArchivedAt = Date.now();
        order.kdsArchiveReason = "bill_printed";
        save(false);
        if(view === "KOT" || view === "BOT" || view === "Tables") draw();
      }
    }
    if(kind === "BILL" && takeawayCheckoutOrderId === orderId){
      const confirmBtn = $("#confirmTakeawayPayment");
      if(confirmBtn) confirmBtn.disabled = false;
      const hint = $("#takeawayPrintHint");
      if(hint) hint.textContent = "Bill print dialog closed. Confirm payment to mark this order PAID.";
    }
  };
  window.addEventListener("afterprint", onAfterPrint);
  window.print();
}
function printStationSeparately(orderId, kind){
  const originalPreview = $("#bill").innerHTML;
  const restorePreview = () => {
    window.removeEventListener("afterprint", restorePreview);
    $("#bill").innerHTML = originalPreview;
  };
  // Render only the selected station ticket before opening the browser print dialog,
  // so the operator can choose the KOT or BOT printer independently.
  showBill(orderId, kind, true);
  const selectedTicket = $("#bill").querySelector(".slip");
  if(!selectedTicket){
    $("#bill").innerHTML = originalPreview;
    toast(`No ${kind} items on this order.`, "warn");
    return;
  }
  const ticketHtml = selectedTicket.outerHTML;
  $("#bill").innerHTML = ticketHtml
    + `<div class="noprint d-flex gap-2 mt-2 justify-content-center">
         <button type="button" class="btn btn-light" onclick="$('#bill').innerHTML=''">Close</button>
       </div>`;
  window.addEventListener("afterprint", restorePreview);
  window.print();
}
function startNewOrderFromPaid(){ closeModal(); reset(); nav("POS"); }
function startNewOrder(){
  // New Order only clears the entry panel. Never reload or mutate saved active checks here.
  // Unpaid dine-in orders remain in the Billing strip until Pay succeeds or Day End closes them.
  reset();
  nav("POS");
}
function printOrderStations(orderId, linesOverride=null, freshOnly=false, onlyKind=null){
  const o=S.orders.find(x=>x.id==orderId);
  if(!o) return {ok:false,reason:"Order not found"};
  if(onlyKind){ showBill(orderId,onlyKind,false); return {ok:true}; }
  showBill(orderId,"TICKETS",!!freshOnly,linesOverride?Object.assign({},o,{fresh:linesOverride}):null);
  return {ok:true};
}
function reprintBill(orderId){
  const o=S.orders.find(x=>x.id==orderId); if(!o) return;
  showBill(orderId,"BILL",false);
}
function reprintStation(orderId,kind){
  const o=S.orders.find(x=>x.id==orderId); if(!o) return;
  showBill(orderId,kind,false);
}
function reprintStations(orderId){
  const o=S.orders.find(x=>x.id==orderId); if(!o) return;
  showBill(orderId,"TICKETS",false);
}

// ===================== BOTTOM NAVIGATION =====================
const ALL_NAV = ["POS","Dashboard","Tables","KOT","BOT","History","Finance","Menu","Inventory","Customers","Staff","Suppliers","Promotions","Bookings","Reports","Settings"];
function navBadge(v){
  if(!S.set.navBadges) return "";
  if(v==="POS"){ const n=S.orders.filter(o=>!o.paid&&!o.voided&&!o.kdsArchivedAt).length; return n?`<span class="nav-cnt">${n}</span>`:""; }
  if(v==="KOT"||v==="BOT"){ const n=S.orders.filter(o=>isLive(o,v)).length; return n?`<span class="nav-cnt">${n}</span>`:""; }
  if(v==="Inventory"){ const n=S.inv.filter(r=>+r.v[1]<=+r.v[3]).length; return n?`<span class="nav-cnt warn">${n}</span>`:""; }
  return "";
}
function navHtml(){
  const hide = S.set.hide || [];
  return ALL_NAV.filter(v=>can(v)&&(v==="POS"||v==="Settings"||!hide.includes(v))).map(v=>
    `<button class="${v===view?"on":""}" onclick="nav('${v}')">${ico(v,30)}<span>${v==="POS"?"Billing":v==="Finance"?"Expenses":v}</span>${navBadge(v)}</button>`
  ).join("");
}
function nav(v){ view=v; ed=null; ask=0; draw(); window.scrollTo({top:0,behavior:"instant"}); }

// ===================== DATE HELPERS =====================
const dashDateInput = d => new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
const dashDateLabel = (d, full=true) => new Date(d).toLocaleDateString("en-GB", full?{weekday:"long",day:"numeric",month:"long",year:"numeric"}:{day:"numeric",month:"short"});
function getRange(period){
  const now=new Date(); now.setHours(0,0,0,0);
  if(!dashStart) dashStart=dashDateInput(now);
  if(!dashEnd) dashEnd=dashDateInput(now);
  let start=new Date(now), end=new Date(now);
  if(period==="yesterday"){ start.setDate(start.getDate()-1); end=new Date(start); }
  else if(period==="week"){ start.setDate(start.getDate()-((start.getDay()+6)%7)); }
  else if(period==="month"){ start.setDate(1); }
  else if(period==="all"){ start=new Date(2000,0,1); end=new Date(2100,0,1); }
  else if(period==="custom"){
    start=new Date(dashStart+"T00:00:00"); end=new Date(dashEnd+"T00:00:00");
    if(isNaN(start)) start=new Date(now); if(isNaN(end)) end=new Date(now);
    if(start>end){ [start,end]=[end,start]; dashStart=dashDateInput(start); dashEnd=dashDateInput(end); }
  }
  start.setHours(0,0,0,0); end.setHours(23,59,59,999);
  return {start,end,now};
}
const inRange = (val, range) => { const d=new Date(val); return !isNaN(d)&&d>=range.start&&d<=range.end; };
function quickRestock(id, amt=10){
  load(); const r=S.inv.find(x=>x.id==id); if(r) r.v[1]=(+r.v[1]||0)+amt; save();
  toast(`Restocked ${r?.v[0]} (+${amt}).`, "ok");
}

// ===================== DASHBOARD =====================
function dashView(){
  const range = getRange(dashPeriod);
  const paid = S.orders.filter(o=>o.paid&&!o.voided&&inRange(o.paidAt||o.at,range));
  const expenses = S.exp.filter(e=>inRange(e.id||e.at,range));
  const salesTotal = paid.reduce((a,o)=>a+(+o.total||0),0);
  const expTotal = expenses.reduce((a,e)=>a+(+e.v?.[1]||0),0);
  const net = salesTotal - expTotal;
  const avg = paid.length ? salesTotal/paid.length : 0;
  const openCnt = S.orders.filter(o=>!o.paid&&!o.voided&&!o.parked&&!o.kdsArchivedAt).length;
  const creditDue = S.cust.reduce((a,c)=>a+(+c.due||0),0);
  const low = S.inv.filter(r=>+r.v[1]<=+r.v[3]);
  const title = dashPeriod==="today"||dashPeriod==="yesterday"?dashDateLabel(range.start):dashPeriod==="all"?"All Time":`${dashDateLabel(range.start,false)} – ${dashDateLabel(range.end,false)}`;

  const paySum = {Cash:0, Card:0, Debit:0, Online:0, Credit:0};
  paid.forEach(o=>{ const p=o.parts||{[o.method||"Cash"]:o.total}; for(const k in p) paySum[k]=(paySum[k]||0)+(+p[k]||0); });
  const payTot = Math.max(1, paySum.Cash+paySum.Card+paySum.Debit+paySum.Online+paySum.Credit);

  const hours = Array.from({length:13},(_,i)=>({h:i+10,v:0}));
  paid.forEach(o=>{ const h=new Date(o.paidAt||o.at).getHours(); if(h>=10&&h<=22) hours[h-10].v+=(+o.total||0); });
  const maxH = Math.max(1,...hours.map(x=>x.v));

  const byCat = {}; expenses.forEach(e=>{ const k=String(e.v?.[2]||"General").trim()||"General"; byCat[k]=(byCat[k]||0)+(+e.v?.[1]||0); });
  const cats = Object.entries(byCat).sort((a,b)=>b[1]-a[1]), maxC = Math.max(1,...cats.map(x=>x[1]));

  const days = [...Array(7)].map((_,i)=>{
    const d=new Date(range.now); d.setDate(d.getDate()-6+i); d.setHours(0,0,0,0);
    const e=new Date(d); e.setHours(23,59,59,999); const dr={start:d,end:e};
    return {d, sales:S.orders.filter(o=>o.paid&&!o.voided&&inRange(o.paidAt||o.at,dr)).reduce((a,o)=>a+(+o.total||0),0), exp:S.exp.filter(x=>inRange(x.id||x.at,dr)).reduce((a,x)=>a+(+x.v?.[1]||0),0)};
  });
  const maxD = Math.max(1,...days.flatMap(x=>[x.sales,x.exp]));

  const itemStats = new Map();
  S.menu.forEach(m=>itemStats.set(String(m.id),{name:m.n,cat:m.c||"Other",qty:0,rev:0}));
  paid.forEach(o=>(o.lines||[]).forEach(l=>{
    const key=String(l.id??l.n), mi=S.menu.find(m=>String(m.id)===key||m.n===l.n);
    if(!itemStats.has(key)) itemStats.set(key,{name:l.n,cat:l.c||mi?.c||"Other",qty:0,rev:0});
    const it=itemStats.get(key); it.qty+=(+l.qty||0); it.rev+=(+l.p||0)*(+l.qty||0);
  }));
  const topItems = [...itemStats.values()].filter(x=>x.qty>0).sort((a,b)=>b.rev-a.rev).slice(0,5);
  const groups = new Map(); [...itemStats.values()].forEach(it=>{ if(!groups.has(it.cat)) groups.set(it.cat,[]); groups.get(it.cat).push(it); });

  const pill = (k,l)=>`<button class="btn btn-sm ${dashPeriod===k?"btn-primary":"btn-outline-secondary"}" onclick="dashPeriod='${k}';draw()">${l}</button>`;
  return `
    ${pageHead(esc(title), "Overview of sales, expenses, payments & stock", "Dashboard", `
      ${S.shift?`<button type="button" class="btn btn-danger btn-sm" onclick="openDayEndModal()">${ico("Moon",15)} Day End</button>`:`<button type="button" class="btn btn-success btn-sm" onclick="openDayStartModal()">${ico("Sun",15)} Day Start</button>`}
      <button type="button" class="btn btn-outline-secondary btn-sm" onclick="nav('Reports')">${ico("Reports",15)} Reports</button>
      <button type="button" class="btn btn-primary btn-sm" onclick="startNewOrder()">${ico("Plus",15)} New Order</button>
    `)}

    <div class="d-flex flex-wrap gap-2 mb-3">${pill("today","Today")}${pill("yesterday","Yesterday")}${pill("week","This Week")}${pill("month","This Month")}${pill("custom","Custom")}</div>
    ${dashPeriod==="custom"?`<div class="card-box d-flex flex-wrap align-items-end gap-2 mb-3 py-2">
      <div><label class="form-label small mb-1 mute">From</label><input type="date" class="form-control form-control-sm" value="${esc(dashStart)}" onchange="dashStart=this.value;draw()"></div>
      <div><label class="form-label small mb-1 mute">To</label><input type="date" class="form-control form-control-sm" value="${esc(dashEnd)}" onchange="dashEnd=this.value;draw()"></div>
      <button class="btn btn-sm btn-outline-secondary" onclick="dashStart=dashDateInput(new Date());dashEnd=dashStart;draw()">Today</button>
    </div>`:""}

    <div class="row g-3 mb-3">
      <div class="col-12 col-sm-6 col-lg-3"><div class="kpi-card">
        <div class="d-flex justify-content-between align-items-center small fw-semibold mute"><span>Total Sales</span><span class="kpi-ico">${ico("Wallet",18)}</span></div>
        <div class="kpi-val mono">${rs(salesTotal)}</div>
        <div class="small mute">${paid.length} paid • ${openCnt} live</div>
      </div></div>
      <div class="col-12 col-sm-6 col-lg-3"><div class="kpi-card">
        <div class="d-flex justify-content-between align-items-center small fw-semibold mute"><span>Expenses</span><span class="kpi-ico warn">${ico("Expenses",18)}</span></div>
        <div class="kpi-val mono">${rs(expTotal)}</div>
        <div class="small mute">${expenses.length} recorded</div>
      </div></div>
      <div class="col-12 col-sm-6 col-lg-3"><div class="kpi-card">
        <div class="d-flex justify-content-between align-items-center small fw-semibold mute"><span>Net Profit</span><span class="kpi-ico ${net<0?"bad":"ok"}">${ico("TrendUp",18)}</span></div>
        <div class="kpi-val mono" style="color:${net<0?"var(--bad)":"var(--ok)"}">${rs(net)}</div>
        <div class="small mute">${salesTotal?`Margin ${Math.round(net/salesTotal*100)}%`:"Sales less expenses"}</div>
      </div></div>
      <div class="col-12 col-sm-6 col-lg-3"><div class="kpi-card">
        <div class="d-flex justify-content-between align-items-center small fw-semibold mute"><span>Avg. Order</span><span class="kpi-ico">${ico("POS",18)}</span></div>
        <div class="kpi-val mono">${rs(avg)}</div>
        <div class="small mute">${creditDue?`Credit due: ${rs(creditDue)}`:"No pending credit"}</div>
      </div></div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-12 col-lg-7"><div class="card-box h-100">
        <h6 class="fw-bold mb-0">Hourly Sales</h6><div class="small mute mb-2">10 AM – 10 PM paid revenue</div>
        <div class="chart-scroll"><div class="hour-chart">${hours.map(x=>{
          const lbl = x.h<12?x.h+"a":x.h===12?"12p":(x.h-12)+"p";
          return `<div class="hour-col" title="${lbl}: ${rs(x.v)}"><div class="hour-bar-wrap"><div class="hour-bar" style="height:${x.v?Math.max(4,x.v/maxH*100):0}%"></div></div><div class="small mute" style="font-size:10px">${lbl}</div></div>`;
        }).join("")}</div></div>
      </div></div>
      <div class="col-12 col-lg-5"><div class="card-box h-100">
        <h6 class="fw-bold mb-0">Payment Breakdown</h6><div class="small mute mb-2">Share by payment method</div>
        <div class="stack-bar mb-2">
          <span style="width:${paySum.Cash/payTot*100}%;background:var(--teal)"></span>
          <span style="width:${paySum.Card/payTot*100}%;background:var(--ok)"></span>
          <span style="width:${paySum.Online/payTot*100}%;background:#64748b"></span>
          <span style="width:${paySum.Credit/payTot*100}%;background:var(--warn)"></span>
        </div>
        <div class="d-flex justify-content-between small mb-1"><span><i class="dot" style="color:var(--teal)"></i> Cash</span><b class="mono">${rs(paySum.Cash)}</b></div>
        <div class="d-flex justify-content-between small mb-1"><span><i class="dot" style="color:var(--ok)"></i> Card</span><b class="mono">${rs(paySum.Card)}</b></div>
        <div class="d-flex justify-content-between small mb-1"><span><i class="dot" style="color:var(--mute)"></i> Online</span><b class="mono">${rs(paySum.Online)}</b></div>
        <div class="d-flex justify-content-between small mb-2"><span><i class="dot" style="color:var(--warn)"></i> Credit</span><b class="mono">${rs(paySum.Credit)}</b></div>
        <hr class="my-2">
        <div class="small fw-bold mb-2">Top Selling Items</div>
        ${topItems.length?topItems.map((it,i)=>`<div class="d-flex justify-content-between small mb-1"><span><b>#${i+1}</b> ${esc(it.name)} <span class="mute">×${it.qty}</span></span><b class="mono">${rs(it.rev)}</b></div>`).join(""):`<div class="small mute">No sales yet.</div>`}
      </div></div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-12 col-lg-7"><div class="card-box h-100">
        <h6 class="fw-bold mb-0">Sales vs Expenses</h6><div class="small mute mb-2">Last 7 days</div>
        <div class="chart-scroll"><div class="sales-exp-chart">${days.map(x=>`<div class="text-center" title="${dashDateLabel(x.d,false)} • Sales ${rs(x.sales)} • Exp ${rs(x.exp)}">
          <div class="sales-exp-bars"><span style="background:var(--teal);height:${x.sales?Math.max(3,x.sales/maxD*100):0}%"></span><span style="background:#ef4444;height:${x.exp?Math.max(3,x.exp/maxD*100):0}%"></span></div>
          <div class="small mute mt-1" style="font-size:10.5px">${x.d.toLocaleDateString("en-GB",{weekday:"short",day:"numeric"})}</div>
        </div>`).join("")}</div></div>
      </div></div>
      <div class="col-12 col-lg-5"><div class="card-box h-100">
        <h6 class="fw-bold mb-0">Expenses by Category</h6><div class="small mute mb-3">${rs(expTotal)} total</div>
        ${cats.length?`<div class="d-flex flex-column gap-2">${cats.map(([n,a])=>`<div class="prog-line"><span class="text-truncate">${esc(n)}</span><div class="prog-track"><span style="width:${Math.max(4,a/maxC*100)}%"></span></div><b class="mono">${rs(a)}</b></div>`).join("")}</div>`:`<div class="empty-state small">No expenses recorded in this period.</div>`}
      </div></div>
    </div>

    <div class="row g-3">
      <div class="col-12 col-lg-7"><div class="card-box">
        <h6 class="fw-bold mb-2">Food Sold by Category</h6>
        <div class="row g-2">${[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([c,items])=>{
          const qS=items.reduce((a,x)=>a+x.qty,0), rS=items.reduce((a,x)=>a+x.rev,0);
          return `<div class="col-12 col-md-6"><details class="food-group" ${qS>0?"open":""}><summary><span>${esc(c)} <small class="mute fw-normal">(${qS})</small></span><span class="mono small">${rs(rS)}</span></summary>${items.map(it=>`<div class="food-item-row"><span>${esc(it.name)}</span><span class="mute">${it.qty}</span><b class="mono">${rs(it.rev)}</b></div>`).join("")}</details></div>`;
        }).join("")}</div>
      </div></div>
      <div class="col-12 col-lg-5"><div class="card-box">
        <div class="d-flex justify-content-between align-items-center mb-2"><h6 class="fw-bold mb-0">Low Stock Alerts</h6><span class="chip ${low.length?"bad":"ok"}">${low.length} low</span></div>
        ${low.length?low.map(r=>`<div class="d-flex justify-content-between align-items-center py-2 border-bottom">
          <div><div class="fw-semibold">${esc(r.v[0])}</div><div class="small mute">${esc(r.v[1])} ${esc(r.v[2])} left (min ${esc(r.v[3])})</div></div>
          <button class="btn btn-sm btn-outline-primary" onclick="quickRestock(${r.id},10)">+10</button>
        </div>`).join(""):`<div class="empty-state small">All stock levels are healthy.</div>`}
      </div></div>
    </div>
  `;
}

// ===================== POS (BILLING) =====================
function posView(){
  const todayRange = getRange("today");
  // Dine-in checks remain live and payable even after printing the customer bill or starting another order.
  const live = S.orders.filter(o=>!o.voided && !o.paid && !o.dayClosedAt)
    .filter(o=>o.type==="Dine in" || (!o.billDraft && !o.kdsArchivedAt && inRange(o.at,todayRange)))
    .filter(o=>filt==="All"||(filt==="Held"?o.parked:(o.type===filt||o.status===filt)));
  const items = S.menu.filter(m=>(cat==="All"||m.c===cat));
  const t = totals();
  if(!editing && type==="Dine in" && (busy(table)||!S.tables.some(x=>x.id==table))) table = freeTable();
  const catList = getMenuCats();
  const catEmoji = Object.fromEntries([["All","🍽️"], ...catList.map(c=>[c.n, c.e])]);
  const allCats = ["All", ...catList.map(c=>c.n)];
  const chg = pay==="Cash" && +got>=t.total && t.total>0 ? (+got-t.total) : 0;
  const lines = cartLines();
  const count = lines.reduce((a,l)=>a+l.qty,0);
  const off = lines.length ? "" : "disabled";
  const sumRow = (label, val) => `<div class="sum-row"><span>${label}</span><span class="mono">${val}</span></div>`;

  return `<div class="row g-3 align-items-start">
    <div class="col-12 col-lg-8 col-xxl-8">
      <div class="d-flex flex-wrap gap-1 mb-2">
        ${["All","Dine in","Takeaway","Delivery","Ready","Held"].map(x=>`<button class="btn btn-sm rounded-pill ${filt===x?"btn-primary":"btn-outline-secondary"}" onclick="filt='${x}';draw()">${x}</button>`).join("")}
      </div>
      <div class="strip mb-2">
        ${live.map(o=>`<div class="ord-card ${o.parked?"parked":o.status==="Ready"?"ready":""} ${editing==o.id?"active":""}" onclick="open_(${o.id})">
          <div class="d-flex justify-content-between align-items-center"><b>#${o.id}</b><span class="chip ${o.parked?"warn":o.status==="Ready"?"ok":""}">${o.parked?"Held":o.status}</span></div>
          <div class="small my-1">${o.type==="Dine in"?"Table "+tn(o.table):o.type} • <span class="mute">${ageTxt(o)}</span></div>
          <div class="d-flex justify-content-between align-items-center"><b class="mono">${rs(o.total)}</b>${o.paid?'<span class="chip ok">Paid</span>':'<span class="small mute">Unpaid</span>'}</div>
          ${o.type==="Dine in"&&!o.paid&&!o.voided?'<div class="d-flex justify-content-end mt-2"><button type="button" class="btn btn-sm btn-primary" onclick="event.stopPropagation();openOrderForPayment('+o.id+')">Settle / Pay</button></div>':""}
        </div>`).join("") || `<div class="card-box py-2 px-3 small mute w-100">No active orders. Tap menu items below to start.</div>`}
      </div>
      <div class="cats mb-3">
        ${allCats.map(c=>{
          const cnt = c==="All"?S.menu.length:S.menu.filter(m=>m.c===c).length;
          return `<button class="${c===cat?"on":""}" onclick="cat='${c}';draw()"><span class="cat-e">${catEmoji[c]||"🍴"}</span><span>${esc(c)}</span><small>${cnt} items</small></button>`;
        }).join("")}
      </div>
      <div class="menu-grid">
        ${items.map(m=>`<div class="menu-card ${cart[m.id]?"sel":""} ${m.out?"sold":""}" ${m.out?"":`onclick="add(${m.id},1)"`}>
          <div class="plate">
            ${m.img?`<img src="${m.img}" alt="">`:m.e}
            <span class="veg-pos"><i class="veg-dot ${m.veg?"":"nv"}"></i></span>
            ${cart[m.id]?`<span class="qty-pill">${cart[m.id]}</span>`:""}
            ${m.out?`<span class="sold-tag">Sold Out</span>`:""}
          </div>
          <div class="menu-title">${esc(m.n)}</div>
          <div class="d-flex justify-content-between align-items-center mt-auto">
            <span class="fw-bold text-teal mono">${rs(m.p)}</span>
            ${m.out?"":`<span class="d-inline-flex gap-1" onclick="event.stopPropagation()">
              <button class="q-btn sec" onclick="add(${m.id},-1)">−</button>
              <button class="q-btn" onclick="add(${m.id},1)">+</button>
            </span>`}
          </div>
        </div>`).join("") || `<div class="empty-state" style="grid-column:1/-1">No items in this category.</div>`}
      </div>
    </div>

    <div class="col-12 col-lg-4 col-xxl-4">
      <aside class="card-box cart-panel">
        <div class="cart-head">
          <div><h5 class="fw-bold mb-0">${editing?`Order #${editing}`:"New order"}</h5><span class="small mute">${count} item${count===1?"":"s"}</span></div>
          <div class="d-flex gap-1">
            ${editing?`<button class="btn btn-sm btn-outline-secondary" onclick="reprintBill(${editing})">Bill</button>`:""}
            ${editing&&type==="Dine in"?`<button class="btn btn-sm btn-outline-secondary" onclick="transferTableModal(${editing})">Move</button>`:""}
            <button class="btn btn-sm btn-outline-secondary" onclick="reset();draw()">Clear</button>
          </div>
        </div>
        <div class="cart-setup">
          <div class="seg">${["Dine in","Takeaway","Delivery"].map(x=>`<button type="button" class="${type===x?"on":""}" onclick="setOrderType('${x}')">${x}</button>`).join("")}</div>
          ${type==="Delivery"?`<div class="two">
            <input class="form-control form-control-sm" placeholder="Phone" value="${esc(delPhone)}" oninput="delPhone=this.value">
            <input class="form-control form-control-sm" placeholder="Address" value="${esc(delAddr)}" oninput="delAddr=this.value">
          </div>`:""}
          <div class="trio">
          ${type==="Dine in"?`<select class="form-select form-select-sm" aria-label="Table" onchange="table=+this.value">
            ${S.tables.filter(x=>!busy(x.id)||busy(x.id).id==editing).map(x=>`<option value="${x.id}" ${table==x.id?"selected":""}>Table ${esc(x.n)} (${x.seats} seats${x.res?", reserved":""})</option>`).join("")}
          </select>`:""}
            <select class="form-select form-select-sm" aria-label="Customer" onchange="selectOrderCustomer(this.value)"><option value="" ${!cust?"selected":""}>Walk-in customer</option>${S.cust.map(r=>`<option value="${r.id}" ${r.id==cust?"selected":""}>${esc(r.v[0])}${r.v[1]?` • ${esc(r.v[1])}`:""}</option>`).join("")}<option value="__new__">＋ New Customer</option></select>
            <select class="form-select form-select-sm" aria-label="Served by" onchange="by=this.value"><option value="">Served by…</option>${S.staff.map(r=>`<option value="${r.id}" ${r.id==by?"selected":""}>${esc(r.v[0])}</option>`).join("")}</select>
          </div>
        </div>
        <div class="cart-body">
          ${lines.map(l=>`<div class="cart-line">
            <div class="min-w-0"><div class="fw-semibold text-truncate">${esc(l.n)}</div><div class="sub"><span class="small mute mono">${rs(l.p)}</span><input class="note" placeholder="+ note" value="${esc(itemNotes[l.id]||"")}" oninput="itemNotes[${l.id}]=this.value"></div></div>
            <div class="cart-line-controls"><div class="step"><button type="button" aria-label="Decrease ${esc(l.n)} quantity" onclick="add(${l.id},-1)">−</button><b class="mono small">${l.qty}</b><button type="button" aria-label="Increase ${esc(l.n)} quantity" onclick="add(${l.id},1)">+</button></div><button type="button" class="cart-remove" title="Remove ${esc(l.n)} from order" aria-label="Remove ${esc(l.n)} from order" onclick="removeLine(${l.id})">×</button></div>
            <b class="mono text-end cart-line-total">${rs(l.p*l.qty)}</b>
          </div>`).join("") || `<div class="cart-empty">Tap a menu item to start the order.</div>`}
          <details class="more" ${moreOpen?"open":""} ontoggle="moreOpen=this.open">
            <summary>Discount, promo, tip &amp; note</summary>
            <div class="d-grid gap-2 pt-2">
              <div class="row g-2">
                <div class="col-6"><label class="form-label small mute mb-1">Discount %</label><input type="number" class="form-control form-control-sm" min="0" max="100" value="${disc}" onchange="disc=Math.min(100,Math.max(0,+this.value));renderPOS()"></div>
                <div class="col-6"><label class="form-label small mute mb-1">Flat discount</label><input type="number" class="form-control form-control-sm" min="0" value="${discFlat}" onchange="discFlat=Math.max(0,+this.value);renderPOS()"></div>
              </div>
              <select class="form-select form-select-sm" aria-label="Promotion" onchange="promo=this.value;renderPOS()">
                <option value="">No promotion</option>
                ${S.promo.filter(r=>r.active!==false).map(r=>`<option value="${r.id}" ${r.id==promo?"selected":""}>${esc(normPromo(r).name)} — ${esc(promoLabel(r))}</option>`).join("")}
              </select>
              <div class="d-flex gap-1">
                ${[0,5,10].map(p=>`<button class="btn btn-sm flex-fill ${tipPct===p&&!tipCustom?"btn-primary":"btn-outline-secondary"}" onclick="tipPct=${p};tipCustom=0;renderPOS()">${p?p+"% tip":"No tip"}</button>`).join("")}
                <input type="number" class="form-control form-control-sm" style="width:80px" min="0" placeholder="Tip" value="${tipCustom||""}" onchange="tipCustom=Math.max(0,+this.value);tipPct=0;renderPOS()">
              </div>
              <input class="form-control form-control-sm" placeholder="Order / kitchen note…" value="${esc(note)}" oninput="note=this.value">
            </div>
          </details>
        </div>

        <div class="cart-foot">
          ${t.d||t.sc||t.tax||t.tip?`<div class="sum-row flex-wrap gap-1">${[["Subtotal",t.sub],["Discount",-t.d],[`Service ${S.set.sc}%`,t.sc],["Tax",t.tax],["Tip",t.tip]].filter(x=>x[1]).map(([k,v])=>`<span>${k} <span class="mono">${rs(v)}</span></span>`).join("")}</div>`:""}
          <div class="sum-total"><span>Total</span><b class="mono">${rs(t.total)}</b></div>
          <div class="seg pay-seg">${["Cash","Card","Credit","Split"].map(x=>`<button type="button" class="${pay===x?"on":""}" onclick="pay='${x}';renderPOS()">${x}</button>`).join("")}</div>
          ${pay==="Cash"&&lines.length?`
            <div class="cash-row"><input type="number" class="form-control form-control-sm" placeholder="Cash received" value="${esc(got)}" oninput="got=this.value;$('#chg').textContent=+got>=${t.total}?'Change: '+rs(+got-${t.total}):''">${[...new Set([t.total,Math.ceil(t.total/500)*500,Math.ceil(t.total/1000)*1000,5000])].filter(v=>v>=t.total&&v>0).slice(0,2).map(v=>`<button type="button" onclick="got=${v};renderPOS()">${v===t.total?"Exact":v}</button>`).join("")}</div>
            <div id="chg" class="small fw-bold text-success text-end">${chg?`Change: ${rs(chg)}`:""}</div>
          `:""}
          ${pay==="Split"?`<input type="number" class="form-control form-control-sm" placeholder="Card amount (rest Cash)" value="${esc(card_)}" oninput="card_=this.value">`:""}
          ${msg?`<div class="alert alert-info py-2 px-2 small mb-0">${esc(msg)}</div>`:""}
          <div class="cart-actions">
            <button class="btn btn-outline-secondary" ${off} onclick="parkOrder()">Hold</button>
            <button class="btn btn-outline-primary" ${off} onclick="submit(false)">Send Print</button>
            <button class="btn btn-outline-secondary" ${off} onclick="printCurrentBill()">${ico("Print",14)} Print Bill</button>
            <button class="btn btn-primary pay" ${off} onclick="type==='Takeaway'?takeawayPay():submit(true)">Pay</button>
          </div>
        </div>
      </aside>
    </div>
  </div>`;
}

// ===================== TABLES (QR CARDS + POP-UP MODAL) =====================
function qrSvg(seedStr){
  let h = 2166136261;
  for(let i=0;i<seedStr.length;i++){ h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  const N = 21, finder = (r,c) => {
    const inF = (fr,fc) => r>=fr && r<fr+7 && c>=fc && c<fc+7;
    const drawF = (fr,fc) => {
      const dr=r-fr, dc=c-fc;
      return dr===0||dr===6||dc===0||dc===6||(dr>=2&&dr<=4&&dc>=2&&dc<=4);
    };
    if(inF(0,0)) return drawF(0,0);
    if(inF(0,N-7)) return drawF(0,N-7);
    if(inF(N-7,0)) return drawF(N-7,0);
    return null;
  };
  let rects = "";
  for(let r=0;r<N;r++){
    for(let c=0;c<N;c++){
      const f = finder(r,c);
      let on = f;
      if(on===null){
        if(r===6||c===6) on = ((r+c)%2===0);
        else { h ^= (r*31 + c*17); h = Math.imul(h, 16777619); on = ((h>>>0) % 2) === 0; }
      }
      if(on) rects += `<rect x="${c}" y="${r}" width="1" height="1"/>`;
    }
  }
  return `<svg viewBox="0 0 ${N} ${N}" fill="#111" shape-rendering="crispEdges">${rects}</svg>`;
}
function openTableModal(id=null){
  const t = id ? S.tables.find(x=>x.id==id) : null;
  const o = t ? busy(t.id) : null;
  openModal(`
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div class="d-flex align-items-center gap-2">
        <span class="kpi-ico">${ico("Tables",19)}</span>
        <h5 class="fw-bold mb-0">${t?`Table ${esc(t.n)}`:"Add Table"}</h5>
      </div>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="closeModal()">✕</button>
    </div>
    <div class="row g-2 mb-3">
      <div class="col-7"><label class="form-label small mute mb-1">Table Number / Name</label><input id="tn" class="form-control" placeholder="e.g. 14 or Patio" value="${esc(t?.n||"")}"></div>
      <div class="col-5"><label class="form-label small mute mb-1">Seats</label><input id="ts" type="number" min="1" class="form-control" value="${esc(t?.seats||4)}"></div>
    </div>
    ${t?`<div class="d-flex flex-wrap gap-2 mb-3">
      ${o?`<button type="button" class="btn btn-sm btn-primary" onclick="closeModal();open_(${o.id})">Open Order (#${o.id})</button><button type="button" class="btn btn-sm btn-outline-secondary" onclick="closeModal();transferTableModal(${o.id})">Transfer Table</button>`
      :`<button type="button" class="btn btn-sm btn-success" onclick="closeModal();reset();table=${t.id};nav('POS')">New Order</button><button type="button" class="btn btn-sm btn-outline-warning" onclick="upd('tables',${t.id},x=>x.res=!x.res);closeModal()">${t.res?"Cancel Reserve":"Reserve Table"}</button>`}
      ${!o?`<button type="button" class="btn btn-sm btn-outline-danger ms-auto" onclick="delTable(${t.id});closeModal()">Delete</button>`:""}
    </div>`:""}
    <div class="d-flex justify-content-end gap-2">
      <button type="button" class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="saveTable(${id||"null"})">${t?"Save Changes":"Add Table"}</button>
    </div>
  `);
  setTimeout(()=>$("#tn")?.focus(), 30);
}
function saveTable(id=null){
  const n=$("#tn").value.trim(), seats=+$("#ts").value||4;
  if(!n) return toast("Enter table name/number.","warn");
  load();
  if(S.tables.some(t=>t.n===n&&t.id!=id)) return toast("Table already exists.","bad");
  const t=id&&S.tables.find(x=>x.id==id);
  if(t) Object.assign(t,{n,seats}); else S.tables.push({id:Date.now(),n,seats,res:false});
  closeModal(); save(); toast("Table saved.","ok");
}
function delTable(id){ if(busy(id)) return toast("Table has open order.","bad"); S.tables=S.tables.filter(t=>t.id!==id); save(); toast("Table deleted.","ok"); }
function printAllQRs(){
  $("#bill").innerHTML = `
    <div class="bg-white text-dark p-4 rounded-3" style="max-width:860px;width:100%">
      <div class="text-center mb-3"><h4 class="fw-bold mb-0">${esc(S.set.name)} — Table QR Codes</h4><div class="small text-muted">Scan to view e-menu</div></div>
      <div class="row g-3">
        ${S.tables.map(t=>`<div class="col-4 col-md-3"><div class="border rounded-3 p-3 text-center">
          <div class="fw-bold fs-5 mb-1">T${esc(t.n)}</div>
          <div style="width:110px;height:110px;margin:0 auto 6px">${qrSvg(`${S.set.name}-T${t.n}`)}</div>
          <div class="small text-muted">${t.seats} seats</div>
        </div></div>`).join("")}
      </div>
    </div>
    <div class="noprint d-flex gap-2 mt-3"><button class="btn btn-primary" onclick="print()">${ico("Print",16)} Print QR Codes</button><button class="btn btn-outline-secondary" onclick="$('#bill').innerHTML=''">Close</button></div>
  `;
}
function tablesView(){
  const shown=S.tables.filter(t=>{ const o=busy(t.id); return tblFilt==="Free"?!o&&!t.res:tblFilt==="Occupied"?!!o:tblFilt==="Reserved"?!o&&t.res:true; });
  return `
    <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
      <div>
        <h2 class="h4 fw-bold mb-0">Tables</h2>
        <div class="small mute">${S.tables.length} dining tables with e-menu QR codes.</div>
      </div>
      <div class="d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-sm btn-outline-secondary" onclick="nav('History')">History</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" onclick="printAllQRs()">${ico("Print",14)} Print QR</button>
        <button type="button" class="btn btn-sm btn-danger" onclick="openTableModal()">Add table</button>
      </div>
    </div>
    <div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
      <div>
        <div class="fw-bold" style="font-size:28px;line-height:1">${shown.length}</div>
        <div class="small mute">Tables on the floor</div>
      </div>
      <div class="d-flex gap-1">
        ${["All","Free","Occupied","Reserved"].map(f=>`<button type="button" class="btn btn-sm rounded-pill ${tblFilt===f?"btn-primary":"btn-outline-secondary"}" onclick="tblFilt='${f}';draw()">${f}</button>`).join("")}
      </div>
    </div>
    <div class="row g-3">
      ${shown.map(t=>{
        const o=busy(t.id), cls=o?"occ":t.res?"res":"free";
        const pill=o?"OCCUPIED":t.res?"RESERVED":"AVAILABLE";
        const subLine=o?`#${o.id} • ${rs(o.total)}`:t.res?"Reserved":"No open check";
        return `<div class="col-12 col-sm-6 col-lg-3">
          <div class="table-card ${cls}" onclick="${o?`open_(${o.id})`:`reset();table=${t.id};nav('POS')`}">
            <div class="d-flex justify-content-between align-items-center">
              <span class="fw-bold fs-4">T${esc(t.n)}</span>
              <div class="d-flex align-items-center gap-1">
                <span class="table-pill">${pill}</span>
                <button type="button" class="tbl-act-btn" title="Table Options" onclick="event.stopPropagation();openTableModal(${t.id})">⋯</button>
              </div>
            </div>
            <div class="d-flex align-items-center gap-3 mt-1">
              <div class="qr-box">${qrSvg(`${S.set.name}-T${t.n}`)}</div>
              <div class="min-w-0">
                <div class="small fw-semibold" style="opacity:.88">${t.seats} seats</div>
                <div class="small fw-bold text-truncate mono">${subLine}</div>
              </div>
            </div>
          </div>
        </div>`;
      }).join("") || `<div class="col-12"><div class="card-box">${emptyBox("Tables","No tables match this filter")}</div></div>`}
    </div>
  `;
}

// ===================== KOT / BOT (TABLE FORMAT) =====================
// Live = still to be prepared. Paid orders drop off after 12 hours.
const pendingStationLines = (o, st) => Array.isArray(o.kdsPending?.[st])
  ? o.kdsPending[st]
  : o.lines.filter(l=>station(l)===st);
const isLive = (o, st) => !o.voided && !o.parked && !o.billDraft && !o.paid && !o.kdsArchivedAt
  && o.status!=="Served" && pendingStationLines(o,st).length>0;
function finishTicket(id, st){
  load(); const o = S.orders.find(x=>x.id==id); if(!o) return;
  lastDone = {id, st, status:o.status, pending:(o.kdsPending?.[st]||[]).map(l=>({...l}))};
  o.kdsPending = o.kdsPending || {};
  o.kdsPending[st] = [];
  o.done = {...o.done, [st]:true};
  if(!pendingStationLines(o,"KOT").length && !pendingStationLines(o,"BOT").length) o.status = o.paid ? "Served" : "Ready";
  save(); toast(`Order #${id} ${st} items done.`, "ok");
}
function undoTicket(){
  if(!lastDone) return;
  load(); const o = S.orders.find(x=>x.id==lastDone.id);
  if(o){
    if(o.done) delete o.done[lastDone.st];
    if(lastDone.pending){ o.kdsPending=o.kdsPending||{}; o.kdsPending[lastDone.st]=lastDone.pending.map(l=>({...l})); }
    o.status = lastDone.status;
  }
  lastDone = null; save();
}
function tickets(st){
  const t = S.orders.filter(o=>isLive(o,st)).sort((a,b)=>b.at-a.at || b.id-a.id);
  const warnM = +S.set.kotWarn||10, urgM = +S.set.kotUrgent||20;
  return `
    ${pageHead(st==="KOT"?"Kitchen Display (KOT)":"Bar Display (BOT)", `${t.length} live ticket${t.length===1?"":"s"} • Warn ${warnM}m / Urgent ${urgM}m`, st, `
      ${lastDone?.st===st?`<button type="button" class="btn btn-sm btn-outline-primary" onclick="undoTicket()">Undo #${lastDone.id}</button>`:""}
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="setLook('sound',!S.set.sound)">${S.set.sound?ico("Vol",16)+" Sound On":ico("VolX",16)+" Muted"}</button>
    `)}
    ${t.length?`<div class="card-box p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle">
      <thead><tr><th>Order</th><th>Time</th><th>Table / Type</th><th>Items</th><th>Note</th><th class="text-end">Actions</th></tr></thead>
      <tbody>${t.map(o=>{
        const m=ageMin(o.at), ur=m>=urgM?"bad":m>=warnM?"warn":"ok";
        const stLines=pendingStationLines(o,st).map((l,i)=>({l,i}));
        return `<tr>
          <td><b>#${o.id}</b>${o.by?`<div class="small mute">${who("staff",o.by)}</div>`:""}</td>
          <td class="text-nowrap"><span class="chip ${ur}">${ico("Clock",12)} ${m}m</span><div class="small mute mt-1">${ageTxt(o)}</div></td>
          <td class="fw-semibold text-nowrap">${o.type==="Dine in"?"Table "+tn(o.table):o.type}</td>
          <td style="min-width:240px">
            ${stLines.map(({l,i})=>{ const ck=!!o.checks?.[`${st}_${i}`]; return `<label class="d-flex align-items-center gap-2 py-1 ${ck?"text-decoration-line-through opacity-50":""}" style="cursor:pointer">
              <input type="checkbox" class="form-check-input m-0" ${ck?"checked":""} onchange="toggleCheck(${o.id},'${st}_${i}')">
              <span class="kds-qty">${l.qty}×</span>
              <span class="fw-semibold">${esc(l.n)}</span>
              ${l.note?`<span class="small text-warning">(${esc(l.note)})</span>`:""}
            </label>`; }).join("")}
          </td>
          <td class="small" style="max-width:180px">${o.note?`<span class="chip warn">${esc(o.note)}</span>`:`<span class="mute">—</span>`}</td>
          <td class="text-end text-nowrap">
            <button type="button" class="btn btn-sm btn-success" onclick="finishTicket(${o.id},'${st}')">Done</button>
            ${!o.paid?`<button type="button" class="btn btn-sm btn-outline-primary" onclick="open_(${o.id})">Edit</button>`:""}
            <button type="button" class="btn btn-sm btn-outline-secondary" onclick="reprintStation(${o.id},'${st}')">${ico("Print",14)} Reprint</button>
          </td>
        </tr>`;
      }).join("")}</tbody>
    </table></div></div>`:`<div class="card-box">${emptyBox(st, `All caught up!`, `No pending ${st} tickets right now.`)}</div>`}
  `;
}

// ===================== HISTORY =====================
function orderDetailModal(id){
  const o = S.orders.find(x=>x.id==id);
  if(!o) return;
  const u = o.sum || {sub:o.total, d:0, sc:0, tax:0, tip:0};
  const where = o.type==="Dine in" ? `Table ${tn(o.table)}` : o.type;
  const stBadge = o.voided ? '<span class="chip bad">Voided</span>' : o.paid ? `<span class="chip ok">Paid • ${esc(o.method||"")}</span>` : `<span class="chip warn">${o.parked?"Held":"Unpaid"}</span>`;
  openModal(`
    <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
      <div class="d-flex align-items-center gap-2">
        <span class="kpi-ico">${ico("POS",20)}</span>
        <div>
          <h5 class="fw-bold mb-0">Order #${o.id}</h5>
          <div class="small mute">${new Date(o.at).toLocaleString()}</div>
        </div>
      </div>
      <div class="d-flex align-items-center gap-2">
        ${stBadge}
        <button class="btn btn-sm btn-outline-secondary" onclick="closeModal()">✕</button>
      </div>
    </div>

    <div class="row g-2 mb-3">
      <div class="col-6"><div class="p-2 rounded-3" style="background:var(--bg)">
        <div class="small mute">Type / Table</div>
        <div class="fw-semibold">${esc(where)}</div>
      </div></div>
      <div class="col-6"><div class="p-2 rounded-3" style="background:var(--bg)">
        <div class="small mute">Served By</div>
        <div class="fw-semibold">${o.by?who("staff",o.by):"Unassigned"}</div>
      </div></div>
      <div class="col-6"><div class="p-2 rounded-3" style="background:var(--bg)">
        <div class="small mute">Customer</div>
        <div class="fw-semibold">${o.cust?who("cust",o.cust):"Walk-in"}</div>
      </div></div>
      <div class="col-6"><div class="p-2 rounded-3" style="background:var(--bg)">
        <div class="small mute">${o.paid?"Paid At":"Status"}</div>
        <div class="fw-semibold small">${o.paid&&o.paidAt?new Date(o.paidAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):esc(o.status||"Open")}</div>
      </div></div>
      ${o.type==="Delivery"&&(o.delPhone||o.delAddr)?`<div class="col-12"><div class="p-2 rounded-3" style="background:var(--bg)">
        <div class="small mute">Delivery Details</div>
        <div class="small fw-semibold">${esc(o.delPhone||"")} ${esc(o.delAddr||"")}</div>
      </div></div>`:""}
    </div>

    <div class="small fw-bold mb-2">Order Items (${o.lines.reduce((a,l)=>a+l.qty,0)})</div>
    <div class="rounded-3 border mb-3" style="border-color:var(--line)!important;overflow:hidden">
      ${o.lines.map(l=>`<div class="d-flex justify-content-between align-items-start gap-2 px-3 py-2 border-bottom" style="border-color:var(--line)!important">
        <div>
          <span class="kds-qty me-1">${l.qty}×</span>
          <span class="fw-semibold">${esc(l.n)}</span>
          <div class="small mute mono">${rs(l.p)} each${l.c?` • ${esc(l.c)}`:""}</div>
          ${l.note?`<div class="small" style="color:var(--warn)">↳ ${esc(l.note)}</div>`:""}
        </div>
        <b class="mono text-nowrap">${rs(l.p*l.qty)}</b>
      </div>`).join("")}
    </div>

    ${o.note?`<div class="alert alert-warning py-2 px-3 small mb-3"><b>Order Note:</b> ${esc(o.note)}</div>`:""}
    ${o.voided?`<div class="alert alert-danger py-2 px-3 small mb-3"><b>Voided:</b> ${esc(o.voidReason||"No reason recorded")}${o.voidAt?` • ${new Date(o.voidAt).toLocaleString()}`:""}</div>`:""}

    <div class="cart-total-box mb-3">
      <div class="d-flex justify-content-between small"><span class="mute">Subtotal</span><span class="mono">${rs(u.sub)}</span></div>
      ${u.d?`<div class="d-flex justify-content-between small"><span class="mute">Discount${u.prLabel?` (${esc(u.prLabel)})`:""}</span><span class="mono text-success">-${rs(u.d)}</span></div>`:""}
      ${u.sc?`<div class="d-flex justify-content-between small"><span class="mute">Service Charge</span><span class="mono">${rs(u.sc)}</span></div>`:""}
      ${u.tax?`<div class="d-flex justify-content-between small"><span class="mute">Tax</span><span class="mono">${rs(u.tax)}</span></div>`:""}
      ${u.tip?`<div class="d-flex justify-content-between small"><span class="mute">Tip</span><span class="mono">${rs(u.tip)}</span></div>`:""}
      <hr class="my-2">
      <div class="d-flex justify-content-between align-items-center"><b class="fs-6">Total</b><b class="fs-5 text-teal mono">${rs(o.total)}</b></div>
      ${o.paid&&o.parts?`<div class="mt-2 pt-2 border-top" style="border-color:var(--line)!important">
        ${Object.entries(o.parts).map(([k,v])=>`<div class="d-flex justify-content-between small"><span class="mute">${esc(k)}</span><span class="mono fw-semibold">${rs(v)}</span></div>`).join("")}
        ${o.got?`<div class="d-flex justify-content-between small"><span class="mute">Cash Received</span><span class="mono">${rs(o.got)}</span></div>
        <div class="d-flex justify-content-between small"><span class="mute">Change</span><span class="mono text-success fw-semibold">${rs(o.got-(o.parts?.Cash||0))}</span></div>`:""}
      </div>`:""}
    </div>

    <div class="d-flex flex-wrap gap-2 justify-content-between">
      <div class="d-flex gap-2">
        <button class="btn btn-sm btn-primary" onclick="closeModal();reprintBill(${o.id})">${ico("Print",14)} Bill</button>
        <button class="btn btn-sm btn-outline-secondary" onclick="closeModal();reprintStations(${o.id})">KOT / BOT</button>
        ${!o.paid&&!o.voided?`<button class="btn btn-sm btn-outline-primary" onclick="closeModal();open_(${o.id})">Open</button>`:""}
        ${o.paid&&!o.voided?`<button class="btn btn-sm btn-outline-primary" onclick="paymentMethodModal(${o.id})">Edit Payment</button>`:""}
      </div>
      <div class="d-flex gap-2">
        <button class="btn btn-sm btn-outline-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `);
}

function paymentMethodModal(id){
  load();
  const o=S.orders.find(x=>x.id==id);
  if(!o||!o.paid||o.voided) return toast("Only paid, non-voided orders can have their payment method edited.","warn");
  const current=(o.method||Object.keys(o.parts||{})[0]||"Cash");
  const methods=["Cash","Card","Debit","Online","Credit","Split"];
  openModal(`
    <h5 class="fw-bold mb-1">Edit Payment Method</h5>
    <p class="small mute mb-3">Order #${o.id} • Total <b>${rs(o.total)}</b>. This changes the payment classification, not the order total.</p>
    <label class="form-label small fw-semibold">Payment method</label>
    <select id="ep_method" class="form-select mb-3" onchange="document.getElementById('ep_split').classList.toggle('d-none',this.value!=='Split')">
      ${methods.map(m=>`<option value="${m}" ${(current===m || (m==="Split"&&Object.keys(o.parts||{}).length>1))?"selected":""}>${m}</option>`).join("")}
    </select>
    <div id="ep_split" class="${current==="Split"||Object.keys(o.parts||{}).length>1?"":"d-none"} mb-3">
      <label class="form-label small fw-semibold">Cash portion</label>
      <input id="ep_cash" class="form-control mb-2" type="number" min="0" step="0.01" value="${+((o.parts||{}).Cash||0)}" placeholder="Cash amount">
      <label class="form-label small fw-semibold">Card portion</label>
      <input id="ep_card" class="form-control" type="number" min="0" step="0.01" value="${+((o.parts||{}).Card||0)+(+((o.parts||{}).Online||0))}" placeholder="Card amount">
      <div class="small mute mt-1">Cash + Card must equal the order total. Split edits are recorded as Cash and Card.</div>
    </div>
    <div class="alert alert-warning py-2 small mb-3">Changing to Credit updates the selected customer's outstanding balance. Make sure the customer is correct.</div>
    <div class="d-flex justify-content-end gap-2"><button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="savePaymentMethod(${o.id})">Save Payment</button></div>
  `);
}
function savePaymentMethod(id){
  load();
  const o=S.orders.find(x=>x.id==id);
  if(!o||!o.paid||o.voided) return closeModal();
  const method=document.getElementById("ep_method")?.value||"Cash";
  let parts={};
  if(method==="Split"){
    const cash=Number(document.getElementById("ep_cash")?.value||0);
    const card=Number(document.getElementById("ep_card")?.value||0);
    if(cash<0||card<0||Math.abs(cash+card-(+o.total||0))>0.01) return toast("Cash and Card amounts must add up to the order total.","bad");
    if(cash>0) parts.Cash=roundVal(cash);
    if(card>0) parts.Card=roundVal(card);
  }else{
    if(method==="Credit"&&!o.cust) return toast("Select a customer before changing this order to Credit.","bad");
    parts[method]=+o.total||0;
  }
  const oldCredit=+(o.parts?.Credit||((o.method||"")==="Credit"?o.total:0)||0);
  const newCredit=+(parts.Credit||0);
  if(o.cust && oldCredit!==newCredit){
    const c=S.cust.find(x=>x.id==o.cust);
    if(c) c.due=Math.max(0,(+c.due||0)-oldCredit+newCredit);
  }
  o.paymentMethodEdits=o.paymentMethodEdits||[];
  o.paymentMethodEdits.push({at:Date.now(),by:me()?.v?.[0]||"Staff",from:o.method||Object.keys(o.parts||{}).join(" + "),to:method,oldParts:{...(o.parts||{})},newParts:{...parts}});
  o.method=method;
  o.parts=parts;
  o.got=0; // old cash received amount is no longer reliable after reclassification
  o.paidAt=o.paidAt||Date.now();
  save();
  closeModal();
  toast(`Order #${id} payment method updated to ${method}.`,"ok");
  orderDetailModal(id);
}

function history(){
  const list = S.orders.filter(o=>{
    // Active unpaid dine-in checks belong in Billing. Day-closed unpaid checks remain in History.
    if(o.type==="Dine in" && !o.paid && !o.voided && !o.dayClosedAt) return false;
    const hay=`#${o.id} ${o.ref||""} ${o.type} ${o.method} ${who("cust",o.cust)} ${o.lines.map(l=>l.n).join(" ")}`.toLowerCase();
    if(histSearch&&!hay.includes(histSearch.toLowerCase())) return false;
    if(histType!=="All"&&o.type!==histType) return false;
    if(histStatus==="Paid"&&(!o.paid||o.voided)) return false;
    if(histStatus==="Unpaid"&&(o.paid||o.voided)) return false;
    if(histStatus==="Voided"&&!o.voided) return false;
    return true;
  }).sort((a,b)=>b.at-a.at || b.id-a.id);
  const total = list.filter(o=>!o.voided).reduce((a,o)=>a+(+o.total||0),0);
  const paidVal = list.filter(o=>o.paid&&!o.voided).reduce((a,o)=>a+(+o.total||0),0);
  const unpaidCnt = list.filter(o=>!o.paid&&!o.voided).length;
  return `
    ${pageHead("Order History", `${list.length} orders • ${rs(total)} total value`, "History", `
      <button class="btn btn-sm btn-outline-secondary" onclick="exportOrdersCSV()">${ico("Download",15)} Export CSV</button>
    `)}
    <div class="row g-3 mb-3">
      <div class="col-4"><div class="kpi-card"><span class="small mute">Showing Orders</span><div class="kpi-val">${list.length}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">Paid Revenue</span><div class="kpi-val mono text-teal">${rs(paidVal)}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">Unpaid / Held</span><div class="kpi-val" style="color:${unpaidCnt?"var(--warn)":"var(--ok)"}">${unpaidCnt}</div></div></div>
    </div>
    <div class="card-box mb-3"><div class="row g-2">
      <div class="col-12 col-md-6"><input class="form-control" placeholder="Search order #, item, customer…" value="${esc(histSearch)}" oninput="histSearch=this.value;draw()"></div>
      <div class="col-6 col-md-3"><select class="form-select" onchange="histStatus=this.value;draw()">${["All","Paid","Unpaid"].map(x=>`<option ${histStatus===x?"selected":""}>${x}</option>`).join("")}</select></div>
      <div class="col-6 col-md-3"><select class="form-select" onchange="histType=this.value;draw()">${["All","Dine in","Takeaway","Delivery"].map(x=>`<option ${histType===x?"selected":""}>${x}</option>`).join("")}</select></div>
    </div></div>
    <div class="card-box p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle">
      <thead><tr><th>Order</th><th>Date</th><th>Type</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th></th></tr></thead>
      <tbody>${list.map(o=>`<tr style="cursor:pointer" title="Click to view full order details" onclick="orderDetailModal(${o.id})">
        <td><b>#${o.id}</b></td>
        <td class="small mute text-nowrap">${new Date(o.at).toLocaleString()}</td>
        <td class="text-nowrap">${o.type}${o.type==="Dine in"?" • T"+tn(o.table):""}</td>
        <td class="text-nowrap">${o.cust?who("cust",o.cust):"-"}</td>
        <td class="small" style="min-width:160px">${o.lines.map(l=>`${l.qty}× ${esc(l.n)}`).join(", ")}</td>
        <td class="mono fw-bold text-nowrap">${rs(o.total)}</td>
        <td>${o.voided?'<span class="chip bad">Voided</span>':o.paid?`<span class="chip ok">${esc(o.method)}</span>`:`<span class="chip warn">${o.parked?"Held":"Unpaid"}</span>`}</td>
        <td class="text-end text-nowrap" onclick="event.stopPropagation()">
          <button class="btn btn-sm btn-outline-secondary" onclick="reprintBill(${o.id})">Bill</button>
          <button class="btn btn-sm btn-outline-secondary" onclick="reprintStations(${o.id})">KOT / BOT</button>
          ${o.paid&&!o.voided?`<button class="btn btn-sm btn-outline-primary" onclick="paymentMethodModal(${o.id})">Edit Payment</button>`:""}
          ${!o.paid&&!o.voided?`<button class="btn btn-sm btn-primary" onclick="open_(${o.id})">Open</button>`:""}
          ${delBtn("o"+o.id,`delOrder(${o.id})`)}
        </td>
      </tr>`).join("") || `<tr><td colspan="8"><div class="empty-state">No orders found.</div></td></tr>`}</tbody>
    </table></div></div>
  `;
}
function exportOrdersCSV(){
  exportCSV("orders.csv",["Order ID","Date","Type","Table","Items","Total","Status","Payment","Customer","Served By"],
    S.orders.map(o=>[o.id,new Date(o.at).toISOString(),o.type,o.type==="Dine in"?tn(o.table):"",o.lines.map(l=>`${l.qty}x ${l.n}`).join("; "),o.total,o.voided?"Voided":o.paid?"Paid":"Unpaid",o.method||"",who("cust",o.cust),who("staff",o.by)]));
}

// ===================== MENU & CATEGORIES (POP-UP MODALS) =====================
function getMenuCats(){
  const map = new Map();
  (S.cats||DEFAULT_CATS).forEach(c=>map.set(c.n, c.e||"🍴"));
  S.menu.forEach(m=>{ if(m.c && !map.has(m.c)) map.set(m.c, "🍴"); });
  return [...map.entries()].map(([n,e])=>({n,e}));
}
function shrink(file, done){
  const r=new FileReader(); r.onload=()=>{ const i=new Image(); i.onload=()=>{ const c=document.createElement("canvas"); c.width=c.height=180; const m=Math.min(i.width,i.height); c.getContext("2d").drawImage(i,(i.width-m)/2,(i.height-m)/2,m,m,0,0,180,180); done(c.toDataURL("image/jpeg",.72)); }; i.src=r.result; }; r.readAsDataURL(file);
}
function openMenuModal(id=null){
  const m = id ? S.menu.find(x=>x.id==id) : null;
  const cats = getMenuCats();
  openModal(`
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div class="d-flex align-items-center gap-2">
        <span class="kpi-ico">${ico("Menu",19)}</span>
        <h5 class="fw-bold mb-0">${m?"Edit Menu Item":"Add Menu Item"}</h5>
      </div>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="closeModal()">✕</button>
    </div>
    <div class="row g-2">
      <div class="col-12">
        <label class="form-label small mute mb-1">Item Name</label>
        <input id="nn" class="form-control" placeholder="e.g. Grilled Chicken" value="${esc(m?.n||"")}">
      </div>
      <div class="col-6">
        <label class="form-label small mute mb-1">Price (${esc(S.set.cur)})</label>
        <input id="np" type="number" min="1" class="form-control" placeholder="1200" value="${esc(m?.p||"")}">
      </div>
      <div class="col-6">
        <label class="form-label small mute mb-1">Category</label>
        <div class="d-flex gap-1">
          <select id="nc" class="form-select">${cats.map(c=>`<option value="${esc(c.n)}" ${(m?.c||cats[0]?.n)===c.n?"selected":""}>${esc(c.e)} ${esc(c.n)}</option>`).join("")}</select>
          <button type="button" class="btn btn-outline-secondary px-2" title="Manage Categories" onclick="openCatModal(${id||"null"})">+</button>
        </div>
      </div>
      <div class="col-12">
        <label class="form-label small mute mb-1">Send to</label>
        <select id="nst" class="form-select"><option value="KOT">Kitchen (KOT)</option><option value="BOT" ${m&&station(m)==="BOT"?"selected":""}>Bar / Tea (BOT)</option></select>
      </div>
      <div class="col-4">
        <label class="form-label small mute mb-1">Emoji</label>
        <input id="ne" class="form-control" value="${esc(m?.e||"🍽️")}">
      </div>
      <div class="col-4">
        <label class="form-label small mute mb-1">Prep (min)</label>
        <input id="npr" type="number" min="1" class="form-control" value="${esc(m?.prep||12)}">
      </div>
      <div class="col-4">
        <label class="form-label small mute mb-1">Photo</label>
        <input id="ni" type="file" accept="image/*" class="form-control">
      </div>
      <div class="col-12">
        <label class="form-label small mute mb-1">Short Description (optional)</label>
        <input id="nd" class="form-control" placeholder="Ingredients or serving note" value="${esc(m?.desc||"")}">
      </div>
      <div class="col-12 mt-2">
        <div class="form-check">
          <input id="nv" type="checkbox" class="form-check-input" ${m?.veg?"checked":""}>
          <label class="form-check-label small fw-semibold" for="nv">Vegetarian item</label>
        </div>
      </div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4">
      <button type="button" class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="addItem(${id||"null"})">${m?"Save Changes":"Add Item"}</button>
    </div>
  `);
  setTimeout(()=>$("#nn")?.focus(), 30);
}
function addItem(id=null){ const f=$("#ni")?.files[0]; f?shrink(f,img=>saveItem(img,id)):saveItem(null,id); }
function saveItem(img, id=null){
  const n=$("#nn").value.trim(), p=+$("#np").value; if(!n||p<=0) return toast("Enter valid name & price.","warn");
  load(); const c=$("#nc").value, e=$("#ne").value.trim()||"🍽️", veg=$("#nv").checked, prep=+$("#npr").value||12, desc=$("#nd").value.trim();
  const m = id ? S.menu.find(x=>x.id==id) : null;
  const st=$("#nst").value;
  if(m) Object.assign(m,{n,p,c,e,veg,prep,desc,st},img?{img}:{});
  else S.menu.push({id:Date.now(),n,p,c,e,veg,prep,desc,st,img,out:false});
  closeModal(); save(); toast(m?"Menu item updated.":"Menu item added.","ok");
}
function editItem(id){ openMenuModal(id); }

function openCatModal(returnItemId=null){
  const cats = getMenuCats();
  openModal(`
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div class="d-flex align-items-center gap-2">
        <span class="kpi-ico">${ico("Promotions",19)}</span>
        <h5 class="fw-bold mb-0">Menu Categories</h5>
      </div>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="${returnItemId!==null?`openMenuModal(${returnItemId})`:"closeModal()"}">✕</button>
    </div>
    <div class="row g-2 align-items-end mb-3">
      <div class="col-7"><label class="form-label small mute mb-1">Category Name</label><input id="cat_n" class="form-control" placeholder="e.g. Seafood, Pizza"></div>
      <div class="col-2"><label class="form-label small mute mb-1">Emoji</label><input id="cat_e" class="form-control text-center" value="🍴"></div>
      <div class="col-3"><button type="button" class="btn btn-primary w-100" onclick="addCat(${returnItemId!==null?returnItemId:"null"})">Add</button></div>
    </div>
    <div class="rounded-3 border overflow-hidden" style="max-height:260px;overflow-y:auto">
      ${cats.map(c=>{
        const cnt = S.menu.filter(m=>m.c===c.n).length;
        return `<div class="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
          <div class="d-flex align-items-center gap-2">
            <span style="font-size:20px">${esc(c.e)}</span>
            <div><b>${esc(c.n)}</b><div class="small mute">${cnt} item${cnt===1?"":"s"}</div></div>
          </div>
          <button type="button" class="btn btn-sm btn-outline-danger" onclick="delCat('${esc(c.n).replace(/'/g,"\\'")}',${returnItemId!==null?returnItemId:"null"})">Delete</button>
        </div>`;
      }).join("")}
    </div>
    <div class="d-flex justify-content-end gap-2 mt-3">
      ${returnItemId!==null?`<button type="button" class="btn btn-primary" onclick="openMenuModal(${returnItemId})">Back to Item</button>`:`<button type="button" class="btn btn-outline-secondary" onclick="closeModal()">Done</button>`}
    </div>
  `);
  setTimeout(()=>$("#cat_n")?.focus(), 30);
}
function addCat(returnItemId=null){
  const n = ($("#cat_n")?.value||"").trim(), e = ($("#cat_e")?.value||"🍴").trim()||"🍴";
  if(!n) return toast("Enter a category name.","warn");
  load();
  if(getMenuCats().some(c=>c.n.toLowerCase()===n.toLowerCase())) return toast("Category already exists.","warn");
  S.cats.push({n,e});
  save(false); draw();
  openCatModal(returnItemId);
  toast(`Category "${n}" added.`,"ok");
}
function delCat(name, returnItemId=null){
  const used = S.menu.filter(m=>m.c===name).length;
  if(used) return toast(`Cannot delete: ${used} item(s) use "${name}".`,"bad");
  load();
  S.cats = (S.cats||DEFAULT_CATS).filter(c=>c.n!==name);
  if(menuCat===name) menuCat="All";
  if(cat===name) cat="All";
  save(false); draw();
  openCatModal(returnItemId);
  toast(`Category "${name}" removed.`,"ok");
}

function dupItem(id){ load(); const m=S.menu.find(x=>x.id==id); if(m) S.menu.push({...m,id:Date.now(),n:m.n+" (Copy)"}); save(); toast("Duplicated.","ok"); }
function soldOut(id){ load(); const m=S.menu.find(x=>x.id==id); if(m) m.out=!m.out; save(); }
function delItem(id){
  if([...S.orders.filter(o=>!o.paid&&!o.voided).flatMap(o=>o.lines.map(l=>l.id)),...Object.keys(cart)].some(x=>x==id)) return toast("Item is in an open order.","bad");
  const item=S.menu.find(m=>m.id==id);
  openModal(`<div class="text-center py-2"><h5 class="fw-bold mb-2">Delete menu item?</h5><p class="mute mb-4">This will permanently delete <b>${esc(item?.n||"this item")}</b>. This action cannot be undone.</p><div class="d-flex gap-2"><button type="button" class="btn btn-outline-secondary flex-fill" onclick="closeModal()">Cancel</button><button type="button" class="btn btn-danger flex-fill" onclick="confirmDeleteMenuItem(${id})">Delete Item</button></div></div>`);
}
function confirmDeleteMenuItem(id){
  load();
  if([...S.orders.filter(o=>!o.paid&&!o.voided).flatMap(o=>o.lines.map(l=>l.id)),...Object.keys(cart)].some(x=>x==id)) { closeModal(); return toast("Item is in an open order.","bad"); }
  S.menu=S.menu.filter(m=>m.id!=id); closeModal(); save(); toast("Menu item deleted.","ok");
}
function menuView(){
  const catList = getMenuCats();
  const cats = ["All", ...catList.map(c=>c.n)];
  const shown = S.menu.filter(m=>(menuCat==="All"||m.c===menuCat)&&m.n.toLowerCase().includes(menuSearch.toLowerCase()));
  return `
    ${pageHead("Menu Management", `${S.menu.length} items • ${catList.length} categories • ${S.menu.filter(m=>m.out).length} sold out`, "Menu", `
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="openCatModal()">${ico("Promotions",15)} Categories</button>
      <button type="button" class="btn btn-sm btn-primary" onclick="openMenuModal()">${ico("Plus",15)} Add Item</button>
      <div class="btn-group"><button type="button" class="btn btn-sm ${menuMode==="grid"?"btn-primary":"btn-outline-secondary"}" onclick="menuMode='grid';draw()">Cards</button><button type="button" class="btn btn-sm ${menuMode==="table"?"btn-primary":"btn-outline-secondary"}" onclick="menuMode='table';draw()">Table</button></div>
    `)}
    <div class="d-flex flex-wrap gap-2 mb-3">
      <input class="form-control" style="max-width:260px" placeholder="Search menu…" value="${esc(menuSearch)}" oninput="menuSearch=this.value;draw()">
      <div class="d-flex flex-wrap gap-1">${cats.map(c=>`<button type="button" class="btn btn-sm rounded-pill ${menuCat===c?"btn-primary":"btn-outline-secondary"}" onclick="menuCat='${esc(c).replace(/'/g,"\\'")}';draw()">${esc(c)}</button>`).join("")}</div>
    </div>
    ${menuMode==="table"?`<div class="card-box p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle">
      <thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Status</th><th></th></tr></thead>
      <tbody>${shown.map(m=>`<tr>
        <td><div class="d-flex align-items-center gap-2"><div class="thumb">${m.img?`<img src="${m.img}" alt="">`:m.e}</div><div><b>${esc(m.n)}</b><div class="small mute">${esc(m.desc||"")}</div></div></div></td>
        <td><span class="chip mute">${esc(m.c)}</span></td>
        <td class="mono fw-bold">${rs(m.p)}</td>
        <td>${m.out?'<span class="chip bad">Sold out</span>':'<span class="chip ok">Available</span>'}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-secondary" onclick="soldOut(${m.id})">${m.out?"Enable":"Out"}</button>
          <button class="btn btn-sm btn-outline-secondary" onclick="dupItem(${m.id})">Copy</button>
          <button class="btn btn-sm btn-outline-primary" onclick="editItem(${m.id})">Edit</button>
          ${delBtn("m"+m.id,`delItem(${m.id})`)}
        </td>
      </tr>`).join("")}</tbody>
    </table></div></div>`:`<div class="menu-grid">${shown.map(m=>`<div class="menu-card ${m.out?"sold":""}" style="cursor:default">
      <div class="plate">${m.img?`<img src="${m.img}" alt="">`:m.e}<span class="veg-pos"><i class="veg-dot ${m.veg?"":"nv"}"></i></span>${m.out?'<span class="sold-tag">Sold Out</span>':""}</div>
      <div class="menu-title">${esc(m.n)}</div>
      <div class="d-flex justify-content-between align-items-center"><b class="mono text-teal">${rs(m.p)}</b><span class="small mute">${esc(m.c)}</span></div>
      <div class="menu-card-actions"><button type="button" class="btn btn-sm btn-outline-secondary" onclick="soldOut(${m.id})">${m.out?"On":"Out"}</button><button type="button" class="btn btn-sm btn-outline-primary" onclick="editItem(${m.id})">Edit</button><button type="button" class="btn btn-sm btn-outline-danger" onclick="delItem(${m.id})">Del</button></div>
    </div>`).join("")}</div>`}
  `;
}

// ===================== LIST VIEWS =====================
const F = {
  Inventory:["inv",["Item","Qty","Unit","Low at"]],
  Staff:["staff",["Name","Role","Phone"]],
  Customers:["cust",["Name","Phone","Address","Birthday"]],
  Suppliers:["sup",["Name","Phone","Supplies"]],
  Expenses:["exp",["Description","Amount (cash)","Category"]],
  Promotions:["promo",["Promo Name","Discount %","Min Bill"]],
  Bookings:["book",["Guest Name","Phone","Date & Time","Table"]]
};
function addRec(k, n){
  const v=[...Array(n)].map((_,i)=>$("#f"+i).value.trim());
  if(!v[0]) return toast("First field is required.","warn");
  load(); const r=ed?.k===k&&S[k].find(x=>x.id==ed.id);
  if(r) r.v=v; else S[k].push({id:Date.now(),v,...(k==="promo"?{active:true}:{})});
  ed=null; save(); toast("Saved.","ok");
}
function editRec(k, id){
  const r=S[k].find(x=>x.id==id); if(!r) return; ed={k,id}; draw();
  r.v.forEach((v,i)=>{ const el=$("#f"+i); if(el) el.value=v; }); $("#f0")?.focus();
}
function upd(k, id, fn){ load(); const r=S[k].find(x=>x.id==id); if(r) fn(r); save(); }
function del(k, id){
  if(k==="cust"&&S.cust.find(r=>r.id==id)?.due) return toast("Collect credit balance first.","bad");
  if(sure(k+id)){ S[k]=S[k].filter(r=>r.id!==id); save(); }
}
function settleModal(id){
  const c=S.cust.find(x=>x.id==id); if(!c||!c.due) return;
  openModal(`<h5 class="fw-bold mb-1">Collect Credit</h5><p class="small mute mb-3">${esc(c.v[0])} owes <b>${rs(c.due)}</b></p>
    <input id="pay_amt" type="number" class="form-control mb-3" min="1" max="${c.due}" value="${c.due}">
    <div class="d-flex justify-content-end gap-2"><button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-success" onclick="doSettle(${id})">Collect Cash</button></div>`);
}
function doSettle(id){
  const amt=Math.max(0,+$("#pay_amt").value||0); load();
  const c=S.cust.find(x=>x.id==id);
  if(c&&amt>0){ const p=Math.min(amt,c.due||0); S.got.push({at:Date.now(),amt:p,cust:id}); c.due=Math.max(0,(c.due||0)-p); toast(`Collected ${rs(p)}.`,"ok"); }
  closeModal(); save();
}
function listView(name){
  const [k, h] = F[name];
  let extra="", rows=S[k], kpis="";
  if(name==="Inventory"){
    const low=S.inv.filter(r=>+r.v[1]<=+r.v[3]).length;
    const out=S.inv.filter(r=>+r.v[1]<=0).length;
    kpis=`<div class="row g-3 mb-3">
      <div class="col-4"><div class="kpi-card"><span class="small mute">Total Items</span><div class="kpi-val">${S.inv.length}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">Low Stock</span><div class="kpi-val" style="color:${low?"var(--warn)":"var(--ok)"}">${low}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">Out of Stock</span><div class="kpi-val" style="color:${out?"var(--bad)":"var(--ok)"}">${out}</div></div></div>
    </div>`;
    rows=S.inv.filter(r=>(invFilt!=="Low"||+r.v[1]<=+r.v[3])&&(!invSearch||r.v[0].toLowerCase().includes(invSearch.toLowerCase())));
    extra=`<div class="d-flex flex-wrap gap-2 mb-3">
      <input class="form-control" style="max-width:240px" placeholder="Search stock…" value="${esc(invSearch)}" oninput="invSearch=this.value;draw()">
      <button class="btn btn-sm ${invFilt==="All"?"btn-primary":"btn-outline-secondary"}" onclick="invFilt='All';draw()">All (${S.inv.length})</button>
      <button class="btn btn-sm ${invFilt==="Low"?"btn-primary":"btn-outline-secondary"}" onclick="invFilt='Low';draw()">Low Stock (${low})</button>
      <button class="btn btn-sm btn-outline-secondary" onclick="exportCSV('inventory.csv',['Item','Qty','Unit','Low At'],S.inv.map(r=>r.v))">${ico("Download",14)} CSV</button>
    </div>`;
  }
  if(name==="Customers"){
    const due=S.cust.reduce((a,c)=>a+(+c.due||0),0), pts=S.cust.reduce((a,c)=>a+(c.pts||0),0);
    kpis=`<div class="row g-3 mb-3">
      <div class="col-4"><div class="kpi-card"><span class="small mute">Customers</span><div class="kpi-val">${S.cust.length}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">Credit Due</span><div class="kpi-val mono" style="color:${due?"var(--bad)":"var(--ok)"}">${rs(due)}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">Loyalty Points</span><div class="kpi-val text-teal">${pts}</div></div></div>
    </div>`;
    rows=S.cust.filter(r=>!custSearch||r.v.join(" ").toLowerCase().includes(custSearch.toLowerCase()));
    extra=`<div class="mb-3"><input class="form-control" style="max-width:280px" placeholder="Search customer…" value="${esc(custSearch)}" oninput="custSearch=this.value;draw()"></div>`;
  }
  if(name==="Staff"){
    const act=S.staff.filter(r=>r.in).length;
    kpis=`<div class="row g-3 mb-3">
      <div class="col-6"><div class="kpi-card"><span class="small mute">Total Staff</span><div class="kpi-val">${S.staff.length}</div></div></div>
      <div class="col-6"><div class="kpi-card"><span class="small mute">On Duty Now</span><div class="kpi-val text-success">${act}</div></div></div>
    </div>`;
  }
  if(name==="Expenses"){
    const td=S.exp.filter(e=>new Date(e.id).toDateString()===new Date().toDateString()).reduce((a,e)=>a+(+e.v[1]||0),0);
    const all=S.exp.reduce((a,e)=>a+(+e.v[1]||0),0);
    kpis=`<div class="row g-3 mb-3">
      <div class="col-4"><div class="kpi-card"><span class="small mute">Today</span><div class="kpi-val mono">${rs(td)}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">All Time</span><div class="kpi-val mono">${rs(all)}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">Entries</span><div class="kpi-val">${S.exp.length}</div></div></div>
    </div>`;
  }
  if(name==="Promotions"){
    const act=S.promo.filter(r=>r.active!==false).length;
    kpis=`<div class="row g-3 mb-3">
      <div class="col-6"><div class="kpi-card"><span class="small mute">Active Promos</span><div class="kpi-val text-success">${act}</div></div></div>
      <div class="col-6"><div class="kpi-card"><span class="small mute">Paused</span><div class="kpi-val mute">${S.promo.length-act}</div></div></div>
    </div>`;
  }
  if(name==="Suppliers"||name==="Bookings"){
    kpis=`<div class="row g-3 mb-3"><div class="col-6 col-md-4"><div class="kpi-card"><span class="small mute">Total ${name}</span><div class="kpi-val">${S[k].length}</div></div></div></div>`;
  }
  return `
    ${pageHead(name, `Manage your ${name.toLowerCase()} records`, name)}
    ${kpis}
    ${extra}
    <div class="card-box mb-3"><div class="row g-2 align-items-end">
      ${h.map((x,i)=>`<div class="col-12 col-sm-6 col-md"><label class="form-label small mute mb-1">${x}</label><input id="f${i}" class="form-control" ${k==="cust"&&i===3?`type="date"`:`type="text"`} placeholder="${x}" ${k==="inv"&&i===3?`value="${S.set.lowDef||5}"`:""}></div>`).join("")}
      <div class="col-12 col-md-auto d-flex gap-2"><button class="btn btn-primary" onclick="addRec('${k}',${h.length})">${ed?.k===k?"Save":"Add"}</button>${ed?.k===k?`<button class="btn btn-outline-secondary" onclick="ed=null;draw()">Cancel</button>`:""}</div>
    </div></div>
    <div class="card-box p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle">
      <thead><tr>${h.map(x=>`<th>${x}</th>`).join("")}${k==="cust"?"<th>Loyalty / Due</th>":""}${k==="staff"?"<th>Status / Sales</th>":""}<th></th></tr></thead>
      <tbody>${rows.map(r=>{
        const sSales=k==="staff"?S.orders.filter(o=>o.paid&&!o.voided&&o.by==r.id).reduce((a,o)=>a+(+o.total||0),0):0;
        return `<tr>
          ${h.map((_,i)=>`<td>${k==="inv"&&i===1?`<div class="d-inline-flex align-items-center gap-1">
            <button class="q-btn sec" onclick="upd('inv',${r.id},x=>x.v[1]=Math.max(0,(+x.v[1]||0)-1))">−</button>
            <input type="number" class="form-control form-control-sm text-center" style="width:66px" value="${esc(r.v[1])}" onchange="const x=this.value;upd('inv',${r.id},y=>y.v[1]=x)">
            <button class="q-btn" onclick="upd('inv',${r.id},x=>x.v[1]=(+x.v[1]||0)+1)">+</button>
            <button class="btn btn-sm btn-outline-secondary" onclick="quickRestock(${r.id},10)">+10</button>
            ${+r.v[1]<=+r.v[3]?'<span class="chip bad">Low</span>':""}
          </div>`:esc(r.v[i])}</td>`).join("")}
          ${k==="cust"?`<td class="small"><span class="chip">${r.pts||0} pts</span> ${r.due?`<span class="chip bad">Owes ${rs(r.due)}</span>`:""}</td>`:""}
          ${k==="staff"?`<td class="small">${r.in?`<span class="chip ok">In • ${ageMin(r.in)}m</span>`:'<span class="chip mute">Off</span>'} <span class="mono mute">${rs(sSales)}</span></td>`:""}
          <td class="text-end text-nowrap">
            ${k==="staff"?`<button class="btn btn-sm ${r.in?"btn-outline-warning":"btn-outline-success"}" onclick="upd('staff',${r.id},x=>x.in=x.in?0:Date.now())">${r.in?"Clock out":"Clock in"}</button>`:""}
            ${k==="promo"?`<button class="btn btn-sm ${r.active!==false?"btn-outline-success":"btn-outline-secondary"}" onclick="upd('promo',${r.id},x=>x.active=x.active===false)">${r.active!==false?"Active":"Paused"}</button>`:""}
            <button class="btn btn-sm btn-outline-primary" onclick="editRec('${k}',${r.id})">Edit</button>
            ${delBtn(k+r.id,`del('${k}',${r.id})`)}
          </td>
        </tr>`;
      }).join("") || `<tr><td colspan="${h.length+3}"><div class="empty-state">No records yet.</div></td></tr>`}</tbody>
    </table></div></div>
  `;
}

// ===================== INCOME & EXPENSES (POP-UP MODALS) =====================
const EXP_CATS = ["Gas","Stock/Ingredients","Electricity","Salary","Staff food from outside","Medicine","Ingredients","Vegetables & Meat","Utilities","Rent","Staff Salary","Supplies","Maintenance","Transport","Other Expense"];

function openFinModal(id=null){
  const rec = id ? S.exp.find(x=>x.id==id) : null;
  const catVal = rec?.v[2] || EXP_CATS[0];
  openModal(`
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5 class="fw-bold mb-0">${rec?"Edit":"Add"} expense</h5>
      <button class="btn btn-sm btn-outline-secondary" onclick="closeModal()">✕</button>
    </div>
    <div class="row g-2">
      <div class="col-12"><label class="form-label small mute mb-1">Description</label>
        <input id="fm_desc" class="form-control" placeholder="e.g. Market vegetables" value="${esc(rec?.v[0]||"")}"></div>
      <div class="col-6"><label class="form-label small mute mb-1">Amount (${esc(S.set.cur)})</label>
        <input id="fm_amt" type="number" min="0" step="any" class="form-control" placeholder="0" value="${esc(rec?.v[1]||"")}"></div>
      <div class="col-6"><label class="form-label small mute mb-1">Date</label>
        <input id="fm_date" type="date" class="form-control" value="${dashDateInput(rec?new Date(rec.id):new Date())}"></div>
      <div class="col-12"><label class="form-label small mute mb-1">Category</label>
        <select id="fm_cat" class="form-select">${[...new Set([catVal, ...EXP_CATS])].map(c=>`<option value="${esc(c)}" ${c===catVal?"selected":""}>${esc(c)}</option>`).join("")}</select></div>
      <div class="col-12"><label class="form-label small mute mb-1">Note (optional)</label>
        <input id="fm_note" class="form-control" placeholder="Payment reference or details" value="${esc(rec?.v[3]||"")}"></div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4">
      <button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveFinModal(${id||"null"})">${rec?"Save changes":"Add expense"}</button>
    </div>
  `);
  setTimeout(()=>$("#fm_desc")?.focus(), 30);
}
function saveFinModal(id){
  const desc = ($("#fm_desc")?.value||"").trim();
  const amt = +($("#fm_amt")?.value||0);
  const dateStr = $("#fm_date")?.value || dashDateInput(new Date());
  const v = [desc, String(amt), $("#fm_cat")?.value || "Other Expense", ($("#fm_note")?.value||"").trim()];
  if(!desc) return toast("Enter a description.","warn");
  if(amt<=0) return toast("Enter an amount greater than 0.","warn");
  load();
  const existing = id ? S.exp.find(x=>x.id==id) : null;
  // today's entries keep the real time, so they count in the open day's drawer
  const ts = dateStr===dashDateInput(new Date()) ? Date.now() : new Date(dateStr+"T12:00:00").getTime();
  if(existing){
    existing.v = v;
    if(dateStr !== dashDateInput(new Date(existing.id))) existing.id = ts;
  } else S.exp.unshift({id:ts, v});
  closeModal(); save();
  toast(`Expense ${existing?"updated":"added"}.`, "ok");
}
function delFinModal(id){
  const rec = S.exp.find(x=>x.id==id); if(!rec) return;
  openModal(`
    <h5 class="fw-bold mb-2">Delete expense?</h5>
    <p class="small mute mb-3">Permanently delete <b>${esc(rec.v[0])}</b> (${rs(+rec.v[1]||0)})?</p>
    <div class="d-flex justify-content-end gap-2">
      <button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="doDelFin(${id})">Delete</button>
    </div>
  `);
}
function doDelFin(id){
  load(); S.exp = S.exp.filter(x=>x.id!=id);
  closeModal(); save(); toast("Expense deleted.", "ok");
}
function exportFinanceCSV(){
  exportCSV("expenses.csv", ["Date","Description","Category","Amount","Note"],
    S.exp.map(r=>[dashDateInput(new Date(r.id)), r.v[0], r.v[2]||"", r.v[1], r.v[3]||""]));
}
function financeView(){
  const range = getRange(finPeriod);
  const inPeriod = S.exp.filter(r=>inRange(r.id,range));
  const total = inPeriod.reduce((a,r)=>a+(+r.v[1]||0),0);
  const byCat = {}; inPeriod.forEach(r=>{ const k=r.v[2]||"Other Expense"; byCat[k]=(byCat[k]||0)+(+r.v[1]||0); });
  const top = Object.entries(byCat).sort((a,b)=>b[1]-a[1])[0];
  const rows = inPeriod.filter(r=>`${r.v[0]} ${r.v[2]||""} ${r.v[3]||""}`.toLowerCase().includes(finSearch.toLowerCase())).sort((a,b)=>b.id-a.id);
  const kpi = (label,val,sub) => `<div class="col-12 col-md-4"><div class="kpi-card"><span class="small mute">${label}</span><div class="kpi-val mono">${val}</div><div class="small mute">${sub}</div></div></div>`;
  return `
    ${pageHead("Expenses", "Track what the restaurant spends", "Finance", `
      <button class="btn btn-sm btn-outline-secondary" onclick="exportFinanceCSV()">${ico("Download",14)} CSV</button>
      <button class="btn btn-primary btn-sm" onclick="openFinModal()">${ico("Plus",15)} Add Expense</button>
    `)}
    <div class="d-flex flex-wrap gap-2 mb-3">
      ${[["today","Today"],["yesterday","Yesterday"],["week","This Week"],["month","This Month"],["all","All Time"]].map(([k,l])=>`<button class="btn btn-sm ${finPeriod===k?"btn-primary":"btn-outline-secondary"}" onclick="finPeriod='${k}';draw()">${l}</button>`).join("")}
    </div>
    <div class="row g-3 mb-3">
      ${kpi("Total expenses", rs(total), "In this period")}
      ${kpi("Entries", inPeriod.length, "Recorded")}
      ${kpi("Top category", top?esc(top[0]):"—", top?rs(top[1]):"No expenses yet")}
    </div>
    <div class="card-box mb-3 p-2"><input class="form-control" placeholder="Search description, category, note…" value="${esc(finSearch)}" oninput="finSearch=this.value;draw()"></div>
    <div class="card-box p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle">
      <thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="text-end">Amount</th><th></th></tr></thead>
      <tbody>${rows.map(r=>`<tr>
        <td class="small mute text-nowrap">${new Date(r.id).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}</td>
        <td><div class="fw-semibold">${esc(r.v[0])}</div>${r.v[3]?`<div class="small mute">${esc(r.v[3])}</div>`:""}</td>
        <td><span class="chip mute">${esc(r.v[2]||"Other Expense")}</span></td>
        <td class="mono fw-bold text-end text-nowrap">${rs(+r.v[1]||0)}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-primary" onclick="openFinModal(${r.id})">Edit</button>
          <button class="btn btn-sm btn-outline-danger" onclick="delFinModal(${r.id})">Delete</button>
        </td>
      </tr>`).join("") || `<tr><td colspan="5">${emptyBox("Finance","No expenses found","Use Add Expense to record one.")}</td></tr>`}</tbody>
    </table></div></div>
  `;
}

// ===================== PROMOTIONS (BOGO & MORE, POP-UP MODALS) =====================
const PROMO_TYPES = [
  ["bogo","Buy 1 Get 1 Free (BOGO)"],
  ["bxgy","Buy X Get Y Free"],
  ["pct","Percentage Discount (%)"],
  ["flat","Flat Amount Off"],
  ["combo","Combo / Bundle (Min Qty)"],
  ["happy","Happy Hour (% Time Window)"]
];
function syncPromoFields(){
  const tp = $("#pm_type")?.value || "bogo";
  const sc = $("#pm_scope")?.value || "all";
  const show = (id, on) => { const el=$(id); if(el) el.style.display = on ? "" : "none"; };
  show("#pm_val_wrap", tp==="pct"||tp==="flat"||tp==="combo"||tp==="happy");
  show("#pm_bxgy_wrap", tp==="bxgy");
  show("#pm_qty_wrap", tp==="combo");
  show("#pm_time_wrap", tp==="happy");
  show("#pm_target_cat_wrap", sc==="cat");
  show("#pm_target_item_wrap", sc==="item");
  const vl = $("#pm_val_lbl");
  if(vl) vl.textContent = (tp==="pct"||tp==="happy") ? "Discount %" : `Discount Amount (${S.set.cur})`;
}
function openPromoModal(id=null){
  const rec = id ? S.promo.find(x=>x.id==id) : null;
  const p = rec ? normPromo(rec) : {name:"",type:"bogo",val:10,min:0,buy:2,get:1,minQty:3,scope:"all",target:"",start:"15:00",end:"18:00",active:true};
  const cats = getMenuCats().map(c=>c.n);
  openModal(`
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div class="d-flex align-items-center gap-2">
        <span class="kpi-ico">${ico("Promotions",19)}</span>
        <h5 class="fw-bold mb-0">${rec?"Edit":"Add"} Promotion</h5>
      </div>
      <button class="btn btn-sm btn-outline-secondary" onclick="closeModal()">✕</button>
    </div>
    <div class="row g-2">
      <div class="col-12">
        <label class="form-label small mute mb-1">Promotion Name</label>
        <input id="pm_name" class="form-control" placeholder="e.g. Weekend BOGO Drinks" value="${esc(p.name)}">
      </div>
      <div class="col-12">
        <label class="form-label small mute mb-1">Promotion Type</label>
        <select id="pm_type" class="form-select" onchange="syncPromoFields()">
          ${PROMO_TYPES.map(([k,l])=>`<option value="${k}" ${p.type===k?"selected":""}>${l}</option>`).join("")}
        </select>
      </div>
      <div class="col-6" id="pm_val_wrap">
        <label class="form-label small mute mb-1" id="pm_val_lbl">Discount %</label>
        <input id="pm_val" type="number" min="0" step="any" class="form-control" value="${esc(p.val)}">
      </div>
      <div class="col-6">
        <label class="form-label small mute mb-1">Min Bill (${esc(S.set.cur)})</label>
        <input id="pm_min" type="number" min="0" class="form-control" value="${esc(p.min)}">
      </div>
      <div class="col-12" id="pm_bxgy_wrap">
        <div class="row g-2">
          <div class="col-6"><label class="form-label small mute mb-1">Buy Qty</label><input id="pm_buy" type="number" min="1" class="form-control" value="${esc(p.buy)}"></div>
          <div class="col-6"><label class="form-label small mute mb-1">Get Free Qty</label><input id="pm_get" type="number" min="1" class="form-control" value="${esc(p.get)}"></div>
        </div>
      </div>
      <div class="col-6" id="pm_qty_wrap">
        <label class="form-label small mute mb-1">Min Total Qty</label>
        <input id="pm_qty" type="number" min="2" class="form-control" value="${esc(p.minQty)}">
      </div>
      <div class="col-12" id="pm_time_wrap">
        <div class="row g-2">
          <div class="col-6"><label class="form-label small mute mb-1">Start Time</label><input id="pm_start" type="time" class="form-control" value="${esc(p.start)}"></div>
          <div class="col-6"><label class="form-label small mute mb-1">End Time</label><input id="pm_end" type="time" class="form-control" value="${esc(p.end)}"></div>
        </div>
      </div>
      <div class="col-12">
        <label class="form-label small mute mb-1">Applies To</label>
        <select id="pm_scope" class="form-select" onchange="syncPromoFields()">
          <option value="all" ${p.scope==="all"?"selected":""}>All Menu Items</option>
          <option value="cat" ${p.scope==="cat"?"selected":""}>Specific Category</option>
          <option value="item" ${p.scope==="item"?"selected":""}>Specific Menu Item</option>
        </select>
      </div>
      <div class="col-12" id="pm_target_cat_wrap">
        <label class="form-label small mute mb-1">Category</label>
        <select id="pm_cat" class="form-select">${cats.map(c=>`<option value="${esc(c)}" ${p.target===c?"selected":""}>${esc(c)}</option>`).join("")}</select>
      </div>
      <div class="col-12" id="pm_target_item_wrap">
        <label class="form-label small mute mb-1">Menu Item</label>
        <select id="pm_item" class="form-select">${S.menu.map(m=>`<option value="${esc(m.n)}" ${p.target===m.n?"selected":""}>${esc(m.n)} (${rs(m.p)})</option>`).join("")}</select>
      </div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4">
      <button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="savePromoModal(${id||"null"})">${rec?"Save Changes":"Add Promotion"}</button>
    </div>
  `);
  syncPromoFields();
  setTimeout(()=>$("#pm_name")?.focus(), 30);
}
function savePromoModal(id){
  const name = ($("#pm_name")?.value||"").trim();
  if(!name) return toast("Enter a promotion name.","warn");
  const type = $("#pm_type").value;
  const val = Math.max(0, +$("#pm_val").value||0);
  const min = Math.max(0, +$("#pm_min").value||0);
  const buy = Math.max(1, +$("#pm_buy").value||1);
  const get = Math.max(1, +$("#pm_get").value||1);
  const minQty = Math.max(2, +$("#pm_qty").value||2);
  const scope = $("#pm_scope").value;
  const target = scope==="cat" ? $("#pm_cat").value : scope==="item" ? $("#pm_item").value : "";
  const start = $("#pm_start")?.value || "15:00";
  const end = $("#pm_end")?.value || "18:00";
  load();
  const obj = {id: id || Date.now(), v:[name, String(val), String(min)], type, val, min, buy, get, minQty, scope, target, start, end, active:true};
  const ex = id ? S.promo.find(x=>x.id==id) : null;
  if(ex){ obj.active = ex.active !== false; Object.assign(ex, obj); }
  else S.promo.unshift(obj);
  closeModal(); save(); toast(`Promotion ${ex?"updated":"added"}!`,"ok");
}
function delPromoModal(id){
  const rec = S.promo.find(x=>x.id==id); if(!rec) return;
  openModal(`
    <h5 class="fw-bold mb-2">Delete Promotion?</h5>
    <p class="small mute mb-3">Remove <b>${esc(normPromo(rec).name)}</b> permanently?</p>
    <div class="d-flex justify-content-end gap-2">
      <button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="load();S.promo=S.promo.filter(x=>x.id!=${id});closeModal();save();toast('Promotion deleted.','ok')">Confirm Delete</button>
    </div>
  `);
}
function promotionsView(){
  const act = S.promo.filter(r=>r.active!==false).length;
  const bogoCnt = S.promo.filter(r=>["bogo","bxgy"].includes(normPromo(r).type)).length;
  const typeTag = t => ({bogo:"BOGO",bxgy:"BXGY",pct:"% OFF",flat:"Flat",combo:"Combo",happy:"Happy Hr"}[t]||"Promo");
  return `
    ${pageHead("Promotions & Offers", "Buy 1 Get 1, Buy X Get Y, Happy Hour, Combos & Discounts", "Promotions", `
      <button class="btn btn-primary btn-sm" onclick="openPromoModal()">${ico("Plus",15)} Add Promotion</button>
    `)}
    <div class="row g-3 mb-3">
      <div class="col-4"><div class="kpi-card"><span class="small mute">Active Offers</span><div class="kpi-val text-success">${act}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">BOGO / BXGY</span><div class="kpi-val text-teal">${bogoCnt}</div></div></div>
      <div class="col-4"><div class="kpi-card"><span class="small mute">Paused</span><div class="kpi-val mute">${S.promo.length-act}</div></div></div>
    </div>
    ${S.promo.length?`<div class="row g-3">${S.promo.map(r=>{
      const p = normPromo(r);
      return `<div class="col-12 col-md-6 col-xl-4"><div class="card-box h-100 d-flex flex-column gap-2">
        <div class="d-flex justify-content-between align-items-start gap-2">
          <div>
            <span class="chip ${p.type==="bogo"||p.type==="bxgy"?"ok":""} mb-1">${typeTag(p.type)}</span>
            <h5 class="fw-bold mb-0">${esc(p.name)}</h5>
          </div>
          <span class="chip ${p.active?"ok":"mute"}">${p.active?"Active":"Paused"}</span>
        </div>
        <div class="fw-semibold text-teal">${esc(promoLabel(r))}</div>
        <div class="small mute">${p.min?`Minimum bill: ${rs(p.min)}`:"No minimum bill"}</div>
        <div class="d-flex gap-2 mt-auto pt-2 border-top">
          <button class="btn btn-sm ${p.active?"btn-outline-warning":"btn-outline-success"} flex-fill" onclick="upd('promo',${r.id},x=>x.active=x.active===false)">${p.active?"Pause":"Activate"}</button>
          <button class="btn btn-sm btn-outline-primary" onclick="openPromoModal(${r.id})">Edit</button>
          <button class="btn btn-sm btn-outline-danger" onclick="delPromoModal(${r.id})">Delete</button>
        </div>
      </div></div>`;
    }).join("")}</div>`:`<div class="card-box">${emptyBox("Promotions","No promotions yet","Click Add Promotion to create a Buy 1 Get 1, Combo, or Happy Hour deal.")}</div>`}
  `;
}

function dayStats(){
  const since = S.shift?.startAt || new Date().setHours(0,0,0,0);
  const openFloat = +(S.shift?.openingCash || 0);
  const paid = S.orders.filter(o=>o.paid&&!o.voided&&(o.paidAt||o.at)>=since);
  const cashSales = paid.reduce((a,o)=>a+(o.parts?.Cash||0), 0);
  const cardSales = paid.reduce((a,o)=>a+(o.parts?.Card||0), 0);
  const creditSales = paid.reduce((a,o)=>a+(o.parts?.Credit||0), 0);
  const totalSales = paid.reduce((a,o)=>a+(+o.total||0), 0);
  const cashColl = S.got.filter(g=>g.at>=since).reduce((a,g)=>a+(+g.amt||0), 0);
  const cashExp = S.exp.filter(e=>e.id>=since).reduce((a,e)=>a+(+e.v[1]||0), 0);
  const expCash = openFloat + cashSales + cashColl - cashExp;
  return {since, openFloat, paid, cashSales, cardSales, creditSales, totalSales, cashColl, cashExp, expCash};
}

function openDayStartModal(){
  if(S.shift) return toast("Day is already started. End the current day first.","warn");
  const lastClose = S.closes[0];
  const defFloat = lastClose ? (lastClose.cnt ?? 0) : 0;
  openModal(`
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div class="d-flex align-items-center gap-2">
        <span class="kpi-ico ok">${ico("Sun",20)}</span>
        <div>
          <h5 class="fw-bold mb-0">Day Start</h5>
          <div class="small mute">${new Date().toLocaleString()}</div>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="closeModal()">✕</button>
    </div>
    <div class="row g-2">
      <div class="col-12">
        <label class="form-label small mute mb-1">Opening Cash Float (${esc(S.set.cur)})</label>
        <input id="ds_cash" type="number" min="0" step="any" class="form-control" value="${esc(defFloat)}" placeholder="0">
        <div class="small mute mt-1">Starting cash in the register drawer</div>
      </div>
      <div class="col-12">
        <label class="form-label small mute mb-1">Started By</label>
        <select id="ds_staff" class="form-select">
          <option value="">Select staff / manager…</option>
          ${S.staff.map(r=>`<option value="${r.id}">${esc(r.v[0])} (${esc(r.v[1])})</option>`).join("")}
        </select>
      </div>
      <div class="col-12">
        <label class="form-label small mute mb-1">Opening Note (optional)</label>
        <input id="ds_note" class="form-control" placeholder="e.g. Morning shift">
      </div>
    </div>
    <div class="d-flex justify-content-end gap-2 mt-4">
      <button type="button" class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-success" onclick="doDayStart()">Start Day</button>
    </div>
  `);
  setTimeout(()=>$("#ds_cash")?.focus(), 30);
}
function doDayStart(){
  const openingCash = Math.max(0, +($("#ds_cash")?.value||0));
  const startedBy = $("#ds_staff")?.value || "";
  const note = ($("#ds_note")?.value||"").trim();
  load();
  if(S.shift) return closeModal();
  const startAt = Date.now();
  S.orders.forEach(o=>{
    if(!o.paid && !o.voided && !o.kdsArchivedAt && (+o.at||0) < startAt){
      o.kdsArchivedAt = startAt;
      o.kdsArchiveReason = "previous_day_closed";
      o.dayClosedAt = startAt;
    }
  });
  S.shift = {id:startAt, startAt, openingCash, startedBy, note};
  closeModal(); save();
  toast(`Day started with opening cash ${rs(openingCash)}.`, "ok");
}

function openDayEndModal(){
  const d = dayStats();
  const openOrders = S.orders.filter(o=>!o.paid&&!o.voided&&!o.kdsArchivedAt).length;
  openModal(`
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div class="d-flex align-items-center gap-2">
        <span class="kpi-ico warn">${ico("Moon",20)}</span>
        <div>
          <h5 class="fw-bold mb-0">Manual Day End</h5>
          <div class="small mute">${S.shift?`Started ${new Date(S.shift.startAt).toLocaleString()}`:"Today's closing"}</div>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="closeModal()">✕</button>
    </div>
    ${openOrders?`<div class="alert alert-warning py-2 px-3 small mb-3"><b>Notice:</b> There ${openOrders===1?"is":"are"} ${openOrders} unpaid/open order(s).</div>`:""}
    <div class="cart-total-box mb-3">
      <div class="d-flex justify-content-between small"><span class="mute">Opening Cash Float</span><span class="mono">${rs(d.openFloat)}</span></div>
      <div class="d-flex justify-content-between small"><span class="mute">+ Cash Sales (${d.paid.length} orders)</span><span class="mono">${rs(d.cashSales)}</span></div>
      <div class="d-flex justify-content-between small"><span class="mute">+ Credit Collected</span><span class="mono">${rs(d.cashColl)}</span></div>
      <div class="d-flex justify-content-between small"><span class="mute">− Cash Expenses</span><span class="mono text-danger">-${rs(d.cashExp)}</span></div>
      <hr class="my-2">
      <div class="d-flex justify-content-between align-items-center"><b class="small">Expected Cash in Drawer</b><b class="text-teal mono fs-6">${rs(d.expCash)}</b></div>
      <div class="d-flex justify-content-between small mt-1"><span class="mute">Card: ${rs(d.cardSales)} • Credit: ${rs(d.creditSales)}</span><b class="mono">Total: ${rs(d.totalSales)}</b></div>
    </div>
    <div class="row g-2">
      <div class="col-12">
        <label class="form-label small mute mb-1">Actual Counted Cash (${esc(S.set.cur)})</label>
        <input id="de_cnt" type="number" min="0" step="any" class="form-control fw-bold" placeholder="Enter counted drawer cash" oninput="const v=this.value===''?null:+this.value;const el=$('#de_diff');if(v===null){el.textContent='—';el.style.color='';}else{const df=v-${d.expCash};el.textContent=(df>=0?'+':'')+rs(df);el.style.color=df<0?'var(--bad)':'var(--ok)';}">
        <div class="d-flex justify-content-between small mt-1">
          <span class="mute">Drawer Difference:</span>
          <b id="de_diff" class="mono">—</b>
        </div>
      </div>
      <div class="col-12">
        <label class="form-label small mute mb-1">Closed By</label>
        <select id="de_staff" class="form-select">
          <option value="">Select staff / manager…</option>
          ${S.staff.map(r=>`<option value="${r.id}" ${S.shift?.startedBy==r.id?"selected":""}>${esc(r.v[0])} (${esc(r.v[1])})</option>`).join("")}
        </select>
      </div>
      <div class="col-12">
        <label class="form-label small mute mb-1">Closing Note (optional)</label>
        <input id="de_note" class="form-control" placeholder="e.g. Short/over reason or handover note">
      </div>
    </div>
    <div class="d-flex flex-wrap justify-content-end gap-2 mt-4">
      <button type="button" class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="doDayEnd(false)">End Day</button>
      <button type="button" class="btn btn-success" onclick="doDayEnd(true)">${ico("Print",15)} End Day & Z-Report</button>
    </div>
  `);
  setTimeout(()=>$("#de_cnt")?.focus(), 30);
}
function doDayEnd(printAfter=false){
  const raw = $("#de_cnt")?.value;
  if(raw==="" || raw===undefined) return toast("Enter the actual counted cash amount.","warn");
  const countedCash = Math.max(0, +raw);
  const closedBy = $("#de_staff")?.value || "";
  const note = ($("#de_note")?.value||"").trim();
  const d = dayStats();
  load();
  const rec = {
    id: Date.now(),
    at: Date.now(),
    startAt: S.shift?.startAt || d.since,
    endAt: Date.now(),
    openingCash: d.openFloat,
    cashSales: d.cashSales,
    cardSales: d.cardSales,
    creditSales: d.creditSales,
    totalSales: d.totalSales,
    ordersCount: d.paid.length,
    creditColl: d.cashColl,
    cashExp: d.cashExp,
    exp: d.expCash,
    cnt: countedCash,
    diff: countedCash - d.expCash,
    startedBy: S.shift?.startedBy || "",
    closedBy,
    note
  };
  S.closes.unshift(rec);
  const closedAt = rec.endAt;
  S.orders.forEach(o=>{
    if(!o.paid && !o.voided && !o.kdsArchivedAt){
      o.kdsArchivedAt = closedAt;
      o.kdsArchiveReason = "day_closed";
      o.dayClosedAt = closedAt;
    }
  });
  S.tables.forEach(t=>{ t.res = false; });
  S.shift = null;
  closeModal(); save();
  toast("Day ended & saved! All tables are now available.", "ok");
  if(printAfter) printZReport(rec);
}

// ===================== REPORTS & Z-REPORT =====================
function printSalesReport(periodLabel, paid, totalSales, totalExp, net, byMethod, byType, byCat){
  const row=(a,b)=>`<div class="slip-row"><span>${a}</span><span>${b}</span></div>`;
  $("#bill").innerHTML=`<div class="slip" style="width:${+S.set.w||80}mm">
    <h3>${esc(S.set.name)}</h3><center><b>SALES SUMMARY</b><br>${esc(periodLabel)}<br>${new Date().toLocaleString()}</center><hr>
    ${row("Orders Paid",paid.length)}
    ${row("POS Sales",rs(totalSales))}
    ${row("Expenses",rs(totalExp))}
    ${row("<b>Net Profit</b>","<b>"+rs(net)+"</b>")}<hr>
    ${Object.entries(byMethod).map(([k,v])=>row(k,rs(v))).join("")}<hr>
    ${Object.entries(byType).map(([k,v])=>row(k,rs(v))).join("")}<hr>
    ${Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([k,v])=>row(esc(k),rs(v))).join("")}
    <hr><center>End of Summary</center></div>
    <div class="noprint d-flex gap-2 mt-2"><button class="btn btn-primary" onclick="print()">${ico("Print",16)} Print</button><button class="btn btn-outline-secondary" onclick="$('#bill').innerHTML=''">Close</button></div>`;
}
function prevRange(range){
  const span = Math.max(86400000, range.end.getTime() - range.start.getTime() + 1);
  return {start: new Date(range.start.getTime() - span), end: new Date(range.start.getTime() - 1)};
}
function pctDiffTxt(cur, prev){
  if(repPeriod==="all") return "All time";
  if(prev===0) return cur>0 ? "+100% vs previous period" : "0% vs previous period";
  const p = Math.round((cur - prev)/Math.abs(prev)*100);
  return `${p>0?"+":""}${p}% vs previous period`;
}
function reportsView(){
  const range=getRange(repPeriod);
  const prevR=prevRange(range);
  const paid=S.orders.filter(o=>o.paid&&!o.voided&&inRange(o.paidAt||o.at,range));
  const prevPaid=S.orders.filter(o=>o.paid&&!o.voided&&inRange(o.paidAt||o.at,prevR));
  const voidList=S.orders.filter(o=>o.voided&&inRange(o.voidAt||o.at,range));
  const expList=(S.exp||[]).filter(e=>inRange(e.id,range));
  const totalExp=expList.reduce((a,e)=>a+(+e.v[1]||0),0);
  const prevExp=(S.exp||[]).filter(e=>inRange(e.id,prevR)).reduce((a,e)=>a+(+e.v[1]||0),0);

  const totalSales=paid.reduce((a,o)=>a+(+o.total||0),0);
  const prevSales=prevPaid.reduce((a,o)=>a+(+o.total||0),0);
  const netProfit=totalSales-totalExp;
  const prevNet=prevSales-prevExp;

  const totalTax=paid.reduce((a,o)=>a+(o.sum?.tax||0),0);
  const totalSC=paid.reduce((a,o)=>a+(o.sum?.sc||0),0);
  const totalDisc=paid.reduce((a,o)=>a+(o.sum?.d||0),0);
  const voidVal=voidList.reduce((a,o)=>a+(+o.total||0),0);

  const byMethod={Cash:{c:0,v:0},Card:{c:0,v:0},Online:{c:0,v:0},Credit:{c:0,v:0}};
  const byType={"Dine in":{c:0,v:0},Takeaway:{c:0,v:0},Delivery:{c:0,v:0}};
  const byStation={Kitchen:0, Bar:0};
  const byCat={}, top={}, byStaff={};
  const hours=Array.from({length:13},(_,i)=>({h:i+10,v:0}));

  paid.forEach(o=>{
    const parts=o.parts||{[o.method||"Cash"]:o.total};
    Object.entries(parts).forEach(([k,v])=>{
      if(!byMethod[k]) byMethod[k]={c:0,v:0};
      if(+v>0){ byMethod[k].c++; byMethod[k].v+=(+v||0); }
    });
    if(!byType[o.type]) byType[o.type]={c:0,v:0};
    byType[o.type].c++; byType[o.type].v+=(+o.total||0);

    const hr=new Date(o.paidAt||o.at).getHours();
    if(hr>=10&&hr<=22) hours[hr-10].v+=(+o.total||0);

    (o.lines||[]).forEach(l=>{
      const lineRev=(+l.p||0)*(+l.qty||0);
      if(station(l)==="BOT") byStation.Bar+=lineRev;
      else byStation.Kitchen+=lineRev;
      const c=l.c||"Other"; byCat[c]=(byCat[c]||0)+lineRev;
      top[l.n]=top[l.n]||{q:0,r:0}; top[l.n].q+=l.qty; top[l.n].r+=lineRev;
    });
    const sn=o.by?who("staff",o.by):"Unassigned";
    byStaff[sn]=byStaff[sn]||{c:0,r:0}; byStaff[sn].c++; byStaff[sn].r+=o.total;
  });

  // Expense categories
  const expByCat={};
  expList.forEach(e=>{ const k=String(e.v?.[2]||"General").trim()||"General"; expByCat[k]=(expByCat[k]||0)+(+e.v?.[1]||0); });
  const expCats=Object.entries(expByCat).sort((a,b)=>b[1]-a[1]), maxExpC=Math.max(1,...expCats.map(x=>x[1]));

  // Hourly & 7-day charts
  const maxH=Math.max(1,...hours.map(x=>x.v));
  const days=[...Array(7)].map((_,i)=>{
    const dt=new Date(range.now); dt.setDate(dt.getDate()-6+i); dt.setHours(0,0,0,0);
    const e=new Date(dt); e.setHours(23,59,59,999); const dr={start:dt,end:e};
    return {d:dt, sales:S.orders.filter(o=>o.paid&&!o.voided&&inRange(o.paidAt||o.at,dr)).reduce((a,o)=>a+(+o.total||0),0), exp:S.exp.filter(x=>inRange(x.id||x.at,dr)).reduce((a,x)=>a+(+x.v?.[1]||0),0)};
  });
  const maxD=Math.max(1,...days.flatMap(x=>[x.sales,x.exp]));

  // Food sold grouped by category (including 0-sold menu items)
  const itemStats=new Map();
  S.menu.forEach(m=>itemStats.set(String(m.id),{name:m.n,cat:m.c||"Other",qty:0,rev:0}));
  paid.forEach(o=>(o.lines||[]).forEach(l=>{
    const key=String(l.id??l.n), mi=S.menu.find(m=>String(m.id)===key||m.n===l.n);
    if(!itemStats.has(key)) itemStats.set(key,{name:l.n,cat:l.c||mi?.c||"Other",qty:0,rev:0});
    const it=itemStats.get(key); it.qty+=(+l.qty||0); it.rev+=(+l.p||0)*(+l.qty||0);
  }));
  const foodGroups=new Map();
  [...itemStats.values()].forEach(it=>{ if(!foodGroups.has(it.cat)) foodGroups.set(it.cat,[]); foodGroups.get(it.cat).push(it); });

  const pLabel={today:"Today",yesterday:"Yesterday",week:"This Week",month:"This Month",all:"All Time",custom:`${dashStart} – ${dashEnd}`}[repPeriod]||repPeriod;
  const dateTitle=repPeriod==="today"||repPeriod==="yesterday"?dashDateLabel(range.start):pLabel;
  const d = dayStats();
  const expCash = d.expCash;
  const flatMethod = Object.fromEntries(Object.entries(byMethod).map(([k,v])=>[k,v.v]));
  const flatType = Object.fromEntries(Object.entries(byType).map(([k,v])=>[k,v.v]));

  return `
    ${pageHead("Reports & Day Close", `Financial summary, stations, food sold & Z-Report • ${pLabel}`, "Reports", `
      ${S.shift?`<button type="button" class="btn btn-sm btn-danger" onclick="openDayEndModal()">${ico("Moon",15)} Day End</button>`:`<button type="button" class="btn btn-sm btn-success" onclick="openDayStartModal()">${ico("Sun",15)} Day Start</button>`}
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="printSalesReport('${esc(pLabel)}',S.orders.filter(o=>o.paid&&!o.voided&&inRange(o.paidAt||o.at,getRange(repPeriod))),${totalSales},${totalExp},${netProfit},${JSON.stringify(flatMethod).replace(/"/g,'&quot;')},${JSON.stringify(flatType).replace(/"/g,'&quot;')},${JSON.stringify(byCat).replace(/"/g,'&quot;')})">${ico("Print",15)} Summary</button>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="printZReport()">${ico("Print",15)} Z-Report</button>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="exportOrdersCSV()">${ico("Download",15)} CSV</button>
    `)}
    <div class="d-flex flex-wrap gap-2 mb-3">${[["today","Today"],["yesterday","Yesterday"],["week","This Week"],["month","This Month"],["all","All Time"],["custom","Custom"]].map(([k,l])=>`<button type="button" class="btn btn-sm ${repPeriod===k?"btn-primary":"btn-outline-secondary"}" onclick="repPeriod='${k}';draw()">${l}</button>`).join("")}</div>
    ${repPeriod==="custom"?`<div class="card-box d-flex flex-wrap align-items-end gap-2 mb-3 py-2">
      <div><label class="form-label small mb-1 mute">From</label><input type="date" class="form-control form-control-sm" value="${esc(dashStart)}" onchange="dashStart=this.value;draw()"></div>
      <div><label class="form-label small mb-1 mute">To</label><input type="date" class="form-control form-control-sm" value="${esc(dashEnd)}" onchange="dashEnd=this.value;draw()"></div>
      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="dashStart=dashDateInput(new Date());dashEnd=dashStart;draw()">Today</button>
    </div>`:""}

    <div class="row g-3 mb-3">
      <div class="col-6 col-md-4 col-xl-3"><div class="kpi-card">
        <span class="small mute">Sales</span>
        <div class="kpi-val mono">${rs(totalSales)}</div>
        <div class="small mute">${pctDiffTxt(totalSales, prevSales)}</div>
      </div></div>
      <div class="col-6 col-md-4 col-xl-3"><div class="kpi-card">
        <span class="small mute">Orders</span>
        <div class="kpi-val mono">${paid.length}</div>
        <div class="small mute">${pctDiffTxt(paid.length, prevPaid.length)}</div>
      </div></div>
      <div class="col-6 col-md-4 col-xl-3"><div class="kpi-card">
        <span class="small mute">Service charges</span>
        <div class="kpi-val mono">${rs(totalSC)}</div>
        <div class="small mute">Collected on orders</div>
      </div></div>
      <div class="col-6 col-md-4 col-xl-3"><div class="kpi-card">
        <span class="small mute">Tax collected</span>
        <div class="kpi-val mono">${rs(totalTax)}</div>
        <div class="small mute">Included / added tax</div>
      </div></div>
      <div class="col-6 col-md-4 col-xl-3"><div class="kpi-card">
        <span class="small mute">Discounts</span>
        <div class="kpi-val mono">${rs(totalDisc)}</div>
        <div class="small mute">Promos & manual disc</div>
      </div></div>
      <div class="col-6 col-md-4 col-xl-3"><div class="kpi-card">
        <span class="small mute">Refunds</span>
        <div class="kpi-val mono" style="color:${voidVal?"var(--bad)":""}">${rs(voidVal)}</div>
        <div class="small mute">${voidList.length} voided order${voidList.length===1?"":"s"}</div>
      </div></div>
      <div class="col-6 col-md-4 col-xl-3"><div class="kpi-card">
        <span class="small mute">Expenses</span>
        <div class="kpi-val mono">${rs(totalExp)}</div>
        <div class="small mute">${pctDiffTxt(totalExp, prevExp)}</div>
      </div></div>
      <div class="col-6 col-md-4 col-xl-3"><div class="kpi-card">
        <span class="small mute">Net profit</span>
        <div class="kpi-val mono" style="color:${netProfit<0?"var(--bad)":"var(--ok)"}">${rs(netProfit)}</div>
        <div class="small mute">${pctDiffTxt(netProfit, prevNet)}</div>
      </div></div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-12 col-md-4"><div class="card-box h-100">
        <h6 class="fw-bold mb-3">Payment methods</h6>
        ${Object.entries(byMethod).map(([k,v])=>`<div class="d-flex justify-content-between align-items-center py-2 border-bottom">
          <span><b>${k==="Credit"?"Credits":k}</b> <span class="chip mute ms-1">${v.c}</span></span>
          <b class="mono">${rs(v.v)}</b>
        </div>`).join("")}
      </div></div>
      <div class="col-12 col-md-4"><div class="card-box h-100">
        <h6 class="fw-bold mb-3">Stations</h6>
        <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
          <b>Kitchen (KOT)</b><b class="mono">${rs(byStation.Kitchen)}</b>
        </div>
        <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
          <b>Bar / Tea (BOT)</b><b class="mono">${rs(byStation.Bar)}</b>
        </div>
        <div class="d-flex justify-content-between align-items-center py-2 small mute">
          <span>Item subtotal total</span><span class="mono">${rs(byStation.Kitchen+byStation.Bar)}</span>
        </div>
      </div></div>
      <div class="col-12 col-md-4"><div class="card-box h-100">
        <h6 class="fw-bold mb-3">Service</h6>
        ${Object.entries(byType).map(([k,v])=>`<div class="d-flex justify-content-between align-items-center py-2 border-bottom">
          <span><b>${k==="Dine in"?"Dine-in":k}</b> <span class="chip mute ms-1">${v.c}</span></span>
          <b class="mono">${rs(v.v)}</b>
        </div>`).join("")}
      </div></div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-12 col-lg-5"><div class="card-box h-100">
        <h6 class="fw-bold mb-0">Expenses by category</h6>
        <div class="small mute mb-3">${rs(totalExp)} total</div>
        ${expCats.length?`<div class="d-flex flex-column gap-2">${expCats.map(([n,a])=>`<div class="prog-line"><span class="text-truncate">${esc(n)}</span><div class="prog-track"><span style="width:${Math.max(4,a/maxExpC*100)}%"></span></div><b class="mono">${rs(a)}</b></div>`).join("")}</div>`:`<div class="empty-state small">No expenses in this period.</div>`}
      </div></div>
      <div class="col-12 col-lg-7"><div class="card-box h-100">
        <h6 class="fw-bold mb-0">Hourly sales</h6>
        <div class="small mute mb-2">10 AM – 10 PM (${esc(pLabel)})</div>
        <div class="chart-scroll"><div class="hour-chart">${hours.map(x=>{
          const lbl = x.h<12?x.h+" AM":x.h===12?"12 PM":(x.h-12)+" PM";
          return `<div class="hour-col" title="${lbl}: ${rs(x.v)}"><div class="hour-bar-wrap"><div class="hour-bar" style="height:${x.v?Math.max(4,x.v/maxH*100):0}%"></div></div><div class="small mute" style="font-size:9.5px">${lbl.replace(" ","")}</div></div>`;
        }).join("")}</div></div>
      </div></div>
    </div>

    <div class="card-box mb-3">
      <h6 class="fw-bold mb-0">Sales and expenses</h6>
      <div class="small mute mb-2">Last 7 days</div>
      <div class="chart-scroll"><div class="sales-exp-chart">${days.map(x=>`<div class="text-center" title="${dashDateLabel(x.d,false)} • Sales ${rs(x.sales)} • Exp ${rs(x.exp)}">
        <div class="sales-exp-bars"><span style="background:var(--teal);height:${x.sales?Math.max(3,x.sales/maxD*100):0}%"></span><span style="background:#ef4444;height:${x.exp?Math.max(3,x.exp/maxD*100):0}%"></span></div>
        <div class="small mute mt-1" style="font-size:10.5px">${x.d.toLocaleDateString("en-GB",{weekday:"short",month:"short",day:"numeric"})}</div>
      </div>`).join("")}</div></div>
    </div>

    <div class="card-box mb-3">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div><h6 class="fw-bold mb-0">Food sold</h6><div class="small mute">${esc(dateTitle)}</div></div>
        <span class="small mute">${paid.reduce((a,o)=>a+(o.lines||[]).reduce((x,l)=>x+l.qty,0),0)} total items</span>
      </div>
      <div class="row g-2">${[...foodGroups.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([c,items])=>{
        items.sort((a,b)=>b.qty-a.qty||a.name.localeCompare(b.name));
        const qS=items.reduce((a,x)=>a+x.qty,0), rS=items.reduce((a,x)=>a+x.rev,0);
        return `<div class="col-12 col-md-6"><details class="food-group" ${qS>0?"open":""}><summary><span>${esc(c)} <small class="mute fw-normal">(${qS} ${qS===1?"item":"items"} sold)</small></span><span class="mono small">${rs(rS)}</span></summary>${items.map(it=>`<div class="food-item-row"><span>${esc(it.name)}</span><span class="${it.qty?"fw-bold":"mute"}">${it.qty}</span><b class="mono ${it.rev?"":"mute fw-normal"}">${rs(it.rev)}</b></div>`).join("")}</details></div>`;
      }).join("")}</div>
    </div>

    <div class="card-box mb-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h6 class="fw-bold mb-0">Day Register & Manual Close</h6>
          <div class="small mute">${S.shift?`Day started ${new Date(S.shift.startAt).toLocaleString()} • Float: ${rs(S.shift.openingCash)}`:`Day is currently closed — click Day Start to begin a new shift`}</div>
        </div>
        <div class="d-flex gap-2">
          ${S.shift?`<span class="chip ok">Day Open</span><button type="button" class="btn btn-sm btn-danger" onclick="openDayEndModal()">${ico("Moon",15)} Day End (Manual)</button>`:`<span class="chip warn">Day Closed</span><button type="button" class="btn btn-sm btn-success" onclick="openDayStartModal()">${ico("Sun",15)} Day Start</button>`}
        </div>
      </div>
      <div class="row g-2">
        <div class="col-6 col-md-2"><div class="p-2 rounded-3" style="background:var(--bg)"><div class="small mute">Opening Float</div><b class="mono">${rs(d.openFloat)}</b></div></div>
        <div class="col-6 col-md-2"><div class="p-2 rounded-3" style="background:var(--bg)"><div class="small mute">Cash Sales</div><b class="mono">${rs(d.cashSales)}</b></div></div>
        <div class="col-6 col-md-3"><div class="p-2 rounded-3" style="background:var(--bg)"><div class="small mute">Credit Collected</div><b class="mono">${rs(d.cashColl)}</b></div></div>
        <div class="col-6 col-md-2"><div class="p-2 rounded-3" style="background:var(--bg)"><div class="small mute">Cash Expenses</div><b class="mono text-danger">-${rs(d.cashExp)}</b></div></div>
        <div class="col-12 col-md-3"><div class="p-2 rounded-3" style="background:var(--soft)"><div class="small mute">Expected Drawer</div><b class="mono text-teal fs-6">${rs(expCash)}</b></div></div>
      </div>
    </div>
    ${S.closes.length?`<div class="card-box p-0 overflow-hidden"><div class="p-3 border-bottom fw-bold small">Day Close History</div><div class="table-responsive"><table class="table align-middle">
      <thead><tr><th>Closed At</th><th>Opening</th><th>Sales</th><th>Expected</th><th>Counted</th><th>Diff</th><th></th></tr></thead>
      <tbody>${S.closes.slice(0,15).map(c=>`<tr>
        <td><div><b>${new Date(c.at).toLocaleString()}</b></div>${c.note?`<div class="small mute">${esc(c.note)}</div>`:""}</td>
        <td class="mono">${rs(c.openingCash||0)}</td>
        <td class="mono">${rs(c.totalSales||0)}</td>
        <td class="mono">${rs(c.exp)}</td>
        <td class="mono fw-bold">${rs(c.cnt)}</td>
        <td class="mono fw-bold" style="color:${(c.cnt-c.exp)<0?"var(--bad)":"var(--ok)"}">${(c.cnt-c.exp)>=0?"+":""}${rs(c.cnt-c.exp)}</td>
        <td class="text-end"><button type="button" class="btn btn-sm btn-outline-secondary" onclick="printZReport(S.closes.find(x=>x.id==${c.id||0}||x.at==${c.at}))">${ico("Print",14)} Z-Report</button></td>
      </tr>`).join("")}</tbody>
    </table></div></div>`:""}
  `;
}
function printZReport(rec=null){
  const d = rec || dayStats();
  const row=(a,b)=>`<div class="slip-row"><span>${a}</span><span>${b}</span></div>`;
  const openF = rec ? (rec.openingCash||0) : d.openFloat;
  const expC = rec ? rec.exp : d.expCash;
  const cntC = rec ? rec.cnt : null;
  const totS = rec ? (rec.totalSales||0) : d.totalSales;
  const cS = rec ? (rec.cashSales||0) : d.cashSales;
  const crS = rec ? (rec.creditSales||0) : d.creditSales;
  const cdS = rec ? (rec.cardSales||0) : d.cardSales;
  const ordN = rec ? (rec.ordersCount||0) : d.paid.length;
  $("#bill").innerHTML=`<div class="slip" style="width:${+S.set.w||80}mm"><h3>${esc(S.set.name)}</h3><center><b>Z-REPORT</b><br>${new Date(rec?.at||Date.now()).toLocaleString()}</center><hr>
    ${row("Paid Orders",ordN)}${row("Total Sales",rs(totS))}${row("Cash Sales",rs(cS))}${row("Card Sales",rs(cdS))}${row("Credit Sales",rs(crS))}
    <hr>${row("Opening Float",rs(openF))}${row("Expected Drawer",rs(expC))}${cntC!==null?row("Counted Cash",rs(cntC))+row("Difference",rs(cntC-expC)):""}<hr><center>End of Report</center></div>
    <div class="noprint d-flex gap-2 mt-2"><button class="btn btn-primary" onclick="print()">${ico("Print",16)} Print</button><button class="btn btn-outline-secondary" onclick="$('#bill').innerHTML=''">Close</button></div>`;
}

// ===================== SETTINGS (EXPANDED) =====================
function saveSetFields(keys){
  load();
  keys.forEach(k=>{
    const el = $("#s_"+k);
    if(!el) return;
    S.set[k] = el.type==="checkbox" ? el.checked : (el.type==="number" ? +el.value : el.value);
  });
  save(); toast("Settings saved!", "ok");
}
function backupJSON(){ downloadFile(`pos-backup-${dashDateInput(new Date())}.json`, JSON.stringify(S,null,2), "application/json"); toast("Backup exported.","ok"); }
function restoreJSON(inp){
  const f=inp.files[0]; if(!f) return;
  if(me() ? !isAdmin() : S.staff.some(r=>r.pin)) return toast("Only an Admin can import data.","bad");
  const r=new FileReader(); r.onload=async()=>{
    try{
      let data=JSON.parse(r.result);
      if(data.state?.foods) data=await convertBackup(data.state);
      if(!data.menu||!data.orders) throw new Error("bad file");
      if((S.orders.length||S.menu.length) && !confirm("Replace the data on this device with this file?")) return;
      const keep = me();
      const next={...seed(),...data,set:{...DEFAULT_SET,...(data.set||{})}};
      if(keep && !next.staff.some(x=>x.role==="admin"&&x.pin)){ const i=next.staff.findIndex(x=>x.id===keep.id); if(i>=0) next.staff[i]=keep; else next.staff.unshift(keep); }
      localStorage.setItem("tom_pos", JSON.stringify(next));
      S=next; _navSig="";
      if(keep){ lockApp(); } else draw();
      toast(`Imported ${S.menu.length} items and ${S.orders.length} orders.`,"ok");
    }catch(e){ toast(e.name==="QuotaExceededError"?"Not enough browser storage for this file.":"Could not read this backup file.","bad"); }
  }; r.readAsText(f); inp.value="";
}
function clearClosedOrders(){
  if(!isAdmin()) return;
  if(!sure("clearclosed")) return;
  S.orders = S.orders.filter(o=>!o.paid&&!o.voided);
  save(); toast("Closed orders cleared.","ok");
}
function resetAllData(){
  if(!isAdmin()) return; if(!sure("resetall")) return; localStorage.removeItem("tom_pos"); S=seed(); reset(); save(); toast("Reset complete.","ok"); }

function swRow(id, label, desc, checked){
  return `<div class="set-row"><div><div class="fw-semibold">${label}</div>${desc?`<div class="small mute">${desc}</div>`:""}</div>
    <div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" role="switch" id="s_${id}" ${checked?"checked":""} style="width:44px;height:22px;cursor:pointer"></div></div>`;
}
function settingsView(){
  const s = S.set;
  const accents = ["#2563eb","#0d9488","#7c3aed","#e11d48","#ea580c","#16a34a","#0284c7","#0f172a"];
  const tabBtn = (k,l)=>`<button class="btn btn-sm ${setTab===k?"btn-primary":"btn-outline-secondary"}" onclick="setTab='${k}';draw()">${l}</button>`;
  const curTheme = document.documentElement.dataset.theme || "system";

  let body = "";
  if(setTab==="general"){
    body = `<div class="row g-3">
      <div class="col-12 col-lg-7"><div class="card-box">
        <h5 class="fw-bold mb-3">Restaurant Profile</h5>
        <div class="row g-2">
          <div class="col-12 col-md-6"><label class="form-label small mute mb-1">Restaurant Name</label><input id="s_name" class="form-control" value="${esc(s.name)}"></div>
          <div class="col-12 col-md-6"><label class="form-label small mute mb-1">Tagline</label><input id="s_tagline" class="form-control" value="${esc(s.tagline)}"></div>
          <div class="col-12"><label class="form-label small mute mb-1">Address</label><input id="s_addr" class="form-control" value="${esc(s.addr)}"></div>
          <div class="col-6"><label class="form-label small mute mb-1">Phone</label><input id="s_phone" class="form-control" value="${esc(s.phone)}"></div>
          <div class="col-6"><label class="form-label small mute mb-1">Email</label><input id="s_email" class="form-control" value="${esc(s.email)}"></div>
          <div class="col-6"><label class="form-label small mute mb-1">Tax / VAT ID</label><input id="s_taxNo" class="form-control" value="${esc(s.taxNo)}"></div>
          <div class="col-6"><label class="form-label small mute mb-1">Business Hours</label><input id="s_hours" class="form-control" value="${esc(s.hours)}"></div>
        </div>
        <button class="btn btn-primary mt-3" onclick="saveSetFields(['name','tagline','addr','phone','email','taxNo','hours'])">Save Restaurant Info</button>
      </div></div>
      <div class="col-12 col-lg-5"><div class="card-box h-100">
        <h5 class="fw-bold mb-2">Install on this PC</h5>
        <p class="small mute mb-3">Install the POS as a desktop app so it opens in its own window from your PC desktop or Start menu.</p>
        ${isInstalled()?`<div class="chip ok mb-2">Already installed on this device</div>`:`<button type="button" class="btn btn-primary mb-2" onclick="installApp()">${ico("Download",16)} Install POS on this PC</button>`}
        <div class="small mute mb-3">If no install prompt appears, open this site in Chrome or Edge, then use the browser menu to choose “Install app”. The site must be opened from HTTPS or localhost, not directly as a file.</div>
        <hr>
        <h6 class="fw-bold mb-2">Keyboard Shortcuts</h6>
        <div class="set-row"><kbd>F2</kbd><span class="small">New order (Billing)</span></div>
        <div class="set-row"><kbd>Esc</kbd><span class="small">Close bill / modal</span></div>
      </div></div>
    </div>`;
  } else if(setTab==="billing"){
    body = `<div class="card-box" style="max-width:780px">
      <h5 class="fw-bold mb-3">Billing, Tax & Defaults</h5>
      <div class="row g-3">
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Currency Symbol</label><input id="s_cur" class="form-control" value="${esc(s.cur)}"></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Currency Position</label><select id="s_curPos" class="form-select"><option value="before" ${s.curPos==="before"?"selected":""}>Before (Rs 100)</option><option value="after" ${s.curPos==="after"?"selected":""}>After (100 Rs)</option></select></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Price Rounding</label><select id="s_rounding" class="form-select"><option value="whole" ${s.rounding==="whole"?"selected":""}>Nearest whole</option><option value="2dec" ${s.rounding==="2dec"?"selected":""}>2 decimals</option><option value="5" ${s.rounding==="5"?"selected":""}>Nearest 5</option><option value="10" ${s.rounding==="10"?"selected":""}>Nearest 10</option></select></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Service Charge %</label><input id="s_sc" type="number" step="0.5" class="form-control" value="${esc(s.sc)}"></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Tax %</label><input id="s_tax" type="number" step="0.5" class="form-control" value="${esc(s.tax)}"></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Tax Mode</label><select id="s_taxMode" class="form-select"><option value="exclusive" ${s.taxMode==="exclusive"?"selected":""}>Tax Exclusive</option><option value="inclusive" ${s.taxMode==="inclusive"?"selected":""}>Tax Inclusive</option></select></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Default Order Type</label><select id="s_defType" class="form-select">${["Dine in","Takeaway","Delivery"].map(x=>`<option ${s.defType===x?"selected":""}>${x}</option>`).join("")}</select></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Default Payment</label><select id="s_defPay" class="form-select">${["Cash","Card","Credit","Split"].map(x=>`<option ${s.defPay===x?"selected":""}>${x}</option>`).join("")}</select></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Loyalty Rate (spend per 1 pt)</label><input id="s_loyRate" type="number" min="1" class="form-control" value="${esc(s.loyRate)}"></div>
        <div class="col-6 col-md-4"><label class="form-label small mute mb-1">Default Low-Stock Alert</label><input id="s_lowDef" type="number" min="0" class="form-control" value="${esc(s.lowDef)}"></div>
      </div>
      <div class="mt-3">${swRow("scAll","Apply service charge to all order types","Include Takeaway & Delivery (default is Dine in only)",s.scAll)}</div>
      <button class="btn btn-primary mt-3" onclick="saveSetFields(['cur','curPos','rounding','sc','tax','taxMode','defType','defPay','loyRate','lowDef','scAll'])">Save Billing Settings</button>
    </div>`;
  } else if(setTab==="receipt"){
    body = `<div class="row g-3">
      <div class="col-12 col-lg-7"><div class="card-box">
        <h5 class="fw-bold mb-3">Receipt & Printer Settings</h5>
        <div class="row g-2 mb-2">
          <div class="col-6"><label class="form-label small mute mb-1">Paper Width</label><select id="s_w" class="form-select"><option value="58" ${+s.w===58?"selected":""}>58 mm thermal</option><option value="80" ${+s.w===80?"selected":""}>80 mm thermal</option></select></div>
          <div class="col-6"><label class="form-label small mute mb-1">Receipt Font Size (px)</label><input id="s_rcptFs" type="number" min="10" max="16" class="form-control" value="${esc(s.rcptFs)}"></div>
          <div class="col-12"><label class="form-label small mute mb-1">Receipt Footer Message</label><input id="s_foot" class="form-control" value="${esc(s.foot)}"></div>
        </div>
        ${swRow("showLogo","Show restaurant logo","Displays the Taste of Madurai logo at the top of the bill",s.showLogo)}
        ${swRow("showAddr","Show address","",s.showAddr)}
        ${swRow("showPhone","Show phone number","",s.showPhone)}
        ${swRow("showTaxNo","Show tax / VAT ID","",s.showTaxNo)}
        ${swRow("showCust","Show customer name","",s.showCust)}
        ${swRow("showServer","Show served by staff","",s.showServer)}
        ${swRow("showItemNotes","Show item notes/modifiers","",s.showItemNotes)}
        <p class="small mute mt-2 mb-0">Use <b>Send Print</b> to open the browser print preview for KOT and/or BOT tickets. Choose the correct printer from the browser's Destination dropdown.</p>
        <button class="btn btn-primary mt-3" onclick="saveSetFields(['w','rcptFs','foot','showLogo','showAddr','showPhone','showTaxNo','showCust','showServer','showItemNotes'])">Save Receipt Settings</button>
        <hr class="my-3">
        <h6 class="fw-bold mb-1">Printing</h6>
        <p class="small mute mb-0">Printing uses the normal browser print dialog. Click Print, then choose the Bill, KOT or BOT printer in the Destination dropdown. No Local Print Agent or API key is required.</p>
      </div></div>
      <div class="col-12 col-lg-5"><div class="card-box">
        <h5 class="fw-bold mb-3">Kitchen Display (KOT / BOT)</h5>
        <div class="mb-2"><label class="form-label small mute mb-1">Warning Alert After (minutes)</label><input id="s_kotWarn" type="number" min="1" class="form-control" value="${esc(s.kotWarn)}"></div>
        <div class="mb-3"><label class="form-label small mute mb-1">Urgent Red Alert After (minutes)</label><input id="s_kotUrgent" type="number" min="2" class="form-control" value="${esc(s.kotUrgent)}"></div>
        ${swRow("sound","Kitchen audio chime","Play sound when sending new KOT/BOT",s.sound)}
        <button class="btn btn-primary mt-3" onclick="saveSetFields(['kotWarn','kotUrgent','sound'])">Save Kitchen Settings</button>
      </div></div>
    </div>`;
  } else if(setTab==="appearance"){
    body = `<div class="row g-3">
      <div class="col-12 col-lg-6"><div class="card-box">
        <h5 class="fw-bold mb-3">Theme & Typography</h5>
        <div class="set-row"><span>Color Theme</span><div class="btn-group btn-group-sm">
          ${[["system","System"],["light","Light"],["dark","Dark"]].map(([m,l])=>`<button class="btn ${curTheme===m?"btn-primary":"btn-outline-secondary"}" onclick="setThemeMode('${m}')">${l}</button>`).join("")}
        </div></div>
        <div class="set-row"><span>Accent Color</span><div class="d-flex flex-wrap gap-1 align-items-center">
          ${accents.map(c=>`<button class="swatch ${s.accent===c?"on":""}" style="background:${c}" onclick="setLook('accent','${c}')"></button>`).join("")}
          <input type="color" class="form-control form-control-color" style="width:36px;height:30px;padding:2px" value="${esc(s.accent)}" onchange="setLook('accent',this.value)">
        </div></div>
        <div class="set-row"><span>Base Font Size</span><select class="form-select form-select-sm w-auto" onchange="setLook('baseFs',+this.value)">${[[13,"Small"],[14,"Normal"],[15,"Medium"],[16,"Large"]].map(([v,l])=>`<option value="${v}" ${+s.baseFs===v?"selected":""}>${l}</option>`).join("")}</select></div>
        <div class="set-row"><span>Layout Density</span><select class="form-select form-select-sm w-auto" onchange="setLook('density',this.value)">${[["compact","Compact"],["normal","Comfortable"],["spacious","Spacious"]].map(([v,l])=>`<option value="${v}" ${s.density===v?"selected":""}>${l}</option>`).join("")}</select></div>
        <div class="set-row"><span>Menu Card Size</span><select class="form-select form-select-sm w-auto" onchange="setLook('size',+this.value)">${[[128,"Compact"],[156,"Medium"],[198,"Large"]].map(([v,l])=>`<option value="${v}" ${+s.size===v?"selected":""}>${l}</option>`).join("")}</select></div>
      </div></div>
      <div class="col-12 col-lg-6"><div class="card-box">
        <h5 class="fw-bold mb-3">Bottom Navigation Bar</h5>
        <div class="set-row"><span>Icon & Text Size</span><select class="form-select form-select-sm w-auto" onchange="setLook('navSize',this.value)">
          <option value="md" ${s.navSize==="md"?"selected":""}>Medium</option>
          <option value="lg" ${s.navSize==="lg"?"selected":""}>Large (Default)</option>
          <option value="xl" ${s.navSize==="xl"?"selected":""}>Extra Large</option>
        </select></div>
        <div class="set-row"><span>Show Counter Badges</span><button class="btn btn-sm ${s.navBadges?"btn-success":"btn-outline-secondary"}" onclick="setLook('navBadges',!S.set.navBadges)">${s.navBadges?"Shown":"Hidden"}</button></div>
        <hr class="my-2">
        <div class="small fw-bold mb-2">Pages in Bottom Bar</div>
        <div class="d-flex flex-wrap gap-2">
          ${ALL_NAV.filter(v=>v!=="POS"&&v!=="Settings").map(v=>`<label class="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1">
            <input type="checkbox" class="form-check-input m-0" ${(s.hide||[]).includes(v)?"":"checked"} onchange="toggleView('${v}')"> ${v==="Finance"?"Expenses":v}
          </label>`).join("")}
        </div>
      </div></div>
    </div>`;
  } else if(setTab==="updates") {
    body = `<div class="updates-page w-100">
      <div class="card-box mb-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div class="min-w-0">
            <h4 class="fw-bold mb-1">POS Updates</h4>
            <p class="small mute mb-2">Review the latest release, update date, and changes included in each version.</p>
            <div class="d-flex flex-wrap align-items-center gap-2"><span class="chip ok">Current version v${APP_VERSION}</span><span class="small mute">Automatic update checks enabled</span></div>
          </div>
          <button type="button" class="btn btn-primary flex-shrink-0" onclick="updateNow()">↻ Update Now</button>
        </div>
      </div>
      <div class="row g-3">
        ${(REMOTE_RELEASE ? [REMOTE_RELEASE, ...RELEASE_NOTES.filter(r=>String(r.version)!==String(REMOTE_RELEASE.version))] : RELEASE_NOTES).map(r=>`<div class="col-12 col-xl-6"><article class="card-box h-100 p-3"><div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3"><div class="min-w-0"><div class="small mute text-uppercase mb-1">Version ${esc(r.version)}</div><h6 class="fw-bold mb-0">${esc(r.title)}</h6></div><span class="small mute text-nowrap">${esc(r.date)}</span></div><ul class="small mb-0 ps-3">${r.details.map(d=>`<li class="mb-2">${esc(d)}</li>`).join("")}</ul></article></div>`).join("")}
      </div>
      <div class="small mute mt-3 px-1">Updates are checked automatically. Use Update Now to load the latest deployed version; saved POS data is not intentionally cleared.</div>
    </div>`;
  
  } else {
    body = `<div class="card-box" style="max-width:700px">
      <h5 class="fw-bold mb-2">Backup, Restore & Maintenance</h5>
      <p class="small mute mb-3">All data is stored locally in your browser. Export a JSON backup regularly to keep it safe.</p>
      <div class="d-flex flex-wrap gap-2 mb-3">
        <button class="btn btn-primary" onclick="backupJSON()">${ico("Download",16)} Export JSON Backup</button>
        <label class="btn btn-outline-primary">Restore JSON Backup <input type="file" accept=".json" class="d-none" onchange="restoreJSON(this)"></label>
        <button class="btn btn-outline-secondary" onclick="exportOrdersCSV()">Export Orders CSV</button>
        <button class="btn btn-outline-secondary" onclick="exportCSV('inventory.csv',['Item','Qty','Unit','Low At'],S.inv.map(r=>r.v))">Export Stock CSV</button>
      </div>
      <hr>
      <div class="d-flex flex-wrap gap-2">
        ${delBtn("clearclosed","clearClosedOrders()","Clear Closed Orders")}
        ${delBtn("resetall","resetAllData()","Reset All Data")}
      </div>
    </div>`;
  }

  return `
    ${pageHead("Settings", "Configure your restaurant, billing, receipts, bottom nav & data", "Settings")}
    <div class="d-flex flex-wrap gap-2 mb-3">
      ${tabBtn("general",`${ico("Dashboard",15)} Restaurant`)}
      ${tabBtn("billing",`${ico("Wallet",15)} Billing & Tax`)}
      ${tabBtn("receipt",`${ico("Print",15)} Receipt & Kitchen`)}
      ${tabBtn("appearance",`${ico("Sun",15)} Appearance & Nav`)}
      ${tabBtn("data",`${ico("Download",15)} Data & Backup`)}
      ${tabBtn("updates",`↻ Updates`)}
    </div>
    ${body}
  `;
}

// ===================== VIEW MAP & RENDER =====================
const views = {
  Dashboard:dashView, POS:posView, Tables:tablesView,
  KOT:()=>tickets("KOT"), BOT:()=>tickets("BOT"), History:history,
  Menu:menuView, Inventory:()=>listView("Inventory"), Staff:staffView,
  Customers:()=>listView("Customers"), Suppliers:()=>listView("Suppliers"),
  Expenses:()=>listView("Expenses"), Finance:financeView, Promotions:promotionsView,
  Bookings:()=>listView("Bookings"), Reports:reportsView, Settings:settingsView
};

setInterval(()=>{ const el=$("#clk"); if(el) el.innerHTML=`${ico("Clock",14)} ${new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}`; }, 15000);

let _navSig = "";
function draw(){
  custom();
  if(!me()){ $("#nav").innerHTML=""; $("#app").innerHTML=""; _navSig=""; renderLock(); return; }
  setLocked(false);
  if(!can(view)) view = PAGES.find(can) || "POS";
  const openCnt = S.orders.filter(o=>!o.paid&&!o.voided&&!o.parked&&!o.kdsArchivedAt).length;
  const sig = `${uid}|${view}|${S.set.name}|${S.set.navBadges}|${S.set.sound}|${(S.set.hide||[]).join(",")}|${isDark()}|${!!S.shift}|${openCnt}|${S.orders.filter(o=>!o.voided&&!o.parked&&o.status!=="Served").length}|${S.inv.filter(r=>+r.v[1]<=+r.v[3]).length}|${hasUnappliedUpdate()}`;
  if(sig !== _navSig || !$(".top-bar")){
    _navSig = sig;
    const pageTitle = view==="POS"?"Billing (POS)":view==="Finance"?"Expenses":view;
    $("#nav").innerHTML = `
      <div class="top-bar"><div class="container-fluid p-0">
        <div class="hdr-inner">
          <div class="hdr-brand" style="cursor:pointer" onclick="if(can('Dashboard'))nav('Dashboard')">
            <div class="brand-logo"><img src="logo.webp" alt="Taste of Madurai logo"></div>
            <div class="min-w-0">
              <div class="hdr-title">${esc(pageTitle)}</div>
              <div class="hdr-sub">${esc(S.set.name)}</div>
            </div>
          </div>

          <div class="hdr-actions">
            <span id="clk" class="hdr-pill d-none d-xl-inline-flex mono">${ico("Clock",14)} ${new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</span>
            <button type="button" class="hdr-pill click d-none d-lg-inline-flex" onclick="nav('POS')" title="View open orders">
              <i class="dot" style="color:${openCnt?"var(--teal)":"var(--mute)"}"></i>
              <span>${openCnt} open</span>
            </button>
            ${!can("POS")?"":S.shift
              ?`<button type="button" class="btn btn-sm btn-outline-danger hdr-cta" onclick="openDayEndModal()" title="End Day">${ico("Moon",15)} <span class="d-none d-md-inline">Day End</span></button>`
              :`<button type="button" class="btn btn-sm btn-success hdr-cta" onclick="openDayStartModal()" title="Start Day">${ico("Sun",15)} <span class="d-none d-md-inline">Day Start</span></button>`}
            ${hasUnappliedUpdate()?`<button type="button" id="pos-update-button" class="btn btn-sm btn-warning hdr-cta" onclick="openUpdatePanel()" title="Update available: v${REMOTE_RELEASE?.version || APP_VERSION}">↻ <span>Update</span></button>`:""}
            <button type="button" class="hdr-ico-btn" title="Toggle Light / Dark" onclick="theme()">${isDark()?ico("Sun",17):ico("Moon",17)}</button>
            ${can("POS")?`<button type="button" class="btn btn-primary hdr-cta" onclick="startNewOrder()">${ico("Plus",16)} <span class="d-none d-sm-inline">New Order</span></button>`:""}
            <button type="button" class="hdr-pill click" onclick="lockApp()" title="Lock / switch user">🔒 ${esc(me().v[0])}</button>
          </div>
        </div>
      </div></div>
      <nav class="bottom-nav" aria-label="Bottom Navigation">${navHtml()}</nav>
    `;
  }
  $("#app").classList.toggle("dashboard-app", view==="Dashboard");
  const a = document.activeElement;
  const key = a && a.tagName==="INPUT" && $("#app").contains(a) ? a.getAttribute("placeholder") : null;
  const pos = key ? a.selectionStart : null;
  $("#app").innerHTML = views[view]();
  if(key){
    const el = [...$("#app").querySelectorAll("input")].find(x=>x.getAttribute("placeholder")===key);
    if(el){ el.focus(); if(pos!==null) el.setSelectionRange(pos,pos); }
  }
}

addEventListener("keydown", e=>{
  if(!me()) return;
  if(e.key==="Escape"){ $("#bill").innerHTML=""; closeModal(); }
  else if(e.key==="F2"){ e.preventDefault(); reset(); nav("POS"); }
});
addEventListener("storage", ()=>{ load(); if(!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) draw(); });

// ===================== ROLES & PIN LOGIN =====================
const PAGES = ["POS","Dashboard","Tables","KOT","BOT","History","Finance","Menu","Inventory","Customers","Staff","Suppliers","Promotions","Bookings","Reports","Settings"];
const ADMIN_ONLY = ["Staff","Settings"];
const ROLES = {
  admin:{label:"Admin", pages:PAGES},
  manager:{label:"Manager", pages:PAGES.filter(p=>!ADMIN_ONLY.includes(p))},
  cashier:{label:"Cashier", pages:["POS","Tables","History","Customers"]},
  kot:{label:"Kitchen (KOT)", pages:["KOT"]},
  bot:{label:"Bar / Tea (BOT)", pages:["BOT"]}
};
const pageName = p => p==="POS"?"Billing":p==="Finance"?"Expenses":p;
let uid = 0, pick = 0, pinBuf = "", tries = 0, waitUntil = 0, installEvt = null;
try{ uid = +sessionStorage.getItem("tom_uid")||0; }catch(e){}
const me = () => S.staff.find(r=>r.id===uid && r.pin && r.active!==false);
const isAdmin = () => me()?.role==="admin";
const isBoss = () => ["admin","manager"].includes(me()?.role);
function can(p){
  const u = me(); if(!u) return false;
  if(u.role==="admin") return true;
  if(ADMIN_ONLY.includes(p)) return false;
  return (u.pages || ROLES[u.role]?.pages || []).includes(p);
}
// A screen lock for shared devices, not protection against someone with developer tools.
function pinHash(pin, id){
  let h = 2166136261;
  const t = `tom:${id}:${pin}`;
  for(let r=0;r<500;r++) for(let i=0;i<t.length;i++){ h ^= t.charCodeAt(i)+r; h = Math.imul(h,16777619); }
  return (h>>>0).toString(16);
}
const validPin = p => /^\d{4}$/.test(p);
function signIn(id){
  uid = id; pinBuf = ""; pick = 0; tries = 0;
  try{ sessionStorage.setItem("tom_uid", id); }catch(e){}
  reset(); view = PAGES.find(can) || "POS"; _navSig = ""; draw();
}
function lockApp(){
  uid = 0; pinBuf = ""; pick = 0;
  try{ sessionStorage.removeItem("tom_uid"); }catch(e){}
  closeModal(); $("#bill").innerHTML = ""; reset(); draw();
}
function setLocked(on){
  ["#nav","#app","#bill","#modal"].forEach(s=>$(s).inert = on);
  if(!on) $("#lock").innerHTML = "";
}
function renderLock(){
  setLocked(true);
  const withPin = S.staff.filter(r=>r.pin && r.active!==false);
  const admin = withPin.some(r=>r.role==="admin");
  const install = `<button class="btn btn-sm btn-outline-secondary mt-3" onclick="installApp()">${ico("Download",14)} Install on this PC</button>`;
  let body;
  if(!admin){
    const old = S.staff.find(r=>r.role==="admin");
    body = `<h4 class="fw-bold mb-1">Set up ${esc(S.set.name)}</h4>
      <p class="small mute">Create the Admin PIN (exactly 4 digits).</p>
      ${!S.menu.length && !S.orders.length ? `<label class="btn btn-outline-primary w-100 mb-3">Import your data file (.json)<input type="file" accept=".json" class="d-none" onchange="restoreJSON(this)"></label>`
        : `<div class="chip ok mb-3">${S.menu.length} menu items • ${S.orders.length} orders loaded</div>`}
      <input id="su_name" class="form-control mb-2" placeholder="Admin name" value="${esc(old?.v[0]||"Admin")}">
      <input id="su_pin" type="password" inputmode="numeric" maxlength="4" class="form-control mb-2" placeholder="New PIN">
      <input id="su_pin2" type="password" inputmode="numeric" maxlength="4" class="form-control mb-3" placeholder="Repeat PIN">
      <button class="btn btn-primary w-100" onclick="setupAdmin()">Save and sign in</button>`;
  } else if(!pick){
    body = `<h4 class="fw-bold mb-1">${esc(S.set.name)}</h4><p class="small mute">Who is signing in?</p>
      <div class="d-grid gap-2">${withPin.map(r=>`<button class="btn btn-outline-secondary justify-content-between py-2" onclick="pick=${r.id};pinBuf='';renderLock()"><b>${esc(r.v[0])}</b><span class="chip mute">${ROLES[r.role]?.label||""}</span></button>`).join("")}</div>`;
  } else {
    const u = S.staff.find(r=>r.id===pick);
    body = `<h5 class="fw-bold mb-1">${esc(u?.v[0])}</h5><p class="small mute mb-2">Enter your 4-digit PIN, then press OK</p>
      <div class="pin-dots">${"●".repeat(pinBuf.length)||"<span class='mute'>----</span>"}</div>
      <div class="pin-pad">${["1","2","3","4","5","6","7","8","9","⌫","0","OK"].map(k=>`<button class="${k==="OK"?"go":""}" onclick="pinKey('${k}')">${k}</button>`).join("")}</div>
      <button class="btn btn-sm btn-outline-secondary mt-3" onclick="pick=0;pinBuf='';renderLock()">Back</button>`;
  }
  $("#lock").innerHTML = `<div class="lock"><div class="lock-box">${body}<div>${isInstalled()?"":install}</div></div></div>`;
}
function setupAdmin(){
  const name = $("#su_name").value.trim()||"Admin", a = $("#su_pin").value, b = $("#su_pin2").value;
  if(!validPin(a)) return toast("PIN must be exactly 4 digits.","bad");
  if(a!==b) return toast("The two PINs don't match.","bad");
  load();
  let u = S.staff.find(r=>r.role==="admin");
  if(!u){ u = {id:Date.now(), v:[name,"Admin",""], in:0, role:"admin"}; S.staff.unshift(u); }
  u.v[0] = name; u.active = true; u.pin = pinHash(a,u.id);
  save(false); signIn(u.id);
}
function pinKey(k){
  if(Date.now()<waitUntil) return toast(`Too many tries. Wait ${Math.ceil((waitUntil-Date.now())/1000)}s.`,"bad");
  if(k==="⌫") pinBuf = pinBuf.slice(0,-1);
  else if(k==="OK"){
    const u = S.staff.find(r=>r.id===pick);
    if(u && u.pin===pinHash(pinBuf,u.id)) return signIn(u.id);
    pinBuf = ""; if(++tries>=5){ tries = 0; waitUntil = Date.now()+30000; }
    toast("Wrong PIN.","bad");
  } else if(/^\d$/.test(k) && pinBuf.length<4) pinBuf += k;
  renderLock();
}

// ===================== STAFF PAGE =====================
function staffView(){
  return `
    ${pageHead("Staff & Access", "Set each person's role, pages and PIN", "Staff", `<button class="btn btn-sm btn-primary" onclick="openStaffModal()">${ico("Plus",15)} Add Staff</button>`)}
    <div class="card-box p-0 overflow-hidden"><div class="table-responsive"><table class="table table-hover align-middle">
      <thead><tr><th>Name</th><th>Role</th><th>Can open</th><th>PIN</th><th>Supabase Auth user UUID</th><th></th></tr></thead>
      <tbody>${S.staff.map(r=>`<tr>
        <td><b>${esc(r.v[0])}</b><div class="small mute">${esc(r.v[2]||"")}</div></td>
        <td><span class="chip">${ROLES[r.role]?.label||esc(r.v[1])}</span></td>
        <td class="small" style="min-width:200px">${r.role==="admin"?"Everything":(r.pages||ROLES[r.role]?.pages||[]).map(pageName).join(", ")}</td>
        <td>${r.pin?'<span class="chip ok">Set</span>':'<span class="chip warn">Not set</span>'}</td>
        <td class="small mono" style="min-width:220px;max-width:300px;overflow-wrap:anywhere">${esc(r.supabaseAuthUid||"Not linked")}</td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-secondary" onclick="upd('staff',${r.id},x=>x.in=x.in?0:Date.now())">${r.in?"Clock out":"Clock in"}</button>
          <button class="btn btn-sm btn-outline-primary" onclick="openStaffModal(${r.id})">Edit</button>
          ${r.id===uid?"":delBtn("staff"+r.id,`delStaff(${r.id})`)}
        </td></tr>`).join("")}</tbody>
    </table></div></div>`;
}
function openStaffModal(id=0){
  const r = S.staff.find(x=>x.id===id);
  const role = r?.role || "cashier";
  const pages = r?.pages || ROLES[role].pages;
  openModal(`
    <h5 class="fw-bold mb-3">${r?"Edit":"Add"} staff</h5>
    <input id="st_name" class="form-control mb-2" placeholder="Name" value="${esc(r?.v[0]||"")}">
    <input id="st_phone" class="form-control mb-2" placeholder="Phone" value="${esc(r?.v[2]||"")}">
    <label class="form-label small mute mb-1">Supabase Auth user UUID</label>
    <input id="st_auth_uid" class="form-control mb-1 font-monospace" placeholder="Paste Supabase Auth user UUID" value="${esc(r?.supabaseAuthUid||"")}" autocomplete="off" spellcheck="false">
    <div class="small mute mb-2">Optional. Link this staff record to the matching user ID from Supabase Authentication → Users.</div>
    <label class="form-label small mute mb-1">Role</label>
    <select id="st_role" class="form-select mb-2" onchange="document.querySelectorAll('.st_pg').forEach(c=>c.checked=ROLES[this.value].pages.includes(c.value))">${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${k===role?"selected":""}>${v.label}</option>`).join("")}</select>
    <label class="form-label small mute mb-1">Pages (Admin always has all)</label>
    <div class="d-flex flex-wrap gap-2 mb-2">${PAGES.filter(p=>!ADMIN_ONLY.includes(p)).map(p=>`<label class="btn btn-sm btn-outline-secondary"><input type="checkbox" class="form-check-input m-0 st_pg" value="${p}" ${pages.includes(p)?"checked":""}> ${pageName(p)}</label>`).join("")}</div>
    <input id="st_pin" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" class="form-control mb-3" placeholder="${r?.pin?"New PIN (leave empty to keep)":"PIN (exactly 4 digits)"}">
    <div class="d-flex justify-content-end gap-2">
      <button class="btn btn-outline-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveStaff(${id})">Save</button>
    </div>`);
}
function saveStaff(id){
  if(!isAdmin()) return;
  const name = $("#st_name").value.trim(), role = $("#st_role").value, pin = $("#st_pin").value;
  const supabaseAuthUid = ($("#st_auth_uid")?.value||"").trim();
  if(!name) return toast("Enter a name.","warn");
  if(pin && !validPin(pin)) return toast("PIN must be exactly 4 digits.","bad");
  if(supabaseAuthUid && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(supabaseAuthUid))
    return toast("Enter a valid Supabase Auth user UUID.","bad");
  load();
  let r = S.staff.find(x=>x.id===id);
  if(r && r.role==="admin" && role!=="admin" && !S.staff.some(x=>x.id!==id && x.role==="admin" && x.pin)) return toast("Keep at least one Admin.","bad");
  if(!r){ r = {id:Date.now(), v:[], in:0}; S.staff.push(r); }
  r.v = [name, ROLES[role].label, $("#st_phone").value.trim()];
  r.role = role; r.pages = [...document.querySelectorAll(".st_pg:checked")].map(c=>c.value);
  if(supabaseAuthUid) r.supabaseAuthUid = supabaseAuthUid;
  else delete r.supabaseAuthUid;
  if(pin) r.pin = pinHash(pin,r.id);
  closeModal(); save(); toast("Saved.","ok");
}
function delStaff(id){
  if(!isAdmin() || id===uid || !sure("staff"+id)) return;
  S.staff = S.staff.filter(r=>r.id!==id); save();
}

// ===================== INSTALL (PWA) =====================
const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); installEvt = e; });
addEventListener("appinstalled", ()=>{ installEvt = null; draw(); toast("POS installed on this PC.","ok"); });
async function installApp(){
  if(isInstalled()) return toast("POS is already installed on this device.","ok");
  if(installEvt){
    installEvt.prompt();
    const choice = await installEvt.userChoice;
    installEvt = null;
    if(choice?.outcome === "accepted") toast("POS installation started.","ok");
    draw();
    return;
  }
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua);
  const edge = /Edg\//i.test(ua);
  alert(location.protocol==="file:" ? "Installing needs the POS to be opened from a secure web address (HTTPS) or localhost. Do not open index.html directly from a folder."
    : ios ? "In Safari: tap Share, then 'Add to Home Screen'."
    : edge ? "In Microsoft Edge, open the browser menu (⋯) and choose Apps → Install this site as an app. If the option is missing, confirm this site is served over HTTPS and refresh the page."
    : "In Google Chrome, open the browser menu (⋮) and choose Install app. If the option is missing, confirm this site is served over HTTPS and refresh the page.");
}
if("serviceWorker" in navigator && location.protocol!=="file:") navigator.serviceWorker.register("sw.js").catch(()=>{});

// ===================== IMPORT: "Taste of Madurai" backup =====================
const smallImg = src => new Promise(done=>{
  if(!String(src).startsWith("data:")) return done(undefined);
  const i = new Image();
  i.onload = ()=>{ const c=document.createElement("canvas"); c.width=c.height=180; const m=Math.min(i.width,i.height);
    c.getContext("2d").drawImage(i,(i.width-m)/2,(i.height-m)/2,m,m,0,0,180,180); done(c.toDataURL("image/jpeg",.7)); };
  i.onerror = ()=>done(undefined); i.src = src;
});
async function convertBackup(d){
  const ms = t => new Date(t).getTime() || Date.now();
  const money = c => (+c||0)/100;           // cash, expense and closing amounts are stored in cents
  const ids = list => new Map((list||[]).map((x,i)=>[x.id,i+1]));
  const food = ids(d.foods), ing = ids(d.ingredients), stf = ids(d.staff), tbl = ids(d.tables), cus = ids(d.customers);
  const catName = new Map(d.categories.map(c=>[c.id,c.name]));
  const emoji = n => /tea/i.test(n)?"☕":/bever|drink/i.test(n)?"🥤":/biri/i.test(n)?"🍛":/soup/i.test(n)?"🍲":/dosa|parotta/i.test(n)?"🫓":/dessert/i.test(n)?"🍨":/veg/i.test(n)?"🥗":/kid/i.test(n)?"🧒":"🍽️";
  const recipe = new Map((d.recipes||[]).map(r=>[r.foodId, r.lines.map(l=>[ing.get(l.ingredientId), l.quantity])]));
  const st = s => s==="tea"?"BOT":"KOT";
  const menu = [];
  for(const f of d.foods){
    const c = catName.get(f.categoryId)||"Other";
    menu.push({id:food.get(f.id), n:f.name.replace(/\s+/g," ").trim(), p:+f.price||0, c, st:st(f.station), e:emoji(c), veg:f.diet==="veg",
      prep:f.prepMinutes||12, desc:f.description||"", out:f.available===false, recipe:recipe.get(f.id), img:await smallImg(f.image)});
  }
  const cust = d.customers.map(c=>({id:cus.get(c.id), v:[c.name, c.phone||"", ""], pts:+c.loyaltyPoints||0, spent:0, due:0}));
  const custFor = o => {
    if(cus.has(o.customerId)) return cus.get(o.customerId);
    const name = (o.customerName||o.guestName||"Unnamed credit").trim();
    let c = cust.find(x=>x.v[0].toLowerCase()===name.toLowerCase());
    if(!c){ c = {id:cust.length+1, v:[name, o.customerPhone||"", ""], pts:0, spent:0, due:0}; cust.push(c); }
    return c.id;
  };
  const payAt = new Map((d.payments||[]).map(p=>[p.orderId,p]));
  const onTable = new Set(d.tables.map(t=>t.currentOrderId).filter(Boolean));
  const types = {"dine-in":"Dine in", takeaway:"Takeaway", delivery:"Delivery"};
  const methods = {cash:"Cash", card:"Card", digital:"Online", "bank-transfer":"Online"};
  const orders = [...d.orders].sort((a,b)=>ms(a.createdAt)-ms(b.createdAt)).map((o,i)=>{
    const at = ms(o.createdAt), recent = Date.now()-at < 24*3600000;
    const voided = o.status==="cancelled" || o.paymentStatus==="refunded";
    const held = o.status==="held" && !voided;
    const onCredit = !!o.credit && o.paymentStatus==="unpaid" && !voided && !held && !onTable.has(o.id);
    const paid = !voided && (o.paymentStatus==="paid" || onCredit);
    const pay = payAt.get(o.id);
    const method = paid ? (onCredit?"Credit":methods[pay?.method||o.paymentMethod]||"Cash") : "";
    const total = +o.total||0;
    const cid = onCredit ? custFor(o) : (cus.get(o.customerId)||"");
    if(paid && cid){ const c = cust.find(x=>x.id===cid); c.spent += total; if(onCredit) c.due += total; }
    return {id:101+i, ref:o.number, at, paidAt:paid?ms(pay?.createdAt||o.completedAt||o.createdAt):0,
      type:types[o.type]||"Takeaway", table:tbl.get(o.tableId)||0, noTable:!onTable.has(o.id),
      status:voided?"Voided":held?"Parked":(o.status==="completed"||!recent)?"Served":o.status==="ready"?"Ready":"In Kitchen",
      parked:held, paid, voided, voidReason:voided?(o.paymentStatus==="refunded"?"Refunded":"Cancelled"):"", voidAt:voided?ms(o.updatedAt):0,
      method, parts:paid?{[method]:total}:null, total, got:method==="Cash"?+(pay?.received||0):0, stocked:!!o.inventoryApplied,
      cust:cid, by:stf.get(o.serverId)||"", note:o.notes||"",
      sum:{sub:+o.subtotal||0, d:+o.discountAmount||0, sc:+o.serviceChargeAmount||0, tax:+o.taxAmount||0, tip:0, prLabel:o.discountLabel||""},
      lines:(o.items||[]).map(l=>({id:food.get(l.foodId)||0, n:l.name, p:+l.price||0, c:catName.get(l.categoryId)||"Other", st:st(l.station), qty:+l.quantity||0, note:l.instructions||""}))};
  }).reverse();
  const pageMap = {"/dashboard":"Dashboard","/pos":"POS","/orders":"History","/tables":"Tables","/kot":"KOT","/bot":"BOT","/menu":"Menu","/inventory":"Inventory","/customers":"Customers","/suppliers":"Suppliers","/expenses":"Finance","/promotions":"Promotions","/daily":"Reports","/payments":"Reports"};
  const staff = d.staff.map(s=>{
    const role = ROLES[s.role] ? s.role : "cashier";
    const pages = [...new Set((s.features||[]).map(f=>pageMap[f]).filter(Boolean))];
    return {id:stf.get(s.id), v:[s.name, ROLES[role].label, s.phone||""], in:0, role, pages:pages.length?pages:undefined, active:s.active!==false};
  });
  const exCat = new Map((d.expenseCategories||[]).map(c=>[c.id,c.name]));
  const exp = d.expenses.map((e,i)=>({id:new Date(e.date+"T12:00:00").getTime()+i, v:[e.note||exCat.get(e.categoryId)||"Expense", String(money(e.amount)), exCat.get(e.categoryId)||"Other", ""]}));
  const closes = (d.dayClosures||[]).map(c=>({id:ms(c.closedAt), at:ms(c.closedAt), openingCash:money(c.openingCash), cnt:money(c.countedTotal), exp:money(c.expectedCash),
    diff:money(c.difference), totalSales:+c.salesTotal||0, cashSales:money(c.cashSalesCents), note:c.notes||""})).sort((a,b)=>b.at-a.at);
  // a shift is still open only if it started after the last closing
  const last = [...(d.shifts||[])].sort((a,b)=>ms(b.startedAt)-ms(a.startedAt))[0];
  const shift = last && !(d.dayClosures||[]).some(c=>c.date===last.date) && (!closes[0] || ms(last.startedAt)>closes[0].at)
    ? {id:ms(last.startedAt), startAt:ms(last.startedAt), openingCash:money(last.openingCash), startedBy:stf.get(last.staffId)||"", note:""} : null;
  const s = d.settings||{};
  return {
    menu, orders, staff, cust, exp, closes, shift, inc:[], got:[], sup:[], book:[], seq:101+orders.length,
    cats:[...d.categories].sort((a,b)=>(a.displayOrder||0)-(b.displayOrder||0)).map(c=>({n:c.name, e:emoji(c.name)})),
    inv:d.ingredients.map(x=>({id:ing.get(x.id), v:[x.name, x.quantity, x.unit, x.minThreshold]})),
    tables:[...d.tables].sort((a,b)=>a.number-b.number).map(t=>({id:tbl.get(t.id), n:String(t.number), seats:t.capacity, res:t.status==="reserved"})),
    promo:(d.promotions||[]).map((p,i)=>({id:i+1, v:[p.name,String(p.discountValue),String(p.minPurchase/100||0)], type:"pct", val:p.discountValue, min:p.minPurchase/100||0, scope:"all", target:"", active:!!p.active})),
    set:{...DEFAULT_SET, name:s.name||"Taste of Madurai", tagline:"Tradition in every bite", addr:s.address||"", phone:s.phone||"",
      cur:"Rs", sc:+s.serviceChargeRate||0, tax:+s.taxRate||0, foot:s.thankYou||DEFAULT_SET.foot, sound:true}
  };
}

draw();

if(new URLSearchParams(location.search).has("_pos_update")){
  const cleanUrl = new URL(location.href);
  cleanUrl.searchParams.delete("_pos_update");
  history.replaceState(null, "", cleanUrl.toString());
}
setTimeout(()=>checkForUpdates(), 700);
setInterval(()=>checkForUpdates(), 60000);
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) checkForUpdates(); });

