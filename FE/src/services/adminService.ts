import type {
  AlgorithmDetail,
  AlgorithmSummary,
  Category,
  Page,
  UserProfile,
} from '../models/api'
import { apiRequest } from './apiClient'

export type CategoryPayload = {
  name: string
  slug: string
  description: string | null
}

export type BannerPayload = {
  title: string
  image_url: string
  link_url: string
  sort_order: number
  is_active: boolean
}

export type AlgorithmPayload = {
  slug: string
  category_id: number
  difficulty: AlgorithmSummary['difficulty']
  name: string
  summary: string
  theory: string
  pseudocode: string
  complexity: AlgorithmDetail['complexity']
  has_simulation: boolean
  code_samples: Array<{ language: string; code: string }>
  tags: string[]
  examples: Array<{
    title: string
    input_data: string
    expected_output: string
    explanation: string
    sort_order: number
  }>
  diagrams: Array<{
    title: string
    diagram_type: string
    source_text: string | null
    image_url: string | null
    sort_order: number
  }>
  visualization_config: { renderer_key: string; config_json: string } | null
}

export type AdminBanner = BannerPayload & { id: number }

function queryString(values: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined) query.set(key, String(value))
  })
  return query.toString()
}

export const getAdminCategories = () => apiRequest<Category[]>('/categories')
export const getAdminAlgorithms = () =>
  apiRequest<Page<AlgorithmSummary>>('/algorithms?page=1&page_size=100&sort=name')
export const getAdminBanners = () => apiRequest<AdminBanner[]>('/home/banners/admin')
export const getAdminUsers = (page: number, query: string) =>
  apiRequest<Page<UserProfile>>(
    `/users?${queryString({ page, page_size: 20, q: query.trim() || undefined })}`,
  )

export const createCategory = (payload: CategoryPayload) =>
  apiRequest<Category>('/categories', { method: 'POST', body: JSON.stringify(payload) })
export const updateCategory = (id: number, payload: CategoryPayload) =>
  apiRequest<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
export const deleteCategory = (id: number) =>
  apiRequest<void>(`/categories/${id}`, { method: 'DELETE' })

export const createAlgorithm = (payload: AlgorithmPayload) =>
  apiRequest<AlgorithmDetail>('/algorithms', { method: 'POST', body: JSON.stringify(payload) })
export const updateAlgorithm = (id: number, payload: AlgorithmPayload) =>
  apiRequest<AlgorithmDetail>(`/algorithms/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
export const deleteAlgorithm = (id: number) =>
  apiRequest<void>(`/algorithms/${id}`, { method: 'DELETE' })

export const createBanner = (payload: BannerPayload) =>
  apiRequest<AdminBanner>('/home/banners', { method: 'POST', body: JSON.stringify(payload) })
export const updateBanner = (id: number, payload: BannerPayload) =>
  apiRequest<AdminBanner>(`/home/banners/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
export const deleteBanner = (id: number) =>
  apiRequest<void>(`/home/banners/${id}`, { method: 'DELETE' })

export const updateUserRole = (id: number, role: 'USER' | 'ADMIN') =>
  apiRequest<UserProfile>(`/users/${id}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  })

export const getAlgorithmForAdmin = (slug: string) =>
  apiRequest<AlgorithmDetail>(`/algorithms/${encodeURIComponent(slug)}`)
