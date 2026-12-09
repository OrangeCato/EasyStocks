An agent that can help with basic investment information.

You can ask it questions like:
- What is crypto?
- How it became famous?
- Why do banks and governments are against it?
- What is the most famous?
- Top lists
- What is X? What do they do? Who is behind their investments?
- Latest news on X.
- Sentiment for X.
- Can you predict X for next month?

The agent toolset:

get_coin_profile(symbol) >> From CoinMarketCaP API /v2/cryprocurrency/info and /quotes/latest It can return project description, category tags, market cap, circulating vs max supply, official website, and whitepaper URL.

fetch_whitepaper Firecrawl / Jina reader /PDF-parse >> Extract summary, tokenomics, and core mechanism from the linked whitepaper/docs URL.

get_latest_catalysts(symbol) >> CryptoPanic API or Tavily Search API >> Top 5 recent headlines, sentiment votes and dates from past 7 days

propose_alert_rule(symbol, horizon, condition) Dashboard alerts >> Outputs structured JSON that renders a one click button directly inside a chat if the user decides to track something from the questions.

System prompt & Strategy Guardrails

FINANCIAL REASONING AND HALLUCINATION PREVENTION

Structure agent's system prompt around three strict behaviors:

1. Source Grounding: always call profile and catalysts before answering questions about an asset's fundamentals or recent price action. Cite category and timestamps explicitly

2. Horizon aware strategy framework: Intraday - 122k (FOCUS ON LIQUIDITY, 24H volume to market cap, ratio and percentage volatility spikes 24% change > 8% or volume anomalies). OR long term (months - multiyear) Focus on supply dilution (circulating vs total supply) protocol utility from whitepaper and structural drawdown entry zones (price below key support levels)

3. Compliance and risk framing: Frame outputs as EDUCATIONAL SIGNAL CONFIGURATIONS AND RISK MANAGEMENT FRAMEWORKS rather than personalized financial advice, and always surface tokenomics risks like low float / high FDV.


agent/
├── .env.example          # Document required env vars (e.g., GEMINI_API_KEY alongside existing COINMARKETCAP_API_KEY)
├── requirements.txt      # Dependencies for LLM SDK, HTTP requests, RSS/HTML parsing, and FastAPI router (if separate)
├── cache.json            # Local JSON cache to avoid hitting API rate limits or re-fetching static whitepapers/news
│
├── cache.py              # [TODO] Helper functions to read/write cache.json with TTL expiration (e.g., get_cached, set_cached)
│
├── tools.py              # [TODO] Deterministic tool functions the LLM can call:
│                         #   - get_coin_profile(symbol): fetches CMC metadata (description, links, whitepaper URL) + live quote
│                         #   - read_whitepaper(url): fetches & cleans whitepaper/docs text (cached by URL)
│                         #   - get_latest_news(symbol, name): pulls recent headlines from free feeds/APIs for the asset
│                         #   - propose_alert_rule(...): returns a structured alert dict matching backend/main.py's AlertCreate schema
│
├── strategies.py         # [TODO] Domain knowledge & guardrails for investment/alert framing:
│                         #   - System instructions for the agent (grounding in tool outputs, non-advice disclaimer, clarity)
│                         #   - Short-term rules (momentum, volatility spikes, volume/24h % thresholds)
│                         #   - Long-term rules (fundamentals, tokenomics/supply dilution, support/drawdown levels)
│
├── runner.py             # [TODO] Agent execution loop:
│                         #   - Sends user prompt + tool declarations to the free LLM client
│                         #   - Handles tool-call responses, executes matching functions in tools.py, feeds results back
│                         #   - Returns final structured answer + any proposed alerts/sources to the API layer
│
└── router.py             # [TODO] FastAPI APIRouter (e.g., POST /api/agent/ask) mounted into backend/main.py
                          #   - Validates incoming request (question, optional active symbol/context)
                          #   - Calls runner.py and formats JSON response for the frontend