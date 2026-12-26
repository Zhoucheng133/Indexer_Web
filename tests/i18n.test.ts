import { afterEach, expect, test } from 'bun:test'
import { computed } from 'vue'
import { browserLocale, locale, t } from '../src/i18n'
import { errorMessage } from '../src/api'
import en from '../src/en.json'
import zh from '../src/zh-CN.json'

const original = locale.value
afterEach(() => { locale.value = original })

test('switching locale updates labels and plural forms', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort())
  const label = computed(() => t('items', 2))
  locale.value = 'zh-CN'
  expect(label.value).toBe('2 项')
  locale.value = 'zh-TW'
  expect(label.value).toBe('2 項')
  expect(t('mkdir')).toBe('新增資料夾')
  locale.value = 'en'
  expect(label.value).toBe('2 items')
  expect(t('items', 1)).toBe('1 item')
})

test('API errors preserve names and unknown messages', () => {
  locale.value = 'en'
  const message = (error: string) => errorMessage({ isAxiosError: true, response: { data: { error } } })
  expect(message('用户名或密码错误')).toBe('Incorrect username or password')
  expect(message('已存在同名项目「文档.txt」')).toBe('An item named “文档.txt” already exists')
  expect(message('Unknown')).toBe('Unknown')
})

test('browser language respects Chinese scripts and regions', () => {
  for (const tag of ['zh-Hant', 'zh-HK', 'zh-MO', 'zh-TW']) expect(browserLocale(tag)).toBe('zh-TW')
  for (const tag of ['zh-Hans', 'zh-CN', 'zh-SG', 'fr']) expect(browserLocale(tag)).toBe('zh-CN')
  expect(browserLocale('en-GB')).toBe('en')
})
