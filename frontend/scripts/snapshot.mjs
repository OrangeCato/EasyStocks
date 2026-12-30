import { writeFile } from "node:fs/promises";
import { loadEnv } from "vite";

const { VITE_API_URL } = loadEnv("production", process.cwd());
async function get(path) {
  const response = await fetch(VITE_API_URL + path, {
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) throw new Error(`Market request failed (${response.status})`);
  return response.json();
}

const [global, listings] = await Promise.all([
  get("/api/global"),
  get("/api/listings?limit=200"),
]);
const timestamp = global.last_updated;
if (!global.total_market_cap || !listings.data?.length || !Date.parse(timestamp)) {
  throw new Error("Market snapshot is incomplete");
}
await writeFile("dist/market-snapshot.json", JSON.stringify({
  timestamp, global, listings: listings.data,
}));
