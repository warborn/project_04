import "dotenv/config";
import cors from "cors";
import express from "express";
import { stubUser } from "./middleware/stubUser.ts";
import { meRouter } from "./routes/me.ts";
import { ordersRouter } from "./routes/orders.ts";
import { salesRouter } from "./routes/sales.ts";

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use(stubUser);

app.use("/api/me", meRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/sales", salesRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Error interno" });
});

app.listen(port, () => {
  console.log(`API lista en http://localhost:${port}`);
});
