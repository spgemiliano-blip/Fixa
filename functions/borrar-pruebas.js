// Borra los datos de prueba de la base real. Conserva "admin", "admins" y, del administrador, su cuenta, su perfil de vecino, su verificación y sus datos privados.
// Uso: node functions/borrar-pruebas.js        -> solo muestra lo que borraría
//      node functions/borrar-pruebas.js --si   -> borra de verdad
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "fixa-42cbb" });
const db = admin.firestore();
const ADMIN_EMAIL = "spgemiliano@gmail.com";
const CONSERVAR = new Set(["admin", "admins"]);
const DE_VERDAD = process.argv.includes("--si");
(async () => {
  console.log(DE_VERDAD ? ">>> BORRANDO DE VERDAD" : ">>> SIMULACIÓN (no se borra nada)");
  const adm = await admin.auth().getUserByEmail(ADMIN_EMAIL);
  const ADMIN_UID = adm.uid;
  console.log("Administrador:", ADMIN_EMAIL, ADMIN_UID);
  let total = 0;
  for (const c of await db.listCollections()) {
    if (CONSERVAR.has(c.id)) { console.log(c.id.padEnd(16), "se conserva"); continue; }
    const docs = (await c.get()).docs.filter((d) => !(d.id === ADMIN_UID && ["verificaciones", "privado", "ofertas"].includes(c.id)));
    console.log(c.id.padEnd(16), docs.length, "documentos");
    total += docs.length;
    if (DE_VERDAD) for (const d of docs) await db.recursiveDelete(d.ref);
  }
  const us = (await admin.auth().listUsers(1000)).users.filter((u) => u.uid !== ADMIN_UID);
  console.log("cuentas".padEnd(16), us.length, "(se conserva " + ADMIN_EMAIL + ")");
  if (DE_VERDAD && us.length) await admin.auth().deleteUsers(us.map((u) => u.uid));
  console.log(DE_VERDAD ? `Listo: se borraron ${total} documentos y ${us.length} cuentas.` : `Se borrarían ${total} documentos y ${us.length} cuentas.`);
})().catch((e) => console.error("Error:", e.message));
