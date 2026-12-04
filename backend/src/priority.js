/**
 * Mock AI priority score — deterministic, computed on read/create.
 *
 * Formula (0–100, rounded to the nearest integer, clamped to 0–100):
 *
 *   score = quantityScore + urgencyScore + overdueBoost
 *
 *   quantityScore (0–40)
 *     = 40 * min(quantity, 500) / 500
 *     Larger orders matter more. Capped at 500 units so one huge
 *     order cannot dominate the scale.
 *
 *   urgencyScore (0–40)
 *     = 40  if the order is overdue (dueDate < today)
 *     = 40 * max(0, (30 - daysUntilDue) / 30)  otherwise
 *     Due today scores ~40, due in 30+ days scores 0, linear in between.
 *     `daysUntilDue` is counted in whole calendar days (UTC dates).
 *
 *   overdueBoost (0–20)
 *     = 20  if overdue
 *     = 10  if due within 3 days (and not overdue)
 *     = 0   otherwise
 *     Overdue work is explicitly surfaced, rather than relying only
 *     on the urgency curve.
 *
 * Examples:
 *   qty 500, overdue            -> 40 + 40 + 20 = 100
 *   qty 250, due in 2 days      -> 20 + 37.3 + 10 = 67
 *   qty  10, due in 60 days     ->  0.8 + 0 + 0  = 1
 *
 * The score is a transparent heuristic, not a trained model. In a
 * production system it would be replaced by a model that also weighs
 * customer tier, machine availability, material stock and margin —
 * see DESIGN.md. It is computed, not stored, so the formula can
 * change without a data migration; the same function is used for
 * every read and every create response, so scores are consistent.
 */

function daysUntilDue(dueDate, now = new Date()) {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  // dueDate is YYYY-MM-DD; parse as a UTC calendar date, not local time.
  const [y, m, d] = String(dueDate).split('-').map(Number);
  const due = new Date(Date.UTC(y, m - 1, d));
  return Math.round((due.getTime() - today.getTime()) / 86400000);
}

function computePriorityScore(order, now = new Date()) {
  const quantity = Number(order.quantity) || 0;
  const days = daysUntilDue(order.dueDate, now);

  const quantityScore = 40 * (Math.min(quantity, 500) / 500);
  const urgencyScore = days < 0 ? 40 : 40 * Math.max(0, (30 - days) / 30);
  const overdueBoost = days < 0 ? 20 : days <= 3 ? 10 : 0;

  return Math.max(0, Math.min(100, Math.round(quantityScore + urgencyScore + overdueBoost)));
}

module.exports = { computePriorityScore, daysUntilDue };
