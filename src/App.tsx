import { useEffect, useState } from "react";

const APP_NAME = "Starter App";

type Health = {
  status: string;
  timezone: string;
};

export default function App() {
  const [health, setHealth] = useState("Checking");

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/health", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Health check failed");
        return response.json() as Promise<Health>;
      })
      .then((result) => setHealth(result.status === "ok" ? "Connected" : "Unavailable"))
      .catch(() => {
        if (!controller.signal.aborted) setHealth("Unavailable");
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="shell">
      <div className="eyebrow">CLOUDFLARE WORKERS + REACT</div>
      <h1>{APP_NAME}</h1>
      <p className="intro">
        Your new project is ready to customize. Start with a clear use case and add
        services only when you need them.
      </p>
      <div className="status" aria-live="polite">
        <span className="status-label">Worker API</span>
        <strong>{health}</strong>
      </div>
      <p className="hint">
        Run <code>npm run dev:worker</code> alongside <code>npm run dev</code> to
        connect the local UI to the API.
      </p>
    </main>
  );
}
