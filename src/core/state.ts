import { fields } from '../domain/records'
import { controls } from '../domain/controls'
import {
  createInitialState,
  activeLedgerOf,
  draftLedgerOf,
  createDraftLedger,
  activateLedgerState,
  cloneAnchors,
} from '../domain/ledger'
import { recheckRun, deriveSelection } from '../domain/recheck'
import type { RevisionBatch } from '../domain/revisions'
import { readState, writeState, readTabRole, writeTabRole, storageKey } from './storage'
import { createSnapshot } from './snapshots'
import { validateFields } from './validation'
import type { Handoff, Item, Parameters, Role, State } from './types'

export type RunActionResult = { error: string; runId?: string }
export type LedgerActionResult = { error: string; ledgerId?: string }

export function createWorkspace() {
  let current: State = readState() ?? createInitialState()
  // 演示身份按标签页独立保存，并发修订/签发时互不顶替。
  current = { ...current, role: readTabRole() }
  const observers = new Set<() => void>()

  function emit() {
    for (const refresh of observers) refresh()
  }

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      emit()
    }
    return error
  }

  /**
   * 跨标签页并发：其他标签页（或同一站点的另一个页面）写入后，
   * 本标签页立即以存储中最新的已提交状态为准；本标签页身份保留。
   */
  function adoptFromStorage(): State {
    const fresh = readState()
    if (fresh) {
      current = { ...fresh, role: current.role }
      emit()
    }
    return current
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', event => {
      if (event.key === storageKey || event.key === null) adoptFromStorage()
    })
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },

    role(role: Role) {
      writeTabRole(role)
      current = { ...current, role }
      emit()
    },

    /** 保存一条锚点记录；ledgerId 指向修订稿时只改草稿，不影响生效中的旧版换算。 */
    save(source: Item, ledgerId?: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const state = adoptFromStorage()
      const ledger = state.ledgers.find(item => item.id === (ledgerId ?? state.activeLedgerId)) ?? activeLedgerOf(state)
      const item: Item = {
        ...source,
        name: source.name.trim(),
        group: source.group.trim(),
        values: { ...source.values },
      }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error

      const exists = ledger.anchors.some(existing => existing.id === item.id)
      const anchors = exists
        ? ledger.anchors.map(existing => existing.id === item.id ? item : existing)
        : [...ledger.anchors, { ...item, id: item.id || crypto.randomUUID() }]
      const ledgers = state.ledgers.map(existing => existing.id === ledger.id ? { ...existing, anchors } : existing)
      const next: State = { ...state, ledgers }
      if (ledger.status === 'active') next.items = cloneAnchors(anchors)
      return commit(next)
    },

    remove(id: string, ledgerId?: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const state = adoptFromStorage()
      const ledger = state.ledgers.find(item => item.id === (ledgerId ?? state.activeLedgerId)) ?? activeLedgerOf(state)
      const anchors = ledger.anchors.filter(item => item.id !== id)
      const ledgers = state.ledgers.map(existing => existing.id === ledger.id ? { ...existing, anchors } : existing)
      const next: State = { ...state, ledgers }
      if (ledger.status === 'active') next.items = cloneAnchors(anchors)
      return commit(next)
    },

    /** 新建南湾补测修订稿（从当前生效版本克隆）；已有草稿时直接返回草稿 id。 */
    createDraft(): LedgerActionResult {
      if (current.role !== 'operator') return { error: '当前身份仅可更正断链锚点。' }
      const state = adoptFromStorage()
      const existing = draftLedgerOf(state)
      if (existing) return { error: '', ledgerId: existing.id }
      const draft = createDraftLedger(activeLedgerOf(state), state.ledgers)
      const error = commit({ ...state, ledgers: [...state.ledgers, draft] })
      return error ? { error } : { error: '', ledgerId: draft.id }
    },

    /** 把成批更正资料一次性写入指定修订稿（修订期间生效版本与换算不变）。 */
    applyRevisionBatch(ledgerId: string, batch: RevisionBatch): LedgerActionResult {
      if (current.role !== 'operator') return { error: '当前身份仅可更正断链锚点。' }
      const state = adoptFromStorage()
      const ledger = state.ledgers.find(item => item.id === ledgerId)
      if (!ledger) return { error: '修订稿不存在，请先新建修订版本。' }
      if (ledger.status !== 'draft') return { error: '成批更正只能写入修订稿，请先新建修订版本。' }
      const anchors = cloneAnchors(batch.anchors)
      const ledgers = state.ledgers.map(existing => existing.id === ledger.id
        ? { ...existing, batch: batch.name, evidence: batch.evidence, anchors }
        : existing)
      const error = commit({ ...state, ledgers })
      return error ? { error } : { error: '', ledgerId: ledger.id }
    },

    /** 一次性切换：修订稿成为唯一生效版本，旧版归档保留。 */
    activateLedger(ledgerId: string): LedgerActionResult {
      if (current.role !== 'operator') return { error: '请切换到录入员后再切换台账版本。' }
      const state = adoptFromStorage()
      const target = state.ledgers.find(item => item.id === ledgerId)
      if (!target) return { error: '台账版本不存在。' }
      if (target.status === 'active') return { error: '', ledgerId: target.id }
      const next = activateLedgerState(state, ledgerId)
      const error = commit(next)
      return error ? { error } : { error: '', ledgerId: target.id }
    },

    discardDraft(ledgerId: string): LedgerActionResult {
      if (current.role !== 'operator') return { error: '当前身份仅可管理断链台账版本。' }
      const state = adoptFromStorage()
      const ledger = state.ledgers.find(item => item.id === ledgerId)
      if (!ledger || ledger.status !== 'draft') return { error: '只能放弃修订稿。' }
      const error = commit({ ...state, ledgers: state.ledgers.filter(item => item.id !== ledgerId) })
      return error ? { error } : { error: '' }
    },

    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const state = adoptFromStorage()
      const ledger = activeLedgerOf(state)
      const items = ledger.anchors.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run = createSnapshot(items, parameters, scenario, selected, ledger)
        return commit({ ...state, runs: [run, ...state.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },

    /** 对失效待签单按原查询、原选段、现行生效锚点重算，生成一份新演算。 */
    recalculate(runId: string): RunActionResult {
      if (current.role === 'reader') return { error: '访客仅可查看已有结论。' }
      const state = adoptFromStorage()
      const source = state.runs.find(run => run.id === runId)
      if (!source) return { error: '这份演算记录已经不存在。' }
      if (state.handoffs.some(handoff => handoff.runId === runId)) {
        return { error: '已签发的签单保留原结果与换算依据，无需重算。' }
      }
      const ledger = activeLedgerOf(state)
      const selection = deriveSelection(source)
      const check = recheckRun(source, ledger.anchors)
      if (check.missingIds.length) {
        return { error: '原选段中有锚点已不在现行台账，缺少依据；请前往桩号换算重新选择记录演算。' }
      }
      const error = validateFields(controls, source.parameters)
      if (error) return { error }
      try {
        const rerun = createSnapshot(
          ledger.anchors.filter(item => selection.includes(item.id)),
          source.parameters,
          source.scenario + '（按原查询重算）',
          selection,
          ledger,
          source.id,
        )
        const commitError = commit({ ...state, runs: [rerun, ...state.runs] })
        return commitError ? { error: commitError } : { error: '', runId: rerun.id }
      } catch {
        return { error: '重算未完成，请检查现行台账和原查询参数。' }
      }
    },

    /**
     * 签发：以点击签发那一刻存储中已生效的锚点为准做最终核对。
     * 一致才写入交接凭证；变化或缺依据一律拒绝并把该单留在失效状态。
     */
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const state = adoptFromStorage()
      const run = state.runs.find(item => item.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (state.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'

      const ledger = activeLedgerOf(state)
      const check = recheckRun(run, ledger.anchors)
      if (check.status !== 'same') {
        emit()
        return check.status === 'missing-basis'
          ? '签发时刻的生效台账缺少该单原选段依据，签单已标为失效；请重新选段演算后再签发。'
          : '签发时刻已生效的锚点使该单结果发生变化（含空号变多解），签单已标为失效；请按原查询重算后再签发。'
      }

      const handoff: Handoff = { runId, at: new Date().toISOString(), note: note.trim(), basis: run.basis }
      return commit({ ...state, handoffs: [handoff, ...state.handoffs] })
    },
  }
}

export const workspace = createWorkspace()
