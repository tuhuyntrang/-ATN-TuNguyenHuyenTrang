export type Role = 'customer' | 'manager' | 'admin'

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  meta?: PaginationMeta
  errorCode?: string
  details?: Array<{ location?: string; field?: string; message: string }>
}

export interface User {
  id: number
  full_name: string
  email: string
  phone?: string | null
  address?: string | null
  role: Role
  is_active: boolean
  last_login_at?: string | null
  created_at?: string
  updated_at?: string
}

export interface AuthPayload {
  user: User
  accessToken: string
  refreshToken: string
}

export interface Category {
  id: number
  name: string
  slug: string
  description?: string | null
  image_url?: string | null
  is_active: boolean
  created_at?: string
}

export interface FarmZone {
  id: number
  code: string
  name: string
  area_sqm: number | string
  soil_type: string
  soil_ph: number | string
  irrigation_type?: string | null
  location_note?: string | null
  status: 'active' | 'fallow' | 'maintenance'
  manager_id?: number | null
  current_crop_id?: number | null
  current_season_id?: number | null
  planted_date?: string | null
  manager?: Pick<User, 'id' | 'full_name' | 'email' | 'phone'> | null
  currentCrop?: Pick<Crop, 'id' | 'code' | 'name' | 'variety' | 'growth_days'> | null
  currentSeason?: Pick<Season, 'id' | 'code' | 'name' | 'season_type'> | null
  harvestBatches?: HarvestBatch[]
  created_at?: string
}

export interface Season {
  id: number
  code: string
  name: string
  season_type: 'xuan' | 'ha' | 'thu' | 'dong' | 'dong_xuan' | 'he_thu' | 'quanh_nam'
  start_date: string
  end_date: string
  avg_temperature?: number | string | null
  avg_rainfall_mm?: number | string | null
  status: 'planned' | 'active' | 'completed'
  description?: string | null
}

export interface Supply {
  id: number
  sku: string
  name: string
  supply_type: 'seed' | 'fertilizer' | 'pesticide' | 'substrate' | 'tool'
  unit: string
  stock_quantity: number | string
  min_stock_threshold: number | string
  unit_cost: number | string
  lead_time_days: number
  supplier_name?: string | null
  expiry_date?: string | null
  description?: string | null
  is_active: boolean
  usageLogs?: SupplyUsageLog[]
}

export interface SupplyUsageLog {
  id: number
  supply_id: number
  farm_zone_id?: number | null
  season_id?: number | null
  crop_id?: number | null
  action_type: 'import' | 'usage' | 'adjustment'
  quantity: number | string
  usage_date: string
  performed_by?: number | null
  notes?: string | null
  farmZone?: Pick<FarmZone, 'id' | 'code' | 'name'> | null
  season?: Pick<Season, 'id' | 'code' | 'name'> | null
  crop?: Pick<Crop, 'id' | 'code' | 'name'> | null
  performer?: Pick<User, 'id' | 'full_name'> | null
}

export interface CropSupplyNorm {
  id: number
  crop_id: number
  supply_id: number
  quantity_per_100sqm: number | string
  application_stage: string
  notes?: string | null
  supply?: Pick<Supply, 'id' | 'sku' | 'name' | 'unit' | 'unit_cost'>
}

export interface Crop {
  id: number
  code: string
  name: string
  variety?: string | null
  category_id?: number | null
  suitable_soil_types: string[]
  min_ph: number | string
  max_ph: number | string
  suitable_seasons: string[]
  growth_days: number
  expected_yield_kg_per_sqm: number | string
  estimated_cost_per_sqm: number | string
  expected_price_per_kg: number | string
  market_demand_index: number | string
  water_need_level: 'low' | 'medium' | 'high'
  care_guide?: string | null
  is_active: boolean
  category?: Pick<Category, 'id' | 'name'> | null
  supplyNorms?: CropSupplyNorm[]
}

export interface Product {
  id: number
  sku: string
  name: string
  slug: string
  category_id: number
  crop_id?: number | null
  description?: string | null
  price: number | string
  original_price?: number | string | null
  unit: string
  stock_quantity: number
  min_stock_threshold: number
  image_url?: string | null
  gallery_urls: string[]
  tags: string[]
  season_tags: string[]
  is_organic: boolean
  certification?: string | null
  rating_avg: number | string
  review_count: number
  sold_count: number
  view_count: number
  is_active: boolean
  category?: Pick<Category, 'id' | 'name' | 'slug'> | null
  crop?: Pick<Crop, 'id' | 'code' | 'name' | 'variety' | 'care_guide'> | null
  harvestBatches?: HarvestBatch[]
  reviews?: Review[]
  created_at?: string
}

export interface HarvestBatch {
  id: number
  batch_code: string
  farm_zone_id: number
  season_id: number
  crop_id: number
  product_id?: number | null
  planted_date?: string | null
  harvest_date: string
  expiry_date: string
  harvested_quantity: number
  remaining_quantity: number
  quality_grade: 'A' | 'B' | 'C'
  status: 'harvesting' | 'available' | 'depleted' | 'expired' | 'recalled'
  notes?: string | null
  farmZone?: Pick<FarmZone, 'id' | 'code' | 'name' | 'soil_type' | 'soil_ph' | 'irrigation_type' | 'location_note'> | null
  season?: Pick<Season, 'id' | 'code' | 'name' | 'season_type' | 'start_date' | 'end_date'> | null
  crop?: Pick<Crop, 'id' | 'code' | 'name' | 'variety' | 'growth_days'> | null
  product?: Pick<Product, 'id' | 'sku' | 'name' | 'unit' | 'price' | 'stock_quantity' | 'is_organic' | 'certification'> | null
  orderItems?: Array<{
    id: number
    quantity: number
    order?: { id: number; order_code: string; status: string; created_at: string }
  }>
}

export interface BatchTraceData {
  lookup_type?: 'batch' | 'order'
  order?: {
    order_code: string
    status: string
    payment_status: string
    created_at: string
  }
  batches?: BatchTraceData[]
  unlinked_items?: Array<{ product_name: string; quantity: number }>
  ordered_quantity?: number
  product_name_snapshot?: string
  batch_code: string
  quality_grade: string
  status: string
  planted_date?: string | null
  harvest_date: string
  expiry_date: string
  harvested_quantity: number
  remaining_quantity: number
  linked_order_items_count: number
  farm_zone?: HarvestBatch['farmZone']
  season?: HarvestBatch['season']
  crop?: HarvestBatch['crop']
  product?: HarvestBatch['product']
  notes?: string | null
}

export interface CartItem {
  id: number
  product_id: number
  quantity: number
  unit_price: number
  line_total: number
  in_stock: boolean
  available_stock: number
  product: Product
}

export interface CartData {
  cart_id: number
  items: CartItem[]
  summary: {
    total_items: number
    total_quantity: number
    subtotal: number
    estimated_shipping_fee: number
    estimated_total: number
  }
}

export type OrderStatus = 'pending' | 'confirmed' | 'packing' | 'shipping' | 'delivered' | 'cancelled'
export type PaymentMethod = 'cod' | 'bank_transfer' | 'momo' | 'vnpay'
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded'

export interface OrderItem {
  id: number
  order_id: number
  product_id: number
  harvest_batch_id?: number | null
  product_name_snapshot: string
  unit_price: number | string
  quantity: number
  line_total: number | string
  product?: Pick<Product, 'id' | 'sku' | 'name' | 'unit' | 'image_url'> | null
  harvestBatch?: HarvestBatch | null
}

export interface Order {
  id: number
  order_code: string
  user_id: number
  status: OrderStatus
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  subtotal: number | string
  shipping_fee: number | string
  discount_amount: number | string
  total_amount: number | string
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  note?: string | null
  cancelled_reason?: string | null
  confirmed_at?: string | null
  delivered_at?: string | null
  created_at: string
  customer?: Pick<User, 'id' | 'full_name' | 'email' | 'phone'> | null
  items?: OrderItem[]
}

export interface Review {
  id: number
  user_id: number
  product_id: number
  order_id?: number | null
  rating: number
  comment?: string | null
  created_at: string
  user?: Pick<User, 'id' | 'full_name'> | null
}

export interface RecommendationItem {
  product: Product
  score: number
  score_breakdown: {
    history: number
    content: number
    season: number
    stock: number
    popularity: number
  }
  reasons: string[]
}

export interface RecommendationResponse {
  strategy: 'personalized_hybrid' | 'cold_start_popular' | 'empty_inventory'
  interaction_count_used?: number
  active_seasons: string[]
  items: RecommendationItem[]
}

export interface SimilarProductsResponse {
  target_product: { id: number; name: string; category?: { id: number; name: string } | null }
  items: Array<{
    product: Product
    similarity_score: number
    reasons: string[]
  }>
}

export interface CropRankingItem {
  rank: number
  crop_id: number
  code: string
  name: string
  variety?: string | null
  growth_days: number
  water_need_level: string
  total_score: number
  score_breakdown: {
    season_fit: number
    soil_fit: number
    profitability: number
    cycle_efficiency: number
    market_demand: number
  }
  financial_projection: {
    area_sqm: number
    expected_yield_kg: number
    projected_revenue_vnd: number
    projected_cost_vnd: number
    projected_profit_vnd: number
    roi_percent: number
  }
  reasons: string[]
  warnings: string[]
}

export interface CropRankingsResponse {
  context: {
    farm_zone?: { id: number; code: string; name: string } | null
    season?: { id: number; code: string; name: string; season_type: string } | null
    soil_type?: string | null
    soil_ph: number
    season_type: string
    area_sqm: number
  }
  rankings: CropRankingItem[]
}

export interface SupplyAdviceResponse {
  crop: {
    id: number
    code: string
    name: string
    variety?: string | null
    growth_days: number
    care_guide?: string | null
  }
  farm_zone?: { id: number; code: string; name: string; area_sqm: number } | null
  area_sqm: number
  summary: {
    total_supply_items: number
    items_needing_restock: number
    total_estimated_supply_cost_vnd: number
    total_procurement_needed_vnd: number
  }
  supply_plan: Array<{
    supply_id: number
    sku: string
    supply_name: string
    supply_type: string
    unit: string
    application_stage: string
    quantity_per_100sqm: number
    required_quantity: number
    current_stock: number
    shortfall_quantity: number
    status: 'need_restock' | 'sufficient'
    lead_time_days: number
    estimated_cost_vnd: number
    procurement_cost_vnd: number
    notes?: string | null
  }>
}

export interface InventoryForecastResponse {
  parameters: { lookback_days: number; forecast_days: number }
  summary: {
    supplies_critical: number
    supplies_warning: number
    products_critical: number
    products_warning: number
  }
  supply_replenishment: Array<{
    supply_id: number
    sku: string
    name: string
    supply_type: string
    unit: string
    current_stock: number
    min_stock_threshold: number
    avg_daily_usage: number
    lead_time_days: number
    days_of_stock_left: number | null
    urgency: 'critical' | 'warning' | 'healthy'
    recommended_reorder_qty: number
    estimated_reorder_cost_vnd: number
    supplier_name?: string | null
  }>
  product_replenishment: Array<{
    product_id: number
    sku: string
    name: string
    unit: string
    current_stock: number
    min_stock_threshold: number
    avg_daily_sales: number
    days_of_stock_left: number | null
    urgency: 'critical' | 'warning' | 'healthy'
    recommended_replenish_qty: number
    expiring_soon_batches: Array<{
      product_id: number
      batch_code: string
      remaining_quantity: number
      expiry_date: string
    }>
  }>
}

export interface ChatbotPendingAction {
  action_token: string
  type: 'ADD_TO_CART' | 'REMOVE_FROM_CART'
  product_id: number
  product_name: string
  unit?: string
  quantity?: number
  unit_price?: number
  estimated_total?: number
  expires_at?: string
}

export interface ChatbotMessageItem {
  id: number
  session_id: number
  sender: 'user' | 'assistant' | 'system'
  content: string
  intent?: string | null
  suggested_products: Array<{
    id: number
    sku?: string
    name: string
    price: number
    unit?: string
    stock_quantity?: number
    is_organic?: boolean
    image_url?: string | null
  }>
  pending_action: ChatbotPendingAction | null
  action_status: 'none' | 'pending' | 'confirmed' | 'rejected' | 'expired'
  created_at: string
}

export interface ChatbotSendResponse {
  session_token: string
  role_context: Role
  ai_provider?: string
  ai_model?: string
  user_message: ChatbotMessageItem
  assistant_message: ChatbotMessageItem
  requires_confirmation: boolean
}

export interface ChatbotSessionData {
  id: number
  user_id?: number | null
  session_token: string
  role_context: Role
  title?: string | null
  status: string
  messages?: ChatbotMessageItem[]
  updated_at?: string
}

export interface DashboardOverviewData {
  products_and_inventory: {
    total_products: number
    active_products: number
    out_of_stock_products: number
    low_stock_products: number
    total_inventory_units: number
    low_stock_supplies: number
    expiring_batches_next_5_days: number
    low_stock_product_list: Array<Pick<Product, 'id' | 'sku' | 'name' | 'stock_quantity' | 'min_stock_threshold' | 'unit' | 'price'>>
  }
  orders_and_sales: {
    total_valid_orders: number
    total_revenue_vnd: number
    today_orders: number
    today_interactions: number
    by_status: Record<string, number>
  }
  farm_operations: {
    active_farm_zones: number
    active_seasons: number
    total_customers: number
  }
  system_status: {
    status: string
    database: { dialect: string; connected: boolean; latency_ms: number }
    server: {
      uptime_seconds: number
      node_version: string
      memory_rss_mb: number
      memory_heap_used_mb: number
    }
    active_alerts_count: number
    checked_at: string
  }
}

export interface DashboardTrendsData {
  days: number
  from_date?: string
  to_date?: string
  daily_trends: Array<{
    date: string
    orders_count: number
    cancelled_orders: number
    revenue_vnd: number
    interactions_total: number
    interactions_breakdown: {
      view: number
      click: number
      add_to_cart: number
      purchase: number
    }
  }>
  interaction_totals_by_type: Record<string, number>
  top_products: Array<Pick<Product, 'id' | 'sku' | 'name' | 'price' | 'stock_quantity' | 'sold_count' | 'view_count' | 'rating_avg'>>
}
