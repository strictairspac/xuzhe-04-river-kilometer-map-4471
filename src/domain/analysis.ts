import type { Finding, Item, Parameters, Result } from '../core/types'

function stationName(value: number): string {
  return `K${Math.floor(value / 1000)}+${String(value % 1000).padStart(3, '0')}`
}

export function evaluate(items: Item[], p: Parameters): Result {
  const bank = String(p.bank)
  const reverse = p.mode === '桩号查实长'
  const terminal = Number(p.end)
  const query = Number(p.query)
  const markers = items.filter(item => item.values.bank === bank).map(item => ({
    id: item.id, name: item.name, start: Number(item.values.start), station: Number(item.values.station),
  })).sort((left, right) => left.start - right.start)
  const plot: Result['plot'] = {
    title: `${bank}断链锚点桩号`, unit: 'm', variant: 'line',
    marks: markers.map(marker => ({ label: marker.name, value: marker.station, limit: marker.start })),
  }

  const duplicate = markers.find((marker, index) => index > 0 && marker.start === markers[index - 1]?.start)
  if (!markers.length || duplicate || terminal < (markers.at(-1)?.start ?? Infinity)) {
    return {
      headline: '当前岸线无法换算',
      summary: duplicate ? `实长 ${duplicate.start} m 有重复锚点，请核对断链台账。`
        : '需为岸线保留至少一个锚点，且勘测终点应位于最后一条锚点或其下游。',
      metrics: [], findings: [], plot,
    }
  }

  const findings: Finding[] = []
  for (const [index, marker] of markers.entries()) {
    const next = markers[index + 1]
    const end = next?.start ?? terminal
    const actual = reverse ? marker.start + query - marker.station : query
    if (!(actual >= marker.start && (next ? actual < end : actual <= end))) continue
    const station = marker.station + actual - marker.start
    findings.push({
      id: marker.id, title: marker.name, tone: 'good',
      detail: `实长范围 ${marker.start}–${end} m${next ? '（右端按下个锚点）' : '（含终点）'}。起点桩号 ${stationName(marker.station)}。`,
      value: reverse ? `${actual} m` : stationName(station),
    })
  }

  return {
    headline: reverse ? `${stationName(query)} 有 ${findings.length} 个位置`
      : findings.length ? `${query} m 对应 ${findings[0]?.value}` : '实长不在勘测段内',
    summary: findings.length ? '同号候选在签单上分列，现场可按锚点名称复查。'
      : '在当前设置下未命中区段。可检查岸线、实长范围或跳号空档。',
    metrics: [
      { label: '命中区段', value: String(findings.length), detail: '按实长从上游到下游列出' },
      { label: '断链锚点', value: String(markers.length), detail: `查询岸线：${bank}` },
      { label: '勘测范围', value: `${markers[0]?.start}–${terminal} m`, detail: '从首个锚点直到约定终点' },
    ],
    findings,
    plot,
  }
}
