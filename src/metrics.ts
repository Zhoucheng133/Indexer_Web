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

const cpu = { key: 'cpu', label: 'cpu' } as const
const memory = { key: 'memory', label: 'memory' } as const
const networkFields = [{ key: 'upload', label: 'up' }, { key: 'download', label: 'down' }] as const
export const usageFields = [cpu, memory, { key: 'storage', label: 'storage' }] as const
export const historyFields = [cpu, memory, ...networkFields] as const
export const historyGroups = [
  { key: 'cpu', label: cpu.label, fields: [cpu] },
  { key: 'memory', label: memory.label, fields: [memory] },
  { key: 'network', label: 'network', fields: networkFields },
] as const

export function formatMetric(key: MetricKey, value: number | null | undefined) {
  if (value == null) return '—'
  if (key !== 'upload' && key !== 'download') return value.toFixed(1) + '%'
  const units = ['B/s', 'KiB/s', 'MiB/s', 'GiB/s']
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++ }
  return value.toFixed(unit === 0 ? 0 : 1) + ' ' + units[unit]
}
