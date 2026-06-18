/* ==========================================================================
   Dino Neon Odyssey - Local Leaderboard Manager
   Reads and writes player grid records to localStorage
   ========================================================================== */

const Leaderboard = (() => {
  const STORAGE_KEY = 'dino_neon_leaderboard';
  const MAX_ENTRIES = 10;

  // Initialize with some arcade defaults if empty
  const defaultEntries = [
    { name: 'SYN', score: 10000, date: '2026-06-01' },
    { name: 'NEO', score: 7500, date: '2026-06-05' },
    { name: 'TRN', score: 5000, date: '2026-06-10' },
    { name: 'RUN', score: 3000, date: '2026-06-12' },
    { name: 'DN0', score: 1500, date: '2026-06-15' }
  ];

  function getLeaderboard() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Seed default records if empty
        localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultEntries));
        return defaultEntries;
      }
      return JSON.parse(raw).sort((a, b) => b.score - a.score);
    } catch (e) {
      console.error('Failed to read leaderboard from localStorage', e);
      return [];
    }
  }

  function checkHighScore(score) {
    if (score <= 0) return false;
    const entries = getLeaderboard();
    if (entries.length < MAX_ENTRIES) return true;
    // Qualifies if greater than the lowest score in leaderboard
    return score > entries[entries.length - 1].score;
  }

  function saveScore(name, score) {
    if (!name || name.trim() === '') name = 'AAA';
    name = name.toUpperCase().slice(0, 3);

    const entries = getLeaderboard();
    const newEntry = {
      name,
      score: Math.floor(score),
      date: new Date().toISOString().split('T')[0]
    };

    entries.push(newEntry);
    // Sort descending by score, slice to top MAX_ENTRIES
    const sorted = entries
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_ENTRIES);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
      return sorted;
    } catch (e) {
      console.error('Failed to save score to localStorage', e);
      return entries;
    }
  }

  function resetLeaderboard() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      return getLeaderboard();
    } catch (e) {
      console.error('Failed to reset leaderboard', e);
      return [];
    }
  }

  return {
    getLeaderboard,
    checkHighScore,
    saveScore,
    resetLeaderboard
  };
})();
