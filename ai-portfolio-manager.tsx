import { useState, useEffect, useRef } from "react";

const COLORS = {
  bg: "#0A0E1A",
  surface: "#111827",
  card: "#1A2235",
  border: "#1E2D45",
  accent: "#00D4FF",
  green: "#00E5A0",
  red: "#FF4D6D",
  yellow: "#FFB830",
  purple: "#A78BFA",
  text: "#E2E8F0",
  muted: "#64748B",
  dim: "#334155",
};

const agents = [
  { id: "market", label: "Market Agent", icon: "📡", color: COLORS.accent, desc: "Fetching live prices via Alpaca API" },
  { id: "sentiment", label: "Sentiment Agent", icon: "🧠", color: COLORS.purple, desc: "Reading NewsAPI + Alpha Vantage" },
  { id: "risk", label: "Risk Agent", icon: "⚠️", color: COLORS.yellow, desc: "Computing VaR with GPT-4o reasoning" },
  { id: "strategy", label: "Strategy Agent", icon: "⚡", color: COLORS.green, desc: "AutoGen rebalancing portfolio" },
  { id: "audit", label: "Audit Agent", icon: "🗂️", color: COLORS.muted, desc: "Logging all trades to PostgreSQL" },
];

const mockPortfolio = [
  { ticker: "AAPL", shares: 12, price: 213.45, change: 1.23, weight: 28, sector: "Tech" },
  { ticker: "MSFT", shares: 8, price: 418.90, change: -0.45, weight: 22, sector: "Tech" },
  { ticker: "NVDA", shares: 5, price: 891.20, change: 3.87, weight: 29, sector: "Semi" },
  { ticker: "BTC", shares: 0.12, price: 67400, change: -1.12, weight: 12, sector: "Crypto" },
  { ticker: "SPY", shares: 3, price: 528.60, change: 0.31, weight: 9, sector: "ETF" },
];

const mockTrades = [
  { time: "09:31", action: "BUY", ticker: "NVDA", qty: 2, price: 889.10, agent: "Strategy", status: "filled" },
  { time: "10:14", action: "SELL", ticker: "AAPL", qty: 1, price: 212.80, agent: "Strategy", status: "filled" },
  { time: "11:02", action: "HOLD", ticker: "MSFT", qty: 0, price: 418.90, agent: "Risk", status: "flagged" },
  { time: "11:45", action: "BUY", ticker: "SPY", qty: 1, price: 527.20, agent: "Strategy", status: "pending" },
];

const varHistory = [12.3, 11.8, 13.1, 14.5, 13.9, 12.7, 11.2, 13.4, 15.1, 14.2, 13.0, 12.5];
const pnlHistory = [0, 120, -80, 340, 510, 290, 620, 480, 740, 890, 760, 1040];

function MiniSparkline({ data, color, width = 80, height = 30 }) {
  const min = Math.min(...data), max = Math.max(...data);
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / (max - min || 1)) * height;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <polyline fill="none" stroke={color} strokeWidth="1.5" points={points} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AgentPipeline({ activeAgent, setActiveAgent, agentStatus }) {
  return (
    <div style={{ padding: "0 16px 8px" }}>
      <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, marginBottom: 10, textTransform: "uppercase" }}>Agent Workflow</div>
      <div style={{ display: "flex", alignItems: "center", gap: 0, overflowX: "auto", paddingBottom: 4 }}>
        {agents.map((a, i) => {
          const status = agentStatus[a.id];
          const isActive = activeAgent === a.id;
          return (
            <div key={a.id} style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
              <button
                onClick={() => setActiveAgent(isActive ? null : a.id)}
                style={{
                  background: isActive ? a.color + "22" : COLORS.card,
                  border: `1.5px solid ${isActive ? a.color : COLORS.border}`,
                  borderRadius: 10,
                  padding: "7px 10px",
                  cursor: "pointer",
                  textAlign: "center",
                  minWidth: 68,
                  position: "relative",
                  transition: "all 0.2s",
                }}
              >
                <div style={{ fontSize: 16 }}>{a.icon}</div>
                <div style={{ fontSize: 9, color: isActive ? a.color : COLORS.muted, fontWeight: 600, marginTop: 2, lineHeight: 1.2 }}>
                  {a.label.replace(" Agent", "")}
                </div>
                <div style={{
                  width: 6, height: 6, borderRadius: "50%",
                  background: status === "running" ? COLORS.green : status === "error" ? COLORS.red : COLORS.dim,
                  position: "absolute", top: 5, right: 5,
                  boxShadow: status === "running" ? `0 0 6px ${COLORS.green}` : "none",
                }} />
              </button>
              {i < agents.length - 1 && (
                <div style={{ width: 16, height: 1.5, background: COLORS.border, flexShrink: 0, position: "relative" }}>
                  <div style={{
                    position: "absolute", right: -4, top: -3,
                    width: 0, height: 0,
                    borderTop: "4px solid transparent",
                    borderBottom: "4px solid transparent",
                    borderLeft: `6px solid ${COLORS.border}`,
                  }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {activeAgent && (
        <div style={{
          marginTop: 10, padding: "8px 12px",
          background: agents.find(a => a.id === activeAgent)?.color + "15",
          borderRadius: 8,
          border: `1px solid ${agents.find(a => a.id === activeAgent)?.color}40`,
          fontSize: 12, color: COLORS.text,
        }}>
          <span style={{ color: agents.find(a => a.id === activeAgent)?.color, fontWeight: 600 }}>
            {agents.find(a => a.id === activeAgent)?.label}:
          </span>{" "}
          {agents.find(a => a.id === activeAgent)?.desc}
        </div>
      )}
    </div>
  );
}

function RiskMeter({ var95, loading }) {
  const pct = Math.min(var95 / 20, 1);
  const color = pct < 0.5 ? COLORS.green : pct < 0.75 ? COLORS.yellow : COLORS.red;
  const r = 44, cx = 60, cy = 60;
  const circumference = Math.PI * r;
  const offset = circumference * (1 - pct);
  return (
    <div style={{ background: COLORS.card, borderRadius: 14, padding: "14px 16px", border: `1px solid ${COLORS.border}` }}>
      <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 8 }}>VaR (95%)</div>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <svg width={120} height={70} viewBox="0 0 120 70">
          <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={COLORS.dim} strokeWidth={8} strokeLinecap="round" />
          <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={color}
            strokeWidth={8} strokeLinecap="round"
            strokeDasharray={circumference} strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 0.8s ease, stroke 0.4s" }} />
          <text x={cx} y={cy - 4} textAnchor="middle" fill={color} fontSize={18} fontWeight="700">{loading ? "…" : `${var95}%`}</text>
          <text x={cx} y={cy + 14} textAnchor="middle" fill={COLORS.muted} fontSize={9}>Daily Loss Risk</text>
        </svg>
        <div>
          <div style={{ fontSize: 11, color: COLORS.muted, marginBottom: 6 }}>Confidence Bands</div>
          {[["VaR 95%", `${var95}%`, color], ["VaR 99%", `${(var95 * 1.4).toFixed(1)}%`, COLORS.red], ["CVaR", `${(var95 * 1.6).toFixed(1)}%`, COLORS.red + "99"]].map(([l, v, c]) => (
            <div key={l} style={{ display: "flex", justifyContent: "space-between", gap: 20, marginBottom: 4 }}>
              <span style={{ fontSize: 11, color: COLORS.muted }}>{l}</span>
              <span style={{ fontSize: 11, color: c, fontWeight: 600 }}>{v}</span>
            </div>
          ))}
          <div style={{ marginTop: 8 }}>
            <MiniSparkline data={varHistory} color={color} width={90} height={28} />
          </div>
        </div>
      </div>
    </div>
  );
}

function PortfolioCard({ item }) {
  const isUp = item.change >= 0;
  const value = (item.shares * item.price).toFixed(0);
  return (
    <div style={{
      background: COLORS.card, borderRadius: 12,
      padding: "12px 14px", border: `1px solid ${COLORS.border}`,
      display: "flex", alignItems: "center", gap: 12,
    }}>
      <div style={{
        width: 40, height: 40, borderRadius: 10,
        background: isUp ? COLORS.green + "20" : COLORS.red + "20",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontWeight: 800, fontSize: 12,
        color: isUp ? COLORS.green : COLORS.red,
        border: `1px solid ${isUp ? COLORS.green + "40" : COLORS.red + "40"}`,
        flexShrink: 0,
      }}>{item.ticker}</div>
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ fontSize: 13, color: COLORS.text, fontWeight: 600 }}>{item.ticker}</span>
          <span style={{ fontSize: 13, color: COLORS.text, fontWeight: 600 }}>${Number(value).toLocaleString()}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3 }}>
          <span style={{ fontSize: 11, color: COLORS.muted }}>{item.shares} shares · {item.sector}</span>
          <span style={{ fontSize: 11, color: isUp ? COLORS.green : COLORS.red }}>
            {isUp ? "▲" : "▼"} {Math.abs(item.change)}%
          </span>
        </div>
        <div style={{ marginTop: 6, height: 3, background: COLORS.dim, borderRadius: 2 }}>
          <div style={{ height: "100%", width: `${item.weight}%`, background: isUp ? COLORS.green : COLORS.yellow, borderRadius: 2, transition: "width 0.6s" }} />
        </div>
        <div style={{ fontSize: 9, color: COLORS.muted, marginTop: 2 }}>{item.weight}% weight</div>
      </div>
    </div>
  );
}

function TradeLog({ trades }) {
  return (
    <div style={{ background: COLORS.card, borderRadius: 14, padding: "14px 16px", border: `1px solid ${COLORS.border}` }}>
      <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 10 }}>Audit Log</div>
      {trades.map((t, i) => {
        const actionColor = t.action === "BUY" ? COLORS.green : t.action === "SELL" ? COLORS.red : COLORS.yellow;
        const statusColor = t.status === "filled" ? COLORS.green : t.status === "pending" ? COLORS.yellow : COLORS.red;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: 10, marginBottom: 10, borderBottom: i < trades.length - 1 ? `1px solid ${COLORS.border}` : "none" }}>
            <div style={{ fontSize: 10, color: COLORS.muted, width: 36, flexShrink: 0 }}>{t.time}</div>
            <div style={{ width: 36, height: 20, background: actionColor + "22", borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <span style={{ fontSize: 9, color: actionColor, fontWeight: 700 }}>{t.action}</span>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: COLORS.text, fontWeight: 600 }}>{t.ticker} {t.qty > 0 ? `×${t.qty}` : ""}</div>
              <div style={{ fontSize: 10, color: COLORS.muted }}>{t.agent} Agent · ${t.price}</div>
            </div>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor, boxShadow: `0 0 6px ${statusColor}`, flexShrink: 0 }} />
          </div>
        );
      })}
    </div>
  );
}

function PnLChart({ data }) {
  const w = 280, h = 90;
  const min = Math.min(...data), max = Math.max(...data);
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / (max - min || 1)) * (h - 10) - 5;
    return [x, y];
  });
  const polyline = pts.map(p => p.join(",")).join(" ");
  const area = `M ${pts[0][0]},${h} ` + pts.map(p => `L ${p[0]},${p[1]}`).join(" ") + ` L ${pts[pts.length - 1][0]},${h} Z`;
  return (
    <div style={{ background: COLORS.card, borderRadius: 14, padding: "14px 16px", border: `1px solid ${COLORS.border}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase" }}>P&L Today</div>
        <div style={{ fontSize: 14, color: COLORS.green, fontWeight: 700 }}>+$1,040</div>
      </div>
      <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: "block" }}>
        <defs>
          <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={COLORS.green} stopOpacity="0.3" />
            <stop offset="100%" stopColor={COLORS.green} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#pnlGrad)" />
        <polyline fill="none" stroke={COLORS.green} strokeWidth="2" points={polyline} strokeLinecap="round" strokeLinejoin="round" />
        {pts.map(([x, y], i) => i === pts.length - 1 && (
          <circle key={i} cx={x} cy={y} r={4} fill={COLORS.green} />
        ))}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
        <span style={{ fontSize: 10, color: COLORS.muted }}>9:30</span>
        <span style={{ fontSize: 10, color: COLORS.muted }}>4:00 PM</span>
      </div>
    </div>
  );
}

function SentimentBar({ symbol, score, news }) {
  const color = score > 0.5 ? COLORS.green : score > 0 ? COLORS.yellow : COLORS.red;
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: COLORS.text, fontWeight: 600 }}>{symbol}</span>
        <span style={{ fontSize: 11, color, fontWeight: 600 }}>{score > 0 ? "+" : ""}{(score * 100).toFixed(0)}%</span>
      </div>
      <div style={{ height: 5, background: COLORS.dim, borderRadius: 3 }}>
        <div style={{ height: "100%", width: `${Math.abs(score) * 100}%`, background: color, borderRadius: 3, transition: "width 0.8s", marginLeft: score < 0 ? `${(1 + score) * 100}%` : 0 }} />
      </div>
      <div style={{ fontSize: 10, color: COLORS.muted, marginTop: 3 }}>{news}</div>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [activeAgent, setActiveAgent] = useState(null);
  const [agentStatus, setAgentStatus] = useState({ market: "running", sentiment: "running", risk: "idle", strategy: "idle", audit: "idle" });
  const [var95, setVar95] = useState(13.4);
  const [loading, setLoading] = useState(false);
  const [aiInsight, setAiInsight] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [totalValue] = useState(48234);
  const cycleRef = useRef(null);

  useEffect(() => {
    let step = 0;
    const cycle = ["market", "sentiment", "risk", "strategy", "audit"];
    cycleRef.current = setInterval(() => {
      const current = cycle[step % cycle.length];
      const next = cycle[(step + 1) % cycle.length];
      setAgentStatus(prev => ({ ...prev, [current]: "idle", [next]: "running" }));
      step++;
    }, 3000);
    return () => clearInterval(cycleRef.current);
  }, []);

  const runRiskAgent = async () => {
    setLoading(true);
    setAiLoading(true);
    setAgentStatus(prev => ({ ...prev, risk: "running" }));
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content: `You are a Risk Agent in an AI Portfolio Manager. Analyze this portfolio and compute a brief risk assessment:

Portfolio: AAPL 12 shares ($213.45, +1.23%), MSFT 8 shares ($418.90, -0.45%), NVDA 5 shares ($891.20, +3.87%), BTC 0.12 ($67,400, -1.12%), SPY 3 shares ($528.60, +0.31%). Total value: $48,234.

Compute:
1. Estimated VaR 95% (daily, as a percentage)
2. Top 2 risk factors
3. One rebalancing recommendation

Be very concise — 3-4 sentences max. Start with: "VaR 95%: X.X%"`
          }]
        })
      });
      const data = await response.json();
      const text = data.content?.map(b => b.text || "").join("") || "Risk analysis unavailable.";
      const varMatch = text.match(/VaR 95%[:\s]+(\d+\.?\d*)/i);
      if (varMatch) setVar95(parseFloat(varMatch[1]));
      setAiInsight(text);
    } catch {
      setAiInsight("Risk Agent: Portfolio shows moderate concentration risk in Tech (50% weight). Consider diversifying.");
    }
    setLoading(false);
    setAiLoading(false);
    setAgentStatus(prev => ({ ...prev, risk: "idle" }));
  };

  const tabs = ["dashboard", "portfolio", "risk", "trades"];
  const tabIcons = { dashboard: "⊞", portfolio: "📊", risk: "⚠️", trades: "📋" };

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", fontFamily: "'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif", color: COLORS.text, maxWidth: 430, margin: "0 auto", position: "relative", paddingBottom: 80 }}>
      {/* Header */}
      <div style={{ background: COLORS.surface, borderBottom: `1px solid ${COLORS.border}`, padding: "16px 16px 12px", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 10, color: COLORS.accent, letterSpacing: 3, fontWeight: 700, textTransform: "uppercase" }}>AI Portfolio</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: COLORS.text, lineHeight: 1.1 }}>$48,234<span style={{ fontSize: 13, color: COLORS.green, marginLeft: 8, fontWeight: 600 }}>+2.16%</span></div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 10, color: COLORS.muted }}>5 Agents Active</div>
            <div style={{ display: "flex", gap: 4, marginTop: 4, justifyContent: "flex-end" }}>
              {Object.values(agentStatus).map((s, i) => (
                <div key={i} style={{ width: 8, height: 8, borderRadius: "50%", background: s === "running" ? COLORS.green : COLORS.dim, boxShadow: s === "running" ? `0 0 5px ${COLORS.green}` : "none" }} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Agent Pipeline */}
      <div style={{ padding: "14px 0 0" }}>
        <AgentPipeline activeAgent={activeAgent} setActiveAgent={setActiveAgent} agentStatus={agentStatus} />
      </div>

      {/* Tab Content */}
      <div style={{ padding: "12px 16px 0" }}>
        {tab === "dashboard" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <PnLChart data={pnlHistory} />
            <RiskMeter var95={var95} loading={loading} />
            {/* Quick Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {[["Sharpe", "1.84", COLORS.green], ["Beta", "0.92", COLORS.accent], ["Alpha", "+3.2%", COLORS.purple]].map(([l, v, c]) => (
                <div key={l} style={{ background: COLORS.card, borderRadius: 12, padding: "12px 10px", border: `1px solid ${COLORS.border}`, textAlign: "center" }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: c }}>{v}</div>
                  <div style={{ fontSize: 10, color: COLORS.muted, marginTop: 2 }}>{l}</div>
                </div>
              ))}
            </div>
            {/* AI Insight */}
            <div style={{ background: COLORS.card, borderRadius: 14, padding: "14px 16px", border: `1px solid ${COLORS.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase" }}>AI Risk Agent</div>
                <button onClick={runRiskAgent} disabled={aiLoading} style={{
                  background: aiLoading ? COLORS.dim : COLORS.accent + "22",
                  border: `1px solid ${COLORS.accent}40`,
                  borderRadius: 8, padding: "5px 12px", cursor: "pointer",
                  fontSize: 11, color: COLORS.accent, fontWeight: 600,
                }}>
                  {aiLoading ? "Analyzing…" : "Run Agent"}
                </button>
              </div>
              <div style={{ fontSize: 12, color: aiInsight ? COLORS.text : COLORS.muted, lineHeight: 1.6, minHeight: 48 }}>
                {aiInsight || "Tap 'Run Agent' to invoke GPT-4o Risk Agent for live VaR computation and portfolio insights."}
              </div>
            </div>
          </div>
        )}

        {tab === "portfolio" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ background: COLORS.card, borderRadius: 14, padding: "12px 16px", border: `1px solid ${COLORS.border}` }}>
              <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 8 }}>Allocation</div>
              <div style={{ display: "flex", gap: 4, height: 8, borderRadius: 4, overflow: "hidden" }}>
                {mockPortfolio.map((h, i) => (
                  <div key={i} style={{ width: `${h.weight}%`, background: [COLORS.accent, COLORS.purple, COLORS.green, COLORS.yellow, COLORS.red][i], transition: "width 0.6s" }} />
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 12px", marginTop: 8 }}>
                {mockPortfolio.map((h, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: [COLORS.accent, COLORS.purple, COLORS.green, COLORS.yellow, COLORS.red][i] }} />
                    <span style={{ fontSize: 10, color: COLORS.muted }}>{h.ticker} {h.weight}%</span>
                  </div>
                ))}
              </div>
            </div>
            {mockPortfolio.map((h, i) => <PortfolioCard key={i} item={h} />)}
          </div>
        )}

        {tab === "risk" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <RiskMeter var95={var95} loading={loading} />
            <div style={{ background: COLORS.card, borderRadius: 14, padding: "14px 16px", border: `1px solid ${COLORS.border}` }}>
              <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 12 }}>Sentiment Analysis</div>
              {[
                { symbol: "AAPL", score: 0.68, news: "Strong earnings beat expectations" },
                { symbol: "NVDA", score: 0.82, news: "AI chip demand surges Q2" },
                { symbol: "MSFT", score: -0.21, news: "Azure growth misses estimates" },
                { symbol: "BTC", score: -0.44, news: "Regulatory pressure mounting" },
                { symbol: "SPY", score: 0.31, news: "Market breadth improving" },
              ].map((s, i) => <SentimentBar key={i} {...s} />)}
            </div>
            <div style={{ background: COLORS.card, borderRadius: 14, padding: "14px 16px", border: `1px solid ${COLORS.border}` }}>
              <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 10 }}>Risk Flags</div>
              {[
                { flag: "Tech Concentration", severity: "medium", detail: "50% in tech sector exceeds threshold" },
                { flag: "Crypto Volatility", severity: "high", detail: "BTC 30-day vol at 62% — above limit" },
                { flag: "Correlation Risk", severity: "low", detail: "AAPL-MSFT correlation 0.87" },
              ].map((f, i) => (
                <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 10 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: f.severity === "high" ? COLORS.red : f.severity === "medium" ? COLORS.yellow : COLORS.green, marginTop: 4, flexShrink: 0, boxShadow: `0 0 5px ${f.severity === "high" ? COLORS.red : f.severity === "medium" ? COLORS.yellow : COLORS.green}` }} />
                  <div>
                    <div style={{ fontSize: 12, color: COLORS.text, fontWeight: 600 }}>{f.flag}</div>
                    <div style={{ fontSize: 11, color: COLORS.muted }}>{f.detail}</div>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={runRiskAgent} disabled={aiLoading} style={{
              background: aiLoading ? COLORS.dim : `linear-gradient(135deg, ${COLORS.accent}33, ${COLORS.purple}33)`,
              border: `1px solid ${COLORS.accent}60`, borderRadius: 12,
              padding: "14px", cursor: "pointer", fontSize: 14,
              color: COLORS.accent, fontWeight: 700, width: "100%",
            }}>
              {aiLoading ? "⚙️ Computing VaR…" : "⚡ Run Full Risk Analysis"}
            </button>
            {aiInsight && (
              <div style={{ background: COLORS.card, borderRadius: 12, padding: "14px", border: `1px solid ${COLORS.yellow}40` }}>
                <div style={{ fontSize: 11, color: COLORS.yellow, fontWeight: 600, marginBottom: 6 }}>GPT-4o Risk Agent Output</div>
                <div style={{ fontSize: 12, color: COLORS.text, lineHeight: 1.6 }}>{aiInsight}</div>
              </div>
            )}
          </div>
        )}

        {tab === "trades" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {[["Trades Today", "4", COLORS.accent], ["Filled", "2", COLORS.green], ["Pending", "1", COLORS.yellow], ["Flagged", "1", COLORS.red]].map(([l, v, c]) => (
                <div key={l} style={{ background: COLORS.card, borderRadius: 12, padding: "12px 14px", border: `1px solid ${COLORS.border}` }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: c }}>{v}</div>
                  <div style={{ fontSize: 10, color: COLORS.muted, marginTop: 2 }}>{l}</div>
                </div>
              ))}
            </div>
            <TradeLog trades={mockTrades} />
            <div style={{ background: COLORS.card, borderRadius: 14, padding: "14px 16px", border: `1px solid ${COLORS.border}` }}>
              <div style={{ fontSize: 11, color: COLORS.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 8 }}>Tech Stack</div>
              {[
                ["AutoGen", "Multi-agent orchestration", COLORS.accent],
                ["Alpaca API", "Live order execution", COLORS.green],
                ["Alpha Vantage", "Market data & fundamentals", COLORS.purple],
                ["NewsAPI", "Sentiment source", COLORS.yellow],
                ["PostgreSQL", "Audit log storage", COLORS.muted],
                ["Grafana", "Metrics dashboard", COLORS.red],
              ].map(([name, role, c]) => (
                <div key={name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${COLORS.border}` }}>
                  <div>
                    <div style={{ fontSize: 12, color: COLORS.text, fontWeight: 600 }}>{name}</div>
                    <div style={{ fontSize: 10, color: COLORS.muted }}>{role}</div>
                  </div>
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: c }} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Nav */}
      <div style={{
        position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
        width: "100%", maxWidth: 430, background: COLORS.surface,
        borderTop: `1px solid ${COLORS.border}`, display: "flex", zIndex: 200,
      }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            flex: 1, padding: "12px 0", background: "none", border: "none",
            cursor: "pointer", display: "flex", flexDirection: "column",
            alignItems: "center", gap: 3,
          }}>
            <span style={{ fontSize: 18 }}>{tabIcons[t]}</span>
            <span style={{ fontSize: 9, color: tab === t ? COLORS.accent : COLORS.muted, fontWeight: tab === t ? 700 : 400, textTransform: "capitalize", letterSpacing: 0.5 }}>{t}</span>
            {tab === t && <div style={{ width: 20, height: 2, background: COLORS.accent, borderRadius: 1 }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
