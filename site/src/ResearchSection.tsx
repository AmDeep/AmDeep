import { useMemo, useState } from "react";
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
  const [copyFeedback, setCopyFeedback] = useState("");
  const reduced = useReducedMotion();
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const visibleRecords = useMemo(
    () =>
      profileRecords.filter((record) => {
        const matchesCategory =
          selectedFilter === "all" || record.category === selectedFilter;
        return matchesCategory && matchesRecord(record, normalizedQuery);
      }),
    [normalizedQuery, selectedFilter],
  );

  const counts = useMemo(
    () =>
      new Map(
        filters.map((filter) => [
          filter.id,
          profileRecords.filter(
            (record) =>
              (filter.id === "all" || record.category === filter.id) &&
              matchesRecord(record, normalizedQuery),
          ).length,
        ]),
      ),
    [normalizedQuery],
  );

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
      </div>

      <div className="profile-records__status">
        <p role="status" aria-live="polite">
          {visibleRecords.length} of {profileRecords.length} records shown
        </p>
        {(selectedFilter !== "all" || query) && visibleRecords.length > 0 && (
          <button className="filter-link-button" type="button" onClick={resetFilters}>
            Reset record filters
          </button>
        )}
        <p className="profile-records__copy-feedback" role="status" aria-live="polite">
          {copyFeedback}
        </p>
      </div>

      {visibleRecords.length > 0 ? (
        <motion.div className="profile-record-grid" layout>
          <AnimatePresence initial={false} mode="popLayout">
            {visibleRecords.map((record, index) => (
              <motion.article
                key={record.id}
                className={`profile-record-card profile-record-card--${record.category}`}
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
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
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
