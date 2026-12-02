import { useState } from 'react'
import { meta } from '../core/workspace'
import { groupNames, matchingRecords } from '../core/records'
import { emptyRecord } from '../core/validation'
import type { Item } from '../core/types'
import { fields } from '../domain/records'
import { Button } from '../library'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead'
import RecordTable from '../components/RecordTable'
import RecordEditor from '../components/RecordEditor'
import LedgerVersionBar from '../components/LedgerVersionBar'
import BasisStrip from '../components/BasisStrip'

export default function Records() {
  const { items, role, ledgers, activeLedgerId } = useWorkspace()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [edited, setEdited] = useState<Item>()
  const [viewId, setViewId] = useState(activeLedgerId)
  const editable = role === 'operator'

  const viewingLedger = ledgers.find(ledger => ledger.id === viewId) ?? ledgers.find(ledger => ledger.id === activeLedgerId)
  const tableItems = viewingLedger?.anchors ?? items
  const visible = matchingRecords(tableItems, query, group)
  // 归档版本只读；生效版可直接维护，修订稿只改草稿。
  const tableEditable = editable && viewingLedger?.status !== 'archived'

  return <main>
    <SectionHead title={meta.modules[1]} hint="维护断链锚点台账：南湾补测后成批更正，修订稿切换前换算照旧版。">
      {tableEditable && <Button primary onClick={() => setEdited(emptyRecord(fields))}>新增记录</Button>}
    </SectionHead>
    <BasisStrip />
    <LedgerVersionBar viewId={viewingLedger?.id ?? activeLedgerId} onViewChange={setViewId} editable={editable} />
    <section className="panel">
      <div className="filters">
        <label className="field"><span>搜索记录</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="名称、分组、备注或字段值" /></label>
        <label className="field"><span>分组</span><select value={group} onChange={event => setGroup(event.target.value)}><option value="">全部分组</option>
          {groupNames(tableItems).map(name => <option key={name}>{name}</option>)}</select></label>
        <small>{visible.length} / {tableItems.length} 条</small>
      </div>
      <RecordTable items={visible} fields={fields} editable={tableEditable} onEdit={setEdited} />
    </section>
    {edited && tableEditable && <RecordEditor
      source={edited}
      onSave={item => workspace.save(item, viewingLedger?.id)}
      onRemove={id => workspace.remove(id, viewingLedger?.id)}
      onClose={() => setEdited(undefined)}
    />}
  </main>
}
