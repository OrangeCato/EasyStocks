
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "explore", label: "Explore Market" },
  { id: "sandbox", label: "Sandbox" },
  { id: "research", label: "Research" },
];

export default function Navigation({
  activeTab,
  onChange,
}) {
  return (
    <nav
      className="es-navigation"
      aria-label="Main navigation"
    >
      {TABS.map((tab) => (
        <button
          key={tab.id}
          className={`es-nav-pill ${
            activeTab === tab.id ? "is-active" : ""
          }`}
          aria-pressed={activeTab === tab.id}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}

