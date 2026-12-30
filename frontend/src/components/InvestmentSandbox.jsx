
import { useEffect, useMemo, useState } from "react";

const API =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const PERIODS = [
  ["24h", "24 hours"],
  ["7d", "7 days"],
  ["30d", "30 days"],
  ["90d", "90 days"],
];

const COLORS = [
  "#7047b8",
  "#171717",
  "#7299d4",
  "#d6a64c",
  "#ae87d4",
  "#579c87",
  "#a8a8b5",
  "#c78193",
];

function number(value) {
  if (
    value == null ||
    value === "" ||
    !Number.isFinite(Number(value))
  ) return null;

  return Number(value);
}

function money(value, compact = false) {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 2 : 8,
  }).format(value);
}

function cash(value) {
  if (!Number.isFinite(value)) return "—";

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function percent(value) {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }

  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function tone(value) {
  return value > 0
    ? "es-positive"
    : value < 0
      ? "es-negative"
      : "es-muted";
}

function normalizeCoin(coin) {
  const quote = coin.quote?.USD || coin;

  return {
    id: String(coin.id ?? coin.symbol),
    name: coin.name || coin.symbol,
    symbol: coin.symbol,
    price: number(quote.price),
    marketCap: number(quote.market_cap),
    supply: number(coin.circulating_supply),
    returns: {
      "24h": number(quote.percent_change_24h),
      "7d": number(quote.percent_change_7d),
      "30d": number(quote.percent_change_30d),
      "90d": number(quote.percent_change_90d),
    },
  };
}

/* Cryptocurrency selector */

function CoinSelector({
  coins,
  value,
  onChange,
  exclude = [],
}) {
  const [query, setQuery] = useState("");

  const available = coins.filter(
    (coin) =>
      !exclude.includes(coin.id) ||
      coin.id === value
  );

  const filtered = available.filter(
    (coin) =>
      `${coin.name} ${coin.symbol}`
        .toLowerCase()
        .includes(query.toLowerCase())
  );

  const selected = available.find(
    (coin) => coin.id === value
  );

  const options =
    selected && !filtered.some((c) => c.id === value)
      ? [selected, ...filtered]
      : filtered;

  return (
    <div className="es-sandbox-coin-picker">
      

      <select
        className="es-select"
        aria-label="Select cryptocurrency"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setQuery("");
        }}
      >
        <option value="">Select a coin</option>

        {options.map((coin) => (
          <option key={coin.id} value={coin.id}>
            {coin.name} ({coin.symbol})
          </option>
        ))}
      </select>
    </div>
  );
}

/* Portfolio allocation chart */

function AllocationChart({ assets }) {
  const total = assets.reduce(
    (sum, asset) => sum + asset.weight,
    0
  );

  const circumference = 2 * Math.PI * 58;

  let offset = 0;

  return (
    <div className="es-sandbox-allocation">
      <svg viewBox="0 0 160 160"
        aria-label="Portfolio allocation chart"
        role="img"
      >
        <circle
          cx="80"
          cy="80"
          r="58"
          fill="none"
          stroke="#eeeeee"
          strokeWidth="24"
        />

        {assets.map((asset, index) => {
          const length = total
            ? asset.weight / total * circumference
            : 0;

          const start = offset;
          offset += length;

          return (
            <circle
              key={asset.id}
              cx="80"
              cy="80"
              r="58"
              fill="none"
              stroke={COLORS[index % COLORS.length]}
              strokeWidth="24"
              strokeDasharray={`${length} ${circumference}`}
              strokeDashoffset={-start}
              transform="rotate(-90 80 80)"
            />
          );
        })}

        <text
          x="80"
          y="78"
          textAnchor="middle"
          fontSize="24"
          fontWeight="700"
          fill="currentColor"
        >
          {total}%
        </text>

        <text
          x="80"
          y="96"
          textAnchor="middle"
          fontSize="12"
          fill="#555560"
        >
          Allocated
        </text>
      </svg>

      <div className="es-sandbox-legend">
        {assets.map((asset, index) => (
          <div key={asset.id}>
            <span
              className="es-legend-dot"
              style={{
                background: COLORS[index % COLORS.length],
              }}
            />

            <strong>{asset.symbol}</strong>

            <span>{asset.weight}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Portfolio simulator */

function PortfolioSimulator({ coins, onResearch }) {
  const [amount, setAmount] = useState("1000");
  const [positions, setPositions] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [mode, setMode] = useState("historical");
  const [period, setPeriod] = useState("30d");

  const capital = Math.max(0, number(amount) ?? 0);

  const assets = useMemo(() => {
    return positions
      .map((position) => {
        const coin = coins.find(
          (item) => item.id === position.id
        );

        return coin
          ? { ...coin, ...position }
          : null;
      })
      .filter(Boolean);
  }, [coins, positions]);

  const allocated = positions.reduce(
    (sum, position) => sum + position.weight,
    0
  );

  const missingReturns = assets.filter(
    (asset) =>
      asset.weight > 0 &&
      mode === "historical" &&
      asset.returns[period] == null
  );

  const valid =
    capital > 0 &&
    assets.length > 0 &&
    allocated === 100 &&
    missingReturns.length === 0;

  const results = assets.map((asset) => {
    const invested = capital * asset.weight / 100;

    const change =
      mode === "historical"
        ? asset.returns[period]
        : asset.scenario;

    return {
      ...asset,
      invested,
      change,
      final:
        change == null
          ? null
          : invested * (1 + change / 100),
    };
  });

  const finalValue = valid
    ? results.reduce(
        (sum, asset) =>
          sum + (asset.weight === 0 ? 0 : asset.final),
        0
      )
    : null;

  const profit =
    finalValue == null ? null : finalValue - capital;

  const totalReturn =
    finalValue == null
      ? null
      : (finalValue / capital - 1) * 100;

  function addCoin() {
    if (
      !selectedId ||
      positions.length >= 8 ||
      positions.some((p) => p.id === selectedId)
    ) return;

    setPositions((previous) => [
      ...previous,
      {
        id: selectedId,
        weight: Math.max(0, 100 - allocated),
        scenario: 0,
      },
    ]);

    setSelectedId("");
  }

  function updatePosition(id, field, value) {
    setPositions((previous) =>
      previous.map((position) =>
        position.id === id
          ? { ...position, [field]: value }
          : position
      )
    );
  }

  function removePosition(id) {
    setPositions((previous) =>
      previous.filter((position) => position.id !== id)
    );
  }

  function equalWeights() {
    if (!positions.length) return;

    const base = Math.floor(100 / positions.length);
    const remainder = 100 - base * positions.length;

    setPositions((previous) =>
      previous.map((position, index) => ({
        ...position,
        weight: base + (index < remainder ? 1 : 0),
      }))
    );
  }

  function explainScenario() {
    if (!valid) return;

    const details = results.map(
      (asset) =>
        `${asset.symbol}: ${asset.weight}% allocation, ` +
        `${percent(asset.change)} return`
    ).join("; ");

    onResearch?.(
      `Explain this hypothetical portfolio in simple terms. ` +
      `Initial investment: ${cash(capital)}. ` +
      `Mode: ${mode}. Period: ${period}. ` +
      `Assets: ${details}. ` +
      `Final value: ${cash(finalValue)}. ` +
      `Total return: ${percent(totalReturn)}. ` +
      `Explain the outcome and limitations without recommending trades.`
    );
  }

  const scale = Math.max(capital, finalValue || 0, 1);

  return (
    <div className="es-sandbox-grid">
      <section className="es-sandbox-card">
        <h3>Build your portfolio</h3>

        <p className="es-muted">
          Choose cryptocurrencies and decide how to
          distribute your hypothetical money.
        </p>

        <label className="es-filter">
          <span>Starting investment (USD)</span>

          <input
            className="es-input es-sandbox-amount"
            type="number"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>

        <div className="es-sandbox-add">
          <CoinSelector
            coins={coins}
            value={selectedId}
            onChange={setSelectedId}
            exclude={positions.map((p) => p.id)}
          />

          <button
            className="es-btn es-btn-primary"
            disabled={!selectedId || positions.length >= 8}
            onClick={addCoin}
          >
            + Add coin
          </button>
        </div>

        {!assets.length && (
          <div className="es-empty">
            Add your first cryptocurrency to begin.
          </div>
        )}

        {assets.length > 0 && (
          <>
            <AllocationChart assets={assets} />

            <div className="es-sandbox-positions">
              {assets.map((asset, index) => (
                <div
                  className="es-sandbox-position"
                  key={asset.id}
                >
                  <span
                    className="es-legend-dot"
                    style={{
                      background:
                        COLORS[index % COLORS.length],
                    }}
                  />

                  <div className="es-sandbox-identity">
                    <strong>{asset.name}</strong>

                    <span className="es-muted">
                      {cash(capital * asset.weight / 100)}
                    </span>
                  </div>

                  <label className="es-weight-input">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      aria-label={`${asset.symbol} allocation`}
                      value={asset.weight}
                      onChange={(e) =>
                        updatePosition(
                          asset.id,
                          "weight",
                          Math.max(
                            0,
                            Math.min(
                              100,
                              Number(e.target.value) || 0
                            )
                          )
                        )
                      }
                    />
                    %
                  </label>

                  <button
                    className="es-icon-button"
                    onClick={() => removePosition(asset.id)}
                    aria-label={`Remove ${asset.name}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="es-sandbox-allocation-status">
              <strong className={
                allocated === 100
                  ? "es-positive"
                  : "es-warning"
              }>
                {allocated}% allocated
              </strong>

              <button
                className="es-btn"
                onClick={equalWeights}
              >
                Split equally
              </button>
            </div>

            {allocated !== 100 && (
              <div className="es-sandbox-warning">
                Your allocations must add up to 100%.
              </div>
            )}
          </>
        )}
      </section>

      <section className="es-sandbox-card">
        <h3>Experiment with the market</h3>

        <div className="es-sandbox-mode">
          <button
            className={mode === "historical" ? "active" : ""}
            onClick={() => setMode("historical")}
          >
            Historical return
          </button>

          <button
            className={mode === "scenario" ? "active" : ""}
            onClick={() => setMode("scenario")}
          >
            What if?
          </button>
        </div>

        <div className="es-sandbox-periods">
          {PERIODS.map(([id, label]) => (
            <button
              key={id}
              className={period === id ? "active" : ""}
              onClick={() => setPeriod(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <p className="es-muted">
          {mode === "historical"
            ? "See what your portfolio would be worth today if you had invested at the beginning of this period."
            : "Set hypothetical total price changes over your selected period."}
        </p>

        {mode === "scenario" && assets.map((asset) => (
          <div
            className="es-scenario-slider"
            key={asset.id}
          >
            <div>
              <strong>{asset.symbol}</strong>

              <strong className={tone(asset.scenario)}>
                {percent(asset.scenario)}
              </strong>
            </div>

            <input
              type="range"
              min="-100"
              max="200"
              step="1"
              value={asset.scenario}
              aria-label={`${asset.symbol} hypothetical return`}
              onChange={(e) =>
                updatePosition(
                  asset.id,
                  "scenario",
                  Number(e.target.value)
                )
              }
            />

            <div className="es-slider-labels">
              <span>−100%</span>
              <span>+200%</span>
            </div>
          </div>
        ))}

        {missingReturns.length > 0 && (
          <div className="es-sandbox-warning">
            Return data unavailable for{" "}
            {missingReturns.map((a) => a.symbol).join(", ")}.
            Choose another period or use What if?
          </div>
        )}

        {valid && (
          <>
            <div className="es-sandbox-result">
              <span className="es-muted">
                Hypothetical portfolio value
              </span>

              <strong className="es-sandbox-result-value">
                {cash(finalValue)}
              </strong>

              <strong className={tone(profit)}>
                {profit > 0 ? "+" : ""}
                {cash(profit)} ({percent(totalReturn)})
              </strong>
            </div>

            <div className="es-sandbox-comparison">
              <div className="es-sandbox-bar-label">
                <span>Initial investment</span>
                <strong>{cash(capital)}</strong>
              </div>

              <div className="es-sandbox-bar">
                <div
                  style={{
                    width: `${capital / scale * 100}%`,
                    background: "#a7a7b3",
                  }}
                />
              </div>

              <div className="es-sandbox-bar-label">
                <span>Portfolio value</span>
                <strong>{cash(finalValue)}</strong>
              </div>

              <div className="es-sandbox-bar">
                <div
                  style={{
                    width: `${finalValue / scale * 100}%`,
                    background:
                      profit >= 0
                        ? "var(--green)"
                        : "var(--red)",
                  }}
                />
              </div>
            </div>

            <div className="es-sandbox-breakdown">
              <h3>Individual performance</h3>

              {results.map((asset) => (
                <div
                  key={asset.id}
                  className="es-sandbox-breakdown-row"
                >
                  <strong>{asset.symbol}</strong>

                  <span>{cash(asset.invested)}</span>

                  <span className={tone(asset.change)}>
                    {percent(asset.change)}
                  </span>

                  <strong>
                    {cash(
                      asset.weight === 0 ? 0 : asset.final
                    )}
                  </strong>
                </div>
              ))}
            </div>

            <button
              className="es-btn es-btn-primary"
              onClick={explainScenario}
            >
              Explain these results
            </button>
          </>
        )}

        {!valid && (
          <div className="es-empty">
            Complete your portfolio allocation to see
            the simulation.
          </div>
        )}

        <p className="es-sandbox-disclaimer">
          Simulations assume fixed starting allocations,
          no rebalancing, and exclude fees, taxes and staking
          rewards. Past returns do not predict future results.
        </p>
      </section>
    </div>
  );
}

/* Market capitalization calculator */

function MarketCapCalculator({ coins, onResearch }) {
  const [selectedId, setSelectedId] = useState("");
  const [target, setTarget] = useState("");

  const coin = coins.find(
    (item) => item.id === selectedId
  );

  const targetPrice = number(target);

  const valid =
    coin &&
    coin.supply > 0 &&
    coin.price > 0 &&
    targetPrice != null &&
    targetPrice >= 0;

  const currentCap = valid
    ? coin.price * coin.supply
    : null;

  const requiredCap = valid
    ? targetPrice * coin.supply
    : null;

  const multiplier = valid
    ? targetPrice / coin.price
    : null;

  const requiredReturn = valid
    ? (multiplier - 1) * 100
    : null;

  const comparisonCoins = valid
    ? coins
        .filter((item) => item.marketCap > 0)
        .sort((a, b) => b.marketCap - a.marketCap)
        .slice(0, 3)
    : [];

  const scale = Math.max(
    currentCap || 0,
    requiredCap || 0,
    ...comparisonCoins.map((item) => item.marketCap),
    1
  );

  return (
    <div className="es-sandbox-grid">
      <section className="es-sandbox-card">
        <h3>What if a coin reaches a certain price?</h3>

        <p className="es-muted">
          Explore how a token's price relates to the
          total value of its circulating supply.
        </p>

        <CoinSelector
          coins={coins}
          value={selectedId}
          onChange={(id) => {
            setSelectedId(id);
            setTarget("");
          }}
        />

        {coin && (
          <>
            <div className="es-sandbox-metric-grid">
              <div>
                <span>Current price</span>
                <strong>{money(coin.price)}</strong>
              </div>

              <div>
                <span>Market capitalization</span>
                <strong>{money(coin.marketCap, true)}</strong>
              </div>

              <div>
                <span>Circulating supply</span>
                <strong>
                  {coin.supply == null
                    ? "Unavailable"
                    : coin.supply.toLocaleString()}
                </strong>
              </div>
            </div>

            <label className="es-filter">
              <span>
                What if {coin.name} reaches... (USD)
              </span>

              <input
                className="es-input es-sandbox-amount"
                type="number"
                min="0"
                step="any"
                value={target}
                placeholder="Enter hypothetical price"
                onChange={(e) => setTarget(e.target.value)}
              />
            </label>

            <div className="es-sandbox-periods">
              {[2, 5, 10, 100].map((multiple) => (
                <button
                  key={multiple}
                  disabled={!(coin.price > 0)}
                  onClick={() =>
                    setTarget(
                      String(
                        Number(
                          (coin.price * multiple).toPrecision(10)
                        )
                      )
                    )
                  }
                >
                  {multiple}× price
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="es-sandbox-card">
        <h3>Understand the valuation</h3>

        {!valid ? (
          <div className="es-empty">
            Select a cryptocurrency and enter a
            hypothetical price. Current price and supply
            data are required.
          </div>
        ) : (
          <>
            <div className="es-sandbox-result">
              <span className="es-muted">
                Required market capitalization
              </span>

              <strong className="es-sandbox-result-value es-purple">
                {money(requiredCap, true)}
              </strong>

              <strong className={tone(requiredReturn)}>
                {percent(requiredReturn)} price change
              </strong>
            </div>

            <div className="es-sandbox-comparison">
              {[
                {
                  label: `${coin.symbol} — current`,
                  value: currentCap,
                  color: "#a7a7b3",
                },
                {
                  label: `${coin.symbol} — hypothetical`,
                  value: requiredCap,
                  color: "var(--purple)",
                },
                ...comparisonCoins.map((item) => ({
                  label: item.name,
                  value: item.marketCap,
                  color: "#171717",
                })),
              ].map((item) => (
                <div key={item.label}>
                  <div className="es-sandbox-bar-label">
                    <span>{item.label}</span>
                    <strong>{money(item.value, true)}</strong>
                  </div>

                  <div className="es-sandbox-bar">
                    <div
                      style={{
                        width: `${item.value / scale * 100}%`,
                        background: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="es-sandbox-explanation">
              <strong>What does this mean?</strong>

              <p>
                If {coin.name} reached {money(targetPrice)},
                its market capitalization would be{" "}
                {multiplier.toFixed(2)} times its current
                calculated valuation, assuming the number of
                circulating tokens stays the same.
              </p>
            </div>

            <button
              className="es-btn es-btn-primary"
              onClick={() =>
                onResearch?.(
                  `Explain this valuation scenario in simple terms. ` +
                  `${coin.name} (${coin.symbol}) has a current ` +
                  `price of ${money(coin.price)} and circulating ` +
                  `supply of ${coin.supply}. At a hypothetical ` +
                  `price of ${money(targetPrice)}, its market cap ` +
                  `would be ${money(requiredCap, true)}. ` +
                  `Explain the implications and limitations. ` +
                  `Do not treat this as a price prediction.`
                )
              }
            >
              Explain this scenario
            </button>
          </>
        )}

        <p className="es-sandbox-disclaimer">
          Market capitalization equals token price multiplied
          by circulating supply. This does not represent the
          amount of cash invested in the project.
        </p>
      </section>
    </div>
  );
}

/* Main Sandbox */

export default function InvestmentSandbox({
  active = true,
  onResearch,
}) {
  const [coins, setCoins] = useState([]);
  const [tab, setTab] = useState("portfolio");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!active) return;
    if (coins.length) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(
          `${API}/api/listings?limit=200`,
          { signal: controller.signal }
        );

        const json = await response.json();

        if (!response.ok) {
          throw new Error(
            json.detail || "Could not load cryptocurrencies."
          );
        }

        setCoins((json.data || []).map(normalizeCoin));
        setError("");
      } catch (error) {
        if (error.name !== "AbortError") {
          setError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    setLoading(true);
    load();

    return () => controller.abort();
  }, [active, coins.length]);

  return (
    <div className="es-sandbox">
      <div className="es-sandbox-intro">
        <h2>Investment Sandbox</h2>

        <p>
          Experiment with investment ideas, explore market
          scenarios and learn without risking real money.
        </p>

        <span className="es-sandbox-tag">
          Simulation only
        </span>
      </div>

      <div className="es-sandbox-tabs">
        <button
          className={tab === "portfolio" ? "active" : ""}
          onClick={() => setTab("portfolio")}
        >
          Portfolio simulator
        </button>

        <button
          className={tab === "calculator" ? "active" : ""}
          onClick={() => setTab("calculator")}
        >
          Market cap calculator
        </button>
      </div>

      {error && <div className="es-error">{error}</div>}

      {loading && !coins.length && (
        <div className="es-empty">
          Loading market data…
        </div>
      )}

      <div hidden={tab !== "portfolio"}>
        <PortfolioSimulator
          coins={coins}
          onResearch={onResearch}
        />
      </div>

      <div hidden={tab !== "calculator"}>
        <MarketCapCalculator
          coins={coins}
          onResearch={onResearch}
        />
      </div>
    </div>
  );
}
