import { getUncachableStripeClient } from "./stripeClient";

const PLANS = [
  {
    name: "Starter",
    description: "Para equipos en crecimiento. 1.000 contactos, 5 miembros, 3 agentes IA.",
    metadata: { plan: "starter" },
    monthly: 2900,
    annual: 29000,
  },
  {
    name: "Pro",
    description: "Para equipos profesionales. 10.000 contactos, 25 miembros, 10 agentes IA.",
    metadata: { plan: "pro" },
    monthly: 7900,
    annual: 79000,
  },
  {
    name: "Enterprise",
    description: "Para grandes organizaciones. Contactos ilimitados, equipo ilimitado, 99 agentes IA.",
    metadata: { plan: "enterprise" },
    monthly: 19900,
    annual: 199000,
  },
];

async function createProducts() {
  try {
    const stripe = await getUncachableStripeClient();
    console.log("Creando productos en Stripe...\n");

    for (const plan of PLANS) {
      const existing = await stripe.products.search({
        query: `name:'${plan.name}' AND active:'true'`,
      });

      let product;
      if (existing.data.length > 0) {
        product = existing.data[0];
        console.log(`✓ ${plan.name} ya existe (${product.id})`);
      } else {
        product = await stripe.products.create({
          name: plan.name,
          description: plan.description,
          metadata: plan.metadata,
        });
        console.log(`✓ Creado producto: ${plan.name} (${product.id})`);
      }

      const prices = await stripe.prices.list({ product: product.id, active: true });
      const hasMonthly = prices.data.some(p => p.recurring?.interval === "month");
      const hasAnnual = prices.data.some(p => p.recurring?.interval === "year");

      if (!hasMonthly) {
        const price = await stripe.prices.create({
          product: product.id,
          unit_amount: plan.monthly,
          currency: "usd",
          recurring: { interval: "month" },
          metadata: { plan: plan.metadata.plan, interval: "monthly" },
        });
        console.log(`  → Precio mensual: $${plan.monthly / 100}/mes (${price.id})`);
      } else {
        console.log(`  → Precio mensual ya existe`);
      }

      if (!hasAnnual) {
        const price = await stripe.prices.create({
          product: product.id,
          unit_amount: plan.annual,
          currency: "usd",
          recurring: { interval: "year" },
          metadata: { plan: plan.metadata.plan, interval: "annual" },
        });
        console.log(`  → Precio anual: $${plan.annual / 100}/año (${price.id})`);
      } else {
        console.log(`  → Precio anual ya existe`);
      }
    }

    console.log("\n✅ ¡Productos creados correctamente! Los webhooks sincronizarán la DB automáticamente.");
  } catch (error: any) {
    console.error("Error:", error.message);
    process.exit(1);
  }
}

createProducts();
