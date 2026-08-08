import { useEffect, useRef, useState } from 'react'
import Field, { type Phase } from '@/components/Field'
import {
  FORMATIONS,
  optimize,
  sampleShot,
  simulate,
  type ExperimentResult,
  type ObjectiveMode,
  type Params,
  type Plan,
  type SimulationResult,
} from '@/lib/engine'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Slider } from '@/components/ui/slider'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dices,
  FlaskConical,
  Footprints,
  GitCompare,
  Info,
  Play,
  RotateCcw,
  Route,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Star,
  Target,
  Timer,
  Users,
  Zap,
} from 'lucide-react'

type SimState =
  | { kind: 'idle' }
  | { kind: 'computing' }
  | { kind: 'anim'; phase: Phase; moveT: number; passIndex: number; passT: number }
  | { kind: 'done'; goalResult: 'goal' | 'miss' }

interface SimBundle {
  optimized: SimulationResult
  baseline: SimulationResult
}

const pct = (value: number, digits = 1) => `${(value * 100).toFixed(digits)}%`

function routeLabel(plan: Plan) {
  const labels = [`R${plan.sequence[0].from + 1}`]
  for (const step of plan.sequence) labels.push(step.to === -1 ? '射门' : `R${step.to + 1}`)
  return labels.join(' → ')
}

export default function Home() {
  const [params, setParams] = useState<Params>({
    nAttack: 5,
    formation: 'auto',
    starId: 1,
    mode: 'teamwork',
    wTeam: 1,
    wStar: 0.5,
    wFast: 0.5,
    pressure: 0.5,
  })
  const [experiment, setExperiment] = useState<ExperimentResult | null>(null)
  const [simulations, setSimulations] = useState<SimBundle | null>(null)
  const [state, setState] = useState<SimState>({ kind: 'idle' })
  const [seed, setSeed] = useState(42)
  const raf = useRef(0)
  const solveTimer = useRef<number | null>(null)
  const plan = experiment?.optimized ?? null
  const computing = state.kind === 'computing'
  const animating = state.kind === 'anim'
  const animationActive = state.kind === 'anim'

  useEffect(() => {
    if (!animationActive || !plan) return
    const startedAt = performance.now()
    const moveDuration = 1250
    const stepDuration = 620

    const tick = (now: number) => {
      const elapsed = now - startedAt
      if (elapsed < moveDuration) {
        setState({ kind: 'anim', phase: 'moving', moveT: elapsed / moveDuration, passIndex: 0, passT: 0 })
      } else {
        const playElapsed = elapsed - moveDuration
        const passIndex = Math.floor(playElapsed / stepDuration)
        if (passIndex >= plan.sequence.length) {
          setState({ kind: 'done', goalResult: sampleShot(plan, seed + 1001) })
          return
        }
        setState({
          kind: 'anim',
          phase: 'playing',
          moveT: 1,
          passIndex,
          passT: (playElapsed % stepDuration) / stepDuration,
        })
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [animationActive, plan, seed])

  const clearExperiment = () => {
    cancelAnimationFrame(raf.current)
    if (solveTimer.current !== null) window.clearTimeout(solveTimer.current)
    solveTimer.current = null
    setExperiment(null)
    setSimulations(null)
    setState({ kind: 'idle' })
  }

  const changeParams = (update: (current: Params) => Params) => {
    clearExperiment()
    setParams(update)
  }

  const run = () => {
    setState({ kind: 'computing' })
    solveTimer.current = window.setTimeout(() => {
      const result = optimize(params, seed)
      setExperiment(result)
      setSimulations({
        optimized: simulate(result.optimized, 1000, seed + 5),
        baseline: simulate(result.baseline, 1000, seed + 6),
      })
      setState({ kind: 'anim', phase: 'moving', moveT: 0, passIndex: 0, passT: 0 })
      solveTimer.current = null
    }, 60)
  }

  const newScenario = () => {
    clearExperiment()
    setSeed(current => current + 1)
  }

  const fieldPhase: Phase = state.kind === 'anim' ? state.phase : state.kind === 'done' ? 'done' : 'idle'
  const utilityDelta = experiment ? experiment.optimized.metrics.utility - experiment.baseline.metrics.utility : 0
  const goalDelta = experiment ? experiment.optimized.metrics.goalProbability - experiment.baseline.metrics.goalProbability : 0

  return (
    <div className="min-h-screen bg-[#07110d] text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-10">
        <header className="mb-7 space-y-4">
          <Badge className="border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/10">
            Everyday OR · 生活里的运筹学
          </Badge>
          <div className="max-w-4xl space-y-3">
            <h1 className="text-3xl font-black tracking-tight md:text-5xl">
              机器人足球进攻决策实验室
            </h1>
            <p className="max-w-3xl text-sm leading-6 text-slate-300 md:text-base">
              在一个简化的静态进攻回合中，决定谁去哪个站位、球经过谁、由谁射门。
              小规模精确枚举给出当前模型内的推荐方案，再与简单启发式基准及蒙特卡洛仿真对照。
            </p>
          </div>
          <div className="grid gap-2 text-xs text-slate-300 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [Target, '生活场景', '一组机器人如何组织一次进攻'],
              [Route, '决策', '队形、站位指派与传球路线'],
              [Sparkles, '目标', '得分机会与战术偏好的折中'],
              [ShieldAlert, '约束', '一人一位、固定起点、至多 3 次传球'],
            ].map(([Icon, title, text]) => {
              const ItemIcon = Icon as typeof Target
              return (
                <div key={title as string} className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
                  <div className="mb-1 flex items-center gap-2 font-semibold text-slate-100">
                    <ItemIcon className="h-4 w-4 text-emerald-400" />{title as string}
                  </div>
                  <p className="text-slate-400">{text as string}</p>
                </div>
              )
            })}
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <Card className="h-fit border-white/10 bg-[#0c1b15] text-slate-100 lg:sticky lg:top-6">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <SlidersHorizontal className="h-5 w-5 text-emerald-400" /> 场景与偏好
              </CardTitle>
              <p className="text-xs text-slate-400">场景编号 #{seed}；能力和防守位置由该编号复现。</p>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>进攻机器人数</span><Badge variant="secondary">{params.nAttack} 台</Badge>
                </div>
                <Slider min={4} max={6} step={1} value={[params.nAttack]}
                  onValueChange={value => changeParams(current => ({
                    ...current,
                    nAttack: value[0],
                    starId: Math.min(current.starId, value[0] - 1),
                    formation: 'auto',
                  }))} />
              </div>

              <div className="space-y-2">
                <span className="text-sm">候选队形</span>
                <Select value={params.formation} onValueChange={formation => changeParams(current => ({ ...current, formation }))}>
                  <SelectTrigger className="border-slate-600 bg-slate-900/60"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">枚举当前人数的全部队形</SelectItem>
                    {Object.keys(FORMATIONS[params.nAttack]).map(formation => (
                      <SelectItem key={formation} value={formation}>{formation}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <span className="flex items-center gap-1 text-sm"><Star className="h-4 w-4 text-amber-300" /> 核心机器人</span>
                <Select value={String(params.starId)} onValueChange={value => changeParams(current => ({ ...current, starId: +value }))}>
                  <SelectTrigger className="border-slate-600 bg-slate-900/60"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="-1">无（全员同等能力生成规则）</SelectItem>
                    {Array.from({ length: params.nAttack }).map((_, index) => (
                      <SelectItem key={index} value={String(index)}>R{index + 1}（能力参数加成）</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <span className="text-sm">战术偏好</span>
                <Tabs value={params.mode} onValueChange={value => changeParams(current => ({ ...current, mode: value as ObjectiveMode }))}>
                  <TabsList className="grid h-auto grid-cols-2 bg-slate-900/70">
                    <TabsTrigger value="teamwork" className="py-1.5 text-xs"><Users className="mr-1 h-3.5 w-3.5" />多人参与</TabsTrigger>
                    <TabsTrigger value="star" className="py-1.5 text-xs"><Star className="mr-1 h-3.5 w-3.5" />核心参与</TabsTrigger>
                    <TabsTrigger value="fast" className="py-1.5 text-xs"><Zap className="mr-1 h-3.5 w-3.5" />快速完成</TabsTrigger>
                    <TabsTrigger value="custom" className="py-1.5 text-xs">自定义</TabsTrigger>
                  </TabsList>
                </Tabs>
                {params.mode === 'custom' && (
                  <div className="space-y-3 border-t border-slate-700 pt-3">
                    {([
                      ['多人参与', 'wTeam'], ['核心参与', 'wStar'], ['快速完成', 'wFast'],
                    ] as const).map(([label, key]) => (
                      <div key={key} className="space-y-1">
                        <div className="flex justify-between text-xs text-slate-400"><span>{label}</span><span>{params[key].toFixed(1)}</span></div>
                        <Slider min={0} max={2} step={0.1} value={[params[key]]}
                          onValueChange={value => changeParams(current => ({ ...current, [key]: value[0] }))} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>对手逼抢强度</span><Badge variant="secondary">{pct(params.pressure, 0)}</Badge>
                </div>
                <Slider min={0} max={1} step={0.05} value={[params.pressure]}
                  onValueChange={value => changeParams(current => ({ ...current, pressure: value[0] }))} />
              </div>

              <div className="flex gap-2 pt-1">
                <Button className="flex-1 bg-emerald-600 text-white hover:bg-emerald-500" onClick={run} disabled={computing || animating}>
                  <Play className="mr-1 h-4 w-4" />
                  {computing ? '枚举中…' : animating ? '演示中…' : experiment ? '重新运行' : '运行实验'}
                </Button>
                <Button variant="outline" className="border-slate-600 bg-transparent" onClick={newScenario} title="生成可复现的新场景">
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-[11px] leading-4 text-slate-500">
                “核心机器人”只是提高生成的速度、传球和射门参数，不代表真实硬件性能。
              </p>
            </CardContent>
          </Card>

          <main className="space-y-4">
            <Card className="overflow-hidden border-white/10 bg-[#0c1b15]">
              <CardContent className="relative p-3">
                {computing && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-lg bg-[#07110d]/80">
                    <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-400 border-t-transparent" />
                    <p className="text-sm font-medium text-emerald-300">正在枚举当前小规模实例…</p>
                  </div>
                )}
                <Field
                  plan={plan}
                  phase={fieldPhase}
                  moveT={state.kind === 'anim' ? state.moveT : 0}
                  passIndex={state.kind === 'anim' ? state.passIndex : 0}
                  passT={state.kind === 'anim' ? state.passT : 0}
                  goalResult={state.kind === 'done' ? state.goalResult : null}
                  showLines
                />
                {!plan && !computing && (
                  <div className="py-3 text-center text-sm text-slate-500">设置场景后运行实验，查看推荐站位与进攻路线。</div>
                )}
              </CardContent>
            </Card>

            {experiment && simulations && (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[
                    [Target, '解析进球概率', pct(experiment.optimized.metrics.goalProbability), '传球成功率 × 条件射门概率'],
                    [Dices, '仿真进球率', pct(simulations.optimized.rate), `95% CI ${pct(simulations.optimized.ciLow)}–${pct(simulations.optimized.ciHigh)}`],
                    [Timer, '接球至射门', `${experiment.optimized.metrics.timeToShot.toFixed(1)} s`, '不含跑位准备时间'],
                    [Users, '参与机器人', `${Math.round(experiment.optimized.metrics.teamwork * params.nAttack)} / ${params.nAttack}`, '包括最终射手'],
                  ].map(([Icon, label, value, note]) => {
                    const MetricIcon = Icon as typeof Target
                    return (
                      <Card key={label as string} className="border-white/10 bg-[#0c1b15] text-slate-100">
                        <CardContent className="p-4">
                          <MetricIcon className="mb-3 h-4 w-4 text-emerald-400" />
                          <p className="text-xs text-slate-400">{label as string}</p>
                          <p className="mt-1 text-xl font-bold">{value as string}</p>
                          <p className="mt-1 text-[10px] text-slate-500">{note as string}</p>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>

                <Card className="border-white/10 bg-[#0c1b15] text-slate-100">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-lg">当前模型的推荐方案</CardTitle>
                      <div className="flex flex-wrap gap-2">
                        <Badge className="bg-emerald-700">队形 {experiment.optimized.formation}</Badge>
                        <Badge variant="outline" className="border-slate-500">{routeLabel(experiment.optimized)}</Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
                    <div className="rounded-lg bg-white/[0.035] p-3">
                      <p className="mb-1 text-xs text-slate-500">站位准备</p>
                      <p>{experiment.optimized.readyTime.toFixed(1)} s（最慢机器人）</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.035] p-3">
                      <p className="mb-1 text-xs text-slate-500">条件指标</p>
                      <p>传球 {pct(experiment.optimized.metrics.passSuccess)} · xG {pct(experiment.optimized.metrics.xg)}</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.035] p-3">
                      <p className="mb-1 text-xs text-slate-500">搜索规模</p>
                      <p>{experiment.optimized.searchStats.formations} 队形 · {experiment.optimized.searchStats.assignments} 完整指派 · {experiment.optimized.searchStats.routes} 路线</p>
                    </div>
                    <p className="sm:col-span-3 text-xs leading-5 text-slate-400">
                      动画用于解释推荐路线，并假设传球均成功后抽样一次射门结果；整次进攻的成功率请以解析值和 1,000 次仿真为准。
                    </p>
                  </CardContent>
                </Card>

                <Card className="overflow-hidden border-white/10 bg-[#0c1b15] text-slate-100">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg"><GitCompare className="h-5 w-5 text-emerald-400" /> 与简单基准策略比较</CardTitle>
                    <p className="text-xs text-slate-400">基准使用同一队形，按局部最低成本贪心分配站位，并只比较直接射门或一次传球后射门。</p>
                  </CardHeader>
                  <CardContent className="overflow-x-auto p-0">
                    <table className="w-full min-w-[700px] text-left text-sm">
                      <thead className="border-y border-white/10 bg-white/[0.025] text-xs text-slate-400">
                        <tr>
                          <th className="px-5 py-3 font-medium">策略</th>
                          <th className="px-5 py-3 font-medium">路线</th>
                          <th className="px-5 py-3 font-medium">解析进球概率</th>
                          <th className="px-5 py-3 font-medium">仿真进球率</th>
                          <th className="px-5 py-3 font-medium">目标效用</th>
                          <th className="px-5 py-3 font-medium">站位成本</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-white/10">
                          <td className="px-5 py-4 font-semibold text-emerald-300">精确枚举方案</td>
                          <td className="px-5 py-4">{routeLabel(experiment.optimized)}</td>
                          <td className="px-5 py-4">{pct(experiment.optimized.metrics.goalProbability)}</td>
                          <td className="px-5 py-4">{pct(simulations.optimized.rate)}</td>
                          <td className="px-5 py-4">{experiment.optimized.metrics.utility.toFixed(3)}</td>
                          <td className="px-5 py-4">{experiment.optimized.assignmentCost.toFixed(2)}</td>
                        </tr>
                        <tr>
                          <td className="px-5 py-4 font-semibold text-slate-300">贪心一步基准</td>
                          <td className="px-5 py-4">{routeLabel(experiment.baseline)}</td>
                          <td className="px-5 py-4">{pct(experiment.baseline.metrics.goalProbability)}</td>
                          <td className="px-5 py-4">{pct(simulations.baseline.rate)}</td>
                          <td className="px-5 py-4">{experiment.baseline.metrics.utility.toFixed(3)}</td>
                          <td className="px-5 py-4">{experiment.baseline.assignmentCost.toFixed(2)}</td>
                        </tr>
                      </tbody>
                    </table>
                    <div className="border-t border-white/10 px-5 py-3 text-xs text-slate-400">
                      目标效用差：<span className={utilityDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{utilityDelta >= 0 ? '+' : ''}{utilityDelta.toFixed(3)}</span>
                      <span className="mx-2">·</span>
                      解析进球概率差：<span className={goalDelta >= 0 ? 'text-emerald-300' : 'text-amber-300'}>{goalDelta >= 0 ? '+' : ''}{pct(goalDelta)}</span>
                      <span className="ml-2">（偏好多人/核心/速度时，进球概率不一定单调提高。）</span>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            <section className="grid gap-3 md:grid-cols-3">
              {[
                [Footprints, '精确搜索', '对 4–6 台机器人的一一指派空间做分支定界，并枚举固定起点、最多三次传球的无重复路线。这里的“精确”仅针对这个有限候选集。'],
                [Zap, '启发式基准', '贪心站位只看当前最低局部成本；一步进攻只比较直接射门与一次传球。它快速、易懂，但没有最优性保证。'],
                [FlaskConical, '蒙特卡洛仿真', '把同一组传球概率和条件射门概率重复抽样 1,000 次，用于观察随机波动，并报告 95% Wilson 区间。'],
              ].map(([Icon, title, text]) => {
                const MethodIcon = Icon as typeof Footprints
                return (
                  <Card key={title as string} className="border-white/10 bg-white/[0.025] text-slate-100">
                    <CardContent className="p-4">
                      <MethodIcon className="mb-3 h-5 w-5 text-emerald-400" />
                      <h2 className="mb-2 font-semibold">{title as string}</h2>
                      <p className="text-xs leading-5 text-slate-400">{text as string}</p>
                    </CardContent>
                  </Card>
                )
              })}
            </section>

            <Card className="border-amber-400/20 bg-amber-400/[0.045] text-slate-100">
              <CardContent className="flex gap-3 p-4">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                <div>
                  <h2 className="mb-1 text-sm font-semibold text-amber-100">能力边界</h2>
                  <p className="text-xs leading-5 text-slate-400">
                    概率公式和机器人能力是教学用合成参数，尚未用真实 RoboCup 数据校准；模型不含连续运动规划、碰撞、实时传感、对手响应、控球切换或多回合比赛状态。
                    因此结果适合解释 OR 思维与算法比较，不应直接部署到真实机器人。
                  </p>
                </div>
              </CardContent>
            </Card>
          </main>
        </div>
      </div>
    </div>
  )
}
