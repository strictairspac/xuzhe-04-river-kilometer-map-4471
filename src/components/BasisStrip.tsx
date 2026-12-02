import { useWorkspace } from '../store'

/** 当前换算所依据的锚点版本；存在修订稿时明确提示修订期间仍用旧版。 */
export default function BasisStrip({ compact = false }: { compact?: boolean }) {
  const { ledgers, activeLedgerId } = useWorkspace()
  const active = ledgers.find(ledger => ledger.id === activeLedgerId)
    ?? ledgers.find(ledger => ledger.status === 'active')
    ?? ledgers[0]
  const draft = ledgers.find(ledger => ledger.status === 'draft')
  if (!active) return null
  return <div className={'basis-strip' + (compact ? ' compact' : '')} data-testid="basis-strip">
    <span className="basis-current" data-testid="active-basis">
      <span className="basis-dot" aria-hidden="true" />
      当前换算依据：<strong>{active.code} · {active.label}</strong>
      <small>{active.anchors.length} 个锚点{active.batch ? ' · ' + active.batch : ''}</small>
    </span>
    {draft && <span className="basis-draft" data-testid="draft-notice">
      修订稿 {draft.code}《{draft.label}》编辑中，修订期间换算仍照常用 {active.code} 旧版；切换后才一次性生效。
    </span>}
  </div>
}
