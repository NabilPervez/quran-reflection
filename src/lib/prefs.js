// Small persisted preferences that aren't part of the journal data
export const GOAL_OPTIONS = [0, 3, 5, 10, 20, 50];

export function getGoal() {
  try { const v = Number(localStorage.getItem("qr_goal")); return GOAL_OPTIONS.includes(v) ? v : 0; } catch { return 0; }
}
export function setGoal(v) {
  try { localStorage.setItem("qr_goal", String(v)); } catch { /* storage blocked */ }
}
