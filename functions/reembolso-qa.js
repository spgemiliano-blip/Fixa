// Reembolso (anulación) de un pago de PRUEBA en el ambiente de integración de Transbank, para la validación.
// Uso: node functions/reembolso-qa.js ORDEN_DE_COMPRA            -> reembolso total
//      node functions/reembolso-qa.js ORDEN_DE_COMPRA 1000       -> reembolso parcial de $1.000
const https = require("https");
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "fixa-813d7" });
const db = admin.firestore();
const H = { "Tbk-Api-Key-Id": "597055555532", "Tbk-Api-Key-Secret": "579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C" };
const llamar = (ruta, cuerpo) => new Promise((ok) => {
  const b = JSON.stringify(cuerpo);
  const r = https.request({ hostname: "webpay3gint.transbank.cl", path: "/rswebpaytransaction/api/webpay/v1.2/transactions" + ruta, method: "POST",
    headers: { ...H, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Fixa/1.0", "Content-Length": Buffer.byteLength(b) }, timeout: 20000 },
    (res) => { let t = ""; res.on("data", (c) => t += c); res.on("end", () => ok({ s: res.statusCode, t })); });
  r.on("error", (e) => ok({ s: 0, t: e.message })); r.write(b); r.end();
});
(async () => {
  const [orden, montoArg] = process.argv.slice(2);
  if (!orden) return console.log("Falta la orden de compra. Ej: node functions/reembolso-qa.js FX123ABC");
  const ref = db.doc("pagos/" + orden), s = await ref.get();
  if (!s.exists) return console.log("No encontré esa orden de compra.");
  const p = s.data();
  if (p.estado !== "pagado") return console.log("Ese pago no está aprobado (estado: " + p.estado + "). Usa uno aprobado.");
  const monto = montoArg ? Number(montoArg) : p.monto;
  const r = await llamar("/" + encodeURIComponent(p.token) + "/refunds", { amount: monto });
  console.log("Respuesta de Transbank:", r.s, r.t);
  if (r.s === 200) {
    await ref.set({ reembolsado: (p.reembolsado || 0) + monto, estado: monto >= p.monto ? "reembolsado" : "pagado" }, { merge: true });
    console.log(`\nListo: reembolso ${monto >= p.monto ? "TOTAL" : "PARCIAL"} de $${monto}.\nToken para el formulario: ${p.token}`);
  }
})().catch((e) => console.error("Error:", e.message));
