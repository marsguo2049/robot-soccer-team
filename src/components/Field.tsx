import { useMemo } from 'react'
import { FIELD_W, FIELD_H, type Plan, type Vec } from '@/lib/engine'

export type Phase = 'idle' | 'moving' | 'playing' | 'done'

interface Props {
  plan: Plan | null
  phase: Phase
  moveT: number        // 0-1 球员跑位进度
  passIndex: number    // 当前进行到哪一步传球
  passT: number        // 0-1 当前传球/射门进度
  goalResult: 'goal' | 'miss' | null
  showLines: boolean
}

const VW = 900, VH = 620
const sx = (x: number) => 40 + (x / FIELD_W) * (VW - 80)
const sy = (y: number) => 40 + (y / FIELD_H) * (VH - 80)

export default function Field({ plan, phase, moveT, passIndex, passT, goalResult, showLines }: Props) {
  const ballPos: Vec = useMemo(() => {
    if (!plan) return { x: 20, y: FIELD_H / 2 }
    if (phase === 'done') return { x: FIELD_W, y: FIELD_H / 2 }
    if (phase === 'idle' || phase === 'moving') {
      const start = plan.players.reduce((a, p) => (p.slot.x < a.slot.x ? p : a), plan.players[0])
      const cur = phase === 'moving'
        ? { x: start.start.x + (start.slot.x - start.start.x) * moveT, y: start.start.y + (start.slot.y - start.start.y) * moveT }
        : start.start
      return cur
    }
    const step = plan.sequence[Math.min(passIndex, plan.sequence.length - 1)]
    const from = plan.players[step.from]
    const to: Vec = step.to === -1 ? { x: FIELD_W, y: FIELD_H / 2 } : plan.players[step.to].slot
    return { x: from.slot.x + (to.x - from.slot.x) * passT, y: from.slot.y + (to.y - from.slot.y) * passT }
  }, [plan, phase, moveT, passIndex, passT])

  const playerPos = (i: number): Vec => {
    if (!plan) return { x: 0, y: 0 }
    const p = plan.players[i]
    if (phase === 'idle') return p.start
    if (phase === 'moving') return { x: p.start.x + (p.slot.x - p.start.x) * moveT, y: p.start.y + (p.slot.y - p.start.y) * moveT }
    return p.slot
  }

  const posColor = (name: string) =>
    name.includes('S') || name.includes('F') ? '#f59e0b' : name.includes('M') ? '#22c55e' : '#38bdf8'

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="h-auto w-full select-none" role="img" aria-labelledby="field-title field-description">
      <title id="field-title">机器人足球进攻方案示意图</title>
      <desc id="field-description">蓝绿黄色为进攻机器人，红色为静态防守机器人；线段表示推荐的传球和射门路线。</desc>
      {/* 球场 */}
      <rect x={sx(0)} y={sy(0)} width={sx(FIELD_W) - sx(0)} height={sy(FIELD_H) - sy(0)} rx={8} fill="#15803d" />
      {/* 条纹 */}
      {Array.from({ length: 7 }).map((_, i) => (
        <rect key={i} x={sx((i * 2 * FIELD_W) / 14)} y={sy(0)} width={(sx(FIELD_W) - sx(0)) / 7} height={sy(FIELD_H) - sy(0)} fill="#16a34a" opacity={0.5} />
      ))}
      <g stroke="#ffffff" strokeWidth={2} fill="none" opacity={0.9}>
        <rect x={sx(0)} y={sy(0)} width={sx(FIELD_W) - sx(0)} height={sy(FIELD_H) - sy(0)} rx={8} />
        <line x1={sx(FIELD_W / 2)} y1={sy(0)} x2={sx(FIELD_W / 2)} y2={sy(FIELD_H)} />
        <circle cx={sx(FIELD_W / 2)} cy={sy(FIELD_H / 2)} r={sx(9.15) - sx(0)} />
        {/* 禁区 */}
        <rect x={sx(FIELD_W - 16.5)} y={sy(FIELD_H / 2 - 20)} width={sx(FIELD_W) - sx(FIELD_W - 16.5)} height={sy(FIELD_H / 2 + 20) - sy(FIELD_H / 2 - 20)} />
        <rect x={sx(FIELD_W - 5.5)} y={sy(FIELD_H / 2 - 9)} width={sx(FIELD_W) - sx(FIELD_W - 5.5)} height={sy(FIELD_H / 2 + 9) - sy(FIELD_H / 2 - 9)} />
        <rect x={sx(0)} y={sy(FIELD_H / 2 - 20)} width={sx(16.5) - sx(0)} height={sy(FIELD_H / 2 + 20) - sy(FIELD_H / 2 - 20)} />
      </g>
      {/* 球门 */}
      <rect x={sx(FIELD_W) - 2} y={sy(FIELD_H / 2 - 3.7)} width={14} height={sy(FIELD_H / 2 + 3.7) - sy(FIELD_H / 2 - 3.7)} fill="#fff" rx={3} />

      {/* 传球路线示意 */}
      {plan && showLines && phase !== 'idle' && plan.sequence.map((s, i) => {
        const a = plan.players[s.from].slot
        const b: Vec = s.to === -1 ? { x: FIELD_W, y: FIELD_H / 2 } : plan.players[s.to].slot
        const active = phase === 'playing' && i === passIndex
        const done = phase === 'done' || i < passIndex
        return (
          <g key={i}>
            <line x1={sx(a.x)} y1={sy(a.y)} x2={sx(b.x)} y2={sy(b.y)}
              stroke={s.to === -1 ? '#fbbf24' : '#e0f2fe'} strokeWidth={active ? 4 : 2}
              strokeDasharray={s.to === -1 ? '8 5' : 'none'} opacity={done || active ? 0.95 : 0.3} />
          </g>
        )
      })}

      {/* 防守机器人 */}
      {plan?.defenders.map(d => (
        <g key={d.id}>
          <circle cx={sx(d.pos.x)} cy={sy(d.pos.y)} r={13} fill="#dc2626" stroke="#7f1d1d" strokeWidth={2} />
          <rect x={sx(d.pos.x) - 5} y={sy(d.pos.y) - 3} width={10} height={6} rx={2} fill="#fecaca" />
        </g>
      ))}

      {/* 进攻机器人 */}
      {plan?.players.map((p, i) => {
        const pos = playerPos(i)
        const isShooter = phase !== 'idle' && plan.shooter === i
        return (
          <g key={p.id}>
            {p.isStar && (
              <text x={sx(pos.x)} y={sy(pos.y) - 22} textAnchor="middle" fontSize={18}>⭐</text>
            )}
            <circle cx={sx(pos.x)} cy={sy(pos.y)} r={15}
              fill={posColor(p.slotName)} stroke={p.isStar ? '#fde047' : '#0f172a'} strokeWidth={p.isStar ? 3.5 : 2} />
            <text x={sx(pos.x)} y={sy(pos.y) + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#0f172a">{p.name}</text>
            <text x={sx(pos.x)} y={sy(pos.y) + 28} textAnchor="middle" fontSize={10} fill="#e2e8f0" fontWeight={isShooter ? 800 : 500}>
              {p.slotName}{isShooter ? ' ⚽射手' : ''}
            </text>
          </g>
        )
      })}

      {/* 球 */}
      {plan && phase !== 'idle' && (
        <circle cx={sx(ballPos.x)} cy={sy(ballPos.y)} r={7} fill="#fff" stroke="#0f172a" strokeWidth={1.5} />
      )}

      {/* 进球/射偏提示 */}
      {phase === 'done' && goalResult && (
        <text x={VW / 2} y={70} textAnchor="middle" fontSize={44} fontWeight={900}
          fill={goalResult === 'goal' ? '#fde047' : '#fca5a5'} stroke="#0f172a" strokeWidth={1}>
          {goalResult === 'goal' ? '⚽ GOAL！进球！' : '❌ 射偏了…'}
        </text>
      )}

      <g transform={`translate(${sx(1.5)}, ${sy(FIELD_H) - 12})`} fontSize={11} fill="#e2e8f0">
        <circle cx={0} cy={0} r={6} fill="#38bdf8" /><text x={11} y={4}>进攻方</text>
        <circle cx={75} cy={0} r={6} fill="#dc2626" /><text x={86} y={4}>防守方</text>
        <line x1={150} y1={0} x2={175} y2={0} stroke="#e0f2fe" strokeWidth={2} /><text x={181} y={4}>推荐路线</text>
      </g>
    </svg>
  )
}
