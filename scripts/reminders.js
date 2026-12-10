// Daily reminder job (run by GitHub Actions). Reads Firestore with the Admin SDK and sends data-only FCM messages.
// This repo may be public: never log entry contents, names or message text.
import admin from "firebase-admin";

admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore();

// Keep in sync with RAMADAN in app.js.
const RAMADAN=[{start:"2026-02-18"},{start:"2027-02-08"}];

const DAY=864e5;
const today=new Date(Date.now()+7*36e5).toISOString().slice(0,10); // current date in WIB (UTC+7)
const at=n=>new Date(Date.parse(today)+n*DAY).toISOString().slice(0,10);
const diff=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY);
const tomorrowDow=new Date(Date.parse(at(1))).getUTCDay(); // 1 = Monday, 4 = Thursday

let sent=0;
for(const c of (await db.collection("couples").get()).docs){
  const couple=c.data();
  const es=(await c.ref.collection("entries").get()).docs.map(d=>d.data());
  const debt=es.filter(e=>e.type==="debt").reduce((a,e)=>a+e.days,0);
  const left=Math.max(0,debt-es.filter(e=>e.type==="qadha").length);
  const everyone=couple.members,msgs=[];

  if(left>0&&(tomorrowDow===1||tomorrowDow===4))
    msgs.push({to:everyone,title:"Qadha besok?",body:`Besok hari ${tomorrowDow===1?"Senin":"Kamis"}. Sisa hutang puasa ${left} hari.`});

  const nr=RAMADAN.find(r=>r.start>today);
  if(left>0&&nr&&[30,14,7,3,1].includes(diff(today,nr.start)))
    msgs.push({to:everyone,title:"Ramadan makin dekat",body:`${diff(today,nr.start)} hari lagi. Sisa hutang puasa ${left} hari.`});

  // Predicted next cycle start = last start + average gap between recorded starts.
  const starts=es.filter(e=>e.type==="haid").map(e=>e.date).sort();
  if(starts.length>=2){
    const gaps=starts.slice(1).map((s,i)=>diff(starts[i],s));
    const next=new Date(Date.parse(starts.at(-1))+Math.round(gaps.reduce((a,b)=>a+b,0)/gaps.length)*DAY).toISOString().slice(0,10);
    if(diff(today,next)===2)
      msgs.push({to:couple.shareHaid?everyone:[couple.ownerUid],title:"Pengingat",body:"Perkiraan haid sekitar 2 hari lagi."});
  }

  const users=(await db.collection("users").where("coupleId","==",c.id).get()).docs;
  for(const m of msgs)for(const u of users){
    const token=u.data().fcmToken;
    if(!token||!m.to.includes(u.id))continue;
    try{await admin.messaging().send({token,data:{title:m.title,body:m.body}});sent++}
    catch(e){
      // Drop tokens that are no longer valid so they are not retried every day.
      if(/not-registered|invalid-argument/.test(e.code))await u.ref.update({fcmToken:admin.firestore.FieldValue.delete()});
      else console.error("send failed:",e.code);
    }
  }
}
console.log(`done, notifications sent: ${sent}`);
