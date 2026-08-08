// Everyday OR：机器人足球静态进攻决策模型
// 这是教学用的简化模型，不是完整的多智能体控制或比赛级战术系统。

export interface Vec { x: number; y: number }

export const FIELD_W = 105
export const FIELD_H = 68
const GOAL: Vec = { x: FIELD_W, y: FIELD_H / 2 }
const MAX_PASSES = 3

export interface Player {
  id: number
  name: string
  speed: number
  passing: number
  shooting: number
  isStar: boolean
  start: Vec
  slot: Vec
  slotName: string
}

export interface Defender { id: number; pos: Vec }
export type ObjectiveMode = 'teamwork' | 'star' | 'fast' | 'custom'

export interface Params {
  nAttack: number
  formation: string
  starId: number
  mode: ObjectiveMode
  wTeam: number
  wStar: number
  wFast: number
  pressure: number
}

export interface PassStep { from: number; to: number }

export interface Metrics {
  passSuccess: number
  xg: number
  goalProbability: number
  timeToShot: number
  teamwork: number
  starTouch: number
  fastScore: number
  utility: number
}

export interface SearchStats {
  formations: number
  assignments: number
  routes: number
}

export interface Plan {
  players: Player[]
  defenders: Defender[]
  sequence: PassStep[]
  shooter: number
  formation: string
  pressure: number
  assignmentCost: number
  readyTime: number
  method: 'exact-enumeration' | 'greedy-baseline'
  metrics: Metrics
  searchStats: SearchStats
}

export interface ExperimentResult {
  optimized: Plan
  baseline: Plan
}

export interface SimulationResult {
  goals: number
  trials: number
  rate: number
  ciLow: number
  ciHigh: number
}

export const FORMATIONS: Record<number, Record<string, { name: string; pos: Vec }[]>> = {
  4: {
    '2-2': [
      { name: 'LB', pos: { x: 0.42, y: 0.22 } }, { name: 'RB', pos: { x: 0.42, y: 0.78 } },
      { name: 'LF', pos: { x: 0.68, y: 0.30 } }, { name: 'RF', pos: { x: 0.68, y: 0.70 } },
    ],
    '1-2-1': [
      { name: 'DM', pos: { x: 0.38, y: 0.50 } },
      { name: 'LM', pos: { x: 0.60, y: 0.25 } }, { name: 'RM', pos: { x: 0.60, y: 0.75 } },
      { name: 'ST', pos: { x: 0.78, y: 0.50 } },
    ],
  },
  5: {
    '2-2-1': [
      { name: 'LB', pos: { x: 0.40, y: 0.22 } }, { name: 'RB', pos: { x: 0.40, y: 0.78 } },
      { name: 'LM', pos: { x: 0.62, y: 0.30 } }, { name: 'RM', pos: { x: 0.62, y: 0.70 } },
      { name: 'ST', pos: { x: 0.80, y: 0.50 } },
    ],
    '1-2-2': [
      { name: 'DM', pos: { x: 0.38, y: 0.50 } },
      { name: 'LM', pos: { x: 0.58, y: 0.25 } }, { name: 'RM', pos: { x: 0.58, y: 0.75 } },
      { name: 'LS', pos: { x: 0.78, y: 0.35 } }, { name: 'RS', pos: { x: 0.78, y: 0.65 } },
    ],
    '2-1-2': [
      { name: 'LB', pos: { x: 0.40, y: 0.22 } }, { name: 'RB', pos: { x: 0.40, y: 0.78 } },
      { name: 'AM', pos: { x: 0.62, y: 0.50 } },
      { name: 'LS', pos: { x: 0.78, y: 0.35 } }, { name: 'RS', pos: { x: 0.78, y: 0.65 } },
    ],
  },
  6: {
    '2-3-1': [
      { name: 'LB', pos: { x: 0.38, y: 0.20 } }, { name: 'RB', pos: { x: 0.38, y: 0.80 } },
      { name: 'LM', pos: { x: 0.58, y: 0.22 } }, { name: 'CM', pos: { x: 0.56, y: 0.50 } }, { name: 'RM', pos: { x: 0.58, y: 0.78 } },
      { name: 'ST', pos: { x: 0.80, y: 0.50 } },
    ],
    '3-2-1': [
      { name: 'LB', pos: { x: 0.36, y: 0.20 } }, { name: 'CB', pos: { x: 0.34, y: 0.50 } }, { name: 'RB', pos: { x: 0.36, y: 0.80 } },
      { name: 'LM', pos: { x: 0.60, y: 0.32 } }, { name: 'RM', pos: { x: 0.60, y: 0.68 } },
      { name: 'ST', pos: { x: 0.80, y: 0.50 } },
    ],
    '2-2-2': [
      { name: 'LB', pos: { x: 0.38, y: 0.20 } }, { name: 'RB', pos: { x: 0.38, y: 0.80 } },
      { name: 'LM', pos: { x: 0.58, y: 0.30 } }, { name: 'RM', pos: { x: 0.58, y: 0.70 } },
      { name: 'LS', pos: { x: 0.78, y: 0.35 } }, { name: 'RS', pos: { x: 0.78, y: 0.65 } },
    ],
  },
}

const NAMES = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6']
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)

function mulberry(seed: number) {
  let a = seed
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function genRobots(n: number, starId: number, seed = 42): Player[] {
  const rng = mulberry(seed)
  return Array.from({ length: n }, (_, i) => {
    const isStar = i === starId
    return {
      id: i,
      name: NAMES[i],
      speed: +(4.5 + rng() * 2.5 + (isStar ? 1 : 0)).toFixed(1),
      passing: +Math.min(0.99, 0.68 + rng() * 0.2 + (isStar ? 0.12 : 0)).toFixed(2),
      shooting: +Math.min(0.99, 0.55 + rng() * 0.25 + (isStar ? 0.18 : 0)).toFixed(2),
      isStar,
      start: { x: 6 + rng() * 18, y: 8 + (i + 0.5) * (52 / n) + rng() * 4 },
      slot: { x: 0, y: 0 },
      slotName: '',
    }
  })
}

export function genDefenders(n: number, pressure: number, seed = 7): Defender[] {
  const rng = mulberry(seed)
  return Array.from({ length: n + 1 }, (_, id) => {
    const x = 45 + rng() * 45
    const y = 10 + rng() * 48
    return {
      id,
      pos: {
        x: x - pressure * 12,
        y: FIELD_H / 2 + (y - FIELD_H / 2) * (1 - pressure * 0.25),
      },
    }
  })
}

function slotCost(player: Player, slot: { name: string; pos: Vec }): number {
  const target = { x: slot.pos.x * FIELD_W, y: slot.pos.y * FIELD_H }
  const runTime = dist(player.start, target) / player.speed
  const forward = slot.name.includes('S') || slot.name.includes('F')
  const mismatch = forward ? (1 - player.shooting) * 2 : (1 - player.passing) * 1.2
  return runTime + mismatch
}

function assignmentTotal(players: Player[], slots: { name: string; pos: Vec }[], assign: number[]) {
  return assign.reduce((sum, slotIndex, playerIndex) => sum + slotCost(players[playerIndex], slots[slotIndex]), 0)
}

// 精确枚举 n! 个一一指派。n <= 6，因此最多 720 个完整指派。
export function assignSlotsExact(players: Player[], slots: { name: string; pos: Vec }[]) {
  const n = players.length
  let bestAssign: number[] = []
  let bestCost = Infinity
  let evaluated = 0
  const used = new Array(n).fill(false)
  const current = new Array(n).fill(-1)

  const visit = (playerIndex: number, partialCost: number) => {
    if (partialCost >= bestCost) return
    if (playerIndex === n) {
      evaluated++
      bestCost = partialCost
      bestAssign = [...current]
      return
    }
    for (let slotIndex = 0; slotIndex < n; slotIndex++) {
      if (used[slotIndex]) continue
      used[slotIndex] = true
      current[playerIndex] = slotIndex
      visit(playerIndex + 1, partialCost + slotCost(players[playerIndex], slots[slotIndex]))
      used[slotIndex] = false
    }
  }
  visit(0, 0)
  return { assign: bestAssign, cost: bestCost, evaluated }
}

// 教学基准：按当前最便宜的“球员—站位”组合依次锁定，不回溯。
export function assignSlotsGreedy(players: Player[], slots: { name: string; pos: Vec }[]) {
  const n = players.length
  const pairs: Array<[number, number, number]> = []
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) pairs.push([slotCost(players[i], slots[j]), i, j])
  pairs.sort((a, b) => a[0] - b[0])
  const assign = new Array(n).fill(-1)
  const playerUsed = new Array(n).fill(false)
  const slotUsed = new Array(n).fill(false)
  for (const [, playerIndex, slotIndex] of pairs) {
    if (!playerUsed[playerIndex] && !slotUsed[slotIndex]) {
      assign[playerIndex] = slotIndex
      playerUsed[playerIndex] = true
      slotUsed[slotIndex] = true
    }
  }
  return { assign, cost: assignmentTotal(players, slots, assign), evaluated: n * n }
}

function applyAssignment(players: Player[], slots: { name: string; pos: Vec }[], assign: number[]) {
  return players.map((player, i) => ({
    ...player,
    slot: { x: slots[assign[i]].pos.x * FIELD_W, y: slots[assign[i]].pos.y * FIELD_H },
    slotName: slots[assign[i]].name,
  }))
}

function pointSegDist(p: Vec, a: Vec, b: Vec): number {
  const lengthSquared = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
  if (lengthSquared === 0) return dist(p, a)
  const rawT = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / lengthSquared
  const t = Math.max(0, Math.min(1, rawT))
  return dist(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) })
}

export function passProbability(player: Player, from: Vec, to: Vec, defenders: Defender[], pressure: number) {
  let probability = player.passing * Math.exp(-dist(from, to) / 55)
  for (const defender of defenders) {
    const clearance = pointSegDist(defender.pos, from, to)
    if (clearance < 3.5) probability *= 0.55 + clearance / 10 + (1 - pressure) * 0.15
  }
  return Math.max(0.05, Math.min(0.99, probability))
}

export function shotProbability(player: Player, pos: Vec, defenders: Defender[], pressure: number) {
  const distance = dist(pos, GOAL)
  let probability = player.shooting * Math.exp(-distance / 28) * 1.15
  const blockers = defenders.filter(defender => pointSegDist(defender.pos, pos, GOAL) < 2.5).length
  probability *= Math.pow(0.72, blockers) * (1 - pressure * 0.25)
  return Math.max(0.01, Math.min(0.95, probability))
}

function objectiveWeights(params: Params) {
  if (params.mode === 'teamwork') return { team: 1, star: 0, fast: 0 }
  if (params.mode === 'star') return { team: 0, star: 1, fast: 0 }
  if (params.mode === 'fast') return { team: 0, star: 0, fast: 1 }
  return { team: params.wTeam, star: params.wStar, fast: params.wFast }
}

function evaluatePath(path: number[], players: Player[], defenders: Defender[], params: Params): Metrics {
  let passSuccess = 1
  let timeToShot = 0
  for (let i = 0; i < path.length - 1; i++) {
    const from = players[path[i]]
    const to = players[path[i + 1]]
    passSuccess *= passProbability(from, from.slot, to.slot, defenders, params.pressure)
    timeToShot += dist(from.slot, to.slot) / 14 + 0.35
  }
  const shooter = players[path[path.length - 1]]
  const xg = shotProbability(shooter, shooter.slot, defenders, params.pressure)
  timeToShot += dist(shooter.slot, GOAL) / 22

  const goalProbability = passSuccess * xg
  const teamwork = path.length / players.length
  const starTouch = path.some(index => players[index].isStar) ? 1 : 0
  const fastScore = Math.exp(-timeToShot / 6)
  const weights = objectiveWeights(params)
  const weightSum = weights.team + weights.star + weights.fast
  const preference = weightSum > 0
    ? (weights.team * teamwork + weights.star * starTouch + weights.fast * fastScore) / weightSum
    : goalProbability
  // 目标效用：保留基本得分机会，同时表达教学场景中的偏好。
  const utility = 0.65 * goalProbability + 0.35 * preference

  return { passSuccess, xg, goalProbability, timeToShot, teamwork, starTouch, fastScore, utility }
}

function sequenceFromPath(path: number[]): PassStep[] {
  const sequence: PassStep[] = []
  for (let i = 0; i < path.length - 1; i++) sequence.push({ from: path[i], to: path[i + 1] })
  sequence.push({ from: path[path.length - 1], to: -1 })
  return sequence
}

function better(candidate: Metrics, incumbent: Metrics | null) {
  if (!incumbent) return true
  if (candidate.utility > incumbent.utility + 1e-12) return true
  if (Math.abs(candidate.utility - incumbent.utility) <= 1e-12 && candidate.goalProbability > incumbent.goalProbability + 1e-12) return true
  return Math.abs(candidate.utility - incumbent.utility) <= 1e-12
    && Math.abs(candidate.goalProbability - incumbent.goalProbability) <= 1e-12
    && candidate.timeToShot < incumbent.timeToShot
}

// 枚举固定起点、最多三次传球、不重复触球的全部简单路线。
function enumerateRoutes(players: Player[], defenders: Defender[], params: Params) {
  const start = players.reduce((best, player, index) => player.slot.x < players[best].slot.x ? index : best, 0)
  let bestPath = [start]
  let bestMetrics: Metrics | null = null
  let evaluated = 0
  const used = new Set<number>([start])

  const visit = (path: number[]) => {
    const metrics = evaluatePath(path, players, defenders, params)
    evaluated++
    if (better(metrics, bestMetrics)) {
      bestMetrics = metrics
      bestPath = [...path]
    }
    if (path.length - 1 >= Math.min(MAX_PASSES, players.length - 1)) return
    for (let next = 0; next < players.length; next++) {
      if (used.has(next)) continue
      used.add(next)
      path.push(next)
      visit(path)
      path.pop()
      used.delete(next)
    }
  }
  visit([start])
  return { path: bestPath, metrics: bestMetrics!, evaluated }
}

// 基准路线：从同一起点直接射门，或只看一步传球后立即射门；按进球概率贪心选择。
function greedyOneStepRoute(players: Player[], defenders: Defender[], params: Params) {
  const start = players.reduce((best, player, index) => player.slot.x < players[best].slot.x ? index : best, 0)
  const paths = [[start], ...players.map((_, index) => index === start ? null : [start, index]).filter((path): path is number[] => path !== null)]
  let bestPath = paths[0]
  let bestMetrics = evaluatePath(bestPath, players, defenders, params)
  for (const path of paths.slice(1)) {
    const metrics = evaluatePath(path, players, defenders, params)
    if (metrics.goalProbability > bestMetrics.goalProbability) {
      bestPath = path
      bestMetrics = metrics
    }
  }
  return { path: bestPath, metrics: bestMetrics, evaluated: paths.length }
}

function readyTime(players: Player[]) {
  return Math.max(...players.map(player => dist(player.start, player.slot) / player.speed))
}

function makePlan(
  players: Player[], defenders: Defender[], formation: string, pressure: number,
  assignmentCost: number, method: Plan['method'], route: ReturnType<typeof enumerateRoutes>,
  searchStats: SearchStats,
): Plan {
  return {
    players,
    defenders,
    sequence: sequenceFromPath(route.path),
    shooter: route.path[route.path.length - 1],
    formation,
    pressure,
    assignmentCost,
    readyTime: readyTime(players),
    method,
    metrics: route.metrics,
    searchStats,
  }
}

export function optimize(params: Params, seed = 42): ExperimentResult {
  const basePlayers = genRobots(params.nAttack, params.starId, seed)
  const defenders = genDefenders(params.nAttack, params.pressure, seed + 1)
  const formationLibrary = FORMATIONS[params.nAttack]
  const candidates = params.formation === 'auto' ? Object.keys(formationLibrary) : [params.formation]
  const totalStats: SearchStats = { formations: candidates.length, assignments: 0, routes: 0 }
  let optimized: Plan | null = null

  for (const formation of candidates) {
    const slots = formationLibrary[formation]
    const assignment = assignSlotsExact(basePlayers, slots)
    const players = applyAssignment(basePlayers, slots, assignment.assign)
    const route = enumerateRoutes(players, defenders, params)
    totalStats.assignments += assignment.evaluated
    totalStats.routes += route.evaluated
    const plan = makePlan(players, defenders, formation, params.pressure, assignment.cost, 'exact-enumeration', route, { ...totalStats })
    if (!optimized || better(plan.metrics, optimized.metrics)) optimized = plan
  }

  optimized!.searchStats = totalStats
  const baselineSlots = formationLibrary[optimized!.formation]
  const baselineAssignment = assignSlotsGreedy(basePlayers, baselineSlots)
  const baselinePlayers = applyAssignment(basePlayers, baselineSlots, baselineAssignment.assign)
  const baselineRoute = greedyOneStepRoute(baselinePlayers, defenders, params)
  const baseline = makePlan(
    baselinePlayers,
    defenders,
    optimized!.formation,
    params.pressure,
    baselineAssignment.cost,
    'greedy-baseline',
    baselineRoute,
    { formations: 1, assignments: baselineAssignment.evaluated, routes: baselineRoute.evaluated },
  )
  return { optimized: optimized!, baseline }
}

export function simulate(plan: Plan, trials = 1000, seed = 99): SimulationResult {
  const rng = mulberry(seed)
  let goals = 0
  for (let trial = 0; trial < trials; trial++) {
    let attackAlive = true
    for (const step of plan.sequence) {
      if (step.to === -1) {
        const shooter = plan.players[step.from]
        if (rng() < shotProbability(shooter, shooter.slot, plan.defenders, plan.pressure)) goals++
      } else {
        const from = plan.players[step.from]
        const to = plan.players[step.to]
        if (rng() >= passProbability(from, from.slot, to.slot, plan.defenders, plan.pressure)) {
          attackAlive = false
          break
        }
      }
    }
    void attackAlive
  }
  const rate = goals / trials
  const z = 1.96
  const denominator = 1 + z * z / trials
  const centre = (rate + z * z / (2 * trials)) / denominator
  const margin = z * Math.sqrt((rate * (1 - rate) + z * z / (4 * trials)) / trials) / denominator
  return { goals, trials, rate, ciLow: Math.max(0, centre - margin), ciHigh: Math.min(1, centre + margin) }
}

// 动画只展示“传球均成功后”的射门，因此只抽样条件射门概率 xG。
export function sampleShot(plan: Plan, seed: number) {
  return mulberry(seed)() < plan.metrics.xg ? 'goal' as const : 'miss' as const
}
