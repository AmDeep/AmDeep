import { describe, expect, it } from "vitest";
import {
  calculateSignalMetrics,
  calculateSpectrum,
  createEvaluationFixture,
  createValidationSplit,
  evaluateNearestCentroid,
  filterSignal,
  generateSyntheticSignal,
  normalizeText,
  retrieveLocalDocuments,
  selectTrainingFeatures,
  simulateAgentRun,
} from "./labLogic";

describe("local retrieval workbench logic", () => {
  const corpus = [
    {
      id: "auth",
      title: "Authorization boundary",
      body: "The authorization example denies access before credential use. The check runs before the tool.",
      sourceUrl: "https://example.test/auth",
      sourceLabel: "Authorization source",
    },
    {
      id: "replay",
      title: "Replay ledger",
      body: "The idempotency lab records completed outcomes so repeated requests can be inspected.",
      sourceUrl: "https://example.test/replay",
      sourceLabel: "Replay source",
    },
  ];

  it("normalizes accents and ranks local source passages with citations", () => {
    expect(normalizeText("Sécurité — Résumé")).toBe("securite resume");
    const result = retrieveLocalDocuments(corpus, "authorization before credential access", {
      topK: 2,
      lexicalWeight: 0.7,
      semanticWeight: 0.3,
      rerank: true,
      contextTokenLimit: 30,
    });

    expect(result.documents[0].id).toBe("auth");
    expect(result.citations.map((document) => document.id)).toContain("auth");
    expect(result.answer).toContain("[1]");
    expect(result.coverage).toBeGreaterThan(0);
    expect(result.limitation).toContain("does not call");
  });

  it("enforces top-k and context token limits", () => {
    const result = retrieveLocalDocuments(corpus, "authorization idempotency", {
      topK: 2,
      lexicalWeight: 1,
      semanticWeight: 0,
      rerank: false,
      contextTokenLimit: 4,
    });
    expect(result.citations.length).toBeLessThanOrEqual(2);
    expect(result.contextTokens).toBeLessThanOrEqual(4);
  });
});

describe("deterministic agent simulator", () => {
  it("checks permission before tool invocation", () => {
    const events = simulateAgentRun({
      task: "retrieve",
      permissionGranted: false,
      failFirstAttempt: false,
      maxRetries: 2,
    });
    expect(events.at(-1)?.state).toBe("blocked");
    expect(events.some((event) => event.tool && event.id.startsWith("attempt"))).toBe(false);
  });

  it("retries only within the configured budget and records recovery", () => {
    const recovered = simulateAgentRun({
      task: "validate",
      permissionGranted: true,
      failFirstAttempt: true,
      maxRetries: 1,
    });
    expect(recovered.some((event) => event.state === "recovered")).toBe(true);
    const stopped = simulateAgentRun({
      task: "validate",
      permissionGranted: true,
      failFirstAttempt: true,
      maxRetries: 0,
    });
    expect(stopped.at(-1)?.id).toBe("retry-limit");
  });

  it("rejects tool arguments when the selected tool contract does not match", () => {
    const events = simulateAgentRun({
      task: "retrieve",
      tool: "validate_joint_limits",
      permissionGranted: true,
      failFirstAttempt: false,
      maxRetries: 1,
    });
    expect(events.at(-1)?.id).toBe("argument-validation");
    expect(events.at(-1)?.state).toBe("blocked");
    expect(events.some((event) => event.id.startsWith("attempt"))).toBe(false);
  });
});

describe("synthetic signal calculations", () => {
  const settings = {
    channel: "CZ" as const,
    band: "Alpha",
    amplitude: 1,
    frequency: 10,
    noise: 0,
    sampleRate: 256,
    durationSeconds: 2,
  };

  it("reproduces a deterministic 10 Hz signal and detects its dominant frequency", () => {
    const samples = generateSyntheticSignal(settings);
    expect(samples).toHaveLength(512);
    expect(samples).toEqual(generateSyntheticSignal(settings));
    const spectrum = calculateSpectrum(samples, settings.sampleRate);
    const metrics = calculateSignalMetrics(samples, settings.sampleRate, [8, 13]);
    const peak = spectrum.reduce((best, bin) => bin.power > best.power ? bin : best);
    expect(peak.frequency).toBeCloseTo(10, 0);
    expect(metrics.rms).toBeGreaterThan(0);
    expect(metrics.bandPower).toBeGreaterThan(0);
    expect(metrics.spectralEntropy).toBeGreaterThanOrEqual(0);
  });

  it("applies low-pass and high-pass transformations without mutating input", () => {
    const samples = generateSyntheticSignal({ ...settings, noise: 0.4 });
    const original = [...samples];
    const low = filterSignal(samples, "low-pass");
    const high = filterSignal(samples, "high-pass");
    expect(samples).toEqual(original);
    expect(low).not.toEqual(samples);
    expect(high).not.toEqual(samples);
    expect(filterSignal(samples, "none")).toEqual(samples);
  });
});

describe("evaluation workbench calculations", () => {
  const fixture = createEvaluationFixture();

  it("holds out a complete subject for subject-independent validation", () => {
    const split = createValidationSplit(fixture, "subject-held-out");
    expect(split.test.length).toBeGreaterThan(0);
    expect(split.heldOutSubjects).toHaveLength(1);
    expect(split.train.some((sample) => split.heldOutSubjects.includes(sample.subject))).toBe(false);
    expect(split.test.every((sample) => split.heldOutSubjects.includes(sample.subject))).toBe(true);
  });

  it("creates a deterministic random-row comparison and computes confusion metrics", () => {
    const first = createValidationSplit(fixture, "random-row");
    const second = createValidationSplit(fixture, "random-row");
    expect(first.test.map((sample) => sample.id)).toEqual(second.test.map((sample) => sample.id));
    expect(first.heldOutSubjects.length).toBeGreaterThan(1);
    const selectedFeatures = selectTrainingFeatures(first.train, 2);
    const metrics = evaluateNearestCentroid(first.train, first.test, selectedFeatures);
    expect(metrics.truePositive + metrics.trueNegative + metrics.falsePositive + metrics.falseNegative).toBe(first.test.length);
    expect(metrics.accuracy).toBeGreaterThanOrEqual(0);
    expect(metrics.rocAuc).toBeGreaterThanOrEqual(0);
    expect(metrics.rocAuc).toBeLessThanOrEqual(1);
  });
});
