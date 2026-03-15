import Stripe from "stripe";

export async function getUncachableStripeClient(): Promise<Stripe> {
  try {
    const { ReplitConnectors } = await import("@replit/connectors-sdk");
    const connectors = new ReplitConnectors();
    const connections = await connectors.listConnections({ connector_names: "stripe" });
    const stripeConn = connections.find(
      (c: any) => c.connector_name === "stripe" || c.connector?.name === "stripe" || c.id?.includes("stripe")
    );
    if (stripeConn?.settings?.secret) {
      return new Stripe(stripeConn.settings.secret, { apiVersion: "2025-02-24.acacia" });
    }
  } catch {
    // Fall through to env var
  }

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe not configured. Connect the Stripe integration.");
  return new Stripe(key, { apiVersion: "2025-02-24.acacia" });
}
