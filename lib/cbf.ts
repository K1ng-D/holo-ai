export function tokenize(text: string): string[] {
  const stopwords = new Set([
    "dan",
    "atau",
    "yang",
    "dari",
    "untuk",
    "pada",
    "dengan",
    "agar",
    "ini",
    "itu",
    "hasil",
    "scan",
    "scanning",
    "ringkas",
    "berikan",
    "rekomendasi",
    "mitigasi",
    "risiko",
    "dampak",
    "severity",
    "the",
    "and",
    "or",
    "to",
    "of",
    "in",
    "on",
    "a",
    "an",
    "is",
    "are",
    "was",
    "were",
    "be",
    "as",
    "by",
    "at",
  ]);

  return text
    .toLowerCase()
    .replace(/ssl\/tls/g, "ssl tls")
    .replace(/content-security-policy/g, "content security policy csp")
    .replace(/x-frame-options/g, "x frame options clickjacking")
    .replace(/x-content-type-options/g, "x content type options nosniff")
    .replace(/strict-transport-security/g, "hsts strict transport security")
    .replace(/referrer-policy/g, "referrer policy")
    .replace(/permissions-policy/g, "permissions policy")
    .replace(/tls\s*1\.0/g, "tls old deprecated")
    .replace(/tls\s*1\.1/g, "tls old deprecated")
    .replace(/tls\s*1\.2/g, "tls secure")
    .replace(/tls\s*1\.3/g, "tls secure")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 2)
    .filter((word) => !stopwords.has(word))
    .filter((word) => !/^\d+$/.test(word));
}

export function computeTF(tokens: string[]) {
  const tf: Record<string, number> = {};
  tokens.forEach((word) => {
    tf[word] = (tf[word] || 0) + 1;
  });

  const total = tokens.length;
  Object.keys(tf).forEach((word) => {
    tf[word] = tf[word] / total;
  });

  return tf;
}

export function computeIDF(docs: string[][]) {
  const idf: Record<string, number> = {};
  const totalDocs = docs.length;

  const allTerms = new Set(docs.flat());

  allTerms.forEach((term) => {
    const containingDocs = docs.filter((doc) => doc.includes(term)).length;

    idf[term] = Math.log((1 + totalDocs) / (1 + containingDocs)) + 1;
  });

  return idf;
}

export function computeTFIDF(
  tf: Record<string, number>,
  idf: Record<string, number>,
) {
  const tfidf: Record<string, number> = {};

  Object.keys(tf).forEach((term) => {
    tfidf[term] = tf[term] * (idf[term] || 0);
  });

  return tfidf;
}

export function cosineSimilarity(
  vecA: Record<string, number>,
  vecB: Record<string, number>,
) {
  const allKeys = new Set([...Object.keys(vecA), ...Object.keys(vecB)]);

  let dot = 0;
  let normA = 0;
  let normB = 0;

  allKeys.forEach((key) => {
    const a = vecA[key] || 0;
    const b = vecB[key] || 0;

    dot += a * b;
    normA += a * a;
    normB += b * b;
  });

  if (normA === 0 || normB === 0) return 0;

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
