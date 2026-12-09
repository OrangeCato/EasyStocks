
function formatValue(value, currency = true) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "—";
  }

  return new Intl.NumberFormat("en-US", {
    ...(currency
      ? { style: "currency", currency: "USD" }
      : {}),
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatChange(value) {
  if (value == null) return "—";
  return `${Number(value).toFixed(2)}%`;
}

export default function CoinProfile({
  coin,
  onBack,
  onResearch,
  onCreateAlert,
}) {
  const metrics = [
    ["Market rank", coin.rank ? `#${coin.rank}` : "—"],
    ["Market cap", formatValue(coin.marketCap)],
    ["24h volume", formatValue(coin.volume)],
    ["Fully diluted valuation", formatValue(coin.fdv)],
    ["Circulating supply", formatValue(coin.supply, false)],
    ["1h change", formatChange(coin.change1h)],
    ["24h change", formatChange(coin.change24h)],
    ["7d change", formatChange(coin.change7d)],
  ];

  const questions = [
    ["Project overview", `Explain what ${coin.name} does.`],
    [
      "Whitepaper",
      `Find and explain the official ${coin.name} whitepaper.`,
    ],
    [
      "Tokenomics",
      `Explain the tokenomics and value accrual of ${coin.name}.`,
    ],
    [
      "Risks and controversies",
      `Investigate the risks and controversies of ${coin.name}.`,
    ],
    [
      "News and sentiment",
      `Research recent news and sentiment surrounding ${coin.name}.`,
    ],
    [
      "Investment monitoring",
      `Suggest research-based monitoring rules for ${coin.name}.`,
    ],
  ];

  return (
    <div className="es-coin-profile">
      <button className="es-btn" onClick={onBack}>
        ← Back to market
      </button>

      <div className="es-profile-header">
        <div>
          <h2>{coin.name}</h2>
          <span className="es-muted">{coin.symbol}</span>

          <div className="es-profile-price">
            {coin.price == null
              ? "—"
              : new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "USD",
                  maximumFractionDigits: 8,
                }).format(coin.price)}
          </div>
        </div>

        <div className="es-header-actions">

          <button
            className="es-btn es-btn-primary"
            onClick={() =>
              onResearch(`Research ${coin.name} (${coin.symbol}).`)
            }
          >
            Ask Agent
          </button>
        </div>
      </div>

      <div className="es-profile-metrics">
        {metrics.map(([label, value]) => (
          <div className="es-profile-metric" key={label}>
            <span className="es-muted">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {coin.tags?.length > 0 && (
        <div className="es-tags">
          {coin.tags.map((tag) => (
            <span className="es-tag" key={tag}>
              {tag.replace(/-/g, " ")}
            </span>
          ))}
        </div>
      )}

      <div className="es-section-heading">
        <div>
          <h3>Research this project</h3>
          <p>Investigate beyond price and market performance.</p>
        </div>
      </div>

      <div className="es-profile-research">
        {questions.map(([label, prompt]) => (
          <button
            className="es-research-action"
            key={label}
            onClick={() => onResearch(prompt)}
          >
            {label}
            <span>↗</span>
          </button>
        ))}
      </div>
    </div>
  );
}
