type Bucket = { count: number; expiresAt: number };

const globalForRequestGuard = globalThis as typeof globalThis & {
  __repoPreviewRateBuckets?: Map<string, Bucket>;
};

const buckets = globalForRequestGuard.__repoPreviewRateBuckets ??= new Map<string, Bucket>();

export function allowRequest(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.expiresAt <= now) {
    buckets.set(key, { count: 1, expiresAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

export function pruneRequestBuckets() {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.expiresAt <= now) buckets.delete(key);
  }
}
