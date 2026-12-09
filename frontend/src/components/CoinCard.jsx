
export function formatMoney(value, compact = false) {
  if (
    value == null ||
    !Number.isFinite(Number(value))
  ) return "—";

  const n = Number(value);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact
      ? 2
      : Math.abs(n) >= 1
        ? 2
        : Math.abs(n) >= 0.01
          ? 4
          : 8,
  }).format(n);
}

export function Change({ value }) {
  if (
    value == null ||
    !Number.isFinite(Number(value))
  ) return <span className="es-muted">—</span>;

  const n = Number(value);

  return (
    <span
      className={
        n > 0
          ? "es-positive"
          : n < 0
            ? "es-negative"
            : "es-muted"
      }
    >
      {n > 0 ? "+" : ""}
      {n.toFixed(2)}%
    </span>
  );
}

export function CoinLogo({ coin, size = 44 }) {
  return (
    <div
      className="es-asset-logo"
      style={{ width: size, height: size }}
    >
      <span>{coin.symbol?.slice(0, 3) || "?"}</span>

      {coin.logo && (
        <img
          src={coin.logo}
          alt={`${coin.name} logo`}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      )}
    </div>
  );
}

export default function CoinCard({
  coin,
  onOpen,
  onResearch,
  onCreateAlert,
}) {
  const change = coin.change24h;

  const status =
    change == null
      ? "Performance unavailable"
      : change > 0
        ? "Gaining"
        : change < 0
          ? "Declining"
          : "Unchanged";

  const statusClass =
    change == null || change === 0
      ? "neutral"
      : change > 0
        ? "positive"
        : "negative";

  return (
    <article className="es-discovery-card">
      <div className="es-discovery-card-header">
        <CoinLogo coin={coin} />

        <div className="es-discovery-identity">
          <h3>{coin.name}</h3>
          <span>{coin.symbol}</span>
        </div>

        <span className="es-discovery-rank">
          {coin.rank ? `#${coin.rank}` : ""}
        </span>
      </div>

      <div className="es-discovery-tags">
        {coin.tags.slice(0, 2).map((tag) => (
          <span key={tag}>
            {tag.replace(/-/g, " ")}
          </span>
        ))}
      </div>

      {coin.description && (
        <p className="es-discovery-description">
          {coin.description}
        </p>
      )}

      <div className="es-discovery-price">
        <span className="es-muted">Current price</span>

        <strong>{formatMoney(coin.price)}</strong>

        <div className="es-discovery-performance">
          <Change value={change} />

          <span className="es-muted">past 24h</span>
        </div>
      </div>

      <span
        className={`es-market-condition ${statusClass}`}
      >
        <span className="es-status-dot" />
        {status}
      </span>

      <div className="es-discovery-metrics">
        <div>
          <span>Market value</span>
          <strong>
            {formatMoney(coin.marketCap, true)}
          </strong>
        </div>

        <div>
          <span>24h trading volume</span>
          <strong>
            {formatMoney(coin.volume, true)}
          </strong>
        </div>
      </div>

      <div className="es-discovery-actions">
        <button
          className="es-btn es-btn-primary"
          onClick={() => onOpen(coin)}
        >
          Explore project ↗
        </button>

        <button
          className="es-btn es-card-research"
          onClick={() =>
            onResearch?.(
              `Explain ${coin.name} (${coin.symbol}) in simple terms.`
            )
          }
          title="Ask assistant"
          aria-label={`Ask assistant about ${coin.name}`}
        >
          Ask
        </button>
      </div>
    </article>
  );
}
