
import {
  lazy,
  Suspense,
  useCallback,
  useState,
} from "react";

import "./app.css";

import Navigation from "./components/Navigation";
import MarketOverview from "./components/MarketOverview";
import TopNotice from "./components/TopNotice";

import { useMarket } from "./lib/useMarket";

const ResearchAgent = lazy(() => import("./components/ResearchAgent"));
const MarketExplorer = lazy(() => import("./components/MarketExplorer"));
const InvestmentSandbox = lazy(() => import("./components/InvestmentSandbox"));

export default function App() {
  const [tab, setTab] = useState("overview");
  const [visited, setVisited] = useState(() => new Set());
  const [agentOpen, setAgentOpen] = useState(false);

  const { market, status } = useMarket();
  const [researchPrompt, setResearchPrompt] = useState("");
  const [noticeVisible, setNoticeVisible] = useState(false);

  function askAgent(prompt) {
    setResearchPrompt(prompt);
    setVisited((previous) => new Set(previous).add("research"));
    setAgentOpen(true);
  }

  const clearResearchPrompt = useCallback(() => {
    setResearchPrompt("");
  }, []);

  function changeTab(nextTab) {
    setVisited((previous) => new Set(previous).add(nextTab));
    setTab(nextTab);

    if (nextTab === "research") {
      setAgentOpen(true);
    }
  }

  const fullResearch = tab === "research";

  return (
    <div className="es-app es-v2">
      <TopNotice
        onVisibilityChange={setNoticeVisible}
      />

      <main
        className="es-shell es-dashboard-shell"
        style={{
          paddingTop: noticeVisible ? 80 : 32,
        }}
      >
        <header className="es-header">
          <h1 className="es-brand">
            EasyStocks
          </h1>
        </header>

        <Navigation
          activeTab={tab}
          onChange={changeTab}
        />

        {!fullResearch && (
          <p className="es-muted" role="status">
            {market && `Market data as of ${new Date(market.timestamp).toLocaleString()}. `}
            {status === "refreshing" && "Checking for updates…"}
            {status === "unavailable" && "Live data unavailable. Retrying shortly."}
          </p>
        )}

        <div
          className={`es-dashboard-layout ${
            fullResearch ? "full-research" : ""
          }`}
        >
          <div
            className="es-dashboard-main"
            hidden={fullResearch}
          >
            <section hidden={tab !== "overview"}>
              <MarketOverview
                market={market}
                onResearch={askAgent}
              />
            </section>

            <section hidden={tab !== "explore"}>
              {visited.has("explore") && (
                <Suspense fallback={<p>Loading…</p>}>
                  <MarketExplorer
                    market={market}
                    active={tab === "explore"}
                    onResearch={askAgent}
                  />
                </Suspense>
              )}
            </section>

            <section hidden={tab !== "sandbox"}>
              {visited.has("sandbox") && (
                <Suspense fallback={<p>Loading…</p>}>
                  <InvestmentSandbox
                    market={market}
                    onResearch={askAgent}
                  />
                </Suspense>
              )}
            </section>
          </div>

          <aside
            className={`es-agent-panel ${
              fullResearch ? "expanded" : "compact"
            }`}
            hidden={!agentOpen && !fullResearch}
          >
            {!fullResearch && (
              <div className="es-agent-panel-header">
                <strong>Research assistant</strong>

                <div className="es-agent-panel-actions">
                  <button
                    className="es-icon-button"
                    aria-label="Expand research"
                    onClick={() => setTab("research")}
                  >
                    ↗
                  </button>

                  <button
                    className="es-icon-button"
                    aria-label="Close assistant"
                    onClick={() => setAgentOpen(false)}
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {(agentOpen || researchPrompt || fullResearch || visited.has("research")) && (
              <Suspense fallback={<p>Loading assistant…</p>}>
                <ResearchAgent
                  initialPrompt={researchPrompt}
                  onPromptConsumed={clearResearchPrompt}
                />
              </Suspense>
            )}
          </aside>
        </div>
      </main>

      {!fullResearch && (
        <button
          className="es-floating-assistant"
          aria-expanded={agentOpen}
          onClick={() => {
            setVisited((previous) => new Set(previous).add("research"));
            setAgentOpen((previous) => !previous);
          }}
        >
          {agentOpen
            ? "Close assistant"
            : "Ask EasyStocks"}
        </button>
      )}
    </div>
  );
}
