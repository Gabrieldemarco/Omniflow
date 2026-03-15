import http from "http";
import { WebSocketServer } from "ws";
import app from "./app";
import { addClient, removeClient, broadcast } from "./lib/ws.js";

export { broadcast };

const rawPort = process.env["PORT"];
if (!rawPort) throw new Error("PORT environment variable is required but was not provided.");
const port = Number(rawPort);
if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT value: "${rawPort}"`);

const server = http.createServer(app);

const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (ws) => {
  addClient(ws);
  ws.on("close", () => removeClient(ws));
  ws.on("error", () => removeClient(ws));
  ws.send(JSON.stringify({ type: "connected", timestamp: Date.now() }));
});

server.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
