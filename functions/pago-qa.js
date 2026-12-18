// Pago de prueba hecho desde Cloud Shell (para cuando el firewall de Transbank bloquea a Cloud Functions).
// Uso: node functions/pago-qa.js        → crea el pago, muestra el link, espera y lo confirma solo.
// Solo para el sitio de pruebas (fixa-813d7, ambiente de integración de Transbank).
const https = require("https");
const crypto = require("crypto");
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "fixa-813d7" });
const db = admin.firestore();
const H = { "Tbk-Api-Key-Id": "597055555532", "Tbk-Api-Key-Secret": "579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C" };
const RETORNO = "https://us-central1-fixa-813d7.cloudfunctions.net/webpayRetorno";
const PLANES = { pro: 3990, dst: 8990 };
const api = (ruta, metodo, cuerpo) => new Promise((ok) => {
  const b = cuerpo ? JSON.stringify(cuerpo) : "";
  const r = https.request({ hostname: "webpay3gint.transbank.cl", path: "/rswebpaytransaction/api/webpay/v1.2/transactions" + ruta, method: metodo, timeout: 20000,
    headers: { ...H, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Fixa/1.0", "Content-Length": Buffer.byteLength(b) } },
  (res) => { let t = ""; res.on("data", (c) => t += c); res.on("end", () => { let d = {}; try { d = JSON.parse(t); } catch (e) { d = { texto: t.slice(0, 120) }; } ok({ s: res.statusCode, d }); }); });
  r.on("timeout", () => r.destroy(new Error("tiempo agotado")));
  r.on("error", (e) => ok({ s: 0, d: { error: e.message } })); if (b) r.write(b); r.end();
});
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
(async () => {
  const plan = PLANES[process.argv[2]] ? process.argv[2] : "pro";
  const ult = await db.collection("pagos").orderBy("creado", "desc").limit(1).get();
  if (ult.empty) return console.log("No encontré pagos anteriores para saber tu usuario.");
  const uid = ult.docs[0].data().uid;
  const orden = "FX" + Date.now().toString(36).toUpperCase() + crypto.randomBytes(3).toString("hex").toUpperCase();
  let r;
  for (let i = 0; i < 5; i++) {
    r = await api("", "POST", { buy_order: orden, session_id: uid.slice(0, 61), amount: PLANES[plan], return_url: RETORNO });
    if (r.s === 200) break;
    await espera(2000);
  }
  if (r.s !== 200 || !r.d.token) return console.log("Transbank no dejó crear el pago (" + r.s + "). Intenta de nuevo en unos minutos.");
  const token = r.d.token;
  const ref = db.doc("pagos/" + orden);
  await ref.set({ uid, plan, monto: PLANES[plan], estado: "creado", token, ambiente: "pruebas", desdeShell: true,
    creado: admin.firestore.FieldValue.serverTimestamp() });
  console.log("\nAbre este link en Safari (mantén apretado → Abrir en pestaña nueva):\n\n" + r.d.url + "?token_ws=" + token + "\n");
  console.log("Haz el pago en Webpay. No cierres esto: cuando vuelvas, lo confirmo aquí solo (hasta 15 min)…");
  const fin = Date.now() + 15 * 60000;
  while (Date.now() < fin) {
    await espera(6000);
    const d = (await ref.get()).data() || {};
    if (d.estado === "anulado" || d.estado === "timeout") return console.log("\nListo: quedó como " + d.estado.toUpperCase() + ".");
    if (d.estado === "pagado" || d.estado === "rechazado") return console.log("\nListo: quedó como " + d.estado.toUpperCase() + (d.tipoPago ? " (" + d.tipoPago + ")" : "") + ".");
    let c = await api("/" + token, "PUT");
    if (c.s !== 200) {
      const st = await api("/" + token, "GET");
      if (st.s !== 200 || !st.d.status || st.d.status === "INITIALIZED") continue; // todavía no paga
      c = st;
    }
    const t = c.d;
    const ok = t.status === "AUTHORIZED" && t.response_code === 0 && Number(t.amount) === PLANES[plan];
    await ref.set(ok
      ? { estado: "pagado", autorizacion: t.authorization_code || null, tarjeta: (t.card_detail || {}).card_number || null,
          tipoPago: t.payment_type_code || null, fechaTbk: t.transaction_date || null, actualizado: admin.firestore.FieldValue.serverTimestamp() }
      : { estado: "rechazado", respuesta: t.response_code ?? null, tbkEstado: t.status || null, actualizado: admin.firestore.FieldValue.serverTimestamp() },
    { merge: true });
    return console.log("\nListo: quedó como " + (ok ? "PAGADO (" + t.payment_type_code + ")" : "RECHAZADO") + ".");
  }
  console.log("\nPasaron 15 minutos sin respuesta. Corre el comando de nuevo para otro pago.");
})().catch((e) => console.error("Error:", e.message));
