
import { useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export default function QuoteSearch({
  onResearch,
  onCreateAlert,
}) {
  const [symbol, setSymbol] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function search(event) {
    event.preventDefault();

    if (!symbol.trim()) return;

    setLoading(true);
    setError("");
    setResult(null);
    setSearched(true);

    try {
      const response = await fetch(
        `${API}/api/quotes?symbols=${encodeURIComponent(
          symbol.trim().toUpperCase()
        )}`
      );

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.detail || "Quote lookup failed");
      }

      setResult(json.data?.[0] ?? null);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="es-quote-search">
      <h3>Look up another asset</h3>

      <p className="es-muted">
        Search by symbol, including assets outside the loaded rankings.
      </p>

      <form className="es-inline-form" onSubmit={search}>
        <input
          className="es-input"
          aria-label="Asset symbol"
          value={symbol}
          placeholder="e.g. TAO"
          onChange={(event) =>
            setSymbol(event.target.value.toUpperCase())
          }
        />

        <button
          className="es-btn"
          disabled={loading || !symbol.trim()}
          type="submit"
        >
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {error && <div className="es-error">{error}</div>}

      {searched && !result && !loading && !error && (
        <p className="es-muted">No matching quote found.</p>
      )}

      {result && (
        <div className="es-quote-result">
          <div>
            <strong>{result.name}</strong>
            <span className="es-muted"> {result.symbol}</span>

            <h3>
              {result.price == null
                ? "—"
                : new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: result.currency || "USD",
                    maximumFractionDigits: 8,
                  }).format(result.price)}
            </h3>

            {result.percent_change_24h != null && (
              <span
                className={
                  Number(result.percent_change_24h) >= 0
                    ? "es-positive"
                    : "es-negative"
                }
              >
                {Number(result.percent_change_24h).toFixed(2)}% · 24h
              </span>
            )}
          </div>

          <div className="es-header-actions">
            <button
              className="es-btn"
              onClick={() => onCreateAlert?.(result.symbol)}
            >
              Create alert
            </button>

            <button
              className="es-btn es-btn-primary"
              onClick={() =>
                onResearch?.(
                  `Research ${result.name} (${result.symbol}).`
                )
              }
            >
              Ask Agent
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
