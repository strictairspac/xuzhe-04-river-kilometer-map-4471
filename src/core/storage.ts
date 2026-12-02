import { meta } from './workspace'
import { createInitialState, LEGACY_LEDGER_ID } from '../domain/ledger'
import type { AnchorVersion, BasisRef, Handoff, Snapshot, State } from './types'

export const storageKey = meta.slug + ':workspace:v1'
const roleKey = meta.slug + ':role'

/** 每个标签页独立记住演示身份，避免两个标签页切换身份时互相覆盖。 */
export function readTabRole(): State['role'] {
  try {
    const role = sessionStorage.getItem(roleKey)
    if (role === 'operator' || role === 'reviewer' || role === 'reader') return role
  } catch {
    /* 隐私模式等场景退化为默认身份 */
  }
  return 'operator'
}

export function writeTabRole(role: State['role']) {
  try {
    sessionStorage.setItem(roleKey, role)
  } catch {
    /* 忽略会话存储不可用 */
  }
}

function normalizeBasis(raw: unknown, fallbackLedgerId: string): BasisRef | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const basis = raw as Partial<BasisRef>
  if (typeof basis.ledgerId !== 'string' || typeof basis.code !== 'string') return undefined
  return {
    ledgerId: basis.ledgerId,
    code: basis.code,
    label: typeof basis.label === 'string' ? basis.label : basis.code,
    batch: typeof basis.batch === 'string' ? basis.batch : undefined,
    activatedAt: typeof basis.activatedAt === 'string' ? basis.activatedAt : null,
    fingerprint: typeof basis.fingerprint === 'string' ? basis.fingerprint : '',
    anchorCount: typeof basis.anchorCount === 'number' ? basis.anchorCount : 0,
    legacy: basis.legacy ?? false,
  }
}

function normalizeRun(raw: unknown, fallbackLedgerId: string): Snapshot | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const run = raw as Partial<Snapshot>
  if (typeof run.id !== 'string' || !run.result || typeof run.parameters !== 'object') return undefined
  const inputs = Array.isArray(run.inputs) ? run.inputs.filter((value): value is string => typeof value === 'string') : []
  const selection = Array.isArray(run.selection)
    ? run.selection.filter((value): value is string => typeof value === 'string')
    : inputs.map(label => {
        const index = label.lastIndexOf(' · ')
        return index >= 0 ? label.slice(index + 3) : ''
      }).filter(Boolean)
  const basis = normalizeBasis(run.basis, fallbackLedgerId) ?? {
    ledgerId: fallbackLedgerId,
    code: 'v1',
    label: '旧版断链台账（历史演算未记录依据）',
    activatedAt: null,
    fingerprint: '',
    anchorCount: 0,
    legacy: true,
  }
  return {
    id: run.id,
    at: typeof run.at === 'string' ? run.at : new Date().toISOString(),
    scenario: typeof run.scenario === 'string' ? run.scenario : '历史演算',
    parameters: run.parameters,
    inputs,
    selection,
    basis,
    result: run.result as Snapshot['result'],
    recalculatedFrom: typeof run.recalculatedFrom === 'string' ? run.recalculatedFrom : undefined,
  }
}

function normalizeLedger(raw: unknown): AnchorVersion | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const ledger = raw as Partial<AnchorVersion>
  if (typeof ledger.id !== 'string' || typeof ledger.code !== 'string' || !Array.isArray(ledger.anchors)) return undefined
  const status = ledger.status === 'draft' || ledger.status === 'archived' ? ledger.status : 'active'
  return {
    id: ledger.id,
    code: ledger.code,
    label: typeof ledger.label === 'string' ? ledger.label : ledger.code,
    status,
    createdAt: typeof ledger.createdAt === 'string' ? ledger.createdAt : new Date().toISOString(),
    activatedAt: typeof ledger.activatedAt === 'string' ? ledger.activatedAt : null,
    batch: typeof ledger.batch === 'string' ? ledger.batch : undefined,
    evidence: typeof ledger.evidence === 'string' ? ledger.evidence : undefined,
    anchors: ledger.anchors as AnchorVersion['anchors'],
  }
}

/** 读取并归一化浏览器状态；兼容最初只有 items/runs/handoffs 的 v1 快照。 */
export function readState(): State | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as unknown
    if (!raw || typeof raw !== 'object') return undefined
    const data = raw as Partial<State>
    if (!Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return undefined
    if (!['operator', 'reviewer', 'reader'].includes(data.role as string)) return undefined

    const migrated = createInitialState()
    let ledgers: AnchorVersion[] = []
    let activeLedgerId = typeof data.activeLedgerId === 'string' ? data.activeLedgerId : ''

    if (Array.isArray(data.ledgers) && data.ledgers.length) {
      ledgers = data.ledgers.map(normalizeLedger).filter((ledger): ledger is AnchorVersion => Boolean(ledger))
    }
    if (!ledgers.length) {
      // 旧存储：把现有 items 当作唯一生效的 v1 台账。
      ledgers = [{ ...migrated.ledgers[0], anchors: data.items as AnchorVersion['anchors'] }]
      activeLedgerId = LEGACY_LEDGER_ID
    }
    if (!ledgers.some(ledger => ledger.id === activeLedgerId)) {
      activeLedgerId = ledgers.find(ledger => ledger.status === 'active')?.id ?? ledgers[0].id
    }
    // 同一时间只允许一个生效版本：以 activeLedgerId 为准校正状态。
    ledgers = ledgers.map(ledger => ({
      ...ledger,
      status: ledger.id === activeLedgerId ? 'active' : ledger.status === 'draft' ? 'draft' : 'archived',
    }))

    const runs = data.runs
      .map(run => normalizeRun(run, activeLedgerId))
      .filter((run): run is Snapshot => Boolean(run))
    const handoffs = data.handoffs
      .filter((handoff): handoff is Handoff => Boolean(handoff) && typeof (handoff as Handoff).runId === 'string')
      .map(handoff => ({
        runId: handoff.runId,
        at: typeof handoff.at === 'string' ? handoff.at : new Date().toISOString(),
        note: typeof handoff.note === 'string' ? handoff.note : '',
        basis: normalizeBasis(handoff.basis, activeLedgerId),
      }))

    return {
      items: (ledgers.find(ledger => ledger.id === activeLedgerId)?.anchors ?? data.items) as State['items'],
      runs,
      handoffs,
      role: data.role as State['role'],
      ledgers,
      activeLedgerId,
    }
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
