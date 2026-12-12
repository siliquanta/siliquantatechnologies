import 'server-only';

// Opt-in diagnostics: never log SQL, arguments, session data or identity.
export async function portalTiming<T>(operation: string, run: () => Promise<T>): Promise<T> {
  if (process.env.PORTAL_PERF_LOG !== '1') return run();
  const start = performance.now();
  let ok = false;
  try {
    const result = await run();
    ok = true;
    return result;
  } finally {
    console.info('[portal-performance]', JSON.stringify({ operation, durationMs: Math.round(performance.now() - start), ok }));
  }
}
