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
const st={user:null,couple:null,entries:[],view:"home",month:new Date()};
let offC=()=>{},offE=()=>{};
const owner=()=>st.couple?.ownerUid===st.user?.uid;
const canHaid=()=>owner()||st.couple?.shareHaid;
const add=x=>addDoc(collection(db,"couples",st.couple.id,"entries"),{...x,by:st.user.uid,createdAt:serverTimestamp()});
const ic={home:"M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",cal:"M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4",hist:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",sets:"M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3"};

// Sign-in state -> load the couple space -> live listeners.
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
// A partner without access only queries non-haid entries, which is what the rules allow.
function watchEntries(){
  offE();const b=collection(db,"couples",st.couple.id,"entries");
  const q=canHaid()?query(b):query(b,where("type","in",["debt","qadha"]));
  offE=onSnapshot(q,s=>{st.entries=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.date.localeCompare(a.date));render()});
}
const stats=()=>{
  const debt=st.entries.filter(e=>e.type==="debt").reduce((a,e)=>a+e.days,0),paid=st.entries.filter(e=>e.type==="qadha").length;
  return{debt,paid,left:Math.max(0,debt-paid)};
};
const V={
  home(){
    const{debt,paid,left}=stats(),t=iso(new Date()),done=st.entries.some(e=>e.type==="qadha"&&e.date===t);
    const nr=RAMADAN.find(r=>r.start>t),dl=nr?Math.ceil((new Date(nr.start)-new Date(t))/864e5):null;
    return`<h1>Catatan Kita</h1><div class="card hero"><svg width="176" height="176" viewBox="0 0 176 176" aria-hidden="true"><circle cx="88" cy="88" r="74" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="14"/><circle cx="88" cy="88" r="74" fill="none" stroke="#FFE3EC" stroke-width="14" stroke-linecap="round" stroke-dasharray="${debt?465*paid/debt:0} 465" transform="rotate(-90 88 88)"/><text x="88" y="102" text-anchor="middle" font-size="48" font-weight="800" fill="#fff">${left}</text></svg><div>hari tersisa · ${paid} dari ${debt} dibayar</div><button class="pri full" data-a="qadha" ${done||!left?"disabled":""}>${done?"Sudah dicatat hari ini":"Puasa qadha hari ini"}</button></div><div class="card"><small>Ramadan berikutnya</small>${dl!==null?"± "+dl+" hari lagi":"-"}</div><button class="soft full" data-a="debt">+ Tambah hutang puasa</button>`;
  },
  cal(){
    const m=st.month,y=m.getFullYear(),mo=m.getMonth(),first=(new Date(y,mo,1).getDay()+6)%7,n=new Date(y,mo+1,0).getDate(),t=iso(new Date());
    const q=new Set(st.entries.filter(e=>e.type==="qadha").map(e=>e.date)),h=new Set();
    st.entries.filter(e=>e.type==="haid").forEach(e=>{for(let d=new Date(e.date+"T00:00"),E=new Date(e.end+"T00:00");d<=E;d.setDate(d.getDate()+1))h.add(iso(d))});
    let c=["Sen","Sel","Rab","Kam","Jum","Sab","Min"].map(d=>`<div><small>${d}</small></div>`).join("")+"<div></div>".repeat(first);
    for(let i=1;i<=n;i++){const k=iso(new Date(y,mo,i));c+=`<div class="${q.has(k)?"q":h.has(k)?"h":""} ${k===t?"td":""}">${i}</div>`}
    return`<h1>${m.toLocaleDateString("id-ID",{month:"long",year:"numeric"})}</h1><div class="card"><div class="g">${c}</div></div><div class="row"><button class="soft" data-a="mo" data-d="-1" aria-label="Bulan sebelumnya">&lsaquo;</button><button class="soft" data-a="mo" data-d="1" aria-label="Bulan berikutnya">&rsaquo;</button></div>${owner()?`<button class="pri full" data-a="haid">+ Catat haid</button>`:""}`;
  },
  hist(){
    const L={qadha:"Qadha dibayar",haid:"Haid"};
    return`<h1>Riwayat</h1><div class="card">${st.entries.map(e=>`<div class="row"><div><b>${e.type==="debt"?"Hutang +"+e.days+" hari":L[e.type]}</b><small>${fmt(e.date)} ${esc(e.note||"")}</small></div>${e.by===st.user.uid||owner()?`<button class="soft" data-a="del" data-id="${e.id}">Hapus</button>`:""}</div>`).join("")||"Belum ada catatan."}</div>`;
  },
  sets(){
    const c=st.couple,sw=(k,l)=>`<div class="row"><div>${l}</div><button class="sw ${c[k]?"on":""}" data-a="tg" data-k="${k}" ${owner()?"":"disabled"} aria-pressed="${!!c[k]}" aria-label="${l}"></button></div>`;
    return`<h1>Pengaturan</h1><div class="card"><div class="row"><div><b>${c.partnerUid?"Terhubung dengan pasangan":"Menunggu pasangan"}</b>${c.partnerUid?"":`<small>Kode undangan: ${esc(c.inviteCode)}</small>`}</div></div>${sw("shareHaid","Pasangan melihat detail haid")}${sw("partnerCanLog","Pasangan boleh mencatat puasa")}</div><button class="pri full" data-a="notif">Aktifkan notifikasi di HP ini</button><button class="soft full" data-a="out">Keluar (${esc(st.user.displayName)})</button>`;
  }
};
function render(){
  const a=$("#app");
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
  // Ask for permission, get this device's FCM token and store it on the user doc for the reminder job.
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
// Save a haid entry, then offer to add overlapping Ramadan days to the fasting debt.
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
