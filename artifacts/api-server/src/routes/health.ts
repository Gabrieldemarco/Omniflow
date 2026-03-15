import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.post("/client-error", (req, res) => {
  const { message, stack, componentStack, url } = req.body ?? {};
  console.error(`[client-error] ${url} — ${message}`);
  if (componentStack) console.error(`[client-error] Component: ${componentStack.slice(0, 500)}`);
  res.status(204).send();
});

export default router;
