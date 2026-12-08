'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  CreditCard,
  Database,
  Leaf,
  Package,
  RefreshCw,
  ShoppingBag,
  Sprout,
  Warehouse,
} from 'lucide-react'
import { dashboardApi, decisionSupportApi, ordersApi } from '@/lib/api'
import {
  formatDateTime,
  formatShortVnd,
  formatVnd,
  getInitials,
  ORDER_STATUS_LABELS,
} from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type {
  DashboardOverviewData,
  DashboardTrendsData,
  InventoryForecastResponse,
  Order,
} from '@/lib/types'
import { EmptyState, ErrorBanner, LoadingState, StatusBadge } from '@/components/ui/feedback'

type ChartMetric = 'revenue' | 'orders' | 'interactions'

const toDateInput = (date: Date) => date.toISOString().slice(0, 10)
const daysAgoDateInput = (daysAgo: number) => {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return toDateInput(d)
}

export function DashboardView() {
  const { user, authLoading, isStaff } = useApp()

  const [rangePreset, setRangePreset] = useState<'7' | '14' | '30' | 'custom'>('14')
  const [fromDate, setFromDate] = useState(() => daysAgoDateInput(13))
  const [toDate, setToDate] = useState(() => toDateInput(new Date()))
  const [chartMetric, setChartMetric] = useState<ChartMetric>('revenue')
  const [overview, setOverview] = useState<DashboardOverviewData | null>(null)
  const [trends, setTrends] = useState<DashboardTrendsData | null>(null)
  const [trendsLoading, setTrendsLoading] = useState(false)
  const [recentOrders, setRecentOrders] = useState<Order[]>([])
  const [forecast, setForecast] = useState<InventoryForecastResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadTrendsOnly = useCallback(
    async (params: { days?: number; from_date?: string; to_date?: string }) => {
      if (!isStaff) return
      setTrendsLoading(true)
      try {
        const trRes = await dashboardApi.trends(params)
        setTrends(trRes.data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể lọc dữ liệu theo khoảng ngày')
      } finally {
        setTrendsLoading(false)
      }
    },
    [isStaff]
  )

  const loadDashboard = useCallback(async () => {
    if (!isStaff) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const trendParams =
        rangePreset === 'custom'
          ? { from_date: fromDate, to_date: toDate }
          : { days: Number(rangePreset) }

      const [ovRes, trRes, ordRes, fcRes] = await Promise.all([
        dashboardApi.overview(),
        dashboardApi.trends(trendParams),
        ordersApi.list({ page: 1, limit: 5 }),
        decisionSupportApi.inventoryForecast({ lookback_days: 30, forecast_days: 14 }),
      ])
      setOverview(ovRes.data)
      setTrends(trRes.data)
      setRecentOrders(ordRes.data || [])
      setForecast(fcRes.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan')
    } finally {
      setLoading(false)
    }
  }, [isStaff, rangePreset, fromDate, toDate])

  useEffect(() => {
    if (!authLoading) loadDashboard()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isStaff])

  const handlePresetChange = (value: '7' | '14' | '30') => {
    setRangePreset(value)
    const n = Number(value)
    const nextFrom = daysAgoDateInput(n - 1)
    const nextTo = toDateInput(new Date())
    setFromDate(nextFrom)
    setToDate(nextTo)
    loadTrendsOnly({ days: n })
  }

  const handleDateChange = (nextFrom: string, nextTo: string) => {
    setRangePreset('custom')
    setFromDate(nextFrom)
    setToDate(nextTo)
    if (nextFrom && nextTo) {
      loadTrendsOnly({ from_date: nextFrom, to_date: nextTo })
    }
  }

  if (authLoading || loading) return <LoadingState text="Đang tải tổng quan hệ thống..." />

  if (!isStaff) {
    return (
      <div className="panel panel-pad">
        <EmptyState
          title="Chào mừng đến với Nông trại Thông minh Dat Farm"
          description="Bảng điều khiển dành cho Quản lý nông trại và Quản trị viên. Bạn có thể khám phá Cửa hàng nông sản hoặc Gợi ý sản phẩm ngay bây giờ."
          action={
            <div className="action-row">
              <Link href="/products" className="button primary-button">Vào cửa hàng nông sản</Link>
              <Link href="/recommendations" className="button secondary-button">Gợi ý thông minh</Link>
              {!user && <Link href="/login" className="button secondary-button">Đăng nhập Quản trị</Link>}
            </div>
          }
        />
      </div>
    )
  }

  const series = trends?.daily_trends || []
  const getMetricValue = (d: DashboardTrendsData['daily_trends'][number]) => {
    if (chartMetric === 'revenue') return d.revenue_vnd
    if (chartMetric === 'orders') return d.orders_count
    return d.interactions_total
  }
  const maxVal = Math.max(...series.map(getMetricValue), 1)
  const totalSeriesVal = series.reduce((sum, d) => sum + getMetricValue(d), 0)

  const criticalSupply = forecast?.supply_replenishment?.find((s) => s.urgency !== 'healthy')
  const criticalProduct = forecast?.product_replenishment?.find((p) => p.urgency !== 'healthy')

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Xin chào, {user?.full_name}</h1>
          <p className="page-subtitle">
            Tổng quan doanh thu, đơn hàng, tồn kho và cảnh báo vận hành tại Dat Farm.
          </p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button secondary-button" onClick={loadDashboard}>
            <RefreshCw size={15} /> Làm mới
          </button>
          <Link href="/products" className="button primary-button">
            Quản lý sản phẩm
          </Link>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadDashboard} />

      {overview && (
        <>
          {/* 4 Crisp KPI Cards */}
          <section className="metrics-grid" aria-label="Chỉ số tổng quan">
            <article className="metric-card">
              <div className="metric-top">
                <span>Doanh thu hợp lệ</span>
                <span className="metric-icon green"><CreditCard size={17} /></span>
              </div>
              <div className="metric-value">{formatVnd(overview.orders_and_sales.total_revenue_vnd)}</div>
              <div className="metric-foot">
                <span>{overview.orders_and_sales.total_valid_orders} đơn hàng hợp lệ</span>
              </div>
            </article>

            <article className="metric-card">
              <div className="metric-top">
                <span>Đơn hàng hôm nay</span>
                <span className="metric-icon amber"><ShoppingBag size={17} /></span>
              </div>
              <div className="metric-value">{overview.orders_and_sales.today_orders} đơn</div>
              <div className="metric-foot">
                <span>{overview.orders_and_sales.today_interactions} lượt tương tác hôm nay</span>
              </div>
            </article>

            <article className="metric-card">
              <div className="metric-top">
                <span>Sản phẩm đang bán</span>
                <span className="metric-icon blue"><Package size={17} /></span>
              </div>
              <div className="metric-value">{overview.products_and_inventory.active_products} sản phẩm</div>
              <div className="metric-foot">
                <span>
                  Tồn kho: {overview.products_and_inventory.total_inventory_units} đv · Sắp hết:{' '}
                  {overview.products_and_inventory.low_stock_products}
                </span>
              </div>
            </article>

            <article className="metric-card">
              <div className="metric-top">
                <span>Cảnh báo vận hành</span>
                <span className="metric-icon violet"><AlertTriangle size={17} /></span>
              </div>
              <div className="metric-value">{overview.system_status.active_alerts_count} mục</div>
              <div className="metric-foot">
                <span>
                  PostgreSQL ổn định ({overview.system_status.database.latency_ms}ms)
                </span>
              </div>
            </article>
          </section>

          {/* Main Chart + Clean Alerts */}
          <section className="dashboard-main-grid">
            <article className="panel sales-panel">
              <div className="panel-heading">
                <div>
                  <h2>Biểu đồ xu hướng theo ngày</h2>
                  <p>
                    {trends?.from_date || fromDate} → {trends?.to_date || toDate} ({series.length} ngày)
                  </p>
                </div>

                {/* Segmented metric toggle */}
                <div className="metric-segment">
                  <button
                    type="button"
                    className={chartMetric === 'revenue' ? 'active' : ''}
                    onClick={() => setChartMetric('revenue')}
                  >
                    Doanh thu
                  </button>
                  <button
                    type="button"
                    className={chartMetric === 'orders' ? 'active' : ''}
                    onClick={() => setChartMetric('orders')}
                  >
                    Đơn hàng
                  </button>
                  <button
                    type="button"
                    className={chartMetric === 'interactions' ? 'active' : ''}
                    onClick={() => setChartMetric('interactions')}
                  >
                    Tương tác
                  </button>
                </div>
              </div>

              {/* Clean single-row Date Range Toolbar */}
              <div className="date-range-bar">
                <div className="date-inputs-group">
                  <label className="date-pill">
                    <span>Từ</span>
                    <input
                      type="date"
                      value={fromDate}
                      max={toDate}
                      onChange={(e) => handleDateChange(e.target.value, toDate)}
                    />
                  </label>
                  <span className="date-sep">→</span>
                  <label className="date-pill">
                    <span>Đến</span>
                    <input
                      type="date"
                      value={toDate}
                      min={fromDate}
                      onChange={(e) => handleDateChange(fromDate, e.target.value)}
                    />
                  </label>
                </div>

                <div className="date-presets">
                  {(['7', '14', '30'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={rangePreset === p ? 'active' : ''}
                      onClick={() => handlePresetChange(p)}
                    >
                      {p}N
                    </button>
                  ))}
                </div>
              </div>

              <div className="sales-total">
                <strong>
                  {chartMetric === 'revenue'
                    ? formatVnd(totalSeriesVal)
                    : chartMetric === 'orders'
                      ? `${totalSeriesVal} đơn hàng`
                      : `${totalSeriesVal} lượt tương tác`}
                </strong>
                {trendsLoading && <small style={{ color: '#326b4a' }}>Đang cập nhật...</small>}
              </div>

              <div className="chart-wrap">
                <div className="chart-y">
                  <span>{chartMetric === 'revenue' ? formatShortVnd(maxVal) : maxVal}</span>
                  <span>{chartMetric === 'revenue' ? formatShortVnd(maxVal * 0.5) : Math.round(maxVal * 0.5)}</span>
                  <span>0</span>
                </div>
                <div className="chart-main">
                  <div className="chart-grid"><i /><i /><i /></div>
                  <div className="bar-group">
                    {series.map((d) => {
                      const val = getMetricValue(d)
                      const pct = val > 0 ? Math.max(6, Math.round((val / maxVal) * 100)) : 2
                      const isMax = val === maxVal && val > 0
                      return (
                        <div
                          key={d.date}
                          className={`chart-bar ${isMax ? 'highlight' : ''}`}
                          style={{ height: `${pct}%` }}
                          title={`${d.date}: ${chartMetric === 'revenue' ? formatVnd(val) : val} | Đơn: ${d.orders_count} | Tương tác: ${d.interactions_total}`}
                        />
                      )
                    })}
                  </div>
                  <div className="chart-x">
                    <span>{series[0]?.date.slice(5) || ''}</span>
                    <span>{series[Math.floor(series.length / 2)]?.date.slice(5) || ''}</span>
                    <span>{series[series.length - 1]?.date.slice(5) || ''}</span>
                  </div>
                </div>
              </div>

              <div className="chart-legend">
                <span>
                  <i />{' '}
                  {chartMetric === 'revenue'
                    ? 'Doanh thu theo ngày'
                    : chartMetric === 'orders'
                      ? 'Đơn hàng theo ngày'
                      : 'Tương tác theo ngày'}
                </span>
                <span className="chart-note">
                  Xem: {trends?.interaction_totals_by_type?.view || 0} · Giỏ:{' '}
                  {trends?.interaction_totals_by_type?.add_to_cart || 0} · Mua:{' '}
                  {trends?.interaction_totals_by_type?.purchase || 0}
                </span>
              </div>
            </article>

            {/* Decluttered Right Panel */}
            <article className="panel insights-panel">
              <div className="panel-heading">
                <div>
                  <h2>Cần chú ý hôm nay</h2>
                  <p>Cảnh báo kho & tình trạng hệ thống</p>
                </div>
              </div>

              <div className="insight-card priority">
                <div className="insight-icon stock"><Warehouse size={17} /></div>
                <div>
                  <h3>{criticalSupply ? `${criticalSupply.name} sắp hết` : 'Kho vật tư ổn định'}</h3>
                  <p>
                    {criticalSupply
                      ? `Còn ${criticalSupply.current_stock} ${criticalSupply.unit} · Nên nhập thêm ${criticalSupply.recommended_reorder_qty} ${criticalSupply.unit}.`
                      : 'Chưa có vật tư nào dưới ngưỡng tối thiểu.'}
                  </p>
                  <Link href="/inventory">Xem kho vật tư <ArrowRight size={13} /></Link>
                </div>
              </div>

              <div className="insight-card">
                <div className="insight-icon harvest"><Sprout size={17} /></div>
                <div>
                  <h3>
                    {criticalProduct
                      ? `${criticalProduct.name} tồn thấp`
                      : `${overview.farm_operations.active_farm_zones} khu vực đang canh tác`}
                  </h3>
                  <p>
                    {criticalProduct
                      ? `Còn ${criticalProduct.current_stock} ${criticalProduct.unit} · ${overview.products_and_inventory.expiring_batches_next_5_days} lô sắp hết hạn trong 5 ngày.`
                      : `${overview.products_and_inventory.expiring_batches_next_5_days} lô sắp hết hạn trong 5 ngày tới.`}
                  </p>
                  <Link href="/advisor">Xem tư vấn & dự báo <ArrowRight size={13} /></Link>
                </div>
              </div>

              <div className="system-pill-box">
                <Database size={15} color="#326b4a" />
                <span>
                  PostgreSQL kết nối · <b>{overview.system_status.database.latency_ms}ms</b> · RAM{' '}
                  <b>{overview.system_status.server.memory_rss_mb}MB</b>
                </span>
              </div>
            </article>
          </section>

          {/* Lower Tables */}
          <section className="lower-grid">
            <article className="panel orders-panel">
              <div className="panel-heading">
                <div>
                  <h2>Đơn hàng gần đây</h2>
                </div>
                <Link href="/orders" className="text-link">
                  Xem tất cả <ArrowRight size={14} />
                </Link>
              </div>
              {recentOrders.length === 0 ? (
                <EmptyState title="Chưa có đơn hàng nào" />
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Đơn hàng</th>
                        <th>Thời gian</th>
                        <th>Giá trị</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td>
                            <div className="customer-cell">
                              <span className="customer-avatar">{getInitials(order.shipping_name)}</span>
                              <span>
                                <strong>{order.order_code}</strong>
                                <small>{order.shipping_name}</small>
                              </span>
                            </div>
                          </td>
                          <td className="muted-cell">{formatDateTime(order.created_at)}</td>
                          <td className="amount-cell">{formatVnd(order.total_amount)}</td>
                          <td>
                            <StatusBadge
                              status={order.status}
                              label={ORDER_STATUS_LABELS[order.status] || order.status}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="panel products-panel">
              <div className="panel-heading">
                <div>
                  <h2>Sản phẩm bán chạy</h2>
                </div>
                <Link href="/products" className="text-link">
                  Cửa hàng <ArrowRight size={14} />
                </Link>
              </div>
              <div className="product-list">
                {(trends?.top_products || []).map((p) => (
                  <Link href={`/products/${p.id}`} className="product-row" key={p.id}>
                    <span className="product-thumb"><Leaf size={16} /></span>
                    <span className="product-info">
                      <strong>{p.name}</strong>
                      <small>Đã bán {p.sold_count} · ★ {Number(p.rating_avg || 0).toFixed(1)}</small>
                    </span>
                    <span className="product-price">
                      <strong>{formatVnd(p.price)}</strong>
                      <small>Còn {p.stock_quantity}</small>
                    </span>
                  </Link>
                ))}
              </div>
            </article>
          </section>
        </>
      )}
    </>
  )
}
