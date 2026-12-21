// Crea o actualiza la insignia pública (insignias/{uid}) de quienes ya estaban verificados.
// Uso en Cloud Shell: node functions/insignias.js            → muestra cuántas crearía
//                     node functions/insignias.js --si       → las crea
const admin = require("firebase-admin");
admin.initializeApp({ projectId: process.argv.includes("--qa") ? "fixa-813d7" : "fixa-42cbb" });
const db = admin.firestore();
(async () => {
  const s = await db.collection("verificaciones").where("verificado", "==", true).get();
  console.log("Verificados:", s.size);
  if (!process.argv.includes("--si")) return console.log("Para crearlas: node functions/insignias.js --si");
  for (const d of s.docs) await db.doc("insignias/" + d.id).set({ nombre: d.data().nombre || "", f: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  // Marca quién ya tiene foto de perfil aprobada (para que su perfil aparezca a quien no ha iniciado sesión)
  const f = await db.collection("fotos").get();
  for (const d of f.docs) await db.doc("insignias/" + d.id).set({ foto: true }, { merge: true });
  console.log("Fotos marcadas:", f.size);
  console.log("Listo: insignias creadas.");
})().catch((e) => console.error("Error:", e.message));
