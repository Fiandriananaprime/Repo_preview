type RateLimitClient = {
  rpc: (name: "consume_rate_limit", args: {
    p_bucket: string;
    p_limit: number;
    p_window_seconds: number;
  }) => Promise<{ data: unknown; error: unknown }>;
};

export async function allowRequest(
  supabase: RateLimitClient,
  bucket: string,
  limit: number,
  windowMs: number,
): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("consume_rate_limit", {
      p_bucket: bucket,
      p_limit: limit,
      p_window_seconds: Math.max(1, Math.ceil(windowMs / 1000)),
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}
