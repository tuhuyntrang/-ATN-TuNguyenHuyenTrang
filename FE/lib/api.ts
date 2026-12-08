import type {
  ApiResponse,
  AuthPayload,
  BatchTraceData,
  CartData,
  Category,
  ChatbotSendResponse,
  ChatbotSessionData,
  Crop,
  CropRankingsResponse,
  DashboardOverviewData,
  DashboardTrendsData,
  FarmZone,
  HarvestBatch,
  InventoryForecastResponse,
  Order,
  Product,
  RecommendationResponse,
  Review,
  Season,
  SimilarProductsResponse,
  Supply,
  SupplyAdviceResponse,
  User,
} from './types'

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'

const ACCESS_TOKEN_KEY = 'smartfarm_access_token'
const REFRESH_TOKEN_KEY = 'smartfarm_refresh_token'
const SESSION_ID_KEY = 'smartfarm_session_id'

export class ApiError extends Error {
  status: number
  errorCode: string
  details?: Array<{ field?: string; message: string }>

  constructor(
    message: string,
    status = 500,
    errorCode = 'API_ERROR',
    details?: Array<{ field?: string; message: string }>
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errorCode = errorCode
    this.details = details
  }
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  return window.localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function setAuthTokens(accessToken: string, refreshToken: string) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

export function clearAuthTokens() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  window.localStorage.removeItem(REFRESH_TOKEN_KEY)
}

export function getClientSessionId(): string {
  if (typeof window === 'undefined') return 'ssr_session'
  let sid = window.localStorage.getItem(SESSION_ID_KEY)
  if (!sid) {
    sid = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
    window.localStorage.setItem(SESSION_ID_KEY, sid)
  }
  return sid
}

function buildQuery(params?: Record<string, string | number | boolean | undefined | null>): string {
  if (!params) return ''
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      sp.set(key, String(val))
    }
  })
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

let refreshPromise: Promise<string | null> | null = null

async function tryRefreshToken(): Promise<string | null> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        })
        if (!res.ok) {
          clearAuthTokens()
          return null
        }
        const json = (await res.json()) as ApiResponse<AuthPayload>
        if (json.success && json.data?.accessToken && json.data?.refreshToken) {
          setAuthTokens(json.data.accessToken, json.data.refreshToken)
          return json.data.accessToken
        }
        clearAuthTokens()
        return null
      } catch {
        clearAuthTokens()
        return null
      } finally {
        refreshPromise = null
      }
    })()
  }
  return refreshPromise
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; _retried?: boolean } = {}
): Promise<ApiResponse<T>> {
  const { skipAuth, _retried, headers: customHeaders, ...rest } = options
  const headers = new Headers(customHeaders || {})

  if (!headers.has('Content-Type') && rest.body && !(rest.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (typeof window !== 'undefined') {
    headers.set('x-session-id', getClientSessionId())
  }
  if (!skipAuth) {
    const token = getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers,
      cache: 'no-store',
    })
  } catch {
    throw new ApiError(
      `Không thể kết nối máy chủ Backend (${API_BASE_URL}). Vui lòng kiểm tra server BE đã chạy chưa.`,
      0,
      'NETWORK_ERROR'
    )
  }

  let json: ApiResponse<T>
  try {
    json = (await response.json()) as ApiResponse<T>
  } catch {
    throw new ApiError('Phản hồi từ máy chủ không đúng định dạng JSON', response.status, 'INVALID_RESPONSE')
  }

  if (response.status === 401 && !skipAuth && !_retried && getRefreshToken()) {
    const newAccessToken = await tryRefreshToken()
    if (newAccessToken) {
      return apiRequest<T>(path, { ...options, _retried: true })
    }
  }

  if (!response.ok || !json.success) {
    throw new ApiError(
      json.message || 'Đã xảy ra lỗi khi xử lý yêu cầu',
      response.status,
      json.errorCode || 'REQUEST_FAILED',
      json.details
    )
  }

  return json
}

// ==================== TYPED API MODULES ====================

export const authApi = {
  register: (body: { full_name: string; email: string; password: string; phone?: string; address?: string }) =>
    apiRequest<AuthPayload>('/auth/register', { method: 'POST', body: JSON.stringify(body), skipAuth: true }),
  login: (body: { email: string; password: string }) =>
    apiRequest<AuthPayload>('/auth/login', { method: 'POST', body: JSON.stringify(body), skipAuth: true }),
  me: () => apiRequest<User>('/auth/me'),
  updateProfile: (body: { full_name?: string; phone?: string; address?: string }) =>
    apiRequest<User>('/auth/me', { method: 'PUT', body: JSON.stringify(body) }),
  changePassword: (body: { current_password: string; new_password: string }) =>
    apiRequest<{ updated: boolean }>('/auth/change-password', { method: 'PATCH', body: JSON.stringify(body) }),
}

export const usersApi = {
  list: (params?: { page?: number; limit?: number; role?: string; is_active?: boolean; search?: string }) =>
    apiRequest<User[]>(`/users${buildQuery(params)}`),
  getById: (id: number) => apiRequest<User>(`/users/${id}`),
  create: (body: Record<string, unknown>) =>
    apiRequest<User>('/users', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: number, body: Record<string, unknown>) =>
    apiRequest<User>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id: number) => apiRequest<{ id: number; is_active: boolean }>(`/users/${id}`, { method: 'DELETE' }),
}

export const categoriesApi = {
  list: (params?: { is_active?: boolean; search?: string }) =>
    apiRequest<Category[]>(`/categories${buildQuery(params)}`),
  create: (body: Record<string, unknown>) =>
    apiRequest<Category>('/categories', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: number, body: Record<string, unknown>) =>
    apiRequest<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id: number) => apiRequest<{ deleted: boolean }>(`/categories/${id}`, { method: 'DELETE' }),
}

export const productsApi = {
  list: (params?: {
    page?: number
    limit?: number
    search?: string
    category_id?: number | string
    crop_id?: number | string
    min_price?: number | string
    max_price?: number | string
    is_organic?: boolean | string
    in_stock?: boolean | string
    season?: string
    tag?: string
    is_active?: boolean | string
    sort?: string
  }) => apiRequest<Product[]>(`/products${buildQuery(params)}`),
  getDetail: (idOrSlug: string | number) => apiRequest<Product>(`/products/${idOrSlug}`),
  create: (body: Record<string, unknown>) =>
    apiRequest<Product>('/products', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: number, body: Record<string, unknown>) =>
    apiRequest<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id: number) => apiRequest<{ id: number; is_active: boolean }>(`/products/${id}`, { method: 'DELETE' }),
}

export const cartApi = {
  get: () => apiRequest<CartData>('/cart'),
  addItem: (body: { product_id: number; quantity: number }) =>
    apiRequest<CartData>('/cart/items', { method: 'POST', body: JSON.stringify(body) }),
  updateItem: (itemId: number, quantity: number) =>
    apiRequest<CartData>(`/cart/items/${itemId}`, { method: 'PUT', body: JSON.stringify({ quantity }) }),
  removeItem: (itemId: number) => apiRequest<CartData>(`/cart/items/${itemId}`, { method: 'DELETE' }),
  clear: () => apiRequest<CartData>('/cart', { method: 'DELETE' }),
}

export const ordersApi = {
  list: (params?: { page?: number; limit?: number; status?: string; payment_status?: string; search?: string }) =>
    apiRequest<Order[]>(`/orders${buildQuery(params)}`),
  getById: (id: number) => apiRequest<Order>(`/orders/${id}`),
  create: (body: {
    shipping_name: string
    shipping_phone: string
    shipping_address: string
    payment_method: string
    note?: string
    items?: Array<{ product_id: number; quantity: number }>
  }) => apiRequest<Order>('/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateStatus: (id: number, body: { status: string; payment_status?: string; cancelled_reason?: string }) =>
    apiRequest<Order>(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  cancel: (id: number, reason?: string) =>
    apiRequest<Order>(`/orders/${id}/cancel`, { method: 'PATCH', body: JSON.stringify({ reason }) }),
  createVnpayUrl: (id: number, body?: { locale?: 'vn' | 'en'; bank_code?: string }) =>
    apiRequest<{
      order_id: number
      order_code: string
      amount: number
      txn_ref: string
      payment_url: string
    }>(`/orders/${id}/vnpay-url`, {
      method: 'POST',
      body: JSON.stringify(body || { locale: 'vn' }),
    }),
}

export const reviewsApi = {
  listByProduct: (productId: number, params?: { page?: number; limit?: number }) =>
    apiRequest<Review[]>(`/reviews/product/${productId}${buildQuery(params)}`),
  upsert: (body: { product_id: number; order_id?: number | null; rating: number; comment?: string }) =>
    apiRequest<Review>('/reviews', { method: 'POST', body: JSON.stringify(body) }),
  delete: (id: number) => apiRequest<{ deleted: boolean }>(`/reviews/${id}`, { method: 'DELETE' }),
}

export const recommendationsApi = {
  get: (params?: { limit?: number; season?: string; category_id?: number | string }) =>
    apiRequest<RecommendationResponse>(
      `/recommendations${buildQuery({ ...params, session_id: getClientSessionId() })}`
    ),
  similar: (productId: number, limit = 4) =>
    apiRequest<SimilarProductsResponse>(`/recommendations/similar/${productId}?limit=${limit}`),
  track: (body: {
    product_id: number
    interaction_type: 'view' | 'click' | 'search' | 'add_to_cart' | 'purchase' | 'review'
    metadata?: Record<string, unknown>
  }) =>
    apiRequest('/recommendations/interactions', {
      method: 'POST',
      body: JSON.stringify({ ...body, session_id: getClientSessionId() }),
    }),
}

export const farmZonesApi = {
  list: (params?: { page?: number; limit?: number; status?: string; soil_type?: string; search?: string }) =>
    apiRequest<FarmZone[]>(`/farm-zones${buildQuery(params)}`),
  getById: (id: number) => apiRequest<FarmZone>(`/farm-zones/${id}`),
  create: (body: Record<string, unknown>) =>
    apiRequest<FarmZone>('/farm-zones', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: number, body: Record<string, unknown>) =>
    apiRequest<FarmZone>(`/farm-zones/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id: number) => apiRequest<{ deleted: boolean }>(`/farm-zones/${id}`, { method: 'DELETE' }),
}

export const seasonsApi = {
  list: (params?: { page?: number; limit?: number; status?: string; season_type?: string; search?: string }) =>
    apiRequest<Season[]>(`/seasons${buildQuery(params)}`),
  create: (body: Record<string, unknown>) =>
    apiRequest<Season>('/seasons', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: number, body: Record<string, unknown>) =>
    apiRequest<Season>(`/seasons/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id: number) => apiRequest<{ deleted: boolean }>(`/seasons/${id}`, { method: 'DELETE' }),
}

export const cropsApi = {
  list: (params?: { page?: number; limit?: number; search?: string; soil_type?: string; season_type?: string }) =>
    apiRequest<Crop[]>(`/crops${buildQuery(params)}`),
  getById: (id: number) => apiRequest<Crop>(`/crops/${id}`),
  create: (body: Record<string, unknown>) =>
    apiRequest<Crop>('/crops', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: number, body: Record<string, unknown>) =>
    apiRequest<Crop>(`/crops/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id: number) => apiRequest<{ id: number; is_active: boolean }>(`/crops/${id}`, { method: 'DELETE' }),
  upsertSupplyNorm: (
    cropId: number,
    body: { supply_id: number; quantity_per_100sqm: number; application_stage: string; notes?: string }
  ) => apiRequest(`/crops/${cropId}/supply-norms`, { method: 'POST', body: JSON.stringify(body) }),
  aiSuggest: (body: { name: string; variety?: string }) =>
    apiRequest<{
      provider: string
      model: string
      suggestion: {
        code: string
        variety: string
        suitable_soil_types: string[]
        min_ph: number
        max_ph: number
        suitable_seasons: string[]
        growth_days: number
        expected_yield_kg_per_sqm: number
        estimated_cost_per_sqm: number
        expected_price_per_kg: number
        market_demand_index: number
        water_need_level: 'low' | 'medium' | 'high'
        care_guide: string
      }
    }>('/crops/ai-suggest', { method: 'POST', body: JSON.stringify(body) }),
}

export const suppliesApi = {
  list: (params?: { page?: number; limit?: number; supply_type?: string; low_stock?: boolean | string; search?: string }) =>
    apiRequest<Supply[]>(`/supplies${buildQuery(params)}`),
  getById: (id: number) => apiRequest<Supply>(`/supplies/${id}`),
  create: (body: Record<string, unknown>) =>
    apiRequest<Supply>('/supplies', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: number, body: Record<string, unknown>) =>
    apiRequest<Supply>(`/supplies/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id: number) => apiRequest<{ id: number; is_active: boolean }>(`/supplies/${id}`, { method: 'DELETE' }),
  logUsage: (supplyId: number, body: Record<string, unknown>) =>
    apiRequest(`/supplies/${supplyId}/logs`, { method: 'POST', body: JSON.stringify(body) }),
}

export const harvestBatchesApi = {
  list: (params?: {
    page?: number
    limit?: number
    status?: string
    farm_zone_id?: number | string
    season_id?: number | string
    crop_id?: number | string
    product_id?: number | string
    search?: string
  }) => apiRequest<HarvestBatch[]>(`/harvest-batches${buildQuery(params)}`),
  getById: (id: number) => apiRequest<HarvestBatch>(`/harvest-batches/${id}`),
  trace: (batchCode: string) =>
    apiRequest<BatchTraceData>(`/harvest-batches/trace/${encodeURIComponent(batchCode)}`),
  create: (body: Record<string, unknown>) =>
    apiRequest<HarvestBatch>('/harvest-batches', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: number, body: Record<string, unknown>) =>
    apiRequest<HarvestBatch>(`/harvest-batches/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  delete: (id: number) =>
    apiRequest<{ deleted: boolean; id: number }>(`/harvest-batches/${id}`, { method: 'DELETE' }),
}

export const decisionSupportApi = {
  rankCrops: (params?: {
    farm_zone_id?: number | string
    season_id?: number | string
    soil_type?: string
    soil_ph?: number | string
    season_type?: string
    area_sqm?: number | string
    max_growth_days?: number | string
    limit?: number
  }) => apiRequest<CropRankingsResponse>(`/decision-support/crop-rankings${buildQuery(params)}`),
  supplyAdvice: (params: { crop_id: number | string; farm_zone_id?: number | string; area_sqm?: number | string }) =>
    apiRequest<SupplyAdviceResponse>(`/decision-support/supply-advice${buildQuery(params)}`),
  inventoryForecast: (params?: { lookback_days?: number; forecast_days?: number }) =>
    apiRequest<InventoryForecastResponse>(`/decision-support/inventory-forecast${buildQuery(params)}`),
  aiAdvice: (body: {
    farm_zone_id?: number | string
    season_id?: number | string
    soil_type?: string
    soil_ph?: number | string
    season_type?: string
    area_sqm?: number | string
    max_growth_days?: number | string
  }) =>
    apiRequest<{
      provider: string
      model: string
      top_crop: string
      advice: string
    }>('/decision-support/ai-advice', { method: 'POST', body: JSON.stringify(body) }),
}

export const chatbotApi = {
  sendMessage: (body: { session_token?: string | null; message: string }) =>
    apiRequest<ChatbotSendResponse>('/chatbot/message', { method: 'POST', body: JSON.stringify(body) }),
  confirmAction: (body: { message_id: number; action_token: string; confirm: boolean }) =>
    apiRequest<{ executed: boolean; action_status: string; message: unknown; cart: CartData | null }>(
      '/chatbot/confirm-action',
      { method: 'POST', body: JSON.stringify(body) }
    ),
  sessions: () => apiRequest<ChatbotSessionData[]>('/chatbot/sessions'),
  sessionHistory: (sessionToken: string) =>
    apiRequest<ChatbotSessionData>(`/chatbot/sessions/${encodeURIComponent(sessionToken)}`),
}

export const uploadsApi = {
  uploadProductImages: (files: File[]) => {
    const formData = new FormData()
    files.forEach((file) => formData.append('images', file))
    return apiRequest<{ urls: string[]; files: Array<{ filename: string; url: string; path: string }> }>(
      '/uploads/products',
      { method: 'POST', body: formData }
    )
  },
}

export const dashboardApi = {
  overview: () => apiRequest<DashboardOverviewData>('/dashboard/overview'),
  trends: (params?: number | { days?: number; from_date?: string; to_date?: string }) => {
    const queryObj = typeof params === 'number' ? { days: params } : params || { days: 14 }
    return apiRequest<DashboardTrendsData>(`/dashboard/trends${buildQuery(queryObj)}`)
  },
  health: () => apiRequest<{ status: string; timestamp: string }>('/health', { skipAuth: true }),
}
