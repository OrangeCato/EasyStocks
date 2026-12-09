
import { useEffect, useMemo, useState } from "react";

const API =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const SECTORS = [
  { name: "AI & Big Data", tags: ["ai-big-data"] },
  { name: "DeFi", tags: ["defi"] },
  { name: "DePIN", tags: ["depin"] },
  { name: "Gaming", tags: ["gaming", "play-to-earn"] },
  { name: "Layer 1", tags: ["layer-1"] },
  { name: "Layer 2", tags: ["layer-2"] },
  { name: "RWA", tags: ["real-world-assets"] },
  { name: "Memes", tags: ["memes"] },
];

function money(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "—";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function percentage(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "—";
  }

  const n = Number(value);

  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

function normalizeCoin(coin) {
  const quote = coin.quote?.USD || coin;

  return {
    id: coin.id ?? coin.symbol,
    name: coin.name,
    symbol: coin.symbol,
    marketCap: Number(quote.market_cap),
    volume: Number(quote.volume_24h),
    change:
      quote.percent_change_24h == null
        ? null
        : Number(quote.percent_change_24h),
    tags: (coin.tags || []).map((tag) =>
      String(
        typeof tag === "string"
          ? tag
          : tag.slug || tag.name || ""
      )
        .toLowerCase()
        .replace(/\s+/g, "-")
    ),
  };
}

function DashboardCard({ title, subtitle, children }) {
  return (
    <section className="es-dashboard-card">
      <div className="es-dashboard-card-heading">
        <h3>{title}</h3>
        {subtitle && <span>{subtitle}</span>}
      </div>
      {children}
    </section>
  );
}

// -----------------------------------------
// Market dominance
// -----------------------------------------

function DominanceChart({ data }) {
  const [selected, setSelected] = useState(null);

  if (
    data?.btc_dominance == null ||
    data?.eth_dominance == null
  ) {
    return <p className="es-muted">Market data unavailable.</p>;
  }

  const btc = Number(data.btc_dominance);
  const eth = Number(data.eth_dominance);

  if (
    !Number.isFinite(btc) ||
    !Number.isFinite(eth) ||
    btc < 0 ||
    eth < 0 ||
    btc + eth > 100.01
  ) {
    return <p className="es-muted">Invalid dominance data.</p>;
  }

  const segments = [
    { name: "BTC", value: btc, color: "#171717" },
    { name: "ETH", value: eth, color: "#9475ca" },
    {
      name: "Others",
      value: Math.max(0, 100 - btc - eth),
      color: "#dedee7",
    },
  ];

  const active = selected || segments[0];
  const circumference = 2 * Math.PI * 62;

  let offset = 0;

  return (
    <div className="es-dominance-chart">
      <svg viewBox="0 0 180 180" role="img"
        aria-label="Cryptocurrency market dominance"
      >
        {segments.map((segment) => {
          const length =
            (segment.value / 100) * circumference;

          const currentOffset = offset;
          offset += length;

          return (
            <circle
              key={segment.name}
              cx="90"
              cy="90"
              r="62"
              fill="none"
              stroke={segment.color}
              strokeWidth={
                active.name === segment.name ? 23 : 19
              }
              strokeDasharray={
                `${length} ${circumference - length}`
              }
              strokeDashoffset={-currentOffset}
              transform="rotate(-90 90 90)"
              onMouseEnter={() => setSelected(segment)}
              onMouseLeave={() => setSelected(null)}
              style={{ transition: "stroke-width 150ms" }}
            />
          );
        })}

        <text
          x="90"
          y="88"
          textAnchor="middle"
          fontSize="22"
          fontWeight="600"
          fill="currentColor"
        >
          {active.value.toFixed(1)}%
        </text>

        <text
          x="90"
          y="108"
          textAnchor="middle"
          fontSize="11"
          fill="#737373"
        >
          {active.name}
        </text>
      </svg>

      <div className="es-chart-legend">
        {segments.map((segment) => (
          <button
            key={segment.name}
            type="button"
            onMouseEnter={() => setSelected(segment)}
            onMouseLeave={() => setSelected(null)}
            onFocus={() => setSelected(segment)}
            onBlur={() => setSelected(null)}
            onClick={() => setSelected(segment)}
          >
            <span
              className="es-legend-dot"
              style={{ background: segment.color }}
            />
            <span>{segment.name}</span>
            <strong>{segment.value.toFixed(2)}%</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

// -----------------------------------------
// Sector performance
// -----------------------------------------

function SectorPerformance({ coins, onResearch }) {
  const sectors = useMemo(() => {
    return SECTORS.map((sector) => {
      const members = coins.filter(
        (coin) =>
          sector.tags.some((tag) =>
            coin.tags.includes(tag)
          ) &&
          coin.marketCap > 0 &&
          coin.change != null &&
          Number.isFinite(coin.change)
      );

      const totalCap = members.reduce(
        (sum, coin) => sum + coin.marketCap,
        0
      );

      const weightedChange = totalCap
        ? members.reduce(
            (sum, coin) =>
              sum + coin.marketCap * coin.change,
            0
          ) / totalCap
        : null;

      return {
        ...sector,
        change: weightedChange,
        count: members.length,
      };
    }).filter((sector) => sector.count > 0);
  }, [coins]);

  const maxChange = Math.max(
    1,
    ...sectors.map((sector) => Math.abs(sector.change))
  );

  if (!sectors.length) {
    return (
      <p className="es-muted">
        No matching sector data available.
      </p>
    );
  }

  return (
    <div className="es-sector-list">
      {sectors.map((sector) => (
        <button
          key={sector.name}
          type="button"
          className="es-sector-row"
          title={`${sector.count} assets in sample`}
          onClick={() =>
            onResearch?.(
              `Explain the ${sector.name} cryptocurrency sector.`
            )
          }
        >
          <span className="es-sector-name">
            {sector.name}
          </span>

          <div className="es-sector-track">
            <div
              className={
                sector.change >= 0
                  ? "es-sector-bar positive"
                  : "es-sector-bar negative"
              }
              style={{
                width:
                  `${Math.abs(sector.change) / maxChange * 50}%`,
              }}
            />
          </div>

          <strong
            className={
              sector.change >= 0
                ? "es-positive"
                : "es-negative"
            }
          >
            {percentage(sector.change)}
          </strong>
        </button>
      ))}

      <p className="es-chart-note">
        Market-cap-weighted 24h change of sampled assets.
        Categories may overlap.
      </p>
    </div>
  );
}

// -----------------------------------------
// Proportional market heatmap
// -----------------------------------------

function makeTreemap(items, x, y, width, height) {
  if (!items.length) return [];

  if (items.length === 1) {
    return [{ ...items[0], x, y, width, height }];
  }

  const total = items.reduce(
    (sum, item) => sum + item.marketCap,
    0
  );

  let split = 1;
  let subtotal = items[0].marketCap;

  while (
    split < items.length - 1 &&
    subtotal + items[split].marketCap / 2 < total / 2
  ) {
    subtotal += items[split].marketCap;
    split++;
  }

  const ratio = subtotal / total;

  const left = items.slice(0, split);
  const right = items.slice(split);

  if (width >= height) {
    const firstWidth = width * ratio;

    return [
      ...makeTreemap(left, x, y, firstWidth, height),
      ...makeTreemap(
        right,
        x + firstWidth,
        y,
        width - firstWidth,
        height
      ),
    ];
  }

  const firstHeight = height * ratio;

  return [
    ...makeTreemap(left, x, y, width, firstHeight),
    ...makeTreemap(
      right,
      x,
      y + firstHeight,
      width,
      height - firstHeight
    ),
  ];
}

function heatColor(change) {
  if (
    change == null ||
    !Number.isFinite(change) ||
    Math.abs(change) < 0.05
  ) {
    return "#ededf0";
  }

  const intensity = Math.min(
    0.7,
    0.14 + Math.abs(change) / 15
  );

  return change > 0
    ? `rgba(35, 131, 84, ${intensity})`
    : `rgba(196, 61, 61, ${intensity})`;
}

function MarketHeatmap({ coins, onResearch }) {
  const top10 = [...coins]
    .filter((coin) => coin.marketCap > 0)
    .sort((a, b) => b.marketCap - a.marketCap)
    .slice(0, 10);

  const tiles = makeTreemap(top10, 0, 0, 640, 280);

  if (!tiles.length) {
    return <p className="es-muted">No market data available.</p>;
  }

  return (
    <>
      <div className="es-heatmap">
        <svg
          viewBox="0 0 640 280"
          aria-label="Top ten cryptocurrency heatmap"
        >
          {tiles.map((coin) => (
            <g
              key={coin.id}
              role="button"
              tabIndex={0}
              aria-label={`Research ${coin.name}`}
              className="es-heatmap-tile"
              onClick={() =>
                onResearch?.(
                  `Explain ${coin.name} (${coin.symbol}) and its current market performance.`
                )
              }
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();

                  onResearch?.(
                    `Research ${coin.name} (${coin.symbol}).`
                  );
                }
              }}
            >
              <title>
                {coin.name}: {percentage(coin.change)}
                {" | Market cap: "}
                {money(coin.marketCap)}
              </title>

              <rect
                x={coin.x + 2}
                y={coin.y + 2}
                width={Math.max(0, coin.width - 4)}
                height={Math.max(0, coin.height - 4)}
                rx="5"
                fill={heatColor(coin.change)}
              />

              {coin.width > 40 && coin.height > 24 && (
                <text
                  x={coin.x + coin.width / 2}
                  y={coin.y + coin.height / 2}
                  fontSize={
                    coin.width > 150 ? 24 : 12
                  }
                  fontWeight="600"
                  textAnchor="middle"
                  fill="#171717"
                  pointerEvents="none"
                >
                  {coin.symbol}
                </text>
              )}

              {coin.width > 55 && coin.height > 45 && (
                <text
                  x={coin.x + coin.width / 2}
                  y={coin.y + coin.height / 2 + 19}
                  fontSize="12"
                  textAnchor="middle"
                  fill="#171717"
                  pointerEvents="none"
                >
                  {percentage(coin.change)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>

      <div className="es-heatmap-legend">
        <span>Loss</span>
        {[
          "#c96161",
          "#e8aaaa",
          "#ededf0",
          "#b2d8be",
          "#5bac80",
        ].map((color) => (
          <span
            key={color}
            className="es-heatmap-swatch"
            style={{ background: color }}
          />
        ))}
        <span>Gain</span>
      </div>

      <p className="es-chart-note">
        Size represents market capitalization.
        Colour represents 24h price change.      </p>
    </>
  );
}

// -----------------------------------------
// Main dashboard
// -----------------------------------------

export default function MarketOverview({
  active = true,
  globalData,
  onResearch,
}) {
  const [coins, setCoins] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [updated, setUpdated] = useState(null);

  useEffect(() => {
    if (!active) return;

    let alive = true;

    async function load() {
      try {
        const response = await fetch(
          `${API}/api/listings?limit=200`
        );

        const json = await response.json();

        if (!response.ok) {
          throw new Error(
            json.detail || "Could not load market data"
          );
        }

        if (!alive) return;

        setCoins((json.data || []).map(normalizeCoin));
        setUpdated(new Date());
        setError("");
      } catch (error) {
        if (alive) setError(error.message);
      } finally {
        if (alive) setLoading(false);
      }
    }

    load();

    const interval = setInterval(load, 300_000);

    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [active]);

  const totalCap = globalData?.total_market_cap;
  const totalVolume = globalData?.total_volume_24h;

  const top10Cap = [...coins]
    .filter((coin) => coin.marketCap > 0)
    .sort((a, b) => b.marketCap - a.marketCap)
    .slice(0, 10)
    .reduce((sum, coin) => sum + coin.marketCap, 0);

  const top10Share =
    coins.length >= 10 && totalCap > 0
      ? Math.min(100, top10Cap / totalCap * 100)
      : null;

  return (
    <div className="es-dashboard">
      <div className="es-section-heading">
        <div>
          <h2>Market Overview</h2>
        </div>

        <span className="es-muted">
          {updated
            ? `Updated ${updated.toLocaleTimeString()}`
            : ""}
        </span>
      </div>

      {error && <div className="es-error">{error}</div>}

      <DashboardCard
        title="Market capitalization"
        subtitle="GLOBAL / USD"
      >
        <div className="es-market-cap-summary">
          <div>
            <span className="es-muted">Total market value</span>
            <div className="es-large-number">
              {money(totalCap)}
            </div>
          </div>

          <div>
            <span className="es-muted">24h trading volume</span>
            <div className="es-medium-number">
              {money(totalVolume)}
            </div>
          </div>
        </div>

        {top10Share != null && (
          <>
            <div className="es-cap-distribution">
              <div style={{ width: `${top10Share}%` }} />
            </div>

            <div className="es-cap-labels">
              <span>
                Top 10: {top10Share.toFixed(1)}%
              </span>

              <span>
                Others: {(100 - top10Share).toFixed(1)}%
              </span>
            </div>
          </>
        )}
      </DashboardCard>

      <div className="es-dashboard-grid">
        <DashboardCard title="Market dominance">
          <DominanceChart data={globalData} />
        </DashboardCard>

        <DashboardCard
          title="Market sectors"
          subtitle="24H"
        >
          {loading && !coins.length ? (
            <p className="es-muted">Loading sectors…</p>
          ) : (
            <SectorPerformance
              coins={coins}
              onResearch={onResearch}
            />
          )}
        </DashboardCard>
      </div>

      <DashboardCard
        title="Market heatmap"
        subtitle="TOP 10 / 24H"
      >
        {loading && !coins.length ? (
          <p className="es-muted">Loading heatmap…</p>
        ) : (
          <MarketHeatmap
            coins={coins}
            onResearch={onResearch}
          />
        )}
      </DashboardCard>

      <p className="es-chart-note">
        Source: CoinMarketCap. Sector coverage is limited
        to {coins.length} loaded cryptocurrencies.
      </p>
    </div>
  );
}