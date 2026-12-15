// Prueba qué formato de llamada acepta el firewall de Transbank (ambiente de pruebas). Uso: node functions/probar-tbk.js
const https = require("https");
const H = { "Tbk-Api-Key-Id": "597055555532", "Tbk-Api-Key-Secret": "579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C" };
const llamar = (metodo, ruta, headers, cuerpo) => new Promise((ok) => {
  const r = https.request({ hostname: "webpay3gint.transbank.cl", path: "/rswebpaytransaction/api/webpay/v1.2/transactions" + ruta, method: metodo, headers, timeout: 20000 },
    (res) => { let t = ""; res.on("data", (c) => t += c); res.on("end", () => ok({ s: res.statusCode, t })); });
  r.on("error", (e) => ok({ s: 0, t: e.message })); if (cuerpo) r.write(cuerpo); r.end();
});
(async () => {
  const body = JSON.stringify({ buy_order: "FXTEST" + Date.now().toString(36).toUpperCase(), session_id: "prueba", amount: 1000, return_url: "https://fixa-qa.netlify.app/" });
  const c = await llamar("POST", "", { ...H, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Fixa/1.0", "Content-Length": Buffer.byteLength(body) }, body);
  console.log("CREAR", c.s);
  const tok = (JSON.parse(c.t || "{}").token) || "x";
  const v = {
    "A GET como ahora": ["GET", { ...H, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Fixa/1.0", "Content-Length": 0 }],
    "B GET minimo": ["GET", { ...H, "Accept": "application/json" }],
    "C GET tipo json sin largo": ["GET", { ...H, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Fixa/1.0" }],
    "D PUT como ahora": ["PUT", { ...H, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Fixa/1.0", "Content-Length": 0 }],
    "E PUT con {}": ["PUT", { ...H, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Fixa/1.0", "Content-Length": 2 }, "{}"],
    "F PUT minimo": ["PUT", { ...H, "Content-Type": "application/json", "Content-Length": 0 }]
  };
  for (const [n, [m, h, b]] of Object.entries(v)) { const r = await llamar(m, "/" + tok, h, b); console.log(n, r.s, r.s === 403 ? "(BLOQUEADO)" : r.t.slice(0, 80)); }
})();
