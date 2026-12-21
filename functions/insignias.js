// Crea la insignia pública (insignias/{uid}) de quienes ya estaban verificados.
// Uso en Cloud Shell: node functions/insignias.js            → muestra cuántas crearía
//                     node functions/insignias.js --si       → las crea
const admin = require("firebase-admin");
admin.initializeApp({ projectId: process.argv.includes("--qa") ? "fixa-813d7" : "fixa-42cbb" });
const db = admin.firestore();
(async () => {
  const s = await db.collection("verificaciones").where("verificado", "==", true).get();
  console.log("Verificados:", s.size);
  if (!process.argv.includes("--si")) return console.log("Para crearlas: node functions/insignias.js --si");
  for (const d of s.docs) await db.doc("insignias/" + d.id).set({ nombre: d.data().nombre || "", f: admin.firestore.FieldValue.serverTimestamp() });
  console.log("Listo: insignias creadas.");
})().catch((e) => console.error("Error:", e.message));
