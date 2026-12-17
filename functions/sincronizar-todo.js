// Arma por primera vez las bandejas de los vecinos (bandeja/), las respuestas de cada cliente (miresp/)
// y los contadores públicos (stats/) a partir de los datos que ya existen. Desde ahora el servidor los mantiene solo.
// Uso: node functions/sincronizar-todo.js        -> solo muestra lo que haría
//      node functions/sincronizar-todo.js --si   -> lo hace de verdad
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "fixa-42cbb" });
const db = admin.firestore();
const DE_VERDAD = process.argv.includes("--si");
const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago" }).format(new Date());
(async () => {
  console.log(DE_VERDAD ? ">>> SINCRONIZANDO DE VERDAD" : ">>> SIMULACIÓN (no se escribe nada)");
  const bandeja = {}, miresp = {};
  for (const d of (await db.collection("trabajos").get()).docs) {
    for (const j of (d.data().items || [])) {
      if (!j || !j.id || !j.prov || j.prov === d.id) continue;
      (bandeja[j.prov] = bandeja[j.prov] || {})[d.id + "~" + j.id] = { ...j, _cli: d.id };
    }
  }
  const resp = {};
  for (const d of (await db.collection("resp").get()).docs) {
    const r = d.data() || {}; resp[d.id] = r;
    for (const [k, v] of Object.entries(r.t || {})) {
      const cli = k.split("~")[0]; if (!cli || cli === d.id || !v) continue;
      const m = miresp[cli] = miresp[cli] || { t: {}, ofp: {} };
      m.t[k] = { e: String(v.e || ""), prov: d.id };
    }
    for (const [k, v] of Object.entries(r.ofp || {})) {
      const owner = k.split("~")[0]; if (!owner || owner === d.id || !v) continue;
      const m = miresp[owner] = miresp[owner] || { t: {}, ofp: {} };
      (m.ofp[k] = m.ofp[k] || {})[d.id] = { t: String(v.t || "").slice(0, 500), f: String(v.f || "") };
    }
  }
  const provs = new Set([...Object.keys(bandeja), ...Object.keys(resp)]);
  for (const prov of provs) {
    const items = bandeja[prov] || {}, t = (resp[prov] || {}).t || {};
    let aceptados = 0, hechos = 0; const ocupado = [];
    for (const [k, j] of Object.entries(items)) {
      if (j.estado === "cancelado") continue;
      const e = (t[k] || {}).e || "";
      if (e === "aceptado" || e === "terminado") aceptados++;
      if (e === "terminado") hechos++;
      if (j.estado === "activo" && e !== "rechazado" && e !== "terminado" && /^\d{4}-\d{2}-\d{2}$/.test(j.fecha || "") && j.fecha >= hoy && j.hora) ocupado.push(j.fecha + " " + j.hora);
    }
    const llegadas = (await db.collection("chats").where("prov", "==", prov).where("llegada", "==", true).count().get()).data().count;
    console.log(`- vecino ${prov}: ${Object.keys(items).length} solicitudes, ${aceptados} aceptadas, ${hechos} hechas, ${llegadas} llegadas`);
    if (DE_VERDAD) {
      await db.doc("bandeja/" + prov).set({ items });
      await db.doc("stats/" + prov).set({ aceptados, hechos, llegadas, ocupado, act: admin.firestore.FieldValue.serverTimestamp() });
    }
  }
  for (const [cli, m] of Object.entries(miresp)) {
    console.log(`- cliente ${cli}: ${Object.keys(m.t).length} respuestas, ${Object.keys(m.ofp).length} pedidos con ofertas`);
    if (DE_VERDAD) await db.doc("miresp/" + cli).set(m);
  }
  console.log(DE_VERDAD ? "Listo." : "Para hacerlo: node functions/sincronizar-todo.js --si");
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
