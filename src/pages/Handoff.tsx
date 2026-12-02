import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { activeLedgerOf } from '../domain/ledger'
import { formatParameters, recheckRun, type Recheck } from '../domain/recheck'
import { Button, StatusPill } from '../library'
import ResultPanel from '../components/ResultPanel'
import SectionHead from '../components/SectionHead'
import BasisStrip from '../components/BasisStrip'
import type { Snapshot } from '../core/types'

const stateText = {
  same: '可签发 · 核对一致',
  changed: '失效 · 结果已变化',
  'missing-basis': '失效 · 缺少依据',
} as const

function RunStateTag({ run, signed, check }: { run: Snapshot; signed: boolean; check?: Recheck }) {
  if (signed) return <span className="run-state-tag is-signed" data-testid={'run-state-' + run.id}><StatusPill tone="good">已签发</StatusPill></span>
  const tone = check?.status === 'same' ? 'good' : 'warn'
  const text = check ? stateText[check.status] : '待签发'
  return <span className={'run-state-tag ' + (check?.status === 'same' ? 'is-same' : 'is-invalid')} data-testid={'run-state-' + run.id}>
    <StatusPill tone={tone}>{text}</StatusPill>
  </span>
}

function BasisBlock({ run, activeCode }: { run: Snapshot; activeCode: string }) {
  return <dl className="basis-block" data-testid="basis-block">
    <div><dt>原查询</dt><dd>{formatParameters(run.parameters)}</dd></div>
    <div><dt>原选段</dt><dd>{run.selection.length} 条锚点记录（按演算时勾选的选段核对）</dd></div>
    <div><dt>原换算依据</dt><dd>
      <strong data-testid="run-basis">{run.basis.code} · {run.basis.label}</strong>
      <small>{run.basis.batch ?? '初始台账'}{run.basis.activatedAt ? ' · 生效于 ' + rowTime(run.basis.activatedAt) : ''}{run.basis.fingerprint ? ' · 指纹 ' + run.basis.fingerprint : ''}{run.basis.legacy ? ' · 历史记录' : ''}</small>
    </dd></div>
    <div><dt>签发时刻生效</dt><dd><strong data-testid="current-basis">{activeCode}</strong><small>跨标签页并发时，以点击签发那一刻已生效的版本为准</small></dd></div>
  </dl>
}

export default function Handoff() {
  const { runs, role, handoffs, ledgers, activeLedgerId } = useWorkspace()
  const [selected, setSelected] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const active = ledgers.find(ledger => ledger.id === activeLedgerId)
    ?? ledgers.find(ledger => ledger.status === 'active')
    ?? activeLedgerOf({ ledgers, activeLedgerId, items: [], runs: [], handoffs: [], role: 'operator' })

  const rechecks = useMemo(() => {
    const map = new Map<string, Recheck>()
    for (const run of runs) map.set(run.id, recheckRun(run, active.anchors))
    return map
  }, [runs, active])

  const run = runs.find(row => row.id === selected) ?? runs[0]
  const signed = run ? handoffs.find(handoff => handoff.runId === run.id) : undefined
  const check = run ? rechecks.get(run.id) : undefined

  const pending = runs.filter(row => !handoffs.some(handoff => handoff.runId === row.id))
  const sameCount = pending.filter(row => rechecks.get(row.id)?.status === 'same').length
  const invalidCount = pending.length - sameCount

  function choose(id: string) {
    setSelected(id)
    setNote('')
    setError('')
    setNotice('')
  }

  function handleSign() {
    if (!run) return
    const message = workspace.sign(run.id, note)
    setError(message)
    if (!message) {
      setNote('')
      setNotice('签单已签发，原结果与换算依据已封存，可导出凭证。')
    }
  }

  function handleRecalculate() {
    if (!run) return
    const result = workspace.recalculate(run.id)
    if (result.error) {
      setError(result.error)
      setNotice('')
      return
    }
    setError('')
    setNotice('已按原查询和原选段、用当前生效的 ' + active.code + ' 重算，新演算已加入历史；核对一致后即可签发。')
    if (result.runId) setSelected(result.runId)
    setNote('')
  }

  return <main>
    <SectionHead title={meta.modules[3]} hint="待签单按原查询与原选段对照现行锚点核对：一致可签，变化或缺依据即失效，重算后才能签。" />
    <BasisStrip compact />

    <div className="handoff-summary" data-testid="handoff-summary" aria-label="签单核对汇总">
      <span>待签单 <strong data-testid="summary-pending">{pending.length}</strong></span>
      <span className="tone-good">核对一致可签 <strong data-testid="summary-same">{sameCount}</strong></span>
      <span className="tone-warn">失效 <strong data-testid="summary-invalid">{invalidCount}</strong></span>
      <span>已签发封存 <strong data-testid="summary-signed">{handoffs.length}</strong></span>
    </div>

    {run ? <div className="work-grid handoff-grid">
      <div className="result-stack">
        <section className="panel"><h2>演算历史与签单核对</h2><div className="run-list">
          {runs.map(row => {
            const rowSigned = handoffs.find(handoff => handoff.runId === row.id)
            const rowCheck = rechecks.get(row.id)
            return <button key={row.id} className="run-choice" aria-pressed={run.id === row.id} data-testid={'handoff-row-' + row.id}
              onClick={() => choose(row.id)}>
              <span className="run-choice-top"><strong>{row.scenario}</strong>
                <RunStateTag run={row} signed={Boolean(rowSigned)} check={rowCheck} />
              </span>
              <small>{rowTime(row.at)} · {row.inputs.length} 条输入 · 依据 {row.basis.code}{row.recalculatedFrom ? ' · 重算单' : ''}</small>
            </button>
          })}
        </div></section>

        <section className="panel sign-panel" data-testid="sign-panel">
          <div className="actions sign-panel-head">
            <h2>签单核对与签发</h2>
            {signed
              ? <StatusPill tone="good" data-testid="sign-status">已签发</StatusPill>
              : check && <span data-testid="sign-status"><StatusPill tone={check.status === 'same' ? 'good' : 'warn'}>{stateText[check.status]}</StatusPill></span>}
          </div>

          <BasisBlock run={run} activeCode={active.code + ' · ' + active.label} />

          {signed ? <>
            <div className="signed-sealed" data-testid="signed-sealed">
              <p className="signed-note">{signed.note}<br /><small>{rowTime(signed.at)} 签发</small></p>
              <p className="muted">本单已封存签发时的演算结果与换算依据（{run.basis.code} · {run.basis.label}）；之后台账修订或切换都不改变本单。</p>
            </div>
            <div className="actions action-row">
              <Button primary onClick={() => exportHandoff(run, signed)}>导出签发凭证</Button>
            </div>
          </> : <>
            {check && <div className={'recheck-box ' + check.status} data-testid="recheck-box">
              <ul className="recheck-reasons" data-testid="recheck-reasons">
                {check.reasons.map((reason, index) => <li key={index}>{reason}</li>)}
              </ul>
              <div className="candidate-diff">
                <div><span>封存原结果</span><strong data-testid="old-summary">{check.oldSummary}</strong></div>
                <div><span>现行核对结果</span><strong data-testid="fresh-summary">{check.freshSummary}</strong></div>
              </div>
            </div>}

            {check?.status === 'same' ? <>
              <label className="field"><span>交接说明</span><textarea rows={3} data-testid="sign-note" disabled={role !== 'reviewer'} value={note} onChange={event => setNote(event.target.value)} placeholder="填写本次归档说明，例如：南湾补测前批次核对无误，同意签发。" /></label>
              <div className="actions action-row">
                <Button primary data-testid="sign-button" disabled={role !== 'reviewer'} onClick={handleSign}>签发签单</Button>
                <Button onClick={() => exportHandoff(run)} disabled={role === 'reader'}>导出演算 JSON</Button>
              </div>
              {role !== 'reviewer' && <p>请切换到复核员后签发；录入员可运行演算与重算。</p>}
            </> : <>
              <div className="invalid-actions">
                <p className="feedback" role="alert" data-testid="invalid-banner">
                  {check?.status === 'missing-basis'
                    ? '该签单缺少原选段的锚点依据，已标为失效，不能签发。请回到桩号换算按当前台账重新选段演算。'
                    : '该签单的换算结果相对签发时刻已生效锚点发生变化（空号变多解同样算变化），已标为失效，重算后才能签。'}
                </p>
                <div className="actions action-row">
                  <Button primary data-testid="recalculate-button" disabled={role === 'reader'} onClick={handleRecalculate}>按原查询重算</Button>
                  {check?.status === 'missing-basis' && <Link className="app-link" to="/workbench">前往桩号换算重新选段 →</Link>}
                  <Button onClick={() => exportHandoff(run)} disabled={role === 'reader'}>导出原演算 JSON</Button>
                </div>
                {role !== 'reviewer' && role !== 'reader' && <p className="muted">重算生成新单后，请切换到复核员签发。</p>}
              </div>
            </>}

            {error && <p className="feedback" role="alert" data-testid="sign-error">{error}</p>}
            {notice && <p className="feedback ok" role="status" data-testid="recalc-notice">{notice}</p>}
          </>}
        </section>
      </div>

      <div className="result-stack">
        {signed ? <>
          <h2 className="block-title">已封存的原演算结果</h2>
          <ResultPanel result={run.result} />
        </> : check?.status === 'same' ? <>
          <h2 className="block-title">原演算结果（核对一致）</h2>
          <ResultPanel result={run.result} />
        </> : <>
          <h2 className="block-title">封存的原演算结果（已失效，仅供对照）</h2>
          <ResultPanel result={run.result} />
          {check && <div className="fresh-result" data-testid="fresh-result">
            <h2 className="block-title">按现行生效锚点重算的结果</h2>
            <ResultPanel result={check.fresh} />
          </div>}
        </>}
      </div>
    </div> : <section className="empty">暂无结果。<Link className="app-link" to="/workbench">前往{meta.modules[2]}</Link></section>}
  </main>
}
