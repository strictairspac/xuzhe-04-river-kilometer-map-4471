import { useState } from 'react'
import { useWorkspace, workspace } from '../store'
import { nanwanRevision } from '../domain/revisions'
import { Button, StatusPill } from '../library'

const statusLabel = { active: '生效中', draft: '修订稿·未生效', archived: '已归档' } as const

export default function LedgerVersionBar({ viewId, onViewChange, editable }: {
  viewId: string
  onViewChange: (id: string) => void
  editable: boolean
}) {
  const { ledgers, activeLedgerId, role } = useWorkspace()
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)
  const [confirmSwitch, setConfirmSwitch] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const viewing = ledgers.find(ledger => ledger.id === viewId) ?? ledgers.find(ledger => ledger.id === activeLedgerId) ?? ledgers[0]
  const isDraft = viewing?.status === 'draft'
  const isActive = viewing?.status === 'active'

  function flash(tone: 'error' | 'ok', text: string) {
    setFeedback({ tone, text })
  }

  function handleCreateDraft() {
    setConfirmSwitch(false)
    setConfirmDiscard(false)
    const result = workspace.createDraft()
    if (result.error) return flash('error', result.error)
    if (result.ledgerId) onViewChange(result.ledgerId)
    flash('ok', '已从当前生效版本克隆修订稿。成批更正只写入修订稿，切换生效前换算仍照常用旧版。')
  }

  function handleApplyBatch() {
    if (!viewing) return
    const result = workspace.applyRevisionBatch(viewing.id, nanwanRevision)
    if (result.error) return flash('error', result.error)
    flash('ok', `已把「${nanwanRevision.name}」${nanwanRevision.anchors.length} 条锚点更正成批写入修订稿 ${viewing.code}；该稿尚未生效。`)
  }

  function handleActivate() {
    if (!viewing) return
    if (!confirmSwitch) {
      setConfirmSwitch(true)
      return
    }
    const result = workspace.activateLedger(viewing.id)
    setConfirmSwitch(false)
    if (result.error) return flash('error', result.error)
    if (result.ledgerId) onViewChange(result.ledgerId)
    flash('ok', `已一次性切换到 ${viewing.code}《${viewing.label}》：此后演算与签单核对一律以该生效版本为准，旧版归档保留。`)
  }

  function handleDiscard() {
    if (!viewing) return
    if (!confirmDiscard) {
      setConfirmDiscard(true)
      return
    }
    const result = workspace.discardDraft(viewing.id)
    setConfirmDiscard(false)
    if (result.error) return flash('error', result.error)
    onViewChange(activeLedgerId)
    flash('ok', '已放弃修订稿，当前仍使用生效中的旧版台账。')
  }

  return <section className="panel ledger-bar" data-testid="ledger-bar" aria-label="断链台账版本">
    <div className="ledger-bar-head">
      <div>
        <h2>断链台账版本</h2>
        <p>南湾补测的成批更正先写入修订稿；核对无误后一次性切换，修订期间换算照旧版执行。</p>
      </div>
      <div className="actions">
        {editable
          ? <Button className="small-button" data-testid="create-draft" onClick={handleCreateDraft}>新建修订版本</Button>
          : <StatusPill tone="neutral">当前身份只读台账</StatusPill>}
      </div>
    </div>

    <div className="ledger-tabs" role="tablist" aria-label="台账版本">
      {ledgers.map(ledger => <button
        key={ledger.id}
        type="button"
        role="tab"
        aria-selected={viewing.id === ledger.id}
        data-testid={'ledger-version-' + ledger.id}
        className={'ledger-tab' + (viewing.id === ledger.id ? ' active' : '')}
        onClick={() => { onViewChange(ledger.id); setConfirmSwitch(false); setConfirmDiscard(false); setFeedback(null) }}
      >
        <strong>{ledger.code} · {ledger.label}</strong>
        <span className="ledger-tab-meta">
          <StatusPill tone={ledger.status === 'active' ? 'good' : ledger.status === 'draft' ? 'warn' : 'neutral'}>
            {statusLabel[ledger.status]}
          </StatusPill>
          <small>{ledger.anchors.length} 条锚点</small>
        </span>
      </button>)}
    </div>

    {viewing && <div className={'ledger-view-note ' + (isDraft ? 'is-draft' : isActive ? 'is-active' : 'is-archived')} data-testid="ledger-view-note">
      <strong>{isDraft ? '修订稿（未生效）：' : isActive ? '现行生效版本：' : '归档版本：'}</strong>
      <span>{isDraft
        ? '此处的新增、编辑与成批更正只保存在修订稿中；桩号换算与签单核对仍使用生效旧版，直到点击“切换为现行版本”。'
        : isActive
          ? '表格中的编辑会立即作用于当前换算。建议通过“新建修订版本”成批更正后再一次性切换。'
          : '该版本已被替换并归档；已签单的换算依据仍随签单封存，不受影响。'}</span>
      {viewing.evidence && <em className="ledger-evidence" data-testid="ledger-evidence">断链证据：{viewing.evidence}</em>}
    </div>}

    {editable && isDraft && <div className="actions ledger-actions">
      <Button primary className="small-button" data-testid="apply-nanwan-batch" onClick={handleApplyBatch}>
        成批更正：载入南湾补测批次
      </Button>
      <Button primary className="small-button" data-testid="activate-ledger" onClick={handleActivate}>
        {confirmSwitch ? '确认一次性切换为新版？' : '切换为现行版本（一次性生效）'}
      </Button>
      <Button className="small-button" data-testid="discard-draft" onClick={handleDiscard}>
        {confirmDiscard ? '确认放弃该修订稿？' : '放弃修订'}
      </Button>
    </div>}
    {editable && !isDraft && !isActive && <p className="muted">归档版本仅供查阅，不能直接更正；如需修订请新建版本。</p>}
    {!editable && role !== 'operator' && <p className="muted">切换到录入员后可成批更正与切换台账版本；复核员可在签单页核对失效单并重算签发。</p>}

    {feedback && <p className={'feedback ledger-feedback ' + feedback.tone} role={feedback.tone === 'error' ? 'alert' : 'status'} data-testid="ledger-feedback">{feedback.text}</p>}
  </section>
}
