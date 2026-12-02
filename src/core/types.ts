export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack' }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'

/** 断链锚点台账的一个版本：旧版持续生效，修订稿成批更正后一次性切换。 */
export type LedgerStatus = 'active' | 'draft' | 'archived'
export type AnchorVersion = {
  id: string
  /** 版本号，如 v1 / v2 */
  code: string
  /** 页面显示名称，如“南湾补测新版台账” */
  label: string
  status: LedgerStatus
  createdAt: string
  activatedAt: string | null
  /** 批次名称（如“南湾补测更正批次”） */
  batch?: string
  /** 断链证据 / 更正说明 */
  evidence?: string
  anchors: Item[]
}

/** 演算（及签发）所依据的锚点版本快照引用。 */
export type BasisRef = {
  ledgerId: string
  code: string
  label: string
  batch?: string
  activatedAt: string | null
  fingerprint: string
  anchorCount: number
  /** 早期演算没有记录版本时的迁移标记 */
  legacy?: boolean
}

export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  /** 输入记录的可读标签（名称 · id），保留旧字段 */
  inputs: string[]
  /** 原查询选段：演算时勾选的锚点记录 id，签单核对按此还原选段 */
  selection: string[]
  /** 本次演算生效的换算依据（锚点版本） */
  basis: BasisRef
  result: Result
  /** 由哪一份待签单按原查询重算而来 */
  recalculatedFrom?: string
}
export type Handoff = { runId: string; at: string; note: string; basis?: BasisRef }
export type State = {
  /** 始终镜像当前生效版本的锚点，供换算页与索引页直接使用 */
  items: Item[]
  runs: Snapshot[]
  handoffs: Handoff[]
  role: Role
  ledgers: AnchorVersion[]
  activeLedgerId: string
}

/** 签单核对结论：一致可签 / 结果变化失效 / 选段依据缺失失效。 */
export type RecheckStatus = 'same' | 'changed' | 'missing-basis'
