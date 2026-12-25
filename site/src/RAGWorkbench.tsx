import { lazy, Suspense, useMemo, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { caseStudies } from "./data/caseStudies";
import profileData from "./data/profile.json";
import type { PortfolioData } from "./types";
import { retrieveLocalDocuments, type CorpusDocument } from "./labLogic";

const ArchitectureFlow = lazy(() => import("./ArchitectureFlow"));

const projects = (profileData as PortfolioData).projects;
const localCorpus: CorpusDocument[] = projects.flatMap((project) => {
  const study = caseStudies[project.id];
  if (!study) return [];
  const source = study.links[0];
  const body = [
    study.challenge,
    ...study.design,
    ...study.decisions,
    ...study.evidence,
    study.boundary,
  ].join(" ");
  return [{
    id: project.id,
    title: project.name,
    body,
    sourceUrl: source?.href ?? project.url,
    sourceLabel: source?.label ?? `${project.name} repository`,
  }];
});

const sampleQueries = [
  "How does authorization happen before tool use?",
  "What evidence is available for retrieval and reranking?",
  "What are the limits of the robotics demonstrations?",
];

export function RAGWorkbench() {
  const [query, setQuery] = useState(sampleQueries[0]);
  const [topK, setTopK] = useState(3);
  const [lexicalWeight, setLexicalWeight] = useState(70);
  const [semanticWeight, setSemanticWeight] = useState(30);
  const [rerank, setRerank] = useState(true);
  const [contextLimit, setContextLimit] = useState(120);
  const [activeNode, setActiveNode] = useState("question");
  const [previewId, setPreviewId] = useState("");
  const results = useMemo(
    () =>
      retrieveLocalDocuments(localCorpus, query, {
        topK,
        lexicalWeight,
        semanticWeight,
        rerank,
        contextTokenLimit: contextLimit,
      }),
    [contextLimit, lexicalWeight, query, rerank, semanticWeight, topK],
  );
  const selectedDocs = results.documents.filter((document) => document.selected);

  return (
    <div className="il-workbench il-rag-workbench">
      <div className="il-workbench__heading">
        <div>
          <span>LOCAL RAG SANDBOX</span>
          <h4>Change retrieval settings and inspect cited passages.</h4>
        </div>
        <span className="il-local-badge">No external model calls</span>
      </div>
      <div className="il-query-row">
        <label className="il-query-input">
          <Search aria-hidden="true" size={16} />
          <span className="sr-only">Ask the local project corpus</span>
          <input value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
        </label>
        <label>
          Example query
          <select value={sampleQueries.includes(query) ? query : ""} onChange={(event) => event.currentTarget.value && setQuery(event.currentTarget.value)}>
            <option value="">Custom query</option>
            {sampleQueries.map((example) => <option key={example} value={example}>{example}</option>)}
          </select>
        </label>
      </div>
      <div className="il-retrieval-controls">
        <label>
          Top K <output>{topK}</output>
          <input aria-label="Top K documents" type="range" min="1" max="6" value={topK} onChange={(event) => setTopK(Number(event.currentTarget.value))} />
        </label>
        <label>
          Keyword weight <output>{lexicalWeight}%</output>
          <input aria-label="Keyword weight" type="range" min="0" max="100" step="5" value={lexicalWeight} onChange={(event) => {
            const next = Number(event.currentTarget.value);
            setLexicalWeight(next);
            setSemanticWeight(100 - next);
          }} />
        </label>
        <label>
          Hashed-vector weight <output>{semanticWeight}%</output>
          <input aria-label="Hashed-vector weight" type="range" min="0" max="100" step="5" value={semanticWeight} onChange={(event) => {
            const next = Number(event.currentTarget.value);
            setSemanticWeight(next);
            setLexicalWeight(100 - next);
          }} />
        </label>
        <label>
          Context limit <output>{contextLimit} tokens</output>
          <input aria-label="Context limit in tokens" type="range" min="20" max="300" step="10" value={contextLimit} onChange={(event) => setContextLimit(Number(event.currentTarget.value))} />
        </label>
        <label className="il-toggle">
          Lexical reranking
          <input type="checkbox" checked={rerank} onChange={(event) => setRerank(event.currentTarget.checked)} />
        </label>
      </div>
      <Suspense fallback={<div className="il-flow-loading" role="status">Loading the interactive retrieval map…</div>}>
        <ArchitectureFlow kind="rag" activeNodeId={activeNode} onActiveNodeChange={setActiveNode} />
      </Suspense>
      <div className="il-rag-results">
        <section className="il-answer" aria-labelledby="il-answer-title">
          <div className="il-result-label"><span>EXTRACTIVE ANSWER</span><span>{results.contextTokens} / {contextLimit} tokens</span></div>
          <h5 id="il-answer-title">Answer from selected local context</h5>
          <p>{results.answer}</p>
          <div className="il-answer__metrics">
            <span>Query-term coverage <strong>{Math.round(results.coverage * 100)}%</strong></span>
            <span>Cited passages <strong>{results.citations.length}</strong></span>
          </div>
          <p className="il-limit-note">{results.limitation} Context length uses a word-count approximation.</p>
        </section>
        <section className="il-ranked" aria-labelledby="il-ranked-title">
          <div className="il-result-label"><span>RANKED FIXTURES</span><span>{results.documents.length} documents</span></div>
          <h5 id="il-ranked-title">Retrieved project evidence</h5>
          {results.documents.map((document, index) => (
            <article className={`il-ranked__item${document.selected ? " is-selected" : ""}`} key={document.id}>
              <div className="il-ranked__top">
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{document.title}</strong>
                <output>{document.rankScore.toFixed(3)}</output>
              </div>
              <div className="il-score-bars" role="img" aria-label={`Keyword score ${document.lexicalScore.toFixed(2)}; hashed-vector score ${document.semanticScore.toFixed(2)}`}>
                <span><i style={{ width: `${document.lexicalScore * 100}%` }} /></span>
                <span><i style={{ width: `${document.semanticScore * 100}%` }} /></span>
              </div>
              <p>{document.excerpt}</p>
              <div className="il-ranked__links">
                <button type="button" aria-expanded={previewId === document.id} onClick={() => setPreviewId(previewId === document.id ? "" : document.id)}>
                  {previewId === document.id ? "Hide source preview" : "Preview source"}
                </button>
                <a href={document.sourceUrl} target="_blank" rel="noreferrer">
                  {document.sourceLabel} for {document.title} <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </div>
              {previewId === document.id && (
                <div className="il-source-preview">
                  <strong>Fixture passage preview</strong>
                  <p>{document.body}</p>
                </div>
              )}
            </article>
          ))}
          {!selectedDocs.length && <p role="status">No passage fits the context budget. Increase the limit or lower Top K.</p>}
        </section>
      </div>
    </div>
  );
}
