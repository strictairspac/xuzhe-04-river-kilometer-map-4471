import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {"key": "start", "label": "区段起点实长", "type": "number", "unit": "m", "min": 0, "max": 100000, "step": 1},
  {"key": "station", "label": "起点名义桩号", "type": "number", "unit": "m", "min": 0, "max": 100000, "step": 1},
  {"key": "bank", "label": "基准岸线", "type": "select", "options": ["左岸", "右岸"]},
]

export const seedRecords: Item[] = [
  {"id": "KM01", "name": "上游里程原点", "group": "左岸", "values": {"start": 0, "station": 0, "bank": "左岸"}, "note": "现用桩号原点，与实长同为零。"},
  {"id": "KM02", "name": "北岸导流槽端", "group": "左岸", "values": {"start": 540, "station": 620, "bank": "左岸"}, "note": "向前跳了 80 m 的名义里程。"},
  {"id": "KM03", "name": "南湾改线", "group": "左岸", "values": {"start": 1100, "station": 980, "bank": "左岸"}, "note": "保留改线前的下游一段桩号，和上段重合。"},
  {"id": "KM04", "name": "河汊合流处", "group": "左岸", "values": {"start": 1580, "station": 1570, "bank": "左岸"}, "note": "区间起点先切换到新桩号。"},
  {"id": "KM05", "name": "右岸放样起点", "group": "右岸", "values": {"start": 0, "station": 200, "bank": "右岸"}, "note": "旧围栏旁设置了独立原点。"},
  {"id": "KM06", "name": "右岸观景坡脚", "group": "右岸", "values": {"start": 1250, "station": 1440, "bank": "右岸"}, "note": "接入右岸改线的新名义里程。"},
]
