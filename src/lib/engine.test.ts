import { describe, expect, it } from 'vitest'
import {
  FORMATIONS,
  assignSlotsExact,
  assignSlotsGreedy,
  genRobots,
  optimize,
  simulate,
  type Params,
} from './engine'

const params: Params = {
  nAttack: 5,
  formation: 'auto',
  starId: 1,
  mode: 'teamwork',
  wTeam: 1,
  wStar: 0.5,
  wFast: 0.5,
  pressure: 0.5,
}

describe('robot football decision engine', () => {
  it('exact assignment is never more expensive than the greedy assignment', () => {
    for (const n of [4, 5, 6]) {
      const players = genRobots(n, 1, 42)
      const slots = FORMATIONS[n][Object.keys(FORMATIONS[n])[0]]
      expect(assignSlotsExact(players, slots).cost).toBeLessThanOrEqual(assignSlotsGreedy(players, slots).cost + 1e-10)
    }
  })

  it('returns a deterministic, simple route with no more than three passes', () => {
    const first = optimize(params, 42).optimized
    const second = optimize(params, 42).optimized
    expect(first.formation).toBe(second.formation)
    expect(first.sequence).toEqual(second.sequence)
    expect(first.sequence.length - 1).toBeLessThanOrEqual(3)
    const touched = [first.sequence[0].from, ...first.sequence.filter(step => step.to >= 0).map(step => step.to)]
    expect(new Set(touched).size).toBe(touched.length)
  })

  it('keeps the analytic goal probability internally consistent', () => {
    const plan = optimize(params, 42).optimized
    expect(plan.metrics.goalProbability).toBeCloseTo(plan.metrics.passSuccess * plan.metrics.xg, 12)
    expect(plan.metrics.goalProbability).toBeGreaterThanOrEqual(0)
    expect(plan.metrics.goalProbability).toBeLessThanOrEqual(1)
  })

  it('Monte Carlo output converges toward the analytic probability', () => {
    const plan = optimize(params, 42).optimized
    const result = simulate(plan, 20_000, 123)
    expect(Math.abs(result.rate - plan.metrics.goalProbability)).toBeLessThan(0.02)
    expect(result.ciLow).toBeLessThanOrEqual(result.rate)
    expect(result.ciHigh).toBeGreaterThanOrEqual(result.rate)
  })
})
