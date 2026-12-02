import type { Handoff, Snapshot } from './types'
import { meta } from './workspace'

export function exportHandoff(run: Snapshot, handoff?: Handoff) {
  // 已签单导出始终附带封存的原结果与换算依据（锚点版本、指纹、选段）。
  const payload = {
    workspace: meta.title,
    exportedAt: new Date().toISOString(),
    run,
    handoff: handoff ?? null,
    conversionBasis: run.basis,
    selection: run.selection,
    candidates: run.result.findings.map(finding => ({
      anchor: finding.title,
      anchorId: finding.id,
      value: finding.value,
      detail: finding.detail,
    })),
  }
  const text = JSON.stringify(payload, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + run.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
