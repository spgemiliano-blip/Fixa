// Lista los últimos pagos de prueba (sitio de pruebas, fixa-813d7) para la validación de Transbank.
// Uso: node functions/pagos-qa.js
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "fixa-813d7" });
(async () => {
  const s = await admin.firestore().collection("pagos").orderBy("creado", "desc").limit(15).get();
  if (s.empty) return console.log("No hay pagos de prueba.");
  s.docs.forEach((d, i) => { const p = d.data();
    const f = p.creado && p.creado.toDate ? p.creado.toDate().toLocaleString("es-CL", { timeZone: "America/Santiago" }) : "";
    console.log(`\n#${i + 1}  ${f}`);
    console.log(`  Orden de compra: ${d.id}`);
    console.log(`  Monto: $${p.monto}   Estado: ${p.estado}${p.autorizacion ? "   Autorización: " + p.autorizacion : ""}${p.tarjeta ? "   Tarjeta: ****" + p.tarjeta : ""}${p.tipoPago ? "   Tipo: " + p.tipoPago : ""}${p.reembolsado ? "   Reembolsado: $" + p.reembolsado : ""}`);
    console.log(`  Token: ${p.token || ""}`);
  });
})().catch((e) => console.error("Error:", e.message));
