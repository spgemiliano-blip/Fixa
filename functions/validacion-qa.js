// Prepara la validación de Transbank: ordena los pagos de prueba de las últimas horas, hace los 2 reembolsos
// y muestra cada token con el nombre del campo del formulario. Uso: node functions/validacion-qa.js
const https = require("https");
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "fixa-813d7" });
const db = admin.firestore();
const H = { "Tbk-Api-Key-Id": "597055555532", "Tbk-Api-Key-Secret": "579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C" };
const reembolsar = (token, amount) => new Promise((ok) => {
  const b = JSON.stringify({ amount });
  const r = https.request({ hostname: "webpay3gint.transbank.cl", path: "/rswebpaytransaction/api/webpay/v1.2/transactions/" + token + "/refunds", method: "POST",
    headers: { ...H, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Fixa/1.0", "Content-Length": Buffer.byteLength(b) }, timeout: 20000 },
    (res) => { let t = ""; res.on("data", (c) => t += c); res.on("end", () => ok({ s: res.statusCode, t })); });
  r.on("error", (e) => ok({ s: 0, t: e.message })); r.write(b); r.end();
});
(async () => {
  const horas = Number(process.argv[2] || 12);
  const desde = admin.firestore.Timestamp.fromMillis(Date.now() - horas * 3600000);
  const s = await db.collection("pagos").where("creado", ">=", desde).orderBy("creado", "asc").get();
  const P = s.docs.map((d) => ({ id: d.id, ref: d.ref, ...d.data() }));
  const ap = P.filter((p) => (p.estado === "pagado" || p.estado === "reembolsado") && p.tipoPago === "VN");
  const cuotas = P.filter((p) => (p.estado === "pagado" || p.estado === "reembolsado") && p.tipoPago && !["VN", "VD", "VP"].includes(p.tipoPago));
  const deb = P.filter((p) => p.estado === "pagado" && p.tipoPago === "VD");
  const rech = P.filter((p) => p.estado === "rechazado");
  const anul = P.filter((p) => p.estado === "anulado");
  const creado = P.filter((p) => p.estado === "timeout"); // volvió solo a Fixa tras 10 minutos sin tocar el formulario
  const falta = [];
  if (ap.length < 3) falta.push("3 pagos con crédito aprobados sin cuotas (hay " + ap.length + ")");
  if (!cuotas.length) falta.push("1 pago con cuotas"); if (!deb.length) falta.push("1 pago con débito aprobado");
  if (rech.length < 2) falta.push("2 pagos rechazados (crédito y después débito)"); if (!anul.length) falta.push("1 pago anulado");
  if (!creado.length) falta.push("1 pago con timeout (abrir Webpay, no tocar nada 10 minutos y esperar que vuelva solo a Fixa)");
  if (falta.length) return console.log("Faltan pagos:\n- " + falta.join("\n- "));
  // Siempre los más nuevos (Transbank no acepta un token ya enviado).
  // Crédito aprobado: el más nuevo sin reembolso. Reembolsos: los más nuevos ya reembolsados, o si no hay, otros sin reembolso.
  const ult = (a) => a[a.length - 1];
  const p1 = ult(ap.filter((p) => !p.reembolsado));
  const libres = ap.filter((p) => !p.reembolsado && p !== p1);
  const p2 = ult(ap.filter((p) => p.reembolsado === 1000)) || libres.pop();
  const p3 = ult(ap.filter((p) => p.estado === "reembolsado")) || libres.pop();
  if (!p1 || !p2 || !p3) return console.log("Faltan pagos con crédito aprobados sin cuotas: haz otro.");
  for (const [p, m, tipo] of [[p2, 1000, "parcial"], [p3, p3.monto, "total"]]) {
    if (p.reembolsado) { console.log(`Reembolso ${tipo} ya hecho antes.`); continue; }
    const r = await reembolsar(p.token, m);
    console.log(`Reembolso ${tipo} ($${m}):`, r.s === 200 ? "OK" : "ERROR " + r.s + " " + r.t);
    if (r.s === 200) await p.ref.set({ reembolsado: m, estado: tipo === "total" ? "reembolsado" : "pagado" }, { merge: true });
  }
  const filas = [
    ["Transacción aprobada crédito", p1], ["Transacción aprobada con cuotas", cuotas[cuotas.length - 1]], ["Transacción aprobada débito", deb[deb.length - 1]],
    ["Transacción rechazada crédito", rech[rech.length - 2]], ["Transacción rechazada débito", rech[rech.length - 1]],
    ["Transacción anulada desde formulario", anul[anul.length - 1]], ["Transacción reembolsada monto parcial", p2],
    ["Transacción reembolsada monto total", p3], ["Transacción timeout desde formulario", creado[creado.length - 1]]
  ];
  console.log("\n===== TOKENS PARA EL FORMULARIO =====");
  for (const [n, p] of filas) console.log(`\n${n}:\n${p.token}`);
})().catch((e) => console.error("Error:", e.message));
