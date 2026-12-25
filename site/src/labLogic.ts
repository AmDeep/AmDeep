export interface CorpusDocument {
  id: string;
  title: string;
  body: string;
  sourceUrl: string;
  sourceLabel: string;
}

export interface RetrievalOptions {
  topK: number;
  lexicalWeight: number;
  semanticWeight: number;
  rerank: boolean;
  contextTokenLimit: number;
}

export interface RetrievedDocument extends CorpusDocument {
  lexicalScore: number;
  semanticScore: number;
  score: number;
  rankScore: number;
  selected: boolean;
  excerpt: string;
  contextTokens: number;
}

export interface RetrievalResult {
  documents: RetrievedDocument[];
  answer: string;
  citations: RetrievedDocument[];
  contextTokens: number;
  coverage: number;
  limitation: string;
}

const stopWords = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "how", "in",
  "is", "it", "of", "on", "or", "that", "the", "this", "to", "what", "when",
  "which", "with",
]);

export function normalizeText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function tokenize(value: string) {
  return normalizeText(value)
    .split(/\s+/u)
    .filter((token) => token.length > 1 && !stopWords.has(token));
}

function hashToken(token: string) {
  let hash = 2166136261;
  for (let index = 0; index < token.length; index += 1) {
    hash ^= token.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hashedVector(tokens: string[], dimensions = 128) {
  const vector = new Array<number>(dimensions).fill(0);
  for (const token of tokens) {
    const hash = hashToken(token);
    const index = hash % dimensions;
    const sign = (hash & 0x100) === 0 ? 1 : -1;
    vector[index] += sign;
  }
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  return norm ? vector.map((value) => value / norm) : vector;
}

function cosineSimilarity(left: number[], right: number[]) {
  return left.reduce((sum, value, index) => sum + value * right[index], 0);
}

function lexicalSimilarity(queryTokens: string[], documentTokens: string[]) {
  if (!queryTokens.length || !documentTokens.length) return 0;
  const counts = new Map<string, number>();
  for (const token of documentTokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  const unique = [...new Set(queryTokens)];
  const matched = unique.reduce((sum, token) => sum + Number(counts.has(token)), 0);
  const normalizedFrequency = unique.reduce(
    (sum, token) => sum + Math.min(3, counts.get(token) ?? 0) / 3,
    0,
  ) / unique.length;
  return Math.min(1, (matched / unique.length) * 0.78 + normalizedFrequency * 0.22);
}

function matchingExcerpt(body: string, queryTokens: string[]) {
  const sentences = body.split(/(?<=[.!?])\s+/u).filter(Boolean);
  const scored = sentences
    .map((sentence, index) => ({
      sentence,
      index,
      overlap: new Set(tokenize(sentence).filter((token) => queryTokens.includes(token)).values()).size,
    }))
    .sort((left, right) => right.overlap - left.overlap || left.index - right.index);
  return (scored[0]?.overlap ?? 0) > 0 ? scored[0].sentence : (sentences[0] ?? body);
}

export function retrieveLocalDocuments(
  corpus: CorpusDocument[],
  query: string,
  options: RetrievalOptions,
): RetrievalResult {
  const queryTokens = tokenize(query);
  const normalizedWeights = Math.max(0.0001, options.lexicalWeight + options.semanticWeight);
  const queryVector = hashedVector(queryTokens);
  const ranked = corpus
    .map((document) => {
      const documentTokens = tokenize(`${document.title} ${document.body}`);
      const lexicalScore = lexicalSimilarity(queryTokens, documentTokens);
      const semanticScore = Math.max(
        0,
        cosineSimilarity(queryVector, hashedVector(documentTokens)),
      );
      const score =
        (lexicalScore * options.lexicalWeight + semanticScore * options.semanticWeight) /
        normalizedWeights;
      return {
        ...document,
        lexicalScore,
        semanticScore,
        score,
        rankScore: score,
        selected: false,
        excerpt: matchingExcerpt(document.body, queryTokens),
        contextTokens: tokenize(matchingExcerpt(document.body, queryTokens)).length,
      };
    })
    .sort((left, right) => right.score - left.score || left.id.localeCompare(right.id));

  const reranked = options.rerank
    ? [...ranked].sort((left, right) => {
        const leftRank = left.score * 0.72 + left.lexicalScore * 0.28;
        const rightRank = right.score * 0.72 + right.lexicalScore * 0.28;
        return rightRank - leftRank || left.id.localeCompare(right.id);
      })
    : ranked;
  let remainingTokens = Math.max(1, options.contextTokenLimit);
  const selected = new Set<string>();
  for (const document of reranked.slice(0, Math.max(1, options.topK))) {
    if (document.contextTokens > remainingTokens) continue;
    selected.add(document.id);
    remainingTokens -= document.contextTokens;
  }
  const selectedDocuments = reranked.map((document) => ({
    ...document,
    rankScore: options.rerank
      ? document.score * 0.72 + document.lexicalScore * 0.28
      : document.score,
    selected: selected.has(document.id),
  }));
  const citations = selectedDocuments.filter((document) => document.selected);
  const contextTokens = citations.reduce((sum, document) => sum + document.contextTokens, 0);
  const matchedTerms = new Set(
    citations.flatMap((document) => tokenize(document.excerpt)),
  );
  const coverage = queryTokens.length
    ? [...new Set(queryTokens)].filter((token) => matchedTerms.has(token)).length /
      new Set(queryTokens).size
    : 0;
  const answer = citations.length
    ? citations
        .map((document, index) => `${document.excerpt} [${index + 1}]`)
        .join(" ")
    : "No local passage matched this query closely enough to cite.";

  return {
    documents: selectedDocuments,
    answer,
    citations,
    contextTokens,
    coverage,
    limitation:
      "Local deterministic demo: lexical overlap plus a signed, hashed-token vector approximation. It does not call an embedding model or language model.",
  };
}

export interface AgentSimulationOptions {
  task: "retrieve" | "validate" | "summarize";
  tool?: "search_local_corpus" | "validate_joint_limits" | "extract_local_evidence";
  permissionGranted: boolean;
  failFirstAttempt: boolean;
  maxRetries: number;
}

export interface AgentEvent {
  id: string;
  state: "complete" | "blocked" | "failed" | "retry" | "recovered";
  title: string;
  tool?: string;
  input?: string;
  output?: string;
  validation?: string;
}

const taskDetails = {
  retrieve: {
    request: "Find source-backed evidence for a local portfolio question.",
    tool: "search_local_corpus",
    input: '{"query":"source-backed evidence","scope":"local fixtures"}',
    output: '{"documents":["retrieval-labs"],"externalCalls":0}',
    validation: "Returned document IDs exist in the local corpus.",
  },
  validate: {
    request: "Check a sample joint proposal against configured bounds.",
    tool: "validate_joint_limits",
    input: '{"target":[24,42,-58],"limits":"documented demo bounds"}',
    output: '{"valid":true,"execute":false}',
    validation: "All joint values are within the illustrative limits; no actuator call occurred.",
  },
  summarize: {
    request: "Summarize checked-in evidence with its source link.",
    tool: "extract_local_evidence",
    input: '{"project":"agent-systems","source":"case-study fixture"}',
    output: '{"evidence":"authorization precedes credential access"}',
    validation: "The output matches a local source-backed case-study field.",
  },
} as const;

export type AgentToolId = (typeof taskDetails)[keyof typeof taskDetails]["tool"];

export const defaultToolForTask: Record<AgentSimulationOptions["task"], AgentToolId> = {
  retrieve: "search_local_corpus",
  validate: "validate_joint_limits",
  summarize: "extract_local_evidence",
};

export function simulateAgentRun(options: AgentSimulationOptions): AgentEvent[] {
  const task = taskDetails[options.task];
  const selectedTool = options.tool ?? task.tool;
  const events: AgentEvent[] = [
    {
      id: "request",
      state: "complete",
      title: "Parse request",
      output: task.request,
      validation: "Task is represented as a bounded local demonstration.",
    },
  ];
  if (!options.permissionGranted) {
    events.push({
      id: "authorize",
      state: "blocked",
      title: "Authorization denied",
      tool: selectedTool,
      validation: "Permission check failed before tool input or execution.",
      output: "Tool invocation skipped. No credentials or external services were accessed.",
    });
    return events;
  }
  events.push({
    id: "authorize",
    state: "complete",
    title: "Authorize local tool",
    output: "Local fixture access granted.",
    validation: "Permission check passed before tool use.",
  });
  events.push({
    id: "invoke",
    state: "complete",
    title: "Select tool contract",
    tool: selectedTool,
    input: task.input,
    validation: "The selected contract accepts local, read-only fixture data.",
  });
  if (selectedTool !== task.tool) {
    events.push({
      id: "argument-validation",
      state: "blocked",
      title: "Tool argument validation failed",
      tool: selectedTool,
      input: task.input,
      validation: `This task requires ${task.tool}; ${selectedTool} has a different input contract.`,
      output: "Invocation skipped. No tool ran.",
    });
    return events;
  }
  events.push({
    id: "argument-validation",
    state: "complete",
    title: "Validate tool arguments",
    tool: selectedTool,
    input: task.input,
    validation: "Arguments match the selected local tool contract.",
  });
  if (options.failFirstAttempt) {
    events.push({
      id: "attempt-1",
      state: "failed",
      title: "Simulated transient failure",
      tool: selectedTool,
      input: task.input,
      output: "Fixture returned a simulated temporary error.",
      validation: "The failure is injected by this demo; no service call was made.",
    });
    if (options.maxRetries < 1) {
      events.push({
        id: "retry-limit",
        state: "blocked",
        title: "Retry budget exhausted",
        validation: "Retry limit is zero; execution stopped without a second attempt.",
      });
      return events;
    }
    events.push({
      id: "retry",
      state: "retry",
      title: "Retry within budget",
      tool: selectedTool,
      validation: `One retry is allowed by the configured limit (${options.maxRetries}).`,
    });
    events.push({
      id: "attempt-2",
      state: "recovered",
      title: "Local retry succeeded",
      tool: selectedTool,
      input: task.input,
      output: task.output,
      validation: task.validation,
    });
  } else {
    events.push({
      id: "attempt-1",
      state: "complete",
      title: "Local tool completed",
      tool: selectedTool,
      input: task.input,
      output: task.output,
      validation: task.validation,
    });
  }
  events.push({
    id: "postcondition",
    state: "complete",
    title: "Check postcondition",
    validation: "Expected result shape and safety boundary are satisfied.",
    output: "Replayable result recorded in this browser session only.",
  });
  return events;
}

export interface SignalSettings {
  channel: "C3" | "CZ" | "C4";
  band: string;
  amplitude: number;
  frequency: number;
  noise: number;
  sampleRate: number;
  durationSeconds: number;
}

export interface SignalMetrics {
  rms: number;
  peakToPeak: number;
  variance: number;
  zeroCrossingRate: number;
  meanAbsoluteValue: number;
  spectralEntropy: number;
  dominantFrequency: number;
  bandPower: number;
}

export interface SpectrumBin {
  frequency: number;
  power: number;
}

export function generateSyntheticSignal(settings: SignalSettings) {
  const channelScale = settings.channel === "C3" ? 0.8 : settings.channel === "C4" ? 1.15 : 1;
  const sampleCount = settings.sampleRate * settings.durationSeconds;
  const bandHarmonic = settings.band === "Alpha" ? 0.1 : settings.band === "Beta" ? 0.18 : 0.08;
  return Array.from({ length: sampleCount }, (_, index) => {
    const time = index / settings.sampleRate;
    const carrier = Math.sin(2 * Math.PI * settings.frequency * time);
    const envelope = 0.76 + 0.24 * Math.sin(2 * Math.PI * 0.5 * time);
    const harmonic = bandHarmonic * Math.sin(2 * Math.PI * settings.frequency * 1.7 * time + 0.4);
    const deterministicNoise =
      Math.sin(index * 12.9898 + 78.233) * 0.62 +
      Math.sin(index * 4.1414 + 23.117) * 0.38;
    return channelScale * settings.amplitude * (envelope * (carrier + harmonic) + settings.noise * deterministicNoise);
  });
}

export function filterSignal(samples: number[], mode: "none" | "low-pass" | "high-pass") {
  if (mode === "none") return [...samples];
  const radius = 3;
  const lowPass = samples.map((_, index) => {
    const start = Math.max(0, index - radius);
    const end = Math.min(samples.length - 1, index + radius);
    const window = samples.slice(start, end + 1);
    return window.reduce((sum, value) => sum + value, 0) / window.length;
  });
  return mode === "low-pass"
    ? lowPass
    : samples.map((value, index) => value - lowPass[index]);
}

export function calculateSpectrum(samples: number[], sampleRate: number): SpectrumBin[] {
  const size = samples.length;
  if (!size || (size & (size - 1)) !== 0) return [];
  const real = [...samples];
  const imaginary = new Array<number>(size).fill(0);
  let reversed = 0;
  for (let index = 1; index < size; index += 1) {
    let bit = size >> 1;
    while (reversed & bit) {
      reversed ^= bit;
      bit >>= 1;
    }
    reversed ^= bit;
    if (index < reversed) {
      [real[index], real[reversed]] = [real[reversed], real[index]];
    }
  }
  for (let span = 2; span <= size; span <<= 1) {
    const angle = (-2 * Math.PI) / span;
    const stepReal = Math.cos(angle);
    const stepImaginary = Math.sin(angle);
    for (let start = 0; start < size; start += span) {
      let twiddleReal = 1;
      let twiddleImaginary = 0;
      for (let offset = 0; offset < span / 2; offset += 1) {
        const even = start + offset;
        const odd = even + span / 2;
        const oddReal = real[odd] * twiddleReal - imaginary[odd] * twiddleImaginary;
        const oddImaginary = real[odd] * twiddleImaginary + imaginary[odd] * twiddleReal;
        real[odd] = real[even] - oddReal;
        imaginary[odd] = imaginary[even] - oddImaginary;
        real[even] += oddReal;
        imaginary[even] += oddImaginary;
        const nextReal = twiddleReal * stepReal - twiddleImaginary * stepImaginary;
        twiddleImaginary = twiddleReal * stepImaginary + twiddleImaginary * stepReal;
        twiddleReal = nextReal;
      }
    }
  }
  return Array.from({ length: size / 2 }, (_, index) => {
    const magnitudeSquared = real[index] ** 2 + imaginary[index] ** 2;
    return {
      frequency: (index * sampleRate) / size,
      power: magnitudeSquared / (size * size),
    };
  });
}

export function calculateSignalMetrics(
  samples: number[],
  sampleRate: number,
  bandRange: [number, number],
): SignalMetrics {
  if (!samples.length) {
    return {
      rms: 0,
      peakToPeak: 0,
      variance: 0,
      zeroCrossingRate: 0,
      meanAbsoluteValue: 0,
      spectralEntropy: 0,
      dominantFrequency: 0,
      bandPower: 0,
    };
  }
  const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  const min = Math.min(...samples);
  const max = Math.max(...samples);
  const meanSquare = samples.reduce((sum, value) => sum + value * value, 0) / samples.length;
  const variance = samples.reduce((sum, value) => sum + (value - mean) ** 2, 0) / samples.length;
  const spectrum = calculateSpectrum(samples, sampleRate);
  const totalPower = spectrum.reduce((sum, bin) => sum + bin.power, 0);
  const bandPower = spectrum
    .filter((bin) => bin.frequency >= bandRange[0] && bin.frequency < bandRange[1])
    .reduce((sum, bin) => sum + bin.power, 0);
  const entropy = totalPower
    ? spectrum.reduce((sum, bin) => {
        if (!bin.power) return sum;
        const probability = bin.power / totalPower;
        return sum - probability * Math.log2(probability);
      }, 0) / Math.log2(Math.max(2, spectrum.length))
    : 0;
  const dominantBin = spectrum.reduce(
    (best, bin) => (bin.frequency > 0 && bin.power > best.power ? bin : best),
    { frequency: 0, power: 0 },
  );
  const crossings = samples.slice(1).reduce(
    (count, value, index) =>
      count + Number((value >= 0 && samples[index] < 0) || (value < 0 && samples[index] >= 0)),
    0,
  );
  return {
    rms: Math.sqrt(meanSquare),
    peakToPeak: max - min,
    variance,
    zeroCrossingRate: crossings / Math.max(1, samples.length - 1),
    meanAbsoluteValue: samples.reduce((sum, value) => sum + Math.abs(value), 0) / samples.length,
    spectralEntropy: entropy,
    dominantFrequency: dominantBin.frequency,
    bandPower,
  };
}

export interface EvaluationSample {
  id: string;
  subject: string;
  label: 0 | 1;
  features: [number, number, number];
}

export interface ValidationSplit {
  train: EvaluationSample[];
  test: EvaluationSample[];
  method: "subject-held-out" | "random-row";
  heldOutSubjects: string[];
}

export interface ConfusionCounts {
  truePositive: number;
  trueNegative: number;
  falsePositive: number;
  falseNegative: number;
}

export interface ClassifierMetrics extends ConfusionCounts {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  rocAuc: number;
}

export function createEvaluationFixture(): EvaluationSample[] {
  return Array.from({ length: 72 }, (_, index) => {
    const subjectIndex = Math.floor(index / 12);
    const withinSubject = index % 12;
    const label = (withinSubject % 2) as 0 | 1;
    const subjectOffset = subjectIndex * 0.07;
    const noise = Math.sin(index * 2.31) * 0.08;
    return {
      id: `S${String(subjectIndex + 1).padStart(2, "0")}-E${String(withinSubject + 1).padStart(2, "0")}`,
      subject: `S${String(subjectIndex + 1).padStart(2, "0")}`,
      label,
      features: [
        (label ? 0.78 : 0.32) + subjectOffset + noise,
        (label ? 0.65 : 0.41) - subjectOffset * 0.4 - noise * 0.6,
        (withinSubject / 12) + subjectOffset + noise * 0.8,
      ],
    };
  });
}

export function createValidationSplit(
  samples: EvaluationSample[],
  method: "subject-held-out" | "random-row",
): ValidationSplit {
  if (method === "subject-held-out") {
    const subjects = [...new Set(samples.map((sample) => sample.subject))].sort();
    const heldOutSubjects = subjects.length ? [subjects[subjects.length - 1]] : [];
    const heldOut = new Set(heldOutSubjects);
    return {
      train: samples.filter((sample) => !heldOut.has(sample.subject)),
      test: samples.filter((sample) => heldOut.has(sample.subject)),
      method,
      heldOutSubjects,
    };
  }
  const shuffled = [...samples].sort((left, right) => hashToken(left.id) - hashToken(right.id));
  const testCount = Math.max(1, Math.ceil(shuffled.length * 0.25));
  const test = shuffled.slice(0, testCount);
  const testIds = new Set(test.map((sample) => sample.id));
  return {
    train: samples.filter((sample) => !testIds.has(sample.id)),
    test,
    method,
    heldOutSubjects: [...new Set(test.map((sample) => sample.subject))].sort(),
  };
}

function classMeans(samples: EvaluationSample[]) {
  return ([0, 1] as const).map((label) => {
    const members = samples.filter((sample) => sample.label === label);
    return [0, 1, 2].map(
      (feature) =>
        members.reduce((sum, sample) => sum + sample.features[feature], 0) /
        Math.max(1, members.length),
    );
  });
}

export function selectTrainingFeatures(samples: EvaluationSample[], count = 2) {
  const means = classMeans(samples);
  return [0, 1, 2]
    .map((feature) => ({
      feature,
      separation: Math.abs(means[1][feature] - means[0][feature]),
    }))
    .sort((left, right) => right.separation - left.separation || left.feature - right.feature)
    .slice(0, Math.max(1, Math.min(3, count)))
    .map((item) => item.feature);
}

function scoreSample(sample: EvaluationSample, means: number[][], features: number[]) {
  const score = (label: 0 | 1) =>
    features.reduce(
      (sum, feature) => sum + (sample.features[feature] - means[label][feature]) ** 2,
      0,
    ) / features.length;
  const zeroDistance = score(0);
  const oneDistance = score(1);
  const margin = zeroDistance - oneDistance;
  return { prediction: Number(oneDistance < zeroDistance) as 0 | 1, score: margin };
}

export function evaluateNearestCentroid(
  train: EvaluationSample[],
  test: EvaluationSample[],
  features = [0, 1],
): ClassifierMetrics {
  const means = classMeans(train);
  const scored = test.map((sample) => ({
    actual: sample.label,
    ...scoreSample(sample, means, features),
  }));
  const counts: ConfusionCounts = {
    truePositive: 0,
    trueNegative: 0,
    falsePositive: 0,
    falseNegative: 0,
  };
  for (const sample of scored) {
    if (sample.actual === 1 && sample.prediction === 1) counts.truePositive += 1;
    else if (sample.actual === 0 && sample.prediction === 0) counts.trueNegative += 1;
    else if (sample.prediction === 1) counts.falsePositive += 1;
    else counts.falseNegative += 1;
  }
  const positives = counts.truePositive + counts.falseNegative;
  const precision = counts.truePositive / Math.max(1, counts.truePositive + counts.falsePositive);
  const recall = counts.truePositive / Math.max(1, positives);
  const aucPairs = scored.filter((sample) => sample.actual === 1).flatMap((positive) =>
    scored.filter((sample) => sample.actual === 0).map((negative) => {
      if (positive.score === negative.score) return 0.5;
      return positive.score > negative.score ? 1 : 0;
    }),
  );
  return {
    ...counts,
    accuracy: (counts.truePositive + counts.trueNegative) / Math.max(1, scored.length),
    precision,
    recall,
    f1: (2 * precision * recall) / Math.max(0.000001, precision + recall),
    rocAuc: aucPairs.length
      ? aucPairs.reduce<number>((sum, value) => sum + value, 0) / aucPairs.length
      : 0,
  };
}

export const evaluationFeatureNames = [
  "Band-power contrast",
  "Time-domain amplitude",
  "Window variability",
] as const;
