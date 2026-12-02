import { seedRecords } from './records'
import type { AnchorVersion, BasisRef, Item, State } from '../core/types'

export const LEGACY_LEDGER_ID = 'ledger-v1-initial'
export const DRAFT_PREFIX = 'ledger-draft-'

export function cloneAnchors(anchors: Item[]): Item[] {
  return structuredClone(anchors)
}

/** 锚点内容指纹：同一批锚点任何数值/名称变化都会改变指纹。 */
export function fingerprintAnchors(anchors: Item[]): string {
  const canonical = anchors
    .map(item => [
      item.id,
      item.name,
      item.group,
      item.note,
      item.values.bank ?? '',
      item.values.start ?? '',
      item.values.station ?? '',
    ].join('|'))
    .sort()
    .join(';;')
  let hash = 0x811c9dc5
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return 'fnv-' + (hash >>> 0).toString(16).padStart(8, '0')
}

export function basisOf(ledger: AnchorVersion): BasisRef {
  return {
    ledgerId: ledger.id,
    code: ledger.code,
    label: ledger.label,
    batch: ledger.batch,
    activatedAt: ledger.activatedAt,
    fingerprint: fingerprintAnchors(ledger.anchors),
    anchorCount: ledger.anchors.length,
  }
}

/** 首次打开（或旧版本存储迁移）时的初始状态：只有生效中的旧版台账。 */
export function createInitialState(): State {
  const now = new Date().toISOString()
  const ledgers: AnchorVersion[] = [{
    id: LEGACY_LEDGER_ID,
    code: 'v1',
    label: '断链台账·旧版',
    status: 'active',
    createdAt: now,
    activatedAt: now,
    batch: '初始断链台账',
    evidence: '上游下发的初版断链台账，含南湾改线初测锚点 KM01–KM06。',
    anchors: cloneAnchors(seedRecords),
  }]
  return {
    items: cloneAnchors(seedRecords),
    runs: [],
    handoffs: [],
    role: 'operator',
    ledgers,
    activeLedgerId: LEGACY_LEDGER_ID,
  }
}

export function activeLedgerOf(state: State): AnchorVersion {
  return state.ledgers.find(ledger => ledger.id === state.activeLedgerId)
    ?? state.ledgers.find(ledger => ledger.status === 'active')
    ?? state.ledgers[0]
}

export function draftLedgerOf(state: State): AnchorVersion | undefined {
  return state.ledgers.find(ledger => ledger.status === 'draft')
}

/** 下一个版本号：v1、v2…… */
export function nextLedgerCode(ledgers: AnchorVersion[]): string {
  let max = 0
  for (const ledger of ledgers) {
    const match = /^v(\d+)$/i.exec(ledger.code.trim())
    if (match) max = Math.max(max, Number(match[1]))
  }
  return 'v' + (max + 1)
}

export function createDraftLedger(active: AnchorVersion, ledgers: AnchorVersion[]): AnchorVersion {
  const now = new Date().toISOString()
  return {
    id: DRAFT_PREFIX + crypto.randomUUID(),
    code: nextLedgerCode(ledgers),
    label: '南湾补测新版台账',
    status: 'draft',
    createdAt: now,
    activatedAt: null,
    batch: '南湾补测更正批次（修订稿）',
    evidence: '从当前生效版本克隆，成批更正仅写入本修订稿；切换生效前换算仍使用旧版。',
    anchors: cloneAnchors(active.anchors),
  }
}

/** 把修订稿切换为唯一生效版本，旧版归档保留（已签单仍引用各自依据快照）。 */
export function activateLedgerState(state: State, ledgerId: string): State {
  const target = state.ledgers.find(ledger => ledger.id === ledgerId)
  if (!target || target.status === 'active') return state
  const now = new Date().toISOString()
  const ledgers = state.ledgers.map(ledger => {
    if (ledger.id === target.id) return { ...ledger, status: 'active' as const, activatedAt: ledger.activatedAt ?? now }
    if (ledger.status === 'active') return { ...ledger, status: 'archived' as const }
    return ledger
  })
  const activated = ledgers.find(ledger => ledger.id === target.id)!
  return { ...state, ledgers, activeLedgerId: activated.id, items: cloneAnchors(activated.anchors) }
}
