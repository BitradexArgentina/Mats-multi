// Recorrido del cliente en la web real (o en BASE): portada → tienda → servicio → horario → carrito → checkout.
// No confirma la reserva: no crea turnos ni manda mails. Uso: BASE=https://... node tests/e2e/recorrido.mjs
import pw from "playwright";

const { chromium } = pw;

const BASE = (process.env.BASE || "https://mats-multi.multimats.workers.dev").replace(/\/$/, "");
const SLUG = process.env.SLUG || "fox-barber";
const fails = [];
const ok = (cond, msg) => {
  console.log(`${cond ? "✓" : "✗"} ${msg}`);
  if (!cond) fails.push(msg);
};

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

try {
  for (const path of ["/", "/legal", "/empezar", `/${SLUG}`, `/${SLUG}/terminos`, "/demo/academia", "/login"]) {
    const r = await page.goto(BASE + path, { waitUntil: "networkidle" });
    // Con carga progresiva una página inexistente puede responder 200: se mira también el texto.
    const missing = (await page.getByText("No disponible por el momento").count()) > 0;
    ok(r?.status() === 200 && !missing, `${path} abre bien${missing ? " (dice «No disponible»)" : ""}`);
  }

  await page.goto(`${BASE}/${SLUG}`, { waitUntil: "networkidle" });
  const href = await page.locator(`a[href*="/${SLUG}/s/"]`).first().getAttribute("href");
  ok(Boolean(href), "la tienda muestra servicios");
  await page.goto(BASE + href, { waitUntil: "networkidle" });
  const name = (await page.locator("h1").first().innerText()).trim();
  ok(name.length > 0, `abre el servicio «${name}»`);

  const slot = page.locator("button:enabled").filter({ hasText: /^\s*\d{1,2}:\d{2}\s*$/ }).first();
  ok((await slot.count()) > 0, "el turnero ofrece horarios");
  await slot.click();
  const add = page.getByRole("button", { name: /Agregar al carrito/i });
  await add.click();
  await page.waitForTimeout(800);

  await page.goto(`${BASE}/${SLUG}/carrito`, { waitUntil: "networkidle" });
  ok((await page.getByText(name, { exact: false }).count()) > 0, "el turno quedó en el carrito");

  await page.goto(`${BASE}/${SLUG}/checkout`, { waitUntil: "networkidle" });
  ok((await page.locator("input").count()) >= 2, "el checkout pide los datos del cliente");
  ok((await page.getByText(name, { exact: false }).count()) > 0, "el checkout muestra el turno elegido");

  const r = await page.goto(`${BASE}/plataforma`, { waitUntil: "domcontentloaded" });
  ok(Boolean(r) && /login|plataforma/.test(page.url()), "el panel maestro pide ingresar");
} catch (e) {
  ok(false, `error: ${e.message}`);
}

ok(errors.length === 0, `sin errores en el navegador${errors.length ? `: ${errors.slice(0, 3).join(" / ")}` : ""}`);
await browser.close();
if (fails.length) {
  console.log(`\n${fails.length} paso(s) fallaron.`);
  process.exit(1);
}
console.log("\nRecorrido completo sin fallas.");
