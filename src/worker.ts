import { Hono } from "hono";

type Bindings = {
  APP_TIMEZONE: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.get("/api/health", (c) =>
  c.json({ status: "ok", timezone: c.env.APP_TIMEZONE })
);

app.notFound((c) => c.json({ error: "Not found" }, 404));

export default app;
