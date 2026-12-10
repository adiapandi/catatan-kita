

import{initializeApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import{getMessaging,getToken}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js";
import{getFirestore,doc,getDoc,setDoc,updateDoc,addDoc,deleteDoc,collection,query,where,onSnapshot,serverTimestamp,arrayUnion}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig={apiKey:"AIzaSyBflQ8t3YsGtqFfA-hNIk7QWl97gftW0jo",authDomain:"catatan-kita-a00cf.firebaseapp.com",projectId:"catatan-kita-a00cf",appId:"1:1092683833317:web:09399e5af611ab5399190c"};
const VAPID_KEY="BEbadganhpKG_N-nw0MmLHfZwTxscTo3raInuEw7XgzhTDTaGonIpQ0GGq7PcCxJO6InkhjEf93O5XuNJNup9bg";
const RAMADAN=[{h:1447,start:"2026-02-18",end:"2026-03-19"},{h:1448,start:"2027-02-08",end:"2027-03-09"}];

const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const iso=d=>d.toLocaleDateString("sv");
const fmt=s=>new Date(s+"T00:00").toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
const th=()=>localStorage.getItem("qk-theme")||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");
const applyTheme=()=>{document.documentElement.dataset.theme=th()};
const PIN_LEN=4;
const pinOn=()=>!!localStorage.getItem("qk-pin");
const hashPin=async(p,salt)=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(salt+p)))].map(b=>b.toString(16).padStart(2,"0")).join("");
let fails=0,lockUntil=0,hiddenAt=0;
const st={user:null,couple:null,entries:[],view:"home",month:new Date(),pin:pinOn()?{mode:"unlock",buf:"",first:"",msg:""}:null};
const pad=(mode,msg="")=>{st.pin={mode,buf:"",first:"",msg};$("#dlg").close?.();render()};
const ls=(a,l,on)=>`<div class="row"><div>${l}</div><button class="sw ${on?"on":""}" data-a="${a}" aria-pressed="${on}" aria-label="${l}"></button></div>`;
function padHTML(){
  const p=st.pin,T={unlock:"Masukkan PIN",set1:"Buat PIN baru",set2:"Ulangi PIN",off:"Masukkan PIN untuk menonaktifkan"}[p.mode];
  const keys=[1,2,3,4,5,6,7,8,9].map(k=>`<button class="soft" data-a="key" data-k="${k}">${k}</button>`).join("");
  const left=p.mode==="unlock"?"<div></div>":`<button class="soft" data-a="cancel">Batal</button>`;
  return`<main style="text-align:center"><h1>Catatan Kita</h1><p>${T}</p><div style="font-size:30px;letter-spacing:12px;min-height:44px" role="status" aria-label="${p.buf.length} dari ${PIN_LEN} digit">${"●".repeat(p.buf.length)}${"○".repeat(PIN_LEN-p.buf.length)}</div><small>${esc(p.msg)}</small><div class="pad">${keys}${left}<button class="soft" data-a="key" data-k="0">0</button><button class="soft" data-a="key" data-k="del" aria-label="Hapus digit">&#9003;</button></div>${p.mode==="unlock"?`<button class="soft" data-a="forgot">Lupa PIN? Keluar</button>`:""}</main>`;
}
async function submitPin(){
  const p=st.pin,[salt,h]=(localStorage.getItem("qk-pin")||":").split(":");
  if(p.mode==="unlock"||p.mode==="off"){
    if(await hashPin(p.buf,salt)===h){fails=0;if(p.mode==="off")localStorage.removeItem("qk-pin");st.pin=null;return render()}
    if(++fails>=5){fails=0;lockUntil=Date.now()+3e4;return pad(p.mode,"Terlalu banyak percobaan. Coba lagi 30 detik.")}
    return pad(p.mode,"PIN salah");
  }
  if(p.mode==="set1"){st.pin={...p,mode:"set2",first:p.buf,buf:"",msg:""};return render()}
  if(p.buf!==p.first)return pad("set1","PIN tidak sama, ulangi");
  const salt2=crypto.randomUUID();
  localStorage.setItem("qk-pin",salt2+":"+await hashPin(p.buf,salt2));
  st.pin=null;render();
}

document.addEventListener("visibilitychange",()=>{
  if(document.hidden)hiddenAt=Date.now();
  else if(pinOn()&&hiddenAt&&!st.pin&&Date.now()-hiddenAt>3e4)pad("unlock");
});
let offC=()=>{},offE=()=>{};
const owner=()=>st.couple?.ownerUid===st.user?.uid;
const canHaid=()=>owner()||st.couple?.shareHaid;
const add=x=>addDoc(collection(db,"couples",st.couple.id,"entries"),{...x,by:st.user.uid,createdAt:serverTimestamp()});
const ic={home:"M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",cal:"M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4",hist:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",sets:"M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3"};

async function boot(u){
  offC();offE();st.user=u;st.couple=null;st.entries=[];
  if(!u)return render();
  const s=await getDoc(doc(db,"users",u.uid)),cid=s.exists()?s.data().coupleId:null;
  if(!cid)return render();
  offC=onSnapshot(doc(db,"couples",cid),d=>{
    const p=st.couple;st.couple={id:cid,...d.data()};
    if(!p||p.shareHaid!==st.couple.shareHaid)watchEntries();
    render();
  });
}

function watchEntries(){
  offE();const b=collection(db,"couples",st.couple.id,"entries");
  const q=canHaid()?query(b):query(b,where("type","in",["debt","qadha"]));
  offE=onSnapshot(q,s=>{st.entries=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.date.localeCompare(a.date));render()});
}
const stats=()=>{
  const debt=st.entries.filter(e=>e.type==="debt").reduce((a,e)=>a+e.days,0),paid=st.entries.filter(e=>e.type==="qadha").length;
  return{debt,paid,left:Math.max(0,debt-paid)};
};

function predict(){
  const D=864e5,ymd=ms=>new Date(ms).toISOString().slice(0,10);
  const hs=st.entries.filter(e=>e.type==="haid").sort((a,b)=>a.date.localeCompare(b.date));
  const gaps=hs.slice(1).map((e,i)=>Math.round((Date.parse(e.date)-Date.parse(hs[i].date))/D)).filter(g=>g>=15&&g<=60);
  if(!gaps.length)return null;
  const avg=Math.round(gaps.reduce((a,b)=>a+b,0)/gaps.length);
  const len=Math.round(hs.reduce((a,e)=>a+(Date.parse(e.end)-Date.parse(e.date))/D+1,0)/hs.length);
  const t=iso(new Date());let s=Date.parse(hs.at(-1).date)+avg*D;

  for(let i=0;i<24&&ymd(s+(len-1)*D)<t;i++)s+=avg*D;
  return{start:ymd(s),end:ymd(s+(len-1)*D),avg};
}
const V={
  home(){
    const{debt,paid,left}=stats(),t=iso(new Date()),done=st.entries.some(e=>e.type==="qadha"&&e.date===t);
    const nr=RAMADAN.find(r=>r.start>t),dl=nr?Math.ceil((new Date(nr.start)-new Date(t))/864e5):null;
    return`<h1>Catatan Kita</h1><div class="card hero"><svg width="176" height="176" viewBox="0 0 176 176" aria-hidden="true"><circle cx="88" cy="88" r="74" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="14"/><circle cx="88" cy="88" r="74" fill="none" stroke="#FFE3EC" stroke-width="14" stroke-linecap="round" stroke-dasharray="${debt?465*paid/debt:0} 465" transform="rotate(-90 88 88)"/><text x="88" y="102" text-anchor="middle" font-size="48" font-weight="800" fill="#fff">${left}</text></svg><div>hari tersisa · ${paid} dari ${debt} dibayar</div><button class="pri full" data-a="qadha" ${done||!left?"disabled":""}>${done?"Sudah dicatat hari ini":"Puasa qadha hari ini"}</button></div><div class="card"><small>Ramadan berikutnya</small>${dl!==null?"± "+dl+" hari lagi":"-"}</div><button class="soft full" data-a="debt">+ Tambah hutang puasa</button>`;
  },
  cal(){
    const m=st.month,y=m.getFullYear(),mo=m.getMonth(),first=(new Date(y,mo,1).getDay()+6)%7,n=new Date(y,mo+1,0).getDate(),t=iso(new Date());
    const q=new Set(st.entries.filter(e=>e.type==="qadha").map(e=>e.date)),h=new Set(),P=new Set(),pr=canHaid()?predict():null;
    if(pr)for(let d=new Date(pr.start+"T00:00"),E=new Date(pr.end+"T00:00");d<=E;d.setDate(d.getDate()+1))P.add(iso(d));
    st.entries.filter(e=>e.type==="haid").forEach(e=>{for(let d=new Date(e.date+"T00:00"),E=new Date(e.end+"T00:00");d<=E;d.setDate(d.getDate()+1))h.add(iso(d))});
    let c=["Sen","Sel","Rab","Kam","Jum","Sab","Min"].map(d=>`<div><small>${d}</small></div>`).join("")+"<div></div>".repeat(first);
    for(let i=1;i<=n;i++){const k=iso(new Date(y,mo,i));c+=`<div class="${q.has(k)?"q":h.has(k)?"h":""} ${k===t?"td":""}"${!q.has(k)&&!h.has(k)&&P.has(k)?' style="border:2px dotted #7E4BC9"':""}>${i}</div>`}
    return`<h1>${m.toLocaleDateString("id-ID",{month:"long",year:"numeric"})}</h1><div class="card"><div class="g">${c}</div></div>${canHaid()?`<div class="card"><small>Perkiraan haid berikutnya</small>${pr?`${fmt(pr.start)} - ${fmt(pr.end)}<small>Rata-rata siklus ${pr.avg} hari. Garis titik-titik = perkiraan, garis putus-putus = tercatat.</small>`:"Catat minimal 2 siklus haid untuk melihat perkiraan."}</div>`:""}<div class="row"><button class="soft" data-a="mo" data-d="-1" aria-label="Bulan sebelumnya">&lsaquo;</button><button class="soft" data-a="mo" data-d="1" aria-label="Bulan berikutnya">&rsaquo;</button></div>${owner()?`<button class="pri full" data-a="haid">+ Catat haid</button>`:""}`;
  },
  hist(){
    const L={qadha:"Qadha dibayar",haid:"Haid"};
    return`<h1>Riwayat</h1><div class="card">${st.entries.map(e=>`<div class="row"><div><b>${e.type==="debt"?"Hutang +"+e.days+" hari":L[e.type]}</b><small>${fmt(e.date)} ${esc(e.note||"")}</small></div>${e.by===st.user.uid||owner()?`<button class="soft" data-a="del" data-id="${e.id}">Hapus</button>`:""}</div>`).join("")||"Belum ada catatan."}</div>`;
  },
  sets(){
    const c=st.couple,sw=(k,l)=>`<div class="row"><div>${l}</div><button class="sw ${c[k]?"on":""}" data-a="tg" data-k="${k}" ${owner()?"":"disabled"} aria-pressed="${!!c[k]}" aria-label="${l}"></button></div>`;
    return`<h1>Pengaturan</h1><div class="card"><div class="row"><div><b>${c.partnerUid?"Terhubung dengan pasangan":"Menunggu pasangan"}</b>${c.partnerUid?"":`<small>Kode undangan: ${esc(c.inviteCode)}</small>`}</div></div>${sw("shareHaid","Pasangan melihat detail haid")}${sw("partnerCanLog","Pasangan boleh mencatat puasa")}</div><div class="card">${ls("theme","Mode gelap (di HP ini)",th()==="dark")}${ls("pin","Kunci PIN (di HP ini)",pinOn())}</div><button class="pri full" data-a="notif">Aktifkan notifikasi di HP ini</button><button class="soft full" data-a="out">Keluar (${esc(st.user.displayName)})</button>`;
  }
};
function render(){
  const a=$("#app");
  if(st.pin)return a.innerHTML=padHTML();
  if(!st.user)return a.innerHTML=`<main><h1>Catatan Kita</h1><div class="card">Catat hutang puasa bersama pasangan.</div><button class="pri full" data-a="login">Masuk dengan Google</button></main>`;
  if(!st.couple)return a.innerHTML=`<main><h1>Mulai</h1><div class="card"><button class="pri full" data-a="create">Buat ruang baru</button><p>atau gabung dengan kode undangan:</p><input id="code" placeholder="Kode undangan" autocapitalize="characters"><button class="soft full" data-a="join">Gabung</button></div></main>`;
  const N=[["home","Beranda"],["cal","Kalender"],["hist","Riwayat"],["sets","Pengaturan"]];
  a.innerHTML=`<main>${V[st.view]()}</main><nav>${N.map(([v,l])=>`<button class="${st.view===v?"on":""}" data-a="nav" data-v="${v}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ic[v==="cal"?"cal":v]}"/></svg>${l}</button>`).join("")}</nav>`;
}
const A={
  login:()=>signInWithPopup(auth,new GoogleAuthProvider()),
  out:()=>signOut(auth),
  nav:d=>{st.view=d.v;render()},
  mo:d=>{st.month=new Date(st.month.getFullYear(),st.month.getMonth()+ +d.d,1);render()},
  qadha:()=>add({type:"qadha",date:iso(new Date()),days:1}),
  debt:()=>{const n=parseInt(prompt("Berapa hari hutang puasa?"),10);if(n>0)return add({type:"debt",date:iso(new Date()),days:n,note:prompt("Catatan (opsional)")||""})},
  haid:()=>$("#dlg").showModal(),
  theme:()=>{localStorage.setItem("qk-theme",th()==="dark"?"light":"dark");applyTheme();render()},
  pin:()=>pad(pinOn()?"off":"set1"),
  cancel:()=>{st.pin=null;render()},
  forgot:()=>{if(confirm("Keluar dan hapus PIN di HP ini? Kamu perlu login Google lagi.")){localStorage.removeItem("qk-pin");st.pin=null;return signOut(auth)}},
  async key(d){
    const p=st.pin;if(!p||Date.now()<lockUntil)return;
    if(d.k==="del")p.buf=p.buf.slice(0,-1);else if(p.buf.length<PIN_LEN)p.buf+=d.k;
    p.msg="";
    if(p.buf.length===PIN_LEN)return submitPin();
    render();
  },
 
  async notif(){
    if(!("Notification"in window))return alert("Browser ini belum mendukung notifikasi");
    if(await Notification.requestPermission()!=="granted")return alert("Izin notifikasi ditolak");
    const reg=await navigator.serviceWorker.ready;
    const token=await getToken(getMessaging(app),{vapidKey:VAPID_KEY,serviceWorkerRegistration:reg});
    await setDoc(doc(db,"users",st.user.uid),{fcmToken:token},{merge:true});
    alert("Notifikasi aktif di HP ini");
  },
  del:d=>confirm("Hapus catatan ini?")&&deleteDoc(doc(db,"couples",st.couple.id,"entries",d.id)),
  tg:d=>updateDoc(doc(db,"couples",st.couple.id),{[d.k]:!st.couple[d.k]}),
  async create(){
    const id=crypto.randomUUID(),code=Math.random().toString(36).slice(2,8).toUpperCase(),u=st.user.uid;
    await setDoc(doc(db,"couples",id),{ownerUid:u,partnerUid:null,members:[u],inviteCode:code,shareHaid:false,partnerCanLog:true});
    await setDoc(doc(db,"invites",code),{coupleId:id});
    await setDoc(doc(db,"users",u),{coupleId:id});
    boot(st.user);
  },
  async join(){
    const code=$("#code").value.trim().toUpperCase(),u=st.user.uid,inv=await getDoc(doc(db,"invites",code));
    if(!inv.exists())return alert("Kode tidak ditemukan");
    const id=inv.data().coupleId;
    await updateDoc(doc(db,"couples",id),{partnerUid:u,members:arrayUnion(u)});
    await setDoc(doc(db,"users",u),{coupleId:id});
    boot(st.user);
  }
};
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b)Promise.resolve(A[b.dataset.a]?.(b.dataset)).catch(x=>alert(x.message))});
$("#hf").onsubmit=async e=>{
  e.preventDefault();const s=$("#hs").value,en=$("#he").value;
  if(en<s)return alert("Tanggal selesai harus setelah tanggal mulai");
  try{
    await add({type:"haid",date:s,end:en,note:""});$("#dlg").close();
    let n=0;for(let d=new Date(s+"T00:00"),E=new Date(en+"T00:00");d<=E;d.setDate(d.getDate()+1)){const k=iso(d);if(RAMADAN.some(r=>k>=r.start&&k<=r.end))n++}
    if(n&&confirm(`${n} hari haid jatuh di bulan Ramadan. Tambahkan ke hutang puasa?`))await add({type:"debt",date:s,days:n,note:"Haid saat Ramadan"});
  }catch(x){alert(x.message)}
};
onAuthStateChanged(auth,boot);
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");


