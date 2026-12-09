
import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const METRICS = [
  { id: "price", label: "Price", unit: "USD", enabled: true },
  { id: "pct24", label: "24h change", unit: "%", enabled: true },
  { id: "pct1h", label: "1h change", unit: "%", enabled: false },
  { id: "pct7d", label: "7d change", unit: "%", enabled: false },
  { id: "pct30d", label: "30d change", unit: "%", enabled: false },
  { id: "market_cap", label: "Market cap", unit: "USD", enabled: false },
  { id: "volume_24h", label: "24h volume", unit: "USD", enabled: false },
  { id: "rank", label: "Market rank", unit: "", enabled: false },
  { id: "supply", label: "Circulating supply", unit: "", enabled: false },
  { id: "fdv", label: "Fully diluted valuation", unit: "USD", enabled: false },
];

const DEFAULT = {
  symbol: "",
  type: "price",
  op: ">",
  value: "",
};

function metricLabel(type) {
  return METRICS.find((metric) => metric.id === type)?.label || type;
}

function formatThreshold(rule) {
  const metric = METRICS.find((item) => item.id === rule.type);

  if (metric?.unit === "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 8,
    }).format(rule.value);
  }

  return `${rule.value}${metric?.unit || ""}`;
}

export default function AlertManager({
  initialSymbol = "",
  triggered = [],
  onCheck,
  checkError,
}) {
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState(DEFAULT);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialSymbol) {
      setForm((previous) => ({
        ...previous,
        symbol: initialSymbol,
      }));
    }
  }, [initialSymbol]);

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const response = await fetch(`${API}/api/alerts`);
        const json = await response.json();

        if (!response.ok) {
          throw new Error(json.detail || "Could not load alerts");
        }

        if (alive) setRules(json);
      } catch (error) {
        if (alive) setError(error.message);
      } finally {
        if (alive) setLoading(false);
      }
    }

    load();

    return () => {
      alive = false;
    };
  }, []);

  const metric = METRICS.find((item) => item.id === form.type);

  const valid =
    form.symbol.trim().length > 0 &&
    String(form.value).trim() !== "" &&
    Number.isFinite(Number(form.value)) &&
    metric?.enabled &&
    (form.type !== "price" || Number(form.value) >= 0);

  function update(key, value) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  async function create(event) {
    event.preventDefault();

    if (!valid) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/alerts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          symbol: form.symbol.trim().toUpperCase(),
          type: form.type,
          op: form.op,
          value: Number(form.value),
        }),
      });

      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.detail || "Could not create alert");
      }

      setRules((previous) => [json, ...previous]);

      setForm((previous) => ({
        ...previous,
        value: "",
      }));

      await onCheck?.();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    setBusy(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/alerts/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Could not delete alert");
      }

      setRules((previous) =>
        previous.filter((rule) => rule.id !== id)
      );

      await onCheck?.();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="es-alert-manager">
      <div className="es-section-heading">
        <div>
          <h2>Alerts</h2>
          <p>Monitor the market on your own terms.</p>
        </div>

        <button
          className="es-btn"
          onClick={onCheck}
          disabled={busy}
        >
          Check now
        </button>
      </div>

      {(error || checkError) && (
        <div className="es-error">{error || checkError}</div>
      )}

      <form className="es-alert-builder" onSubmit={create}>
        <h3>Create alert</h3>

        <div className="es-alert-fields">
          <label className="es-filter">
            <span>Asset</span>
            <input
              className="es-input"
              placeholder="e.g. BTC"
              value={form.symbol}
              onChange={(event) =>
                update("symbol", event.target.value.toUpperCase())
              }
            />
          </label>

          <label className="es-filter">
            <span>Metric</span>
            <select
              className="es-select"
              value={form.type}
              onChange={(event) => update("type", event.target.value)}
            >
              {METRICS.map((metric) => (
                <option
                  key={metric.id}
                  value={metric.id}
                  disabled={!metric.enabled}
                >
                  {metric.label}
                  {!metric.enabled ? " (coming soon)" : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="es-filter">
            <span>Condition</span>
            <select
              className="es-select"
              value={form.op}
              onChange={(event) => update("op", event.target.value)}
            >
              <option value=">">Above</option>
              <option value="<">Below</option>
            </select>
          </label>

          <label className="es-filter">
            <span>Threshold {metric?.unit && `(${metric.unit})`}</span>
            <input
              type="number"
              step="any"
              className="es-input"
              placeholder="Enter value"
              value={form.value}
              onChange={(event) => update("value", event.target.value)}
            />
          </label>
        </div>

        <button
          type="submit"
          className="es-btn es-btn-primary"
          disabled={!valid || busy}
        >
          + Save alert
        </button>
      </form>

      <section className="es-alert-section">
        <div className="es-section-heading">
          <h3>Saved alerts</h3>
          <span className="es-muted">{rules.length} rules</span>
        </div>

        {loading ? (
          <p className="es-muted">Loading alerts…</p>
        ) : !rules.length ? (
          <div className="es-empty">
            No saved alerts. Create your first alert above.
          </div>
        ) : (
          <div className="es-alert-list">
            {rules.map((rule) => {
              const active = triggered.some(
                (alert) =>
                  alert.id != null &&
                  String(alert.id) === String(rule.id)
              );

              return (
                <div className="es-alert-row" key={rule.id}>
                  <div>
                    <strong>{rule.symbol}</strong>

                    <div className="es-alert-description">
                      {metricLabel(rule.type)}{" "}
                      {rule.op === ">" ? "above" : "below"}{" "}
                      {formatThreshold(rule)}
                    </div>
                  </div>

                  <span className="es-muted">
                    {active ? "Triggered" : "Saved"}
                  </span>

                  <button
                    className="es-btn"
                    disabled={busy}
                    onClick={() => remove(rule.id)}
                  >
                    Delete
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="es-alert-section">
        <div className="es-section-heading">
          <h3>Triggered alerts</h3>
          <span className="es-muted">
            {triggered.length} active
          </span>
        </div>

        {!triggered.length ? (
          <div className="es-empty">
            No alert conditions currently met.
          </div>
        ) : (
          triggered.map((alert, index) => (
            <div
              className="es-alert-row"
              key={`${alert.id}-${index}`}
            >
              <div>
                <strong>{alert.symbol}</strong>
                <div className="es-alert-description">
                  {alert.message}
                </div>
              </div>

              <span className="es-muted">{alert.time}</span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
