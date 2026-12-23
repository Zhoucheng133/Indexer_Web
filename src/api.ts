import axios from 'axios'

export const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: { 'X-Requested-With': 'Indexer' },
})

export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error) && typeof error.response?.data?.error === 'string') {
    return error.response.data.error as string
  }
  return '无法连接服务，请检查连接后重试'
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
