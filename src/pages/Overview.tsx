import { Link } from 'react-router-dom'
import { meta } from '../core/workspace'
import { evaluate } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { useWorkspace } from '../store'
import PlotPanel from '../components/PlotPanel'
import BasisStrip from '../components/BasisStrip'
import { recheckRun } from '../domain/recheck'

export default function Overview() {
  const { items, runs, handoffs, ledgers, activeLedgerId } = useWorkspace()
  const current = runs[0] || { result: evaluate(items, scenarios[0].values) }
  const active = ledgers.find(ledger => ledger.id === activeLedgerId) ?? ledgers.find(ledger => ledger.status === 'active') ?? ledgers[0]
  const invalidPending = runs.filter(run => !handoffs.some(handoff => handoff.runId === run.id))
    .filter(run => recheckRun(run, active?.anchors ?? items).status !== 'same').length
  const hasDraft = ledgers.some(ledger => ledger.status === 'draft')
  return <main>
    <section className="hero">
      <div className="hero-copy">
        <span className="hero-kicker">{meta.direction}</span>
        <h1>{meta.title.split('·').at(-1)}</h1>
        <p>{meta.intro}</p>
        <div className="actions">
          <Link className="app-link" to="/workbench">{meta.modules[2]} →</Link>
          <Link to="/records">{meta.modules[1]}</Link>
        </div>
      </div>
      <div className="hero-figure"><PlotPanel plot={current.result.plot} /></div>
    </section>
    <BasisStrip />
    <div className="overview-grid">
      <section className="panel"><h2>今日工作</h2><p>{meta.scenario}</p><ol className="inline-list">{meta.playbook.slice(0, 3).map(step => <li key={step}>{step}</li>)}</ol></section>
      <section className="panel"><h2>工作区进度</h2><p>{items.length} 条{meta.unit} · {runs.length} 份演算 · {handoffs.length} 份已签发交接凭证</p>
        <p className="overview-basis">当前换算依据：{active?.code} · {active?.label}{hasDraft ? '；存在未生效修订稿，修订期间照旧版换算' : ''}</p>
        {invalidPending > 0
          ? <p className="feedback" role="status">{invalidPending} 份待签单已随锚点修订失效，需按原查询重算后签发。</p>
          : <p className="muted">待签单核对一致，可在签单页照常签发。</p>}
        <Link className="app-link" to="/handoff">查看{meta.modules[3]}</Link>
        <br /><Link className="app-link" to="/records">管理断链台账版本 →</Link>
      </section>
    </div>
  </main>
}
