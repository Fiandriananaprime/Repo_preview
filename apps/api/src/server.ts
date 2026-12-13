import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";

const app = Fastify({ logger: true, trustProxy: false, bodyLimit: 1_048_576 });
await app.register(helmet);
await app.register(cors, { origin: process.env.WEB_ORIGIN ?? "http://localhost:3000", credentials: true });
await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });
app.get("/health", async () => ({ status: "ok", service: "repo-preview-api" }));
const port = Number(process.env.API_PORT ?? 4000);
await app.listen({ port, host: "0.0.0.0" });
