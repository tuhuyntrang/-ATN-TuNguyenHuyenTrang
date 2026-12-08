'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Leaf, RefreshCw, ShoppingCart, Sparkles } from 'lucide-react'
import { categoriesApi, recommendationsApi } from '@/lib/api'
import { formatVnd, SEASON_TYPE_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Category, RecommendationResponse } from '@/lib/types'
import { EmptyState, ErrorBanner, LoadingState } from '@/components/ui/feedback'
import { ProductImage } from '@/components/ui/product-image'

export function RecommendationsView() {
  const { user, addToCartQuick } = useApp()

  const [data, setData] = useState<RecommendationResponse | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [season, setSeason] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [limit, setLimit] = useState(8)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadRecommendations = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await recommendationsApi.get({
        limit,
        season: season || undefined,
        category_id: categoryId || undefined,
      })
      setData(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu gợi ý sản phẩm')
    } finally {
      setLoading(false)
    }
  }, [limit, season, categoryId])

  useEffect(() => {
    categoriesApi
      .list()
      .then((res) => setCategories(res.data || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadRecommendations()
  }, [loadRecommendations])

  const handleProductClick = (productId: number) => {
    recommendationsApi
      .track({
        product_id: productId,
        interaction_type: 'click',
        metadata: { source: 'module_a_page' },
      })
      .catch(() => {})
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">GỢI Ý NÔNG SẢN DÀNH RIÊNG CHO BẠN</div>
          <h1>Hôm nay ăn gì ngon?</h1>
          <p className="page-subtitle">
            Tuyển chọn nông sản tươi đang vào chính vụ, còn hàng sẵn tại vườn và phù hợp với gu mua sắm của bạn.
          </p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button secondary-button" onClick={loadRecommendations}>
            <RefreshCw size={15} /> Tính toán lại
          </button>
        </div>
      </div>

      <div className="panel panel-pad" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge-pill">
              <Sparkles size={12} />
              {data?.strategy === 'personalized_hybrid'
                ? 'Cá nhân hóa theo sở thích của bạn'
                : 'Nông sản nổi bật & đúng mùa vụ'}
            </span>
            {data?.active_seasons?.map((s) => (
              <span key={s} className="tag-chip">
                Mùa vụ: {SEASON_TYPE_LABELS[s] || s}
              </span>
            ))}
            {!user && (
              <span style={{ fontSize: 12, color: '#748176' }}>
                (Đăng nhập để cá nhân hóa sâu hơn theo lịch sử mua sắm)
              </span>
            )}
          </div>

          <div className="filter-bar" style={{ marginTop: 0 }}>
            <select
              className="form-select filter-select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              className="form-select filter-select"
              value={season}
              onChange={(e) => setSeason(e.target.value)}
            >
              <option value="">Tự động theo mùa đang mở</option>
              {Object.entries(SEASON_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              className="form-select filter-select"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            >
              <option value={4}>Top 4</option>
              <option value={8}>Top 8</option>
              <option value={12}>Top 12</option>
            </select>
          </div>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadRecommendations} />

      {loading ? (
        <LoadingState text="Hệ thống đang phân tích hành vi, mùa vụ và tồn kho..." />
      ) : !data || data.items.length === 0 ? (
        <div className="panel panel-pad">
          <EmptyState title="Chưa có gợi ý khả dụng" description="Không có sản phẩm còn tồn kho phù hợp bộ lọc." />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {data.items.map((item, idx) => {
            const p = item.product
            return (
              <article key={p.id} className="panel panel-pad">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                  <Link
                    href={`/products/${p.id}`}
                    onClick={() => handleProductClick(p.id)}
                    className="rec-product-thumb"
                  >
                    <ProductImage src={p.image_url} alt={p.name} iconSize={30} />
                  </Link>

                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                      <span className="badge-pill">#{idx + 1} · Điểm phù hợp {item.score}/100</span>
                      {p.is_organic && (
                        <span className="badge-pill">
                          <Leaf size={11} /> {p.certification || 'Hữu cơ'}
                        </span>
                      )}
                      <span className="tag-chip">{p.category?.name}</span>
                      <span className="tag-chip">
                        Còn {p.stock_quantity} {p.unit}
                      </span>
                    </div>

                    <Link
                      href={`/products/${p.id}`}
                      onClick={() => handleProductClick(p.id)}
                      style={{ fontSize: 17, fontWeight: 700, color: '#213026' }}
                    >
                      {p.name}
                    </Link>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {item.reasons.map((reason) => (
                        <span key={reason} className="tag-chip" style={{ background: '#eaf3ea', color: '#2b5e3b' }}>
                          ✓ {reason}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                    <strong style={{ fontSize: 18, color: '#326b4a' }}>
                      {formatVnd(p.price)} / {p.unit}
                    </strong>
                    <div className="action-row">
                      <Link
                        href={`/products/${p.id}`}
                        className="button sm secondary-button"
                        onClick={() => handleProductClick(p.id)}
                      >
                        Xem chi tiết
                      </Link>
                      <button
                        type="button"
                        className="button sm primary-button"
                        onClick={() => addToCartQuick(p.id, 1)}
                      >
                        <ShoppingCart size={14} /> Thêm vào giỏ
                      </button>
                    </div>
                  </div>
                </div>

                <div className="score-grid">
                  <div className="score-item">
                    <span>Lịch sử (35%)</span>
                    <strong>{item.score_breakdown.history}%</strong>
                    <div className="score-bar">
                      <i style={{ width: `${item.score_breakdown.history}%` }} />
                    </div>
                  </div>
                  <div className="score-item">
                    <span>Nội dung (25%)</span>
                    <strong>{item.score_breakdown.content}%</strong>
                    <div className="score-bar">
                      <i style={{ width: `${item.score_breakdown.content}%` }} />
                    </div>
                  </div>
                  <div className="score-item">
                    <span>Mùa vụ (20%)</span>
                    <strong>{item.score_breakdown.season}%</strong>
                    <div className="score-bar">
                      <i style={{ width: `${item.score_breakdown.season}%` }} />
                    </div>
                  </div>
                  <div className="score-item">
                    <span>Tồn kho (10%)</span>
                    <strong>{item.score_breakdown.stock}%</strong>
                    <div className="score-bar">
                      <i style={{ width: `${item.score_breakdown.stock}%` }} />
                    </div>
                  </div>
                  <div className="score-item">
                    <span>Phổ biến (10%)</span>
                    <strong>{item.score_breakdown.popularity}%</strong>
                    <div className="score-bar">
                      <i style={{ width: `${item.score_breakdown.popularity}%` }} />
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
