import { expect, test } from 'bun:test'
import { computed, ref } from 'vue'
import { api } from '../src/api'
import { reorderSites, useSiteOrder } from '../src/siteOrder'

const sites = [1, 2, 3, 4, 5].map(id => ({ id, name: String(id), url: '', category: '', icon: '' }))

test('moving between filtered slots preserves hidden cards and the original list', () => {
  const visible = sites.filter(site => site.id % 2)
  expect(reorderSites(sites, visible, 1, 5).map(s => s.id)).toEqual([3, 2, 5, 4, 1])
  expect(reorderSites(sites, visible, 5, 1).map(s => s.id)).toEqual([5, 2, 1, 4, 3])
  expect(reorderSites(sites, visible, 2, 5)).toBe(sites)
  expect(reorderSites(sites, visible, 1, 1)).toBe(sites)
  expect(sites.map(s => s.id)).toEqual([1, 2, 3, 4, 5])
})

test('failed save restores the previous order', async () => {
  const list = ref(sites)
  const order = useSiteOrder(list, computed(() => list.value))
  const adapter = api.defaults.adapter
  let sent
  try {
    api.defaults.adapter = async config => {
      sent = config.data
      throw new Error('offline')
    }
    const pending = order.step(1, 1)
    expect(list.value[0]?.id).toBe(2)
    await pending
    expect(sent).toBe('[2,1,3,4,5]')
    expect(list.value).toEqual(sites)
    expect(order.orderError.value).toBeTruthy()
    expect(order.saving.value).toBe(false)
  } finally {
    api.defaults.adapter = adapter
  }
})
