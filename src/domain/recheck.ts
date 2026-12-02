import { evaluate } from './analysis'
import type { Item, RecheckStatus, Result, Snapshot } from '../core/types'

/** 结果签名：演算结论的完整确定性指纹，任何候选/明细/指标变化都会改变。 */
export function outcomeSignature(result: Result): string {
  return JSON.stringify(result)
}

/** 把一次换算结果压缩成可读的候选清单，例如“550 m（上游里程原点）、570 m（北岸导流槽端）”。 */
export function summarizeOutcome(result: Result): string {
  if (!result.findings.length) return '空号（0 个候选）'
  return result.findings
    .map(finding => `${finding.value}（${finding.title}）`)
    .join('、')
}

/** 描述旧结果与现行重算结果之间的变化，空号↔多解同样视为变化。 */
export function describeChange(oldResult: Result, freshResult: Result): string {
  const oldValues = oldResult.findings.map(finding => finding.value)
  const freshValues = freshResult.findings.map(finding => finding.value)
  if (!oldResult.findings.length && freshResult.findings.length) {
    return `原核对为空号，现行锚点下出现 ${freshResult.findings.length} 个同号候选：${freshValues.join('、')}`
  }
  if (oldResult.findings.length && !freshResult.findings.length) {
    return `原有的 ${oldResult.findings.length} 个候选在现行锚点下全部落空，变为空号`
  }
  if (oldValues.join('|') !== freshValues.join('|')) {
    return `候选结果由 ${oldValues.join('、')} 变为 ${freshValues.join('、')}`
  }
  return '演算结论的区段明细或指标依据发生变化'
}

/** 旧版快照没有 selection 字段时，从 inputs 标签尾部的 “ · <id>” 还原选段。 */
export function deriveSelection(run: Snapshot): string[] {
  if (Array.isArray(run.selection) && run.selection.length) return [...run.selection]
  return run.inputs
    .map(label => {
      const index = label.lastIndexOf(' · ')
      return index >= 0 ? label.slice(index + 3) : ''
    })
    .filter(Boolean)
}

export type Recheck = {
  status: RecheckStatus
  /** 原选段中在现行台账里已找不到的锚点 id */
  missingIds: string[]
  /** 按原查询、原选段用现行生效锚点重算的结果 */
  fresh: Result
  storedSignature: string
  freshSignature: string
  oldSummary: string
  freshSummary: string
  /** 面向页面的核对说明（可多条） */
  reasons: string[]
  /** 结果是否与封存结论一致 */
  unchanged: boolean
}

/**
 * 待签单核对：严格按该单保存的原查询（parameters）和原选段（selection），
 * 用“签发那一刻已生效”的锚点台账重新演算并与封存结果比对。
 */
export function recheckRun(run: Snapshot, activeAnchors: Item[]): Recheck {
  const selection = deriveSelection(run)
  const missingIds = selection.filter(id => !activeAnchors.some(anchor => anchor.id === id))
  const scopedAnchors = activeAnchors.filter(anchor => selection.includes(anchor.id))
  const fresh = evaluate(scopedAnchors, run.parameters)

  const storedSignature = outcomeSignature(run.result)
  const freshSignature = outcomeSignature(fresh)
  const resultChanged = storedSignature !== freshSignature

  const reasons: string[] = []
  let status: RecheckStatus = 'same'

  if (missingIds.length) {
    status = 'missing-basis'
    const names = missingIds.map(id => {
      const old = run.inputs.find(label => label.endsWith(' · ' + id))
      return old ? old.split(' · ').slice(0, -1).join(' · ') : id
    })
    reasons.push(`原选段中的锚点在现行台账已不存在，缺少换算依据：${names.join('、')}。`)
  }

  if (resultChanged) {
    if (status !== 'missing-basis') status = 'changed'
    reasons.push(describeChange(run.result, fresh))
  }

  if (status === 'same') {
    reasons.push('按原查询与原选段用现行生效锚点重算，结果与封存结论一致。')
  }

  return {
    status,
    missingIds,
    fresh,
    storedSignature,
    freshSignature,
    oldSummary: summarizeOutcome(run.result),
    freshSummary: summarizeOutcome(fresh),
    reasons,
    unchanged: status === 'same',
  }
}

/** 供页面展示的原查询文本。 */
export function formatParameters(parameters: Snapshot['parameters']): string {
  const mode = String(parameters.mode ?? '')
  const bank = String(parameters.bank ?? '')
  const query = Number(parameters.query)
  const end = Number(parameters.end)
  const queryLabel = mode === '桩号查实长' ? '查询名义桩号' : '查询实长'
  return `${mode} · ${bank} · ${queryLabel} ${Number.isFinite(query) ? query : '—'} m · 勘测终点 ${Number.isFinite(end) ? end : '—'} m`
}
