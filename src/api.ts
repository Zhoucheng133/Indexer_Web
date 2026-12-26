import zh from './zh-CN.json'
import { t } from './i18n'
import axios from 'axios'

export const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: { 'X-Requested-With': 'Indexer' },
})

// The API currently returns Chinese messages without stable error codes.
const errorKeys = [
  'orderChanged',
  'uploadInterrupted', 'uploadPath', 'uploadIncomplete', 'uploadDirectory', 'uploadForm',
  'expired', 'recursive', 'mismatch', 'encoding', 'sourceChanged',
  'iconSize', 'invalidImage', 'copyChanged', 'rateLimit', 'moveChanged',
  'downloadsBusy', 'invalidFilename', 'fileMissing', 'invalidPath', 'thumbnail',
  'crossDisk', 'decode', 'readImage', 'readSelection', 'serviceBusy',
  'deleteRoot', 'renameRoot', 'unsupported', 'denied', 'credentials',
  'conflict', 'targetChanged', 'chooseAgain', 'diskFull', 'missingUndo',
  'siteMissing', 'invalidSite', 'iconMissing', 'undoExpired', 'loginRequired',
  'checkName', 'origin', 'invalidUrl', 'invalidName', 'invalidAccount',
  'chooseFolder', 'chooseFiles', 'chooseTransfer', 'existing', 'sameFolder',
] as const
const errors = new Map<string, string>(errorKeys.map(key => [zh[key], key]))

export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error) && typeof error.response?.data?.error === 'string') {
    const message: string = error.response.data.error
    const key = errors.get(message)
    if (key) return t(key)
    const duplicate = /^已存在同名项目「([\s\S]+)」$/.exec(message)
    return duplicate ? t('duplicate', { name: duplicate[1] }) : message
  }
  return t('offline')
}

export interface Site {
  id: number
  name: string
  url: string
  category: string
  icon: string
}

export function iconUrl(site: Site) {
  return site.icon ? '/api/sites/' + site.id + '/icon?v=' + encodeURIComponent(site.icon) : ''
}

export type AuthPage = 'login' | 'register'
