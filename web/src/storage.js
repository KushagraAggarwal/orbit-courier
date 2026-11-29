export function loadScores(storage) {
  try {
    const scores = JSON.parse(storage.getItem('orbit-courier-v1'));
    return scores && typeof scores === 'object' && !Array.isArray(scores) ? scores : {};
  } catch {
    return {};
  }
}

export function recordScore(scores, key, commands, storage) {
  const existing = scores[key];
  scores[key] = Number.isInteger(existing) && existing > 0 ? Math.min(existing, commands) : commands;
  try { storage.setItem('orbit-courier-v1', JSON.stringify(scores)); } catch {}
  return scores[key];
}
