import type { Item } from '../core/types'

/**
 * 南湾补测后的成批更正资料（演示批次）。
 *
 * 更正要点（相对 v1 旧版台账）：
 * - KM02 北岸导流槽端：实长 540→560 m、起点桩号 620→540，原 +80 m 跳号改为搭接；
 * - KM03 南湾改线：实长 1100→1120 m、桩号 980→960；
 * - KM04 河汊合流处：实长 1580→1600 m，桩号维持 1570；
 * - KM01 与右岸 KM05/KM06 不在补测范围，保持原值。
 *
 * 按此批次切换后：
 * - 反查 K0+550 由“空档 0 解”变为 KM01/KM02 两个同号位置（空号变多解）；
 * - 实长 1280 m 的桩号由 K1+160 变为 K1+120；
 * - 反查 K1+025 仍为两解，但候选实长由 945/1145 变为 1045/1185。
 */
export const nanwanBatchAnchors: Item[] = [
  {
    id: 'KM01', name: '上游里程原点', group: '左岸',
    values: { start: 0, station: 0, bank: '左岸' },
    note: '南湾补测复核：原点锚点未动，现用桩号与实长同为零。',
  },
  {
    id: 'KM02', name: '北岸导流槽端', group: '左岸',
    values: { start: 560, station: 540, bank: '左岸' },
    note: '南湾补测成批更正：导流槽端实长 540→560 m，端桩 K0+620→K0+540；旧纸图跳号作废，附补测记录 NW-02。',
  },
  {
    id: 'KM03', name: '南湾改线', group: '左岸',
    values: { start: 1120, station: 960, bank: '左岸' },
    note: '南湾补测成批更正：改线起点实长 1100→1120 m，桩号退至 K0+960；断链证据 NW-2026-12-03。',
  },
  {
    id: 'KM04', name: '河汊合流处', group: '左岸',
    values: { start: 1600, station: 1570, bank: '左岸' },
    note: '南湾补测连带更正：合流处实长 1580→1600 m，起点桩号维持 K1+570。',
  },
  {
    id: 'KM05', name: '右岸放样起点', group: '右岸',
    values: { start: 0, station: 200, bank: '右岸' },
    note: '右岸不在南湾补测范围，独立原点锚点维持不变。',
  },
  {
    id: 'KM06', name: '右岸观景坡脚', group: '右岸',
    values: { start: 1250, station: 1440, bank: '右岸' },
    note: '右岸不在南湾补测范围，锚点维持不变。',
  },
]

export type RevisionBatch = {
  id: string
  code: string
  label: string
  name: string
  evidence: string
  anchors: Item[]
}

export const nanwanRevision: RevisionBatch = {
  id: 'batch-nanwan-2026-12',
  code: 'v2',
  label: '南湾补测新版台账',
  name: '南湾补测更正批次',
  evidence: '南湾补测断链证据包 NW-2026-12：成批更正 KM02、KM03、KM04 三处断链锚点；KM01 及右岸 KM05/KM06 维持原值。',
  anchors: nanwanBatchAnchors,
}
