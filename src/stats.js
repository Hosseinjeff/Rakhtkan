// Headball statistics: what each finished match adds to the player's totals,
// the per-difficulty tally, the best result and the list of the last ten.

import { state, save } from './state.js';

export const MODE_LABEL = {
  easy: 'آسان', normal: 'معمولی', hard: 'سخت', local: 'دو نفره', team: 'تیمی'
};

/// Adds one finished match. `mode` is 'easy', 'normal' or 'hard' against the
/// computer, 'local' for two players on one phone, 'team' for a match with the
/// team-mate. `result` is the first player's: 'win', 'loss' or 'draw'.
export function recordMatch({ result, gf, ga, mode }) {
  const stats = state.headball;
  stats[result] += 1;
  stats.goalsFor += gf;
  stats.goalsAgainst += ga;
  if (stats.levels[mode]) stats.levels[mode][result] += 1;

  if (result === 'win') {
    const best = stats.best;
    const margin = gf - ga;
    if (!best || margin > best.gf - best.ga || (margin === best.gf - best.ga && gf > best.gf)) {
      stats.best = { gf, ga };
    }
  }
  stats.recent.push({ result, mode, gf, ga, at: Date.now() });
  if (stats.recent.length > 10) stats.recent.splice(0, stats.recent.length - 10);
  save();
}

/// Records one completed penalty shootout separately from Headball matches.
export function recordPenaltyMatch({ result, gf, ga, difficulty }) {
  const stats = state.penalties;
  stats[result] += 1;
  stats.goalsFor += gf;
  stats.goalsAgainst += ga;
  if (stats.levels[difficulty]) stats.levels[difficulty][result] += 1;
  stats.recent.push({ result, difficulty, gf, ga, at: Date.now() });
  if (stats.recent.length > 10) stats.recent.splice(0, stats.recent.length - 10);
  save();
}

export function totalMatches() {
  const { win, loss, draw } = state.headball;
  return win + loss + draw;
}
