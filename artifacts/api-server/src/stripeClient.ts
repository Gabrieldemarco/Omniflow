import Stripe from "stripe";

export async function getUncachableStripeClient(): Promise<Stripe> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe not configured. Set STRIPE_SECRET_KEY environment variable.");
  return new Stripe(key, { apiVersion: "2025-02-24.acacia" });
}

export async function getStripeSync() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe not configured. Set STRIPE_SECRET_KEY environment variable.");
  const { StripeSync } = await import("stripe-replit-sync");
  return new StripeSync({
    stripeSecretKey: key,
    databaseUrl: process.env.DATABASE_URL!,
  });
}
