
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const API =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const SUGGESTIONS = [
  {
    label: "Discover projects",
    prompt: "What are the leading decentralized AI projects?",
  },
  {
    label: "Understand blockchain",
    prompt: "Explain how blockchain works in simple terms.",
  },
  {
    label: "Whitepapers",
    prompt: "What should I look for in a blockchain whitepaper?",
  },
  {
    label: "Investigate risks",
    prompt: "How can I evaluate the risks of a cryptocurrency project?",
  },
  {
    label: "Market intelligence",
    prompt: "How is the cryptocurrency market doing today?",
  },
  {
    label: "Investment monitoring",
    prompt: "What metrics should a long-term investor monitor?",
  },
];

export default function ResearchAgent({
  initialPrompt = "",
  onPromptConsumed,
}) {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState(false);

  const textInput = useRef(null);
  const conversationRef = useRef(null);
  const requestRef = useRef(null);

  // Receive questions from other application sections.

  useEffect(() => {
    if (initialPrompt) {
      setPrompt(initialPrompt);
      onPromptConsumed?.();
      textInput.current?.focus();
    }
  }, [initialPrompt, onPromptConsumed]);

  // Scroll within the conversation, not the entire page.

  useEffect(() => {
    const conversation = conversationRef.current;

    if (conversation) {
      conversation.scrollTo({
        top: conversation.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, loading]);

  // Cancel pending requests when unmounted.

  useEffect(() => {
    return () => {
      const controller = requestRef.current;
      requestRef.current = null;
      controller?.abort();
    };
  }, []);

  // Submit a research question.

  async function submit(event) {
    event.preventDefault();

    const question = prompt.trim();

    if (!question || loading || requestRef.current) {
      return;
    }

    const history = messages.map((message) => ({
      role: message.role,
      content: message.content,
    }));

    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
    };

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    setPrompt("");
    setError("");
    setUnavailable(false);
    setLoading(true);

    const controller = new AbortController();
    requestRef.current = controller;

    try {
      const response = await fetch(
        `${API}/api/research/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          signal: controller.signal,
          body: JSON.stringify({
            message: question,
            history: history.slice(-6),
          }),
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        const detail = data?.detail;

        const requestError = new Error(
          typeof detail === "string"
            ? detail
            : detail?.message ||
              "Research could not be completed."
        );

        requestError.unavailable =
          [429, 502, 503, 504].includes(response.status) ||
          detail?.code === "AI_CAPACITY" ||
          detail?.code === "AI_UNAVAILABLE";

        throw requestError;
      }

      if (
        controller.signal.aborted ||
        requestRef.current !== controller
      ) {
        return;
      }

      if (
        !data ||
        typeof data.answer !== "string" ||
        !data.answer.trim()
      ) {
        throw new Error(
          "The assistant returned an empty response. Please try again."
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.answer,
          sources: data.sources || [],
          tools: data.tools_used || [],
          completed: data.completed,
        },
      ]);
    } catch (error) {
      if (requestRef.current !== controller) {
        return;
      }

      if (error.name !== "AbortError") {
        if (
          error.unavailable ||
          error instanceof TypeError
        ) {
          setUnavailable(true);
        } else {
          setError(error.message);
        }
      }

      // Restore the question so it can be retried.

      setPrompt((previous) => previous || question);

      // Remove the unanswered message to prevent duplicates.

      setMessages((previous) =>
        previous.filter(
          (message) => message.id !== userMessage.id
        )
      );
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  function stop() {
    requestRef.current?.abort();
  }

  function retry() {
    if (loading || !prompt.trim()) return;

    textInput.current?.form?.requestSubmit();
  }

  function selectSuggestion(suggestion) {
    setPrompt(suggestion.prompt);
    setError("");
    textInput.current?.focus();
  }

  const hasMessages = messages.length > 0;

  return (
    <div
      className={`es-research ${
        hasMessages ? "has-messages" : ""
      }`}
    >
      {hasMessages ? (
        <div
          className="es-conversation"
          ref={conversationRef}
        >
          {messages.map((message) => (
            <div
              key={message.id}
              className={`es-message es-message-${message.role}`}
            >
              {message.role === "user" ? (
                <div>{message.content}</div>
              ) : (
                <>
                  <div className="es-agent-label">
                    EasyStocks
                  </div>

                  <div className="es-markdown">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        table: ({ node, ...props }) => (
                          <div className="es-markdown-table">
                            <table {...props} />
                          </div>
                        ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>

                  {message.completed === false && (
                    <div className="es-research-warning">
                      Research incomplete. Some information
                      may be missing.
                    </div>
                  )}

                  {message.sources?.length > 0 && (
                    <div className="es-research-sources">
                      <h3>Sources</h3>

                      {message.sources
                        .filter((source) =>
                          /^https?:\/\//i.test(source.url || "")
                        )
                        .map((source) => (
                          <a
                            key={source.id}
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="es-source-link"
                          >
                            [{source.id}] {source.title} ↗
                          </a>
                        ))}
                    </div>
                  )}

                  {message.tools?.length > 0 && (
                    <details className="es-tool-details">
                      <summary>
                        Research process
                      </summary>

                      {message.tools.map((tool, index) => (
                        <div
                          key={index}
                          className="es-tool-result"
                        >
                          <span
                            className={
                              tool.success
                                ? "es-positive"
                                : "es-negative"
                            }
                          >
                            {tool.success ? "✓" : "×"}
                          </span>

                          {" "}

                          {tool.name.replace(/_/g, " ")}
                        </div>
                      ))}
                    </details>
                  )}
                </>
              )}
            </div>
          ))}

          {loading && (
            <div
              className="es-agent-loading"
              role="status"
            >
              <span className="es-loading-spinner" />
              Researching
              <span className="es-loading-dots">
                ...
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="es-research-intro">
          <h2>What do you want to know?</h2>

          <p>
            Understand blockchain, discover projects
            and research the crypto market.
          </p>
        </div>
      )}

      {/* Unexpected application errors */}

      {error && (
        <div className="es-error" role="alert">
          {error}
        </div>
      )}

      {/* Friendly temporary availability notice */}

      {unavailable && (
        <div
          className="es-ai-unavailable"
          role="status"
        >
          <strong>
            The assistant is temporarily unavailable.
          </strong>

          <p>
            EasyStocks is a free portfolio project that
            runs on limited AI resources. The assistant
            may occasionally reach its usage capacity
            or experience a connection issue.
          </p>

          <p>
            Your question has been kept. You can try
            again or continue exploring the market
            and experimenting in the Sandbox.
          </p>

          <button
            type="button"
            className="es-btn es-retry-button"
            disabled={loading || !prompt.trim()}
            onClick={retry}
          >
            Try again
          </button>
        </div>
      )}

      {/* Question input */}

      <form className="es-composer" onSubmit={submit}>
        <textarea
          ref={textInput}
          value={prompt}
          onChange={(event) =>
            setPrompt(event.target.value)
          }
          placeholder={
            hasMessages
              ? "Ask a follow-up question..."
              : "Ask anything about crypto..."
          }
          rows={2}
          aria-label="Research question"
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();

              if (!loading) {
                event.currentTarget.form?.requestSubmit();
              }
            }
          }}
        />

        <div className="es-composer-actions">
          {loading ? (
            <button
              type="button"
              className="es-send-button"
              onClick={stop}
              aria-label="Stop waiting for response"
            >
              ■
            </button>
          ) : (
            <button
              type="submit"
              className="es-send-button"
              disabled={!prompt.trim()}
              aria-label="Submit research question"
            >
              ↑
            </button>
          )}
        </div>
      </form>

      {/* Suggested questions */}

      {!hasMessages && !unavailable && (
        <div className="es-suggestions">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion.label}
              className="es-suggestion"
              onClick={() => selectSuggestion(suggestion)}
            >
              {suggestion.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
