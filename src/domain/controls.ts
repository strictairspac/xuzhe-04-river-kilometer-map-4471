import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {"key": "mode", "label": "换算方向", "type": "select", "options": ["实长转桩号", "桩号查实长"]},
  {"key": "bank", "label": "岸线", "type": "select", "options": ["左岸", "右岸"]},
  {"key": "query", "label": "查询里程", "type": "number", "unit": "m", "min": 0, "max": 100000, "step": 1},
  {"key": "end", "label": "勘测终点实长", "type": "number", "unit": "m", "min": 1, "max": 100000, "step": 1},
]

export const scenarios: Scenario[] = [
  {"name": "南湾样点", "description": "把现地测量的 1,280 m 换算为名义桩号。", "values": {"mode": "实长转桩号", "bank": "左岸", "query": 1280, "end": 2200}},
  {"name": "同号反查", "description": "反查 K1+025，保留两段都成立的真实位置。", "values": {"mode": "桩号查实长", "bank": "左岸", "query": 1025, "end": 2200}},
  {"name": "检查断链空档", "description": "反查 K0+550，核对向前跳号留下的缺口。", "values": {"mode": "桩号查实长", "bank": "左岸", "query": 550, "end": 2200}},
]
