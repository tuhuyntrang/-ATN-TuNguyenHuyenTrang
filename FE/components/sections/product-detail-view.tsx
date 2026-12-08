'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Boxes,
  Leaf,
  QrCode,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
} from 'lucide-react'
import { productsApi, recommendationsApi, reviewsApi } from '@/lib/api'
import { formatDate, formatVnd, SEASON_TYPE_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Product, SimilarProductsResponse } from '@/lib/types'
import { EmptyState, ErrorBanner, LoadingState, StatusBadge } from '@/components/ui/feedback'
import { getAllProductImages, ProductImage } from '@/components/ui/product-image'

export function ProductDetailView({ productId }: { productId: string }) {
  const { user, isStaff, addToCartQuick, notify } = useApp()

  const [product, setProduct] = useState<Product | null>(null)
  const [similar, setSimilar] = useState<SimilarProductsResponse['items']>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [activeImage, setActiveImage] = useState<string | null>(null)

  // Review state
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

  const loadDetail = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await productsApi.getDetail(productId)
      setProduct(res.data)
      const imgs = getAllProductImages(res.data?.image_url, res.data?.gallery_urls)
      setActiveImage(imgs[0] || null)
      if (res.data?.id) {
        recommendationsApi
          .similar(res.data.id, 4)
          .then((simRes) => setSimilar(simRes.data?.items || []))
          .catch(() => {})
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải chi tiết sản phẩm')
    } finally {
      setLoading(false)
    }
  }, [productId])

  useEffect(() => {
    loadDetail()
  }, [loadDetail])

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!product) return
    setSubmittingReview(true)
    try {
      await reviewsApi.upsert({
        product_id: product.id,
        rating,
        comment: comment.trim() || undefined,
      })
      notify('Đã gửi đánh giá sản phẩm thành công!', 'success')
      setComment('')
      await loadDetail()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi đánh giá', 'error')
    } finally {
      setSubmittingReview(false)
    }
  }

  const handleDeleteReview = async (reviewId: number) => {
    if (!window.confirm('Xóa đánh giá này?')) return
    try {
      await reviewsApi.delete(reviewId)
      notify('Đã xóa đánh giá', 'info')
      await loadDetail()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa đánh giá', 'error')
    }
  }

  if (loading) return <LoadingState text="Đang tải chi tiết sản phẩm & lô thu hoạch..." />
  if (error || !product) {
    return (
      <>
        <ErrorBanner message={error || 'Không tìm thấy sản phẩm'} onRetry={loadDetail} />
        <Link href="/products" className="button secondary-button">
          <ArrowLeft size={15} /> Quay lại cửa hàng
        </Link>
      </>
    )
  }

  const outOfStock = product.stock_quantity <= 0
  const allImages = getAllProductImages(product.image_url, product.gallery_urls)
  const displayImage = activeImage || allImages[0] || null

  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <Link href="/products" className="button sm secondary-button">
          <ArrowLeft size={14} /> Quay lại cửa hàng nông sản
        </Link>
      </div>

      <div className="detail-grid">
        <div className="panel panel-pad">
          <div className="detail-gallery-main">
            <ProductImage src={displayImage} alt={product.name} className="detail-gallery-img" iconSize={58} />
            <span className="detail-sku-pill">SKU: {product.sku}</span>
          </div>

          {allImages.length > 1 && (
            <div className="detail-gallery-thumbs">
              {allImages.map((imgUrl, idx) => (
                <button
                  key={imgUrl}
                  type="button"
                  className={`detail-thumb-btn ${displayImage === imgUrl ? 'active' : ''}`}
                  onClick={() => setActiveImage(imgUrl)}
                  aria-label={`Xem ảnh ${idx + 1}`}
                >
                  <img src={imgUrl} alt={`${product.name} ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {product.is_organic && (
              <span className="badge-pill">
                <Leaf size={12} /> {product.certification || 'Hữu cơ'}
              </span>
            )}
            <span className="badge-pill">{product.category?.name || 'Nông sản'}</span>
            {(product.season_tags || []).map((st) => (
              <span key={st} className="tag-chip">
                {SEASON_TYPE_LABELS[st] || st}
              </span>
            ))}
          </div>

          <h1 style={{ fontSize: 24, fontWeight: 700, margin: '0 0 8px', color: '#213026' }}>
            {product.name}
          </h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14, fontSize: 13 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#b5842a', fontWeight: 700 }}>
              <Star size={15} fill="currentColor" /> {Number(product.rating_avg || 0).toFixed(1)} ({product.review_count} đánh giá)
            </span>
            <span style={{ color: '#78857a' }}>Đã bán: {product.sold_count}</span>
            <span style={{ color: '#78857a' }}>Lượt xem: {product.view_count}</span>
          </div>

          <div className="product-card-price-row" style={{ marginBottom: 14 }}>
            <span style={{ fontSize: 26, fontWeight: 700, color: '#326b4a' }}>
              {formatVnd(product.price)} / {product.unit}
            </span>
            {product.original_price && Number(product.original_price) > Number(product.price) && (
              <span className="product-card-original" style={{ fontSize: 15 }}>
                {formatVnd(product.original_price)}
              </span>
            )}
          </div>

          <p style={{ fontSize: 13.5, lineHeight: 1.6, color: '#4c5b4f', marginBottom: 16 }}>
            {product.description || 'Nông sản tươi sạch thu hoạch trực tiếp từ nông trại Dat Farm.'}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="button sm secondary-button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                -
              </button>
              <input
                type="number"
                min={1}
                max={Math.max(1, product.stock_quantity)}
                className="form-input"
                style={{ width: 68, textAlign: 'center', padding: '5px 6px' }}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              />
              <button
                type="button"
                className="button sm secondary-button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock_quantity), q + 1))}
              >
                +
              </button>
            </div>

            <button
              type="button"
              className="button primary-button"
              disabled={outOfStock || !product.is_active}
              onClick={() => addToCartQuick(product.id, quantity)}
            >
              <ShoppingCart size={16} />
              {outOfStock ? 'Tạm hết hàng' : `Thêm vào giỏ (${formatVnd(Number(product.price) * quantity)})`}
            </button>

            <StatusBadge
              status={outOfStock ? 'critical' : 'available'}
              label={outOfStock ? 'Hết hàng' : `Còn ${product.stock_quantity} ${product.unit}`}
            />
          </div>
        </div>

        {/* Traceability & Active Harvest Batches */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="panel panel-pad">
            <div className="panel-heading">
              <div>
                <h2>
                  <Boxes size={16} style={{ display: 'inline', marginRight: 6 }} />
                  Lô thu hoạch tươi đang mở bán
                </h2>
                <p>Mỗi đơn hàng đều gắn mã lô để bạn dễ dàng kiểm tra nguồn gốc tại vườn</p>
              </div>
            </div>

            {product.harvestBatches && product.harvestBatches.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
                {product.harvestBatches.map((b) => (
                  <div key={b.id} className="kv-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ margin: 0 }}>{b.batch_code} (Hạng {b.quality_grade})</strong>
                      <Link href={`/trace?code=${encodeURIComponent(b.batch_code)}`} className="text-link">
                        <QrCode size={13} /> Truy xuất
                      </Link>
                    </div>
                    <span style={{ marginTop: 4 }}>
                      Khu vực: <b>{b.farmZone?.name || '—'}</b> · Mùa vụ: <b>{b.season?.name || '—'}</b>
                    </span>
                    <span style={{ marginTop: 2 }}>
                      Thu hoạch: {formatDate(b.harvest_date)} · Hạn dùng: {formatDate(b.expiry_date)} · Còn:{' '}
                      <b>{b.remaining_quantity} {product.unit}</b>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="Chưa có lô thu hoạch đang mở" description="Sản phẩm chưa gắn lô thu hoạch khả dụng." />
            )}
          </div>

          {product.crop && (
            <div className="panel panel-pad">
              <div className="panel-heading">
                <div>
                  <h2>Nguồn gốc cây trồng</h2>
                  <p>
                    {product.crop.name} ({product.crop.variety || product.crop.code})
                  </p>
                </div>
              </div>
              {product.crop.care_guide && (
                <p style={{ fontSize: 12.5, color: '#58675b', lineHeight: 1.55, marginTop: 10 }}>
                  {product.crop.care_guide}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Similar Products */}
      {similar.length > 0 && (
        <section className="panel panel-pad" style={{ marginTop: 16 }}>
          <div className="panel-heading">
            <div>
              <h2>Sản phẩm tương tự</h2>
              <p>Gợi ý dựa trên độ tương đồng nội dung, mùa vụ và phân khúc giá</p>
            </div>
          </div>
          <div className="store-grid">
            {similar.map((item) => (
              <article key={item.product.id} className="product-card">
                <div className="product-card-body">
                  <div className="product-card-meta">
                    <span>{item.product.category?.name}</span>
                    <span className="badge-pill">Tương đồng {item.similarity_score}%</span>
                  </div>
                  <Link href={`/products/${item.product.id}`} className="product-card-title">
                    {item.product.name}
                  </Link>
                  <div className="product-card-price">
                    {formatVnd(item.product.price)} / {item.product.unit}
                  </div>
                  <div className="product-card-tags">
                    {item.reasons.map((r) => (
                      <span key={r} className="tag-chip">
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="product-card-foot">
                  <button
                    type="button"
                    className="button sm primary-button"
                    style={{ width: '100%' }}
                    onClick={() => addToCartQuick(item.product.id, 1)}
                  >
                    <ShoppingCart size={13} /> Thêm vào giỏ
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Reviews Section */}
      <section className="panel panel-pad" style={{ marginTop: 16 }}>
        <div className="panel-heading">
          <div>
            <h2>Đánh giá từ khách hàng ({product.review_count})</h2>
            <p>Phản hồi thực tế giúp cải thiện chất lượng nông sản và hệ thống gợi ý sản phẩm</p>
          </div>
        </div>

        {user ? (
          <form
            onSubmit={handleSubmitReview}
            style={{ marginTop: 14, padding: 14, borderRadius: 9, background: '#f7f9f6', border: '1px solid #e7ece6' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
              <span className="form-label">Đánh giá của bạn:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`checkbox-pill ${rating >= star ? 'selected' : ''}`}
                  onClick={() => setRating(star)}
                >
                  ★ {star}
                </button>
              ))}
            </div>
            <textarea
              className="form-textarea"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ trải nghiệm của bạn về độ tươi ngon, đóng gói..."
            />
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="button sm primary-button" disabled={submittingReview}>
                {submittingReview ? 'Đang gửi...' : 'Gửi / Cập nhật đánh giá'}
              </button>
            </div>
          </form>
        ) : (
          <div className="info-banner" style={{ marginTop: 12 }}>
            <span>Đăng nhập để gửi đánh giá cho sản phẩm này.</span>
            <Link href="/login" className="button sm primary-button">
              Đăng nhập
            </Link>
          </div>
        )}

        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {product.reviews && product.reviews.length > 0 ? (
            product.reviews.map((rev) => (
              <div key={rev.id} className="kv-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong style={{ display: 'inline', marginRight: 8 }}>
                      {rev.user?.full_name || 'Khách hàng'}
                    </strong>
                    <span style={{ color: '#c08b28', fontWeight: 700, display: 'inline' }}>
                      {'★'.repeat(rev.rating)}
                      {'☆'.repeat(5 - rev.rating)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>{formatDate(rev.created_at)}</span>
                    {user && (user.id === rev.user_id || isStaff) && (
                      <button
                        type="button"
                        className="icon-quiet"
                        onClick={() => handleDeleteReview(rev.id)}
                        title="Xóa đánh giá"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 13, color: '#455448' }}>
                  {rev.comment || '(Không có bình luận)'}
                </p>
              </div>
            ))
          ) : (
            <EmptyState title="Chưa có đánh giá nào" description="Hãy là người đầu tiên đánh giá sản phẩm này!" />
          )}
        </div>
      </section>
    </>
  )
}
