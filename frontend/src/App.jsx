import { useState, useEffect, useMemo } from "react";
import "./styles/globalStyles.js";
import { Link, Navigate, useLocation } from "react-router-dom";
import { FEEDS, TAMIL_FEED } from "./constants/news.js";
import { CATEGORY_LABELS, categoryPath, feedPath, pageMetadata, resolvePage } from "./utils/routes.js";
import useNewsResource from "./utils/useNewsResource.js";
import SEO from "./components/SEO.jsx";
import { TRANSLATIONS } from "./constants/translations.js";
import { applyTheme } from "./utils/theme.js";
import {
  Header,
  FeedTabs,
  HeroBanner,
  BriefingView,
  FilterBar,
  FeedMeta,
  NewsCard,
  ListItem,
  SkeletonGrid,
  SkeletonList,
  EmptyState,
} from "./components/index.jsx";
function TabPill({ label, icon, on, to, feed }) {
  return (
    <Link to={to} aria-current={on ? "page" : undefined} style={{
      fontSize:12, fontWeight: on ? 600 : 400,
      color: on ? feed.ink : "var(--text3)",
      background: on ? feed.fill : "transparent",
      border: on ? `1px solid ${feed.accent}40` : "1px solid transparent",
      borderRadius:100, padding:"6px 16px",
      display:"flex", alignItems:"center", gap:5,
      transition:"all 0.18s", cursor:"pointer", whiteSpace:"nowrap",
    }}>
      {icon} {label}
    </Link>
  );
}

function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("briefed-theme") === "dark");
  const t = TRANSLATIONS.en;

  const location = useLocation();
  const page = resolvePage(location.pathname, location.search);
  const activeFeed = FEEDS.find((feed) => feed.key === page.feedKey) || FEEDS[0];
  const activeTab = page.briefing ? "briefing" : "feed";
  const activeLabel = String(page.category || "All");
  const tamilSubActive = Boolean(page.tamil);
  const { data, status } = useNewsResource(page.valid ? page.endpoint : null);
  const news = useMemo(() => data || [], [data]);
  const [briefingState, setBriefingState] = useState(null);
  const [activeSource, setActiveSource] = useState("All");
  const [search, setSearch]             = useState("");
  const [viewMode, setViewMode]         = useState("grid");
  const [advOpen, setAdvOpen]           = useState(false);

  const currentFeed   = activeFeed;
  const displayNews   = news;
  const displayStatus = status;
  const useCardLayout = !tamilSubActive;
  const storiesPath = tamilSubActive ? "/tamil" : feedPath(activeFeed.key);
  const briefingPath = `${feedPath(activeFeed.key)}/briefing`;

  useEffect(() => {
    setActiveSource("All");
    setSearch("");
  }, [page.endpoint]);

  useEffect(() => {
    applyTheme(dark);
    localStorage.setItem("briefed-theme", dark ? "dark" : "light");
  }, [dark]);

  const availableLabels = useMemo(() => {
    const c = {};
    displayNews.forEach(i => { const l = i.label || "News"; c[l] = (c[l] || 0) + 1; });
    return Object.entries(c).filter(([label]) => CATEGORY_LABELS.includes(label))
      .sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }));
  }, [displayNews]);

  const availableSources = useMemo(() => {
    const c = {};
    displayNews.forEach(i => { const s = i.source || "Unknown"; c[s] = (c[s] || 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([source, count]) => ({ source, count }));
  }, [displayNews]);

  const filteredNews = useMemo(() => {
    let r = displayNews;
    if (activeLabel !== "All") r = r.filter(i => (i.label || "News") === activeLabel);
    if (activeSource !== "All") r = r.filter(i => (i.source || "") === activeSource);
    if (search.trim()) { const q = search.trim().toLowerCase(); r = r.filter(i => (i.title || "").toLowerCase().includes(q)); }
    return r;
  }, [displayNews, activeLabel, activeSource, search]);

  const lastUpdated = useMemo(() => {
    const timestamps = displayNews
      .map((item) => new Date(item.pubDate).getTime())
      .filter((time) => !Number.isNaN(time));
    if (timestamps.length === 0) return "";
    return new Date(Math.max(...timestamps)).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [displayNews]);

  const showFilters = status === "success";
  const showHero    = status === "success" || status === "loading";

  const categoryEmpty = activeLabel !== "All" && status === "success"
    && !news.some((item) => (item.label || "News") === activeLabel);
  const briefingUnavailable = page.briefing && briefingState?.key === activeFeed.digestKey
    && (briefingState.status === "error" || briefingState.empty);
  const noindex = !page.valid || Boolean(location.search)
    || (!page.briefing && (search.trim() !== "" || activeSource !== "All"))
    || (page.briefing ? briefingUnavailable : status === "error" || (status === "success" && news.length === 0) || categoryEmpty);

  if (page.valid && location.pathname !== page.path) {
    return <Navigate to={page.path + location.search + location.hash} replace />;
  }

  return (
    <div style={{
      fontFamily:"'Inter',-apple-system,sans-serif",
      background:"var(--bg)", color:"var(--text1)",
      minHeight:"100vh", transition:"background 0.2s, color 0.2s",
    }}>
      <SEO {...pageMetadata(page)} noindex={noindex} />
      <div style={{ maxWidth:1040, margin:"0 auto", padding:"0 20px 64px" }}>

        <Header dark={dark} setDark={setDark} t={t} />

        <FeedTabs
          activeFeed={page.valid ? activeFeed : null}
          newsCount={news.length} status={tamilSubActive ? "idle" : status}
          t={t} dark={dark}
        />

        {!page.valid ? (
          <EmptyState icon="404" title="Page not found" sub="This news page or category does not exist.">
            <Link to="/" style={{ color:"var(--text1)" }}>Return to Briefed</Link>
          </EmptyState>
        ) : <>
        {showHero && (
          <HeroBanner
            activeFeed={activeFeed}
            briefingPath={briefingPath}
            t={t}
          />
        )}

        {(status === "success" || activeTab === "briefing") && (
          <div style={{
            display:"flex", gap:6, marginBottom:20,
            padding:"4px", background:"var(--surface)",
            border:"1px solid var(--border)", borderRadius:100,
            width:"fit-content", flexWrap:"wrap",
          }}>
            <TabPill label={t.allStories} icon="📋" on={activeTab === "feed"} to={storiesPath} feed={currentFeed} />
            <TabPill label={t.briefing} icon="✦" on={activeTab === "briefing"} to={briefingPath} feed={currentFeed} />
          </div>
        )}

        {/* ---- BRIEFING VIEW ---- */}
        {activeTab === "briefing" && activeFeed && (
          <BriefingView
            key={activeFeed.digestKey}
            feedKey={activeFeed.key}
            digestKey={activeFeed.digestKey}
            t={t}
            onStateChange={setBriefingState}
          />
        )}

        {/* ---- FEED VIEW ---- */}
        {activeTab === "feed" && (
          <>
            {showFilters && (
              <FilterBar
                labels={availableLabels} activeLabel={activeLabel}
                categoryHref={label => categoryPath(activeFeed.key, label, tamilSubActive)}
                sources={availableSources} activeSource={activeSource} setActiveSource={v => setActiveSource(v)}
                search={search} setSearch={setSearch}
                currentFeed={currentFeed} t={t} dark={dark}
                newsLength={displayNews.length}
                showTamilChip={activeFeed?.key === "tamil-nadu"}
                tamilSubActive={tamilSubActive} tamilSubCount={tamilSubActive ? news.length : 0}
                advOpen={advOpen} setAdvOpen={setAdvOpen}
              />
            )}

            <FeedMeta
              label={
                displayStatus === "loading" ? t.loading
                : tamilSubActive ? "தமிழ் செய்திகள்"
                : activeFeed ? t.feeds[activeFeed.key]
                : t.selectFeed
              }
              count={filteredNews.length}
              t={t}
              viewMode={viewMode}
              setViewMode={setViewMode}
              lastUpdated={lastUpdated}
              showToggle={displayStatus === "success"}
            />

            {displayStatus === "loading" && (
              useCardLayout && viewMode === "grid" ? <SkeletonGrid /> : <SkeletonList />
            )}

            {displayStatus === "error" && <EmptyState icon="⚠️" title={t.failedLoad} sub={t.backendError} />}

            {displayStatus === "success" && filteredNews.length === 0 && (
              <EmptyState
                icon="🔍" title={t.noArticles}
                sub={search || activeLabel !== "All" || activeSource !== "All" ? t.tryDifferent : t.tryLater}
              />
            )}

            {displayStatus === "success" && filteredNews.length > 0 && useCardLayout && viewMode === "grid" && (
              <div className="card-grid">
                {filteredNews.map((item, i) => (
                  <NewsCard key={item.link || i} item={item} feed={currentFeed} t={t} dark={dark} delay={Math.min(i * 0.04, 0.4)} />
                ))}
              </div>
            )}

            {displayStatus === "success" && filteredNews.length > 0 && (!useCardLayout || viewMode === "list") && (
              <div>
                {filteredNews.map((item, i) => (
                  <ListItem key={item.link || i} item={item} feed={tamilSubActive ? TAMIL_FEED : currentFeed} t={t} dark={dark} delay={Math.min(i * 0.03, 0.3)} />
                ))}
              </div>
            )}
          </>
        )}

        </>}
      </div>
    </div>
  );
}
export default App;
