"use client";

import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Filter, Link2, ChevronDown, Copy } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";

type IngestResponse = {
  namespace: string;
  product_name: string;
  time_range: string;
  ingested_docs: number;
  new_docs: number;
  embedded_chunks: number;
  labeled_items: number;
  index_path: string;
  last_updated: string;
};

type EvidenceItem = {
  doc_id: string;
  chunk_id: string;
  permalink: string;
  created_at: string;
  subreddit: string;
  snippet: string;
  sentiment_label: string;
  sentiment_score: number;
  aspect_tags: string[];
  user_type: string;
  product_usage_status: string;
  inference_confidence: number;
  credibility_score: number;
  review_quality: string;
  human_overrides: {
    sentiment: boolean;
    aspect: boolean;
    user_group: boolean;
    trust: boolean;
  };
};

type QueryResponse = {
  mode: string;
  scope: string;
  product_name: string;
  target_competitor: string | null;
  time_range: string;
  filters_applied: Record<string, unknown>;
  facet_counts: Record<string, Record<string, number>>;
  executive_summary: string;
  summary_meta?: { source: "llm" | "heuristic"; provider?: string; error?: string | null };
  aspect_summaries: {
    aspect: string;
    sentiment_label: string;
    sentiment_score: number | null;
    actionability: string;
    summary_bullets: string[];
    top_evidence: { quote: string; permalink: string; doc_id: string }[];
  }[];
  highlights: {
    what_users_like: string[];
    what_users_dislike: string[];
    open_questions: string[];
  };
  evidence_items: EvidenceItem[];
  competitor_kpis: {
    competitor_name: string;
    positioning_summary: string;
    kpis: { kpi: string; definition: string; value: unknown; confidence: number }[];
  }[];
};

const ASPECTS = [
  "pricing",
  "support",
  "features",
  "onboarding",
  "reliability",
  "reporting",
  "integrations",
  "performance",
  "security",
  "ux",
  "other",
  "any"
];

const USER_TYPES = [
  "any",
  "current_customer",
  "former_customer",
  "evaluating",
  "competitor_user",
  "industry_peer",
  "employee",
  "unknown"
];

const USAGE_STATUS = [
  "any",
  "using_now",
  "used_before",
  "trialing",
  "considering",
  "not_using",
  "unclear"
];

const SENTIMENTS = ["any", "positive", "neutral", "negative", "mixed"];

export default function HomePage() {
  const [currentScreen, setCurrentScreen] = useState<"home" | "explore">("home");

  const [productName, setProductName] = useState("");
  const [competitors, setCompetitors] = useState<string[]>([]);
  const [competitorInput, setCompetitorInput] = useState("");
  const [timeRange, setTimeRange] = useState("30d");
  const [subreddits, setSubreddits] = useState("all");
  const [maxItems] = useState(200);

  const [mode, setMode] = useState<
    "general_overview" | "product_reviews" | "competitor_comparison" | "market_discussion"
  >("general_overview");
  const [targetCompetitor, setTargetCompetitor] = useState<string | null>(null);
  const [sentiment, setSentiment] = useState("any");
  const [aspect, setAspect] = useState("any");
  const [userType, setUserType] = useState("any");
  const [usageStatus, setUsageStatus] = useState("any");
  const [minCredibility, setMinCredibility] = useState(0.0);

  const [ingestStatus, setIngestStatus] = useState<IngestResponse | null>(null);
  const [ingestLoading, setIngestLoading] = useState(false);
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [queryResult, setQueryResult] = useState<QueryResponse | null>(null);
  const [demoBase, setDemoBase] = useState<QueryResponse | null>(null);
  const [isDemo, setIsDemo] = useState(false);

  const [editingItem, setEditingItem] = useState<EvidenceItem | null>(null);
  const [editSentiment, setEditSentiment] = useState("neutral");
  const [editAspectTags, setEditAspectTags] = useState("");
  const [editUserType, setEditUserType] = useState("unknown");
  const [editUsageStatus, setEditUsageStatus] = useState("unclear");
  const [editCredibility, setEditCredibility] = useState(0.5);
  const [savingEdit, setSavingEdit] = useState(false);

  const competitorList = useMemo(() => competitors.filter(Boolean), [competitors]);

  function filterDemoData(base: QueryResponse) {
    // 1. Calculate Facet Counts from the FULL BASE (or at least partially filtered) 
    //    so the user sees "how many negatives exist" even if "positive" is selected.
    //    Ideally, we compute counts for a category based on all filters EXCEPT that category.
    //    For simplicity and speed in this demo fix, we calculate global counts from the 'base'
    //    so the sidebar numbers are stable and represent the "Total Available".
    
    const globalFacetCounts = {
      sentiment: { positive: 0, neutral: 0, negative: 0, mixed: 0, unknown: 0 },
      aspect: {
        pricing: 0, support: 0, features: 0, onboarding: 0, reliability: 0,
        reporting: 0, integrations: 0, performance: 0, security: 0, ux: 0, other: 0
      },
      user_type: {
        current_customer: 0, former_customer: 0, evaluating: 0, competitor_user: 0,
        industry_peer: 0, employee: 0, unknown: 0
      },
      credibility_bucket: { high: 0, medium: 0, low: 0 },
    };

    // Helper to count facets
    const countItem = (item: EvidenceItem, counts: typeof globalFacetCounts) => {
      counts.sentiment[item.sentiment_label as keyof typeof counts.sentiment] = (counts.sentiment[item.sentiment_label as keyof typeof counts.sentiment] || 0) + 1;
      item.aspect_tags.forEach((tag) => {
        if (tag in counts.aspect) {
          counts.aspect[tag as keyof typeof counts.aspect] += 1;
        } else {
          counts.aspect.other += 1;
        }
      });
      counts.user_type[item.user_type as keyof typeof counts.user_type] = (counts.user_type[item.user_type as keyof typeof counts.user_type] || 0) + 1;
      
      if (item.credibility_score >= 0.7) counts.credibility_bucket.high += 1;
      else if (item.credibility_score >= 0.4) counts.credibility_bucket.medium += 1;
      else counts.credibility_bucket.low += 1;
    };

    // Fill global counts (all available data in this result set)
    base.evidence_items.forEach(item => countItem(item, globalFacetCounts));

    // 2. Apply Filters for the Main List (user-selected filters)
    const filteredItems = base.evidence_items.filter((item) => {
      if (sentiment !== "any" && item.sentiment_label !== sentiment) return false;
      if (aspect !== "any" && !item.aspect_tags.includes(aspect)) return false;
      if (userType !== "any" && item.user_type !== userType) return false;
      if (usageStatus !== "any" && item.product_usage_status !== usageStatus) return false;
      if (item.credibility_score < minCredibility) return false;
      return true;
    });

    // 3. Demo mode-specific filtering by Mode (lightweight heuristic; backend does LLM filtering in real runs)
    const product = (productName || base.product_name || "").toLowerCase();
    const demoCompetitors =
      competitorList.length > 0
        ? competitorList
        : (base.competitor_kpis || []).map((k) => k.competitor_name).filter(Boolean);
    const target = (targetCompetitor || demoCompetitors[0] || "").toLowerCase();
    const marketTerms = [
      "market",
      "industry",
      "category",
      "space",
      "segment",
      "alternatives",
      "alternative",
      "vs",
      "versus",
      "compared to",
      "comparison",
      "switch",
      "migrate",
    ];

    const includesAny = (text: string, terms: string[]) => {
      const t = (text || "").toLowerCase();
      return terms.some((term) => term && t.includes(term.toLowerCase()));
    };

    const applyModeFilter = () => {
      if (mode === "general_overview") return filteredItems;

      if (mode === "competitor_comparison") {
        const terms = target ? [target] : demoCompetitors.map((c) => c.toLowerCase());
        const byComp = filteredItems.filter((i) => includesAny(i.snippet, terms));
        return byComp.length > 0 ? byComp : filteredItems;
      }

      if (mode === "market_discussion") {
        const byMarket = filteredItems.filter(
          (i) =>
            includesAny(i.snippet, marketTerms) ||
            includesAny(i.snippet, demoCompetitors.map((c) => c.toLowerCase()))
        );
        return byMarket.length > 0 ? byMarket : filteredItems;
      }

      // product_reviews
      const byProduct = product
        ? filteredItems.filter((i) => i.snippet.toLowerCase().includes(product))
        : filteredItems;
      return byProduct.length > 0 ? byProduct : filteredItems;
    };

    const modeItems = applyModeFilter();

    const sentimentCounts = {
      positive: 0,
      neutral: 0,
      negative: 0,
      mixed: 0
    };

    const aspectCounts: Record<string, number> = {};
    modeItems.forEach((item) => {
      if (item.sentiment_label in sentimentCounts) {
        sentimentCounts[item.sentiment_label as keyof typeof sentimentCounts] += 1;
      }
      item.aspect_tags.forEach((tag) => {
        aspectCounts[tag] = (aspectCounts[tag] || 0) + 1;
      });
    });

    const topAspects = Object.entries(aspectCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    const modeLabel =
      mode === "general_overview"
        ? "General"
        : mode === "product_reviews"
          ? "Product"
          : mode === "competitor_comparison"
            ? `Competitor${target ? ` (${targetCompetitor || demoCompetitors[0]})` : ""}`
            : "Market";

    const demoSummary =
      modeItems.length === 0
        ? "No demo evidence matches the selected filters/mode. Try loosening filters."
        : `Demo (${modeLabel}) summary (${modeItems.length} items): ${sentimentCounts.positive} positive, ${sentimentCounts.neutral} neutral, ${sentimentCounts.negative} negative, ${sentimentCounts.mixed} mixed. Top aspects: ${
            topAspects.length ? topAspects.join(", ") : "n/a"
          }.`;

    return {
      ...base,
      filters_applied: {
        sentiment,
        aspect,
        user_type: userType,
        product_usage_status: usageStatus,
        min_credibility_score: minCredibility,
      },
      facet_counts: globalFacetCounts, // Use GLOBAL counts for the sidebar
      evidence_items: modeItems,
      executive_summary: demoSummary
    };
  }

  const displayedResult = useMemo(() => {
    if (isDemo && demoBase) {
      return filterDemoData(demoBase);
    }
    return queryResult;
  }, [
    isDemo,
    demoBase,
    queryResult,
    mode,
    targetCompetitor,
    competitorList,
    productName,
    sentiment,
    aspect,
    userType,
    usageStatus,
    minCredibility
  ]);

  // Real mode switching should refresh summary/evidence automatically.
  useEffect(() => {
    if (currentScreen !== "explore") return;
    if (isDemo) return;
    if (!queryResult) return; // only auto-refresh after we already have something
    if (queryLoading) return;
    void handleQuery();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, targetCompetitor]);

  const stats = useMemo(() => {
    if (!displayedResult) {
      return { total: 0, negative: 0, credibility: 0 };
    }
    const total = displayedResult.evidence_items.length;
    const negative = displayedResult.evidence_items.filter(
      (item) => item.sentiment_label === "negative"
    ).length;
    const credibilityAvg =
      total === 0
        ? 0
        : displayedResult.evidence_items.reduce(
            (acc, item) => acc + (item.credibility_score || 0),
            0
          ) / total;
    return {
      total,
      negative,
      credibility: Math.round(credibilityAvg * 100),
    };
  }, [displayedResult]);

  const handleAddCompetitor = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && competitorInput.trim()) {
      setCompetitors([...competitors, competitorInput.trim()]);
      setCompetitorInput("");
    }
  };

  const handleRemoveCompetitor = (index: number) => {
    setCompetitors(competitors.filter((_, i) => i !== index));
  };

  async function handleIngest() {
    if (!productName.trim()) return;
    setIngestLoading(true);
    setIngestStatus(null);
    setQueryError(null);
    setQueryResult(null); // Clear previous result to avoid showing stale data on error
    setIsDemo(false);

    // Requirement: entering from Home defaults to General (then user can elaborate via modes)
    if (currentScreen === "home") {
      setMode("general_overview");
      setTargetCompetitor(null);
    }
    
    try {
      const response = await apiPost<IngestResponse>("/api/ingest", {
        namespace: "default",
        product_name: productName,
        competitor_names: competitorList,
        time_range: timeRange,
        subreddits: subreddits.split(",").map((s) => s.trim()).filter(Boolean),
        max_items: maxItems
      });
      setIngestStatus(response);
      await handleQuery();
      setCurrentScreen("explore");
    } catch (error) {
      setQueryError(error instanceof Error ? error.message : String(error));
    } finally {
      setIngestLoading(false);
    }
  }

  async function handleQuery() {
    const requestProduct = productName.trim() || queryResult?.product_name;
    if (!requestProduct) return;
    setQueryLoading(true);
    setQueryError(null);
    try {
      if (isDemo && demoBase) {
        setQueryResult(demoBase); // This will trigger re-filtering via displayedResult/useEffect
        return;
      }
      setIsDemo(false);
      const response = await apiPost<QueryResponse>("/api/query", {
        namespace: "default",
        product_name: requestProduct,
        competitor_names: competitorList,
        mode,
        scope:
          mode === "general_overview"
            ? "general"
            : mode === "product_reviews"
            ? "product"
            : mode === "competitor_comparison"
              ? "competitor"
              : "market",
        target_competitor: mode === "competitor_comparison" ? targetCompetitor : null,
        time_range: timeRange,
        filters: {
          sentiment,
          aspect,
          user_type: userType,
          product_usage_status: usageStatus,
          min_credibility_score: minCredibility,
        },
        top_k: 12,
        max_evidence_items: 50
      });
      setQueryResult(response);
    } catch (error) {
      setQueryError(error instanceof Error ? error.message : String(error));
    } finally {
      setQueryLoading(false);
    }
  }

  async function handleDemo() {
    setQueryLoading(true);
    setQueryError(null);
    try {
      const response = await apiGet<QueryResponse>("/api/demo");
      setDemoBase(response);
      setQueryResult(response);
      setProductName(response.product_name || "");
      setTimeRange(response.time_range || "30d");
      // Enable competitor mode in demo by pre-filling competitor list from demo payload.
      const demoComps = (response.competitor_kpis || []).map((k) => k.competitor_name).filter(Boolean);
      if (demoComps.length) {
        setCompetitors(demoComps);
      }
      setIsDemo(true);
      setCurrentScreen("explore");
    } catch (error) {
      setQueryError(error instanceof Error ? error.message : String(error));
    } finally {
      setQueryLoading(false);
    }
  }

  function openEdit(item: EvidenceItem) {
    setEditingItem(item);
    setEditSentiment(item.sentiment_label || "neutral");
    setEditAspectTags(item.aspect_tags.join(", "));
    setEditUserType(item.user_type || "unknown");
    setEditUsageStatus(item.product_usage_status || "unclear");
    setEditCredibility(item.credibility_score || 0.5);
  }

  async function handleSaveEdit() {
    if (!editingItem) return;
    setSavingEdit(true);
    const corrections: Record<string, unknown> = {
      sentiment_label: editSentiment,
      aspect_tags: editAspectTags.split(",").map((tag) => tag.trim()).filter(Boolean),
      user_type: editUserType,
      product_usage_status: editUsageStatus,
      credibility_score: editCredibility,
    };
    await apiPost("/api/feedback", {
      namespace: "default",
      product_name: productName,
      doc_id: editingItem.doc_id,
      chunk_id: editingItem.chunk_id,
      permalink: editingItem.permalink,
      corrections,
      note: "UI correction"
    });
    setSavingEdit(false);
    setEditingItem(null);
  }

  return (
    <div className="home-shell">
      <header className="home-header">
        <div className="home-header-inner">
          <div className="home-title">Reddit Insight Dashboard</div>
          <div className="home-subtitle">Evidence-first Reddit insights for product iteration</div>
        </div>
      </header>

      {currentScreen === "home" && (
        <main className="home-main">
          <div className="home-main-inner">
            <div className="home-card">
              <div className="home-card-title">Get Started</div>
              <div className="home-card-content">
                <div className="form-group">
                  <label htmlFor="product-name" className="form-label">
                    Product Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="product-name"
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="e.g., Mixpanel, Amplitude, PostHog"
                    className="input"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="competitors" className="form-label">
                    Competitor Names <span className="text-gray-500">(optional)</span>
                  </label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {competitors.map((comp, index) => (
                      <span
                        key={`${comp}-${index}`}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                      >
                        {comp}
                        <button
                          onClick={() => handleRemoveCompetitor(index)}
                          className="hover:text-gray-900"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <input
                    id="competitors"
                    type="text"
                    value={competitorInput}
                    onChange={(e) => setCompetitorInput(e.target.value)}
                    onKeyDown={handleAddCompetitor}
                    placeholder="Type a name and press Enter"
                    className="input"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="time-range" className="form-label">
                    Time Range
                  </label>
                  <div className="pill-group">
                    {["24h", "7d", "30d"].map((range) => (
                      <button
                        key={range}
                        onClick={() => setTimeRange(range)}
                        className={`pill ${timeRange === range ? "pill-active" : ""}`}
                      >
                        {range}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="subreddits" className="form-label">
                    Subreddits
                  </label>
                  <input
                    id="subreddits"
                    type="text"
                    value={subreddits}
                    onChange={(e) => setSubreddits(e.target.value)}
                    placeholder="all"
                    className="input"
                  />
                </div>

                <div className="actions">
                  <button
                    onClick={handleIngest}
                    disabled={!productName || ingestLoading}
                    className="btn-primary"
                  >
                    {ingestLoading ? "Building..." : "Build/Update Evidence"}
                  </button>
                  <button
                    onClick={handleDemo}
                    disabled={queryLoading}
                    className="btn-secondary"
                  >
                    {queryLoading ? "Loading..." : "Try Demo"}
                  </button>
                </div>

                {queryError && <div className="text-sm text-red-500 mt-2">{queryError}</div>}
                {ingestStatus && (
                  <div className="text-sm text-gray-600 mt-3">
                    Last updated: {ingestStatus.last_updated} · New docs: {ingestStatus.new_docs}
                  </div>
                )}
              </div>
            </div>

            <div className="feature-grid">
              <div className="feature-card">
                <div className="feature-icon">
                  <Filter className="w-5 h-5" />
                </div>
                <div className="feature-title">Advanced Filtering</div>
                <div className="feature-text">Filter by sentiment, aspect, and user group</div>
              </div>

              <div className="feature-card">
                <div className="feature-icon">
                  <ChevronDown className="w-5 h-5" />
                </div>
                <div className="feature-title">Credibility Control</div>
                <div className="feature-text">Keep only high-signal comments with Min Credibility</div>
              </div>

              <div className="feature-card">
                <div className="feature-icon">
                  <Link2 className="w-5 h-5" />
                </div>
                <div className="feature-title">Clickable Evidence</div>
                <div className="feature-text">Every insight has clickable evidence links</div>
              </div>
            </div>
          </div>
        </main>
      )}

      {currentScreen === "explore" && (
        <main className="home-main">
          <div className="home-main-inner">
            <div className="flex items-center justify-between mb-6">
              <div className="text-lg font-semibold flex items-center gap-2">
                {productName || "Insights"}
                {isDemo && (
                  <span className="text-xs px-2 py-1 rounded-full bg-blue-50 text-blue-700">
                    Demo mode
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button className="btn-secondary" onClick={() => setCurrentScreen("home")}>
                  Back
                </button>
                <button className="btn-secondary" onClick={handleIngest} disabled={ingestLoading}>
                  {ingestLoading ? "Refreshing..." : "Build/Update Evidence"}
                </button>
                <button className="btn-secondary" onClick={handleDemo} disabled={queryLoading}>
                  Try Demo
                </button>
              </div>
            </div>

            <div className="grid gap-6" style={{ gridTemplateColumns: "260px 1fr" }}>
              <aside className="home-card" style={{ margin: 0, maxWidth: "100%" }}>
                <div className="home-card-title">Filters</div>
                <div className="form-group">
                  <label className="form-label">Mode</label>
                  <div className="pill-group flex-wrap">
                    <button
                      className={`pill ${mode === "general_overview" ? "pill-active" : ""}`}
                      onClick={() => setMode("general_overview")}
                    >
                      General
                    </button>
                    <button
                      className={`pill ${mode === "product_reviews" ? "pill-active" : ""}`}
                      onClick={() => setMode("product_reviews")}
                    >
                      Product
                    </button>
                    <button
                      className={`pill ${mode === "competitor_comparison" ? "pill-active" : ""}`}
                      onClick={() => setMode("competitor_comparison")}
                      disabled={competitorList.length === 0}
                      title={competitorList.length === 0 ? "Add competitor names on the home screen first." : undefined}
                    >
                      Competitor
                    </button>
                    <button
                      className={`pill ${mode === "market_discussion" ? "pill-active" : ""}`}
                      onClick={() => setMode("market_discussion")}
                    >
                      Market
                    </button>
                  </div>
                  {mode === "competitor_comparison" && (
                    <div className="mt-2">
                      <label className="form-label">Target competitor</label>
                      <select
                        className="input"
                        value={targetCompetitor || ""}
                        onChange={(e) => setTargetCompetitor(e.target.value || null)}
                      >
                        <option value="">(auto)</option>
                        {competitorList.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <div className="text-xs text-gray-500 mt-1">
                        Competitor mode will focus evidence on the selected competitor name.
                      </div>
                    </div>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Competitor Names <span className="text-gray-500">(for competitor mode)</span>
                  </label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {competitors.map((comp, index) => (
                      <span
                        key={`${comp}-${index}`}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 rounded-full text-xs"
                      >
                        {comp}
                        <button
                          onClick={() => handleRemoveCompetitor(index)}
                          className="hover:text-gray-900"
                          title="Remove"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={competitorInput}
                    onChange={(e) => setCompetitorInput(e.target.value)}
                    onKeyDown={handleAddCompetitor}
                    placeholder="Type a name and press Enter"
                    className="input"
                  />
                  {competitorList.length === 0 && (
                    <div className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-2 mt-2">
                      Add at least 1 competitor to enable Competitor mode.
                    </div>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Sentiment</label>
                  <div className="pill-group flex-wrap">
                    {SENTIMENTS.map((option) => (
                      <button
                        key={option}
                        className={`pill ${sentiment === option ? "pill-active" : ""}`}
                        onClick={() => setSentiment(option)}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Aspect</label>
                  <select className="input" value={aspect} onChange={(e) => setAspect(e.target.value)}>
                    {ASPECTS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">User Type</label>
                  <select className="input" value={userType} onChange={(e) => setUserType(e.target.value)}>
                    {USER_TYPES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Usage Status</label>
                  <select className="input" value={usageStatus} onChange={(e) => setUsageStatus(e.target.value)}>
                    {USAGE_STATUS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Min Credibility</label>
                  <input
                    className="input"
                    type="number"
                    step="0.1"
                    min={0}
                    max={1}
                    value={minCredibility}
                    onChange={(e) => setMinCredibility(Number(e.target.value))}
                  />
                </div>
                <button className="btn-primary" onClick={handleQuery} disabled={queryLoading}>
                  {queryLoading ? "Generating..." : "Generate Summary"}
                </button>
              </aside>

              <div>
                <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
                  <div className="feature-card">
                    <div className="feature-title">Total evidence</div>
                    <div className="text-2xl font-semibold">{stats.total}</div>
                  </div>
                  <div className="feature-card">
                    <div className="feature-title">Negative count</div>
                    <div className="text-2xl font-semibold text-red-500">{stats.negative}</div>
                  </div>
                  <div className="feature-card">
                    <div className="feature-title">High credibility</div>
                    <div className="text-2xl font-semibold text-emerald-500">{stats.credibility}%</div>
                  </div>
                </div>

                <div className="home-card" style={{ maxWidth: "100%", marginTop: 24 }}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="home-card-title">Executive Summary</div>
                      {displayedResult?.summary_meta?.source && (
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full ${
                            displayedResult.summary_meta.source === "llm"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                          title={displayedResult.summary_meta.error || undefined}
                        >
                          {displayedResult.summary_meta.source === "llm"
                            ? "Gemini LLM"
                            : "Fallback (no LLM)"}
                        </span>
                      )}
                    </div>
                    <button
                      className="btn-secondary"
                      onClick={() =>
                        displayedResult &&
                        navigator.clipboard.writeText(displayedResult.executive_summary)
                      }
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm text-gray-700">
                    {displayedResult?.executive_summary ? (
                      <ReactMarkdown
                        components={{
                          strong: (props) => (
                            <span className="font-semibold text-gray-900" {...props} />
                          ),
                          ul: (props) => (
                            <ul className="list-disc pl-5 my-2 space-y-1" {...props} />
                          ),
                          li: (props) => <li className="text-gray-700" {...props} />,
                          p: (props) => <p className="mb-2 last:mb-0" {...props} />
                        }}
                      >
                        {displayedResult.executive_summary}
                      </ReactMarkdown>
                    ) : (
                      "Run a query to generate a summary."
                    )}
                  </div>
                  {displayedResult?.summary_meta?.error && (
                    <div className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-2">
                      {displayedResult.summary_meta.error}
                    </div>
                  )}
                  {displayedResult?.aspect_summaries && displayedResult.aspect_summaries.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <div className="text-xs font-semibold text-gray-500 uppercase mb-2">
                        Key Aspects & Actionability
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {displayedResult.aspect_summaries.map((aspect) => (
                          <div
                            key={aspect.aspect}
                            className={`p-3 rounded-lg border ${
                              aspect.actionability === "High"
                                ? "bg-red-50 border-red-100"
                                : "bg-gray-50 border-gray-100"
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-medium capitalize text-gray-900">
                                {aspect.aspect}
                              </span>
                              <span
                                className={`text-xs px-2 py-0.5 rounded-full ${
                                  aspect.actionability === "High"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-gray-200 text-gray-700"
                                }`}
                              >
                                {aspect.actionability} Priority
                              </span>
                            </div>
                            <ul className="text-xs text-gray-700 list-disc pl-4 space-y-1">
                              {aspect.summary_bullets.map((bullet, i) => (
                                <li key={i}>{bullet}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="home-card" style={{ maxWidth: "100%", marginTop: 24 }}>
                  <div className="home-card-title">Evidence Items</div>
                  <div className="space-y-4">
                    {(displayedResult?.evidence_items || []).map((item) => (
                      <div key={item.chunk_id} className="feature-card">
                        <div className="text-sm text-gray-500">
                          {item.subreddit} · {new Date(item.created_at).toLocaleDateString()}
                        </div>
                        <a
                          href={item.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-sm text-gray-900 mt-2"
                        >
                          {item.snippet}
                        </a>
                        <div className="flex items-center justify-between mt-3">
                          <div className="text-xs text-gray-500">{item.sentiment_label}</div>
                          <button className="btn-secondary" onClick={() => openEdit(item)}>
                            Edit labels
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {editingItem && (
        <div
          className="fixed inset-0 flex items-center justify-center"
          style={{ background: "rgba(15, 23, 42, 0.4)" }}
        >
          <div className="home-card" style={{ maxWidth: 520 }}>
            <div className="home-card-title">Edit Labels</div>
            <div className="form-group">
              <label className="form-label">Sentiment</label>
              <select className="input" value={editSentiment} onChange={(e) => setEditSentiment(e.target.value)}>
                {["positive", "neutral", "negative", "mixed", "unknown"].map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Aspect Tags</label>
              <input
                className="input"
                value={editAspectTags}
                onChange={(e) => setEditAspectTags(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">User Type</label>
              <select className="input" value={editUserType} onChange={(e) => setEditUserType(e.target.value)}>
                {USER_TYPES.filter((t) => t !== "any").map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Usage Status</label>
              <select className="input" value={editUsageStatus} onChange={(e) => setEditUsageStatus(e.target.value)}>
                {USAGE_STATUS.filter((t) => t !== "any").map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Credibility Score</label>
              <input
                className="input"
                type="number"
                step="0.1"
                min={0}
                max={1}
                value={editCredibility}
                onChange={(e) => setEditCredibility(Number(e.target.value))}
              />
            </div>
            <div className="actions">
              <button className="btn-primary" onClick={handleSaveEdit} disabled={savingEdit}>
                {savingEdit ? "Saving..." : "Save"}
              </button>
              <button className="btn-secondary" onClick={() => setEditingItem(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
