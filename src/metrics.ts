export type MetricKey = 'cpu' | 'memory' | 'storage' | 'upload' | 'download'
export type HistoryKey = Exclude<MetricKey, 'storage'>
export interface MetricSample extends Record<HistoryKey, number | null> {
  timestamp: number
}
export interface Metrics extends MetricSample {
  storage: number | null
  os: string
}
export interface MetricHistory {
  current: Metrics
  samples: MetricSample[]
  windowEnd: number
}

const cpu = { key: 'cpu', label: 'CPU' } as const
const memory = { key: 'memory', label: '内存' } as const
const networkFields = [{ key: 'upload', label: '上行' }, { key: 'download', label: '下行' }] as const
export const usageFields = [cpu, memory, { key: 'storage', label: '存储' }] as const
export const historyFields = [cpu, memory, ...networkFields] as const
export const historyGroups = [
  { key: 'cpu', label: cpu.label, fields: [cpu] },
  { key: 'memory', label: memory.label, fields: [memory] },
  { key: 'network', label: '网络', fields: networkFields },
] as const

export function formatMetric(key: MetricKey, value: number | null | undefined) {
  if (value == null) return '—'
  if (key !== 'upload' && key !== 'download') return value.toFixed(1) + '%'
  const units = ['B/s', 'KiB/s', 'MiB/s', 'GiB/s']
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++ }
  return value.toFixed(unit === 0 ? 0 : 1) + ' ' + units[unit]
}
