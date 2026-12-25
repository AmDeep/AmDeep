import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Copy, Search } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  profileRecords,
  type ProfileRecord,
  type ProfileRecordCategory,
} from "./data/profileTimeline";

const filters: { id: "all" | ProfileRecordCategory; label: string }[] = [
  { id: "all", label: "All records" },
  { id: "experience", label: "Roles" },
  { id: "publication", label: "Publications" },
  { id: "project", label: "Projects & recognition" },
  { id: "education", label: "Education" },
];

const categoryLabels: Record<ProfileRecordCategory, string> = {
  experience: "Experience",
  publication: "Publication",
  project: "Project & recognition",
  education: "Education",
};

function yearForRecord(record: ProfileRecord) {
  return record.date?.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? "Undated";
}

function matchesRecord(record: ProfileRecord, query: string) {
  const searchable = [
    record.title,
    record.organization,
    record.date,
    record.kind,
    record.summary,
    record.authors,
    ...record.links.map((link) => link.label),
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
  return searchable.includes(query);
}

export default function ResearchSection() {
  const [selectedFilter, setSelectedFilter] = useState<(typeof filters)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState("all");
  const [viewMode, setViewMode] = useState<"cards" | "timeline">("cards");
  const [copyFeedback, setCopyFeedback] = useState("");
  const [activeRecordId, setActiveRecordId] = useState(() =>
    typeof window === "undefined"
      ? ""
      : new URL(window.location.href).searchParams.get("timelineRecord") ?? "",
  );
  const reduced = useReducedMotion();
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const visibleRecords = useMemo(
    () =>
      profileRecords.filter((record) => {
        const matchesCategory =
          selectedFilter === "all" || record.category === selectedFilter;
        const matchesYear = selectedYear === "all" || yearForRecord(record) === selectedYear;
        return matchesCategory && matchesYear && matchesRecord(record, normalizedQuery);
      }),
    [normalizedQuery, selectedFilter, selectedYear],
  );

  const yearOptions = useMemo(
    () =>
      [...new Set(profileRecords.map(yearForRecord))]
        .sort((left, right) => {
          if (left === "Undated") return 1;
          if (right === "Undated") return -1;
          return Number(right) - Number(left);
        }),
    [],
  );

  const counts = useMemo(
    () =>
      new Map(
        filters.map((filter) => [
          filter.id,
          profileRecords.filter(
            (record) =>
              (filter.id === "all" || record.category === filter.id) &&
              (selectedYear === "all" || yearForRecord(record) === selectedYear) &&
              matchesRecord(record, normalizedQuery),
          ).length,
        ]),
      ),
    [normalizedQuery, selectedYear],
  );

  const timelineGroups = useMemo(() => {
    const groups = new Map<string, ProfileRecord[]>();
    for (const record of visibleRecords) {
      const year = yearForRecord(record);
      groups.set(year, [...(groups.get(year) ?? []), record]);
    }
    return [...groups.entries()].sort(([left], [right]) => {
      if (left === "Undated") return 1;
      if (right === "Undated") return -1;
      return Number(right) - Number(left);
    });
  }, [visibleRecords]);

  const activeRecord = activeRecordId
    ? visibleRecords.find((record) => record.id === activeRecordId)
    : undefined;
  const activeRecordIndex = activeRecord
    ? visibleRecords.findIndex((record) => record.id === activeRecord.id)
    : -1;
  const relatedRecords = activeRecord
    ? profileRecords.filter(
        (record) =>
          record.id !== activeRecord.id &&
          record.category === activeRecord.category &&
          yearForRecord(record) === yearForRecord(activeRecord),
      )
    : [];

  const selectRecord = (record: ProfileRecord) => {
    setActiveRecordId(record.id);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("timelineRecord", record.id);
    url.hash = "research";
    window.history.pushState({ amdeepTimelineRecord: record.id }, "", url);
  };

  const moveRecord = (delta: number) => {
    if (!visibleRecords.length) return;
    const nextIndex = Math.min(
      visibleRecords.length - 1,
      Math.max(0, (activeRecordIndex < 0 ? 0 : activeRecordIndex) + delta),
    );
    selectRecord(visibleRecords[nextIndex]);
  };

  const copyRecordLink = async (record: ProfileRecord) => {
    const url = new URL(window.location.href);
    url.searchParams.set("timelineRecord", record.id);
    url.hash = "research";
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopyFeedback(`Share link copied for ${record.title}.`);
    } catch {
      setCopyFeedback("Clipboard access is unavailable in this browser.");
    }
  };

  useEffect(() => {
    const syncSelectedRecord = () => {
      setActiveRecordId(new URL(window.location.href).searchParams.get("timelineRecord") ?? "");
    };
    window.addEventListener("popstate", syncSelectedRecord);
    return () => window.removeEventListener("popstate", syncSelectedRecord);
  }, []);

  const copyCitation = async (record: ProfileRecord) => {
    if (!record.citation) return;
    try {
      await navigator.clipboard.writeText(record.citation);
      setCopyFeedback(`Citation copied for ${record.title}.`);
    } catch {
      setCopyFeedback("Clipboard access is unavailable in this browser.");
    }
  };

  const resetFilters = () => {
    setSelectedFilter("all");
    setQuery("");
    setSelectedYear("all");
    setCopyFeedback("");
  };

  return (
    <section
      className="profile-records section-wrap"
      id="research"
      aria-labelledby="research-title"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">CAREER · RESEARCH · PUBLIC WORK</p>
          <h2 id="research-title">A track record you can follow.</h2>
        </div>
        <p className="section-aside">
          Roles, research, and project milestones are linked to their source. Role
          dates follow the public LinkedIn profile; team pages use their own
          wording.
        </p>
      </div>

      <div className="profile-records__tools">
        <div
          className="filter-row profile-records__filters"
          role="group"
          aria-label="Filter career and research records"
        >
          {filters.map((filter) => {
            const active = selectedFilter === filter.id;
            return (
              <button
                key={filter.id}
                className={`filter-chip${active ? " is-active" : ""}`}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedFilter(filter.id);
                  setCopyFeedback("");
                }}
              >
                {filter.label}
                <span className="filter-chip__count" aria-hidden="true">
                  {counts.get(filter.id) ?? 0}
                </span>
              </button>
            );
          })}
        </div>
        <label className="profile-records__search">
          <Search aria-hidden="true" size={15} />
          <span className="sr-only">Search career and research records</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCopyFeedback("");
            }}
            placeholder="Search titles, organizations, or authors"
          />
        </label>
        <label className="profile-records__year">
          <span>Year</span>
          <select
            value={selectedYear}
            onChange={(event) => setSelectedYear(event.currentTarget.value)}
            aria-label="Filter career and research records by year"
          >
            <option value="all">All years</option>
            {yearOptions.map((year) => <option key={year} value={year}>{year === "Undated" ? "No source date" : year}</option>)}
          </select>
        </label>
        <div
          className="profile-records__view-switch"
          role="group"
          aria-label="Choose record layout"
        >
          <button
            type="button"
            aria-pressed={viewMode === "cards"}
            onClick={() => setViewMode("cards")}
          >
            Card view
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "timeline"}
            onClick={() => setViewMode("timeline")}
          >
            Timeline view
          </button>
        </div>
      </div>

      <div className="profile-records__status">
        <p role="status" aria-live="polite">
          {visibleRecords.length} of {profileRecords.length} records shown
        </p>
        {(selectedFilter !== "all" || query || selectedYear !== "all") && visibleRecords.length > 0 && (
          <button className="filter-link-button" type="button" onClick={resetFilters}>
            Reset record filters
          </button>
        )}
        <p className="profile-records__copy-feedback" role="status" aria-live="polite">
          {copyFeedback}
        </p>
      </div>

      {activeRecord && (
        <aside className="profile-record-detail" aria-label="Selected career and research record">
          <div className="profile-record-detail__top">
            <div>
              <span>{categoryLabels[activeRecord.category]} · {yearForRecord(activeRecord)}</span>
              <h3>{activeRecord.title}</h3>
              <p>{activeRecord.organization}</p>
            </div>
            <div className="profile-record-detail__controls" role="group" aria-label="Browse selected record">
              <button type="button" onClick={() => moveRecord(-1)} disabled={activeRecordIndex <= 0}>Previous</button>
              <span aria-live="polite">{activeRecordIndex + 1} / {visibleRecords.length}</span>
              <button type="button" onClick={() => moveRecord(1)} disabled={activeRecordIndex >= visibleRecords.length - 1}>Next</button>
            </div>
          </div>
          <p className="profile-record-detail__summary">{activeRecord.summary}</p>
          {activeRecord.citation && (
            <p className="profile-record-detail__citation"><strong>Citation</strong> {activeRecord.citation}</p>
          )}
          <details className="profile-record-detail__sources">
            <summary>Preview source records and citations</summary>
            <div>
              {activeRecord.links.map((link) => (
                <a key={`${activeRecord.id}-${link.href}`} href={link.href} target="_blank" rel="noreferrer">
                  {link.label} <ArrowUpRight aria-hidden="true" size={12} />
                </a>
              ))}
            </div>
          </details>
          {relatedRecords.length > 0 && (
            <div className="profile-record-detail__related">
              <span>Related in the timeline · same year and record category</span>
              {relatedRecords.slice(0, 4).map((record) => (
                <button type="button" key={record.id} onClick={() => selectRecord(record)}>
                  {record.title}
                </button>
              ))}
            </div>
          )}
          <button className="profile-record-detail__share" type="button" onClick={() => void copyRecordLink(activeRecord)}>
            Copy shareable record link
          </button>
        </aside>
      )}

      {visibleRecords.length > 0 ? (
        <AnimatePresence initial={false} mode="wait">
          {viewMode === "cards" ? (
            <motion.div
              key="cards"
              className="profile-record-grid"
              layout
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: reduced ? 0 : 0.2 }}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {visibleRecords.map((record, index) => (
                  <motion.article
                    key={record.id}
                    className={`profile-record-card profile-record-card--${record.category}`}
                    data-selected={activeRecord?.id === record.id}
                    layout
                    initial={reduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: 8 }}
                    transition={{
                      duration: reduced ? 0 : 0.24,
                      delay: reduced ? 0 : Math.min(index % 4, 3) * 0.035,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <div className="profile-record-card__top">
                      <span className="profile-record-card__category">
                        {categoryLabels[record.category]}
                      </span>
                      {record.date && (
                        <span className="profile-record-card__date">{record.date}</span>
                      )}
                    </div>
                    {record.kind && (
                      <span className="profile-record-card__kind">{record.kind}</span>
                    )}
                    <h3>{record.title}</h3>
                    <p className="profile-record-card__organization">{record.organization}</p>
                    {record.authors && (
                      <p className="profile-record-card__authors">
                        <strong>Authors</strong> {record.authors}
                      </p>
                    )}
                    <p className="profile-record-card__summary">{record.summary}</p>
                    <div className="profile-record-card__links">
                      {record.links.map((link) => (
                        <a
                          key={`${record.id}-${link.href}`}
                          href={link.href}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${link.label} for ${record.title}`}
                        >
                          {link.label}
                          <ArrowUpRight aria-hidden="true" size={13} />
                        </a>
                      ))}
                      {record.citation && (
                        <button
                          type="button"
                          onClick={() => void copyCitation(record)}
                          aria-label={`Copy citation for ${record.title}`}
                        >
                          <Copy aria-hidden="true" size={13} />
                          Copy citation
                        </button>
                      )}
                    </div>
                    <button className="profile-record-card__inspect" type="button" onClick={() => selectRecord(record)}>
                      Inspect this record
                    </button>
                  </motion.article>
                ))}
              </AnimatePresence>
            </motion.div>
          ) : (
            <motion.section
              key="timeline"
              className="profile-timeline"
              aria-label="Career and research timeline"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: reduced ? 0 : 0.2 }}
            >
              {timelineGroups.map(([year, records]) => (
                <div className="profile-timeline__group" key={year}>
                  <div className="profile-timeline__year">
                    <strong>{year === "Undated" ? "No source date" : year}</strong>
                    <span>{records.length} {records.length === 1 ? "record" : "records"}</span>
                  </div>
                  <div className="profile-timeline__events">
                    {records.map((record, index) => (
                      <motion.article
                        key={record.id}
                        className={`profile-timeline__event profile-timeline__event--${record.category}`}
                        data-selected={activeRecord?.id === record.id}
                        initial={reduced ? false : { opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: reduced ? 0 : 0.28,
                          delay: reduced ? 0 : Math.min(index, 4) * 0.045,
                        }}
                      >
                        <div className="profile-timeline__event-top">
                          <span>{categoryLabels[record.category]}</span>
                          {record.date && <time>{record.date}</time>}
                        </div>
                        <h3>{record.title}</h3>
                        <p className="profile-timeline__organization">{record.organization}</p>
                        <p className="profile-timeline__summary">{record.summary}</p>
                        {record.authors && (
                          <p className="profile-timeline__authors">
                            <strong>Authors</strong> {record.authors}
                          </p>
                        )}
                        <div className="profile-timeline__links">
                          {record.links.map((link) => (
                            <a
                              key={`${record.id}-${link.href}`}
                              href={link.href}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`${link.label} for ${record.title}`}
                            >
                              {link.label}
                              <ArrowUpRight aria-hidden="true" size={12} />
                            </a>
                          ))}
                          {record.citation && (
                            <button
                              type="button"
                              onClick={() => void copyCitation(record)}
                              aria-label={`Copy citation for ${record.title}`}
                            >
                              <Copy aria-hidden="true" size={12} />
                              Copy citation
                            </button>
                          )}
                        </div>
                        <button className="profile-record-card__inspect" type="button" onClick={() => selectRecord(record)}>
                          Inspect this record
                        </button>
                      </motion.article>
                    ))}
                  </div>
                </div>
              ))}
            </motion.section>
          )}
        </AnimatePresence>
      ) : (
        <div className="empty-state profile-records__empty">
          <p>No career or research records match that search.</p>
          <button className="clear-filters" type="button" onClick={resetFilters}>
            Reset record filters
          </button>
        </div>
      )}

      <div className="profile-records__footnote">
        <p>
          Publication cards link to publisher or arXiv records. Google Scholar
          provides the broader author-profile index and may include additional
          records.
        </p>
        <a
          href="https://scholar.google.ca/citations?user=GgK_hZEAAAAJ&hl=en"
          target="_blank"
          rel="noreferrer"
        >
          Open Google Scholar profile <ArrowUpRight aria-hidden="true" size={14} />
        </a>
      </div>
    </section>
  );
}
