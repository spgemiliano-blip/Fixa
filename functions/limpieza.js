// Revisión de datos de prueba en la base real (solo lectura). Uso: node functions/limpieza.js
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "fixa-42cbb" });
const db = admin.firestore();
(async () => {
  console.log("=== COLECCIONES (documentos) ===");
  for (const c of await db.listCollections()) {
    const n = (await c.count().get()).data().count;
    console.log(c.id.padEnd(16), n);
  }
  console.log("\n=== PERFILES (ofertas) ===");
  const of = await db.collection("ofertas").get();
  of.docs.forEach((d, i) => { const o = d.data();
    console.log(`${String(i + 1).padStart(2)}. ${(o.nombre || "(sin nombre)").padEnd(22)} ${(o.comuna || "").padEnd(16)} ${o.ejemplo ? "EJEMPLO " : ""}${d.id}`); });
  console.log("\n=== CUENTAS ===");
  let t;
  try {
    const r = await admin.auth().listUsers(1000);
    r.users.forEach((u, i) => console.log(`${String(i + 1).padStart(2)}. ${(u.email || "(sin correo)").padEnd(34)} creada ${u.metadata.creationTime.slice(5, 16)}  ${u.uid}`));
  } catch (e) { console.log("No pude leer las cuentas:", e.message); }
})().catch((e) => console.error("Error:", e.message));
