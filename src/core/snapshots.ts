import { evaluate } from '../domain/analysis'
import { basisOf, fingerprintAnchors } from '../domain/ledger'
import type { AnchorVersion, BasisRef, Item, Parameters, Snapshot } from './types'

export function createSnapshot(
  items: Item[],
  values: Parameters,
  scenario: string,
  selection?: string[],
  ledger?: AnchorVersion,
  recalculatedFrom?: string,
): Snapshot {
  const inputs = items.map(item => item.name + ' · ' + item.id)
  const parameters = { ...values }
  // 新流程传入版本依据；旧的三参调用退化为按本次锚点内容生成的历史依据。
  const basis: BasisRef = ledger
    ? basisOf(ledger)
    : {
        ledgerId: 'legacy-ledger',
        code: 'v1',
        label: '历史断链台账',
        activatedAt: null,
        fingerprint: fingerprintAnchors(items),
        anchorCount: items.length,
        legacy: true,
      }
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    scenario, parameters, inputs,
    selection: [...(selection ?? items.map(item => item.id))],
    basis,
    result: evaluate(items, parameters),
    recalculatedFrom,
  }
}
