
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
} from "react";

import "./app.css";

import Navigation from "./components/Navigation";
import MarketOverview from "./components/MarketOverview";
import TopNotice from "./components/TopNotice";

import { apiGet } from "./lib/api";

const ResearchAgent = lazy(() => import("./components/ResearchAgent"));
const MarketExplorer = lazy(() => import("./components/MarketExplorer"));
const InvestmentSandbox = lazy(() => import("./components/InvestmentSandbox"));

export default function App() {
  const [tab, setTab] = useState("overview");
  const [visited, setVisited] = useState(() => new Set());
  const [agentOpen, setAgentOpen] = useState(false);

  const [globalData, setGlobalData] = useState(null);
  const [globalError, setGlobalError] = useState("");

  const [researchPrompt, setResearchPrompt] = useState("");
  const [noticeVisible, setNoticeVisible] = useState(false);

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const data = await apiGet("/api/global");

        if (alive) {
          setGlobalData(data);
          setGlobalError("");
        }
      } catch (error) {
        if (alive) setGlobalError(error.message);
      }
    }

    load();

    const interval = setInterval(load, 300_000);

    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, []);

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

        {globalError && tab === "overview" && (
          <div className="es-error" role="alert">
            Market data unavailable: {globalError}
          </div>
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
                active={tab === "overview"}
                globalData={globalData}
                onResearch={askAgent}
              />
            </section>

            <section hidden={tab !== "explore"}>
              {visited.has("explore") && (
                <Suspense fallback={<p>Loading…</p>}>
                  <MarketExplorer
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
                    active={tab === "sandbox"}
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
