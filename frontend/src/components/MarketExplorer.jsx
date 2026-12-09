
import { useEffect, useMemo, useState } from "react";

import CoinCard, {
  CoinLogo,
  Change,
  formatMoney,
} from "./CoinCard";

import CoinProfile from "./CoinProfile";
import QuoteSearch from "./QuoteSearch";

const API =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const INDUSTRIES = [
  {
    id: "ai",
    name: "Artificial intelligence",
    icon: "✳",
    description: "AI and shared computing power",
    tags: ["ai-big-data", "generative-ai"],
    keywords: ["ai", "artificial intelligence", "gpu", "machine learning", "computing"],
    color: "#eee8fb",
  },
  {
    id: "defi",
    name: "Finance",
    icon: "◈",
    description: "Financial services without banks",
    tags: ["defi", "dex", "lending-borowing"],
    keywords: ["finance", "defi", "lending", "exchange", "banking"],
    color: "#e5f2eb",
  },
  {
    id: "infrastructure",
    name: "Infrastructure",
    icon: "⬡",
    description: "Networks that power blockchain",
    tags: ["layer-1", "layer-2", "infrastructure", "smart-contracts"],
    keywords: ["blockchain", "infrastructure", "layer 1", "layer 2", "smart contracts"],
    color: "#e7eefb",
  },
  {
    id: "gaming",
    name: "Gaming",
    icon: "◇",
    description: "Games and digital economies",
    tags: ["gaming", "play-to-earn", "metaverse"],
    keywords: ["gaming", "games", "metaverse"],
    color: "#faeedb",
  },
  {
    id: "depin",
    name: "Physical infrastructure",
    icon: "⌘",
    description: "Shared real-world resources",
    tags: ["depin", "distributed-computing", "storage"],
    keywords: ["depin", "storage", "wireless", "physical infrastructure"],
    color: "#e8edf9",
  },
  {
    id: "rwa",
    name: "Real-world assets",
    icon: "▦",
    description: "Real assets connected to blockchain",
    tags: ["real-world-assets", "rwa"],
    keywords: ["rwa", "real world assets", "real-world assets", "tokenization"],
    color: "#eae8f7",
  },
  {
    id: "privacy",
    name: "Privacy",
    icon: "◎",
    description: "Protecting personal information",
    tags: ["privacy", "privacy-coins"],
    keywords: ["privacy", "anonymous"],
    color: "#eee8fb",
  },
  {
    id: "payments",
    name: "Digital money",
    icon: "$",
    description: "Payments and digital currencies",
    tags: ["payments", "medium-of-exchange", "store-of-value", "stablecoin"],
    keywords: ["payments", "digital money", "stablecoins", "currency"],
    color: "#e5f2eb",
  },
];

const SORT_OPTIONS = [
  ["marketCap", "Largest projects"],
  ["gainers", "Biggest gains today"],
  ["losers", "Biggest losses today"],
  ["volume", "Most actively traded"],
  ["smallest", "Smaller projects"],
  ["name", "Name A–Z"],
];

const SIZE_OPTIONS = [
  ["all", "Any size"],
  ["large", "Above $10 billion"],
  ["medium", "$1–10 billion"],
  ["small", "$100 million–$1 billion"],
  ["micro", "Below $100 million"],
];

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeCoin(coin) {
  const quote = coin.quote?.USD || coin;

  return {
    id: coin.id ?? coin.symbol,
    name: coin.name || coin.symbol,
    symbol: coin.symbol,
    rank: coin.cmc_rank ?? coin.rank,
    price: quote.price ?? null,
    marketCap: quote.market_cap ?? null,
    volume: quote.volume_24h ?? null,
    change1h: quote.percent_change_1h ?? null,
    change24h: quote.percent_change_24h ?? null,
    change7d: quote.percent_change_7d ?? null,
    change30d: quote.percent_change_30d ?? null,
    supply: coin.circulating_supply ?? null,
    maxSupply: coin.max_supply ?? null,
    fdv: quote.fully_diluted_market_cap ?? null,
    description: coin.description || "",
    logo: coin.logo || "",
    tags: (coin.tags || [])
      .map((tag) =>
        typeof tag === "string"
          ? tag
          : tag.slug || tag.name
      )
      .filter(Boolean),
  };
}

function matchesIndustry(coin, industry) {
  if (!industry) return true;

  const tags = coin.tags.map(normalizeText);

  return industry.tags.some(
    (tag) => tags.includes(normalizeText(tag))
  );
}

function matchesSize(coin, size) {
  if (size === "all") return true;
  if (coin.marketCap == null) return false;

  const value = Number(coin.marketCap);

  if (size === "large") return value >= 10e9;
  if (size === "medium") return value >= 1e9 && value < 10e9;
  if (size === "small") return value >= 100e6 && value < 1e9;
  if (size === "micro") return value >= 0 && value < 100e6;

  return true;
}

function matchesSearch(coin, query) {
  const q = normalizeText(query);

  if (!q) return true;

  const industryKeywords = INDUSTRIES
    .filter((industry) =>
      matchesIndustry(coin, industry)
    )
    .flatMap((industry) => [
      industry.name,
      ...industry.keywords,
    ]);

  const searchable = normalizeText([
    coin.name,
    coin.symbol,
    coin.description,
    ...coin.tags,
    ...industryKeywords,
  ].join(" "));

  return searchable.includes(q);
}

function sortCoins(a, b, order) {
  if (order === "name") {
    return a.name.localeCompare(b.name);
  }

  const field =
    order === "gainers" || order === "losers"
      ? "change24h"
      : order === "volume"
        ? "volume"
        : "marketCap";

  const x = a[field];
  const y = b[field];

  if (x == null) return y == null ? 0 : 1;
  if (y == null) return -1;

  return order === "losers" || order === "smallest"
    ? Number(x) - Number(y)
    : Number(y) - Number(x);
}

// -----------------------------------------
// Pagination
// -----------------------------------------

function Pagination({
  page,
  pages,
  onChange,
}) {
  if (pages <= 1) return null;

  const pageNumbers = [...new Set([
    1,
    page - 1,
    page,
    page + 1,
    pages,
  ])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);

  return (
    <nav
      className="es-pagination"
      aria-label="Results pagination"
    >
      <button
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
        aria-label="Previous page"
      >
        ← Previous
      </button>

      {pageNumbers.map((number, index) => (
        <span
          className="es-pagination-item"
          key={number}
        >
          {index > 0 &&
            number - pageNumbers[index - 1] > 1 && (
              <span className="es-pagination-gap">…</span>
            )}

          <button
            className={page === number ? "is-current" : ""}
            aria-current={page === number ? "page" : undefined}
            onClick={() => onChange(number)}
          >
            {number}
          </button>
        </span>
      ))}

      <button
        disabled={page === pages}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
      >
        Next →
      </button>
    </nav>
  );
}

// -----------------------------------------
// Main explorer
// -----------------------------------------

export default function MarketExplorer({
  active = true,
  onResearch,
  onCreateAlert,
}) {
  const [coins, setCoins] = useState([]);
  const [metadata, setMetadata] = useState({});

  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("all");
  const [order, setOrder] = useState("marketCap");
  const [size, setSize] = useState("all");

  const [view, setView] = useState("cards");
  const [advanced, setAdvanced] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load market data.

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
            json.detail || "Could not load market"
          );
        }

        if (alive) {
          setCoins(
            (json.data || []).map(normalizeCoin)
          );
          setError("");
        }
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

  const enrichedCoins = useMemo(() => {
    return coins.map((coin) => ({
      ...coin,
      ...metadata[coin.id],
    }));
  }, [coins, metadata]);

  const selectedIndustry = INDUSTRIES.find(
    (item) => item.id === industry
  );

  const filtered = useMemo(() => {
    return enrichedCoins
      .filter((coin) =>
        matchesSearch(coin, query) &&
        matchesIndustry(coin, selectedIndustry) &&
        matchesSize(coin, size)
      )
      .sort((a, b) => sortCoins(a, b, order));
  }, [
    enrichedCoins,
    query,
    selectedIndustry,
    size,
    order,
  ]);

  const pages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const currentPage = Math.min(page, pages);

  const start = (currentPage - 1) * pageSize;

  const visibleCoins = filtered.slice(
    start,
    start + pageSize
  );

  // Fetch metadata only for visible results.

  const metadataIds = visibleCoins
    .filter((coin) => !metadata[coin.id])
    .map((coin) => coin.id)
    .filter((id) => /^\d+$/.test(String(id)))
    .join(",");

  useEffect(() => {
    if (!active || !metadataIds) return;

    const controller = new AbortController();

    async function loadMetadata() {
      try {
        const response = await fetch(
          `${API}/api/market/metadata?ids=${encodeURIComponent(metadataIds)}`,
          { signal: controller.signal }
        );

        if (!response.ok) return;

        const json = await response.json();

        if (!controller.signal.aborted) {
          setMetadata((previous) => ({
            ...previous,
            ...json.data,
          }));
        }
      } catch {
        // Market data remains usable if
        // optional metadata cannot be loaded.
      }
    }

    loadMetadata();

    return () => controller.abort();
  }, [active, metadataIds]);

  function updateFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  function clearFilters() {
    setQuery("");
    setIndustry("all");
    setSize("all");
    setOrder("marketCap");
    setPage(1);
  }

  function selectIndustry(id) {
    setIndustry(
      industry === id ? "all" : id
    );
    setQuery("");
    setPage(1);
  }

  function openCoin(coin) {
    setSelectedId(coin.id);
  }

  const selected = enrichedCoins.find(
    (coin) => coin.id === selectedId
  );

  if (selected) {
    return (
      <CoinProfile
        coin={selected}
        onBack={() => setSelectedId(null)}
        onResearch={onResearch}
        onCreateAlert={onCreateAlert}
      />
    );
  }

  const hasFilters =
    query.trim() ||
    industry !== "all" ||
    size !== "all";

  return (
    <div className="es-discovery">

      {/* Search */}

      <section className="es-discovery-intro">
        <h2>Discover the crypto market.</h2>

        <p>
          Find projects, explore industries and
          understand the ideas behind them.
        </p>
      </section>

      <div className="es-smart-search">
        <div className="es-smart-search-input">
          <span aria-hidden="true">⌕</span>

          <input
            type="search"
            value={query}
            placeholder="Search Bitcoin, AI, gaming, payments..."
            aria-label="Search cryptocurrency projects"
            onChange={(event) =>
              updateFilter(
                setQuery,
                event.target.value
              )
            }
          />

          {query && (
            <button
              onClick={() =>
                updateFilter(setQuery, "")
              }
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <p>
          Search by name, symbol, industry
          or technology.
        </p>

        {query.trim() && (
          <button
            className="es-smart-research"
            onClick={() =>
              onResearch?.(
                `Help me research cryptocurrency projects related to: ${query}`
              )
            }
          >
            ✳ Research "{query}" with AI
          </button>
        )}
      </div>

      {/* Industry discovery */}

      <section className="es-industry-section">
        <div className="es-section-heading">
          <h3>Explore by interest</h3>

          {industry !== "all" && (
            <button
              className="es-btn"
              onClick={() =>
                updateFilter(setIndustry, "all")
              }
            >
              All industries
            </button>
          )}
        </div>

        <div className="es-industry-grid">
          {INDUSTRIES.map((item) => {
            const count = coins.filter(
              (coin) => matchesIndustry(coin, item)
            ).length;

            return (
              <button
                key={item.id}
                className={`es-industry-card ${
                  industry === item.id
                    ? "is-selected"
                    : ""
                }`}
                aria-pressed={industry === item.id}
                onClick={() => selectIndustry(item.id)}
              >
                <span
                  className="es-industry-icon"
                  style={{ background: item.color }}
                >
                  {item.icon}
                </span>

                <strong>{item.name}</strong>

                <span className="es-industry-description">
                  {item.description}
                </span>

                <span className="es-industry-count">
                  {count} loaded projects
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected industry */}

      {selectedIndustry && (
        <div className="es-industry-banner">
          <div>
            <h3>{selectedIndustry.name}</h3>
            <p>{selectedIndustry.description}</p>
          </div>

          <button
            className="es-btn es-card-research"
            onClick={() =>
              onResearch?.(
                `Explain the ${selectedIndustry.name} cryptocurrency industry in simple terms.`
              )
            }
          >
            ✳ Explain this industry
          </button>
        </div>
      )}

      {/* Result filters */}

      <section className="es-discovery-results">
        <div className="es-discovery-results-header">
          <div>
            <h2>
              {query
                ? `Search results`
                : selectedIndustry?.name ||
                  "Discover projects"}
            </h2>

            <p className="es-muted">
              {filtered.length
                ? `Showing ${start + 1}–${Math.min(
                    start + pageSize,
                    filtered.length
                  )} of ${filtered.length} projects`
                : "No matching projects"}
            </p>
          </div>

          <div className="es-view-toggle">
            <button
              className={
                view === "cards" ? "is-selected" : ""
              }
              aria-pressed={view === "cards"}
              onClick={() => setView("cards")}
            >
              ▦ Cards
            </button>

            <button
              className={
                view === "table" ? "is-selected" : ""
              }
              aria-pressed={view === "table"}
              onClick={() => setView("table")}
            >
              ☰ List
            </button>
          </div>
        </div>

        <div className="es-discovery-toolbar">
          <label className="es-filter">
            <span>Sort by</span>

            <select
              className="es-select"
              value={order}
              onChange={(event) =>
                updateFilter(setOrder, event.target.value)
              }
            >
              {SORT_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="es-filter">
            <span>Projects per page</span>

            <select
              className="es-select"
              value={pageSize}
              onChange={(event) =>
                updateFilter(
                  setPageSize,
                  Number(event.target.value)
                )
              }
            >
              {[10, 20, 50].map((n) => (
                <option value={n} key={n}>
                  {n} projects
                </option>
              ))}
            </select>
          </label>

          <button
            className="es-btn"
            aria-expanded={advanced}
            onClick={() =>
              setAdvanced((previous) => !previous)
            }
          >
            {advanced ? "−" : "+"} Advanced filters
          </button>

          {hasFilters && (
            <button
              className="es-btn"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
        </div>

        {advanced && (
          <div className="es-discovery-advanced">
            <label className="es-filter">
              <span>Project size (market cap)</span>

              <select
                className="es-select"
                value={size}
                onChange={(event) =>
                  updateFilter(
                    setSize,
                    event.target.value
                  )
                }
              >
                {SIZE_OPTIONS.map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <p className="es-muted">
              Market cap is the combined market value
              of all circulating coins.
            </p>
          </div>
        )}

        {error && (
          <div className="es-error">{error}</div>
        )}

        {loading && !coins.length && (
          <div className="es-empty">
            Loading cryptocurrency projects…
          </div>
        )}

        {!loading && !filtered.length && !error && (
          <div className="es-discovery-empty">
            <h3>No matching projects</h3>

            <p>
              Try a different name, technology or industry.
              You can also search for a coin outside the
              loaded market below.
            </p>

            <button
              className="es-btn"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </div>
        )}

        {/* Cards */}

        {view === "cards" && (
          <div className="es-discovery-grid">
            {visibleCoins.map((coin) => (
              <CoinCard
                key={coin.id}
                coin={coin}
                onOpen={openCoin}
                onResearch={onResearch}
                onCreateAlert={onCreateAlert}
              />
            ))}
          </div>
        )}

        {/* Optional table */}

        {view === "table" && (
          <div className="es-table-wrap">
            <table className="es-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Project</th>
                  <th>Price</th>
                  <th>24h change</th>
                  <th>7d change</th>
                  <th>Market value</th>
                  <th>24h volume</th>
                </tr>
              </thead>

              <tbody>
                {visibleCoins.map((coin, index) => (
                  <tr key={coin.id}>
                    <td>{start + index + 1}</td>

                    <td>
                      <button
                        className="es-table-asset"
                        onClick={() => openCoin(coin)}
                      >
                        <CoinLogo coin={coin} size={30} />

                        <div>
                          <strong>{coin.name}</strong>
                          <span>{coin.symbol}</span>
                        </div>
                      </button>
                    </td>

                    <td>{formatMoney(coin.price)}</td>

                    <td>
                      <Change value={coin.change24h} />
                    </td>

                    <td>
                      <Change value={coin.change7d} />
                    </td>

                    <td>
                      {formatMoney(coin.marketCap, true)}
                    </td>

                    <td>
                      {formatMoney(coin.volume, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={currentPage}
          pages={pages}
          onChange={setPage}
        />

        <p className="es-discovery-data-note">
          Market data provided by CoinMarketCap.
          Searching {coins.length} loaded cryptocurrencies.
        </p>
      </section>

      {/* Lookup outside the current dataset */}

      <details className="es-extra-lookup">
        <summary>
          Can't find a cryptocurrency?
        </summary>

        <QuoteSearch
          onResearch={onResearch}
          onCreateAlert={onCreateAlert}
        />
      </details>
    </div>
  );
}
