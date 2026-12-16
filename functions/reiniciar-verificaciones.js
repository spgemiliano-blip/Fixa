// Anula las verificaciones hechas con Didit en modo de prueba (Sandbox) en la base real.
// Cada persona tendrá que verificarse de nuevo, ahora con su cédula o licencia real.
// Uso: node functions/reiniciar-verificaciones.js        -> solo muestra a quién reiniciaría
//      node functions/reiniciar-verificaciones.js --si   -> reinicia de verdad
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "fixa-42cbb" });
const db = admin.firestore();
const DE_VERDAD = process.argv.includes("--si");
(async () => {
  console.log(DE_VERDAD ? ">>> REINICIANDO DE VERDAD" : ">>> SIMULACIÓN (no se cambia nada)");
  const s = await db.collection("verificaciones").get();
  let n = 0;
  for (const d of s.docs) {
    const v = d.data();
    let quien = d.id;
    try { const u = await admin.auth().getUser(d.id); quien = (u.email || u.phoneNumber || d.id); } catch (e) {}
    console.log(`- ${quien} | estado: ${v.estado || "-"} | verificado: ${!!v.verificado} | nombre: ${v.nombre || "-"}`);
    if (DE_VERDAD) {
      await d.ref.set({ estado: "Reiniciada", verificado: false, nombre: admin.firestore.FieldValue.delete(),
        sessionId: admin.firestore.FieldValue.delete(), reiniciada: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    }
    n++;
  }
  const est = await db.doc("admin/estado").get();
  const man = (est.exists && est.data().verificados) || {};
  if (Object.keys(man).length) console.log("Verificados a mano por el admin (no se tocan):", Object.keys(man).length);
  console.log(DE_VERDAD ? `Listo: ${n} verificaciones reiniciadas.` : `Se reiniciarían ${n}. Para hacerlo: node functions/reiniciar-verificaciones.js --si`);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
