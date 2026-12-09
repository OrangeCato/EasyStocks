
function money(value) {
  if (value == null) return "—";

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function percentage(value) {
  if (value == null) return "—";
  return `${Number(value).toFixed(2)}%`;
}

export default function GlobalMetrics({
  data,
  error,
}) {
  const metrics = [
    {
      label: "Total market cap",
      value: money(data?.total_market_cap),
    },
    {
      label: "24h volume",
      value: money(data?.total_volume_24h),
    },
    {
      label: "BTC dominance",
      value: percentage(data?.btc_dominance),
    },
    {
      label: "ETH dominance",
      value: percentage(data?.eth_dominance),
    },
  ];

  return (
    <section className="es-market-overview">
      <div className="es-global-metrics">
        {metrics.map((metric) => (
          <div className="es-metric-pill" key={metric.label}>
            <span className="es-metric-label">
              {metric.label}
            </span>

            <strong className="es-metric-value">
              {!data && !error ? "…" : metric.value}
            </strong>
          </div>
        ))}
      </div>

      <div className="es-market-status">
        {error
          ? `Market data unavailable: ${error}`
          : data?.last_updated
            ? `Market data updated ${new Date(
                data.last_updated
              ).toLocaleString()}`
            : "Connecting to market data…"}
      </div>
    </section>
  );
}
