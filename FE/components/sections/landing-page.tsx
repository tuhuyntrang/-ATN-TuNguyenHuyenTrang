'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BarChart3,
  Bot,
  Boxes,
  CheckCircle2,
  ExternalLink,
  Leaf,
  LogIn,
  MapPin,
  Navigation,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Sprout,
  Star,
} from 'lucide-react'
import { categoriesApi, harvestBatchesApi, productsApi, recommendationsApi } from '@/lib/api'
import { formatDate, formatVnd, SEASON_TYPE_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { BatchTraceData, Category, Product, RecommendationItem } from '@/lib/types'
import { ChatbotWidget } from '@/components/layout/chatbot-widget'
import { ProductImage } from '@/components/ui/product-image'

const MAP_EMBED_URL =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3868.98157775832!2d109.1173903!3d14.137180700000002!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x316f3780cc20b517%3A0x8889d5c0b51ca313!2zVOG7qyDEkOG6oXQgRmFybQ!5e0!3m2!1svi!2s!4v1796540306302!5m2!1svi!2s'

const MAP_SHARE_URL = 'https://maps.app.goo.gl/xH6uYwx26XBT7EcGA'

export function LandingPage() {
  const { user, isStaff, cart, activeSeason, addToCartQuick } = useApp()

  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([])
  const [strategy, setStrategy] = useState<string>('cold_start_popular')
  const [categories, setCategories] = useState<Category[]>([])
  const [totalProducts, setTotalProducts] = useState<number>(0)
  const [fallbackProducts, setFallbackProducts] = useState<Product[]>([])
  const [loadingData, setLoadingData] = useState(true)

  // Quick traceability lookup on landing page
  const [batchCode, setBatchCode] = useState('LOT-2026-CC01')
  const [traceResult, setTraceResult] = useState<BatchTraceData | null>(null)
  const [traceError, setTraceError] = useState('')
  const [tracing, setTracing] = useState(false)

  useEffect(() => {
    let mounted = true
    Promise.allSettled([
      recommendationsApi.get({ limit: 4 }),
      categoriesApi.list({ is_active: true }),
      productsApi.list({ limit: 4, sort: 'popular' }),
    ]).then(([recRes, catRes, prodRes]) => {
      if (!mounted) return
      if (recRes.status === 'fulfilled') {
        setRecommendations(recRes.value.data?.items || [])
        setStrategy(recRes.value.data?.strategy || 'cold_start_popular')
      }
      if (catRes.status === 'fulfilled') {
        setCategories(catRes.value.data || [])
      }
      if (prodRes.status === 'fulfilled') {
        setFallbackProducts(prodRes.value.data || [])
        setTotalProducts(prodRes.value.meta?.total ?? prodRes.value.data?.length ?? 0)
      }
      setLoadingData(false)
    })
    return () => {
      mounted = false
    }
  }, [])

  const handleQuickTrace = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!batchCode.trim()) return
    setTracing(true)
    setTraceError('')
    try {
      const res = await harvestBatchesApi.trace(batchCode.trim())
      setTraceResult(res.data)
    } catch (err) {
      setTraceResult(null)
      setTraceError(err instanceof Error ? err.message : 'Không tìm thấy mã lô thu hoạch')
    } finally {
      setTracing(false)
    }
  }

  const cartQty = cart?.summary?.total_quantity || 0
  const heroSpotlight = recommendations[0]?.product || fallbackProducts[0] || null

  return (
    <div className="lp-root">
      {/* Sticky Navigation */}
      <header className="lp-header">
        <div className="lp-container lp-header-inner">
          <Link href="/" className="brand" style={{ padding: 0 }}>
            <img src="/logo.jpg" alt="Dat Farm" className="brand-logo-img" />
            <span className="brand-name">
              Dat<span> Farm</span>
            </span>
            <span className="brand-plan">NÔNG SẢN SẠCH</span>
          </Link>

          <nav className="lp-nav" aria-label="Điều hướng trang chủ">
            <a href="#features">Về Dat Farm</a>
            <a href="#featured-products">Nông sản nổi bật</a>
            <a href="#traceability">Truy xuất nguồn gốc</a>
            <a href="#contact-map">Bản đồ & Liên hệ</a>
          </nav>

          <div className="lp-header-actions">
            <Link href="/cart" className="top-icon" aria-label="Giỏ hàng">
              <ShoppingCart size={18} />
              {cartQty > 0 && <span className="top-badge">{cartQty}</span>}
            </Link>

            {user ? (
              <Link href={isStaff ? '/dashboard' : '/products'} className="button sm primary-button">
                {isStaff ? 'Bảng điều khiển' : 'Vào cửa hàng'} <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link href="/login" className="button sm secondary-button">
                  <LogIn size={14} /> Đăng nhập
                </Link>
                <Link href="/register" className="button sm primary-button">
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="lp-hero">
        <div className="lp-container lp-hero-grid">
          <div className="lp-hero-copy">
            <div className="lp-pill">
              <span className="live-dot" />
              {activeSeason
                ? `Đang thu hoạch: ${activeSeason.name} (${SEASON_TYPE_LABELS[activeSeason.season_type] || activeSeason.season_type})`
                : 'Nông sản sạch thu hoạch tươi mỗi sáng tại Dat Farm'}
            </div>

            <h1>
              Nông sản sạch từ vườn <span>Dat Farm</span>, tươi ngon và rõ nguồn gốc
            </h1>

            <p className="lp-hero-desc">
              Mang rau củ và trái cây đạt chuẩn hữu cơ, VietGAP từ nông trại đến thẳng gian bếp gia đình bạn — thu hoạch trong ngày, minh bạch từng lô và luôn có trợ lý hỗ trợ chọn món đúng mùa.
            </p>

            <div className="lp-hero-ctas">
              <Link href="/products" className="button primary-button lp-cta-lg">
                <ShoppingBag size={17} /> Mua sắm ngay <ArrowRight size={16} />
              </Link>
              <Link href="/recommendations" className="button secondary-button lp-cta-lg">
                <Sparkles size={16} /> Gợi ý món ngon hôm nay
              </Link>
            </div>

            <div className="lp-hero-stats">
              <div>
                <strong>{totalProducts > 0 ? `${totalProducts}+` : '100%'}</strong>
                <span>Nông sản tươi & hữu cơ</span>
              </div>
              <div>
                <strong>{categories.length > 0 ? categories.length : '5'}</strong>
                <span>Nhóm nông sản chọn lọc</span>
              </div>
              <div>
                <strong>100%</strong>
                <span>Minh bạch nguồn gốc lô</span>
              </div>
              <div>
                <strong>0đ ship</strong>
                <span>Đơn hàng từ 300.000₫</span>
              </div>
            </div>
          </div>

          {/* Right Live Spotlight Card */}
          <div className="lp-hero-visual">
            <div className="lp-spotlight-card">
              <div className="lp-spotlight-top">
                <span className="badge-pill">
                  <Sparkles size={12} />
                  {strategy === 'personalized_hybrid' ? 'Gợi ý cá nhân hóa #1' : 'Nông sản nổi bật đúng mùa'}
                </span>
                <span className="status complete">
                  <i /> Thu hoạch tươi trong ngày
                </span>
              </div>

              {heroSpotlight ? (
                <>
                  <Link href={`/products/${heroSpotlight.id}`} className="lp-spotlight-banner">
                    <div className="lp-spotlight-thumb">
                      <ProductImage src={heroSpotlight.image_url} alt={heroSpotlight.name} iconSize={48} />
                    </div>
                    <div className="lp-spotlight-caption">
                      <small>{heroSpotlight.category?.name || 'Nông sản Dat Farm'}</small>
                      <h3>{heroSpotlight.name}</h3>
                    </div>
                  </Link>

                  <div className="lp-spotlight-meta">
                    <div>
                      <span>Giá trực tiếp tại vườn</span>
                      <strong>
                        {formatVnd(heroSpotlight.price)} / {heroSpotlight.unit}
                      </strong>
                    </div>
                    <div>
                      <span>Tồn kho sẵn có</span>
                      <strong>
                        {heroSpotlight.stock_quantity} {heroSpotlight.unit}
                      </strong>
                    </div>
                    <div>
                      <span>Đánh giá</span>
                      <strong style={{ color: '#b5842a' }}>
                        ★ {Number(heroSpotlight.rating_avg || 0).toFixed(1)} ({heroSpotlight.review_count})
                      </strong>
                    </div>
                  </div>

                  {recommendations[0]?.reasons && recommendations[0].reasons.length > 0 && (
                    <div className="product-card-tags" style={{ marginTop: 10 }}>
                      {recommendations[0].reasons.map((r) => (
                        <span key={r} className="tag-chip" style={{ background: '#eaf3ea', color: '#2b5e3b' }}>
                          ✓ {r}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="lp-spotlight-actions">
                    <button
                      type="button"
                      className="button primary-button"
                      style={{ flex: 1 }}
                      onClick={() => addToCartQuick(heroSpotlight.id, 1)}
                    >
                      <ShoppingCart size={15} /> Thêm vào giỏ ngay
                    </button>
                    <Link href={`/products/${heroSpotlight.id}`} className="button secondary-button">
                      Chi tiết
                    </Link>
                  </div>
                </>
              ) : (
                <div className="lp-spotlight-banner">
                  <Leaf size={46} strokeWidth={1.4} />
                  <div>
                    <small>Dat Farm · Nông sản sạch tại vườn</small>
                    <h3>Thu hoạch tươi mới mỗi sáng, giao lạnh trong ngày</h3>
                  </div>
                </div>
              )}
            </div>

            <div className="lp-floating-chips">
              <div className="lp-float-chip">
                <ShieldCheck size={16} color="#326b4a" />
                <span>Đạt chuẩn VietGAP · Hữu cơ · An toàn cho cả gia đình</span>
              </div>
              <div className="lp-float-chip">
                <Bot size={16} color="#b9842b" />
                <span>Trợ lý mua sắm 24/7 · Hỏi giá & hỗ trợ đặt hàng tiện lợi</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ecosystem Pillars */}
      <section id="features" className="lp-section">
        <div className="lp-container">
          <div className="lp-section-head">
            <div className="eyebrow">VÌ SAO CHỌN DAT FARM</div>
            <h2>Cam kết chất lượng từ khu vườn đến gian bếp nhà bạn</h2>
            <p>
              Mỗi sản phẩm tại Dat Farm đều được chăm sóc theo quy trình khoa học, thu hoạch đúng độ chín và giao tươi tận tay khách hàng.
            </p>
          </div>

          <div className="lp-pillars-grid">
            <article className="lp-pillar-card">
              <span className="metric-icon green"><ShoppingBag size={19} /></span>
              <h3>Tươi ngon trực tiếp từ vườn</h3>
              <p>
                Rau củ và trái cây hái mới mỗi sáng, đóng gói cẩn thận và giao lạnh nhanh chóng, không qua nhiều khâu trung gian.
              </p>
              <Link href="/products" className="text-link">
                Xem cửa hàng <ArrowRight size={13} />
              </Link>
            </article>

            <article className="lp-pillar-card">
              <span className="metric-icon amber"><Sparkles size={19} /></span>
              <h3>Gợi ý đúng mùa, hợp khẩu vị</h3>
              <p>
                Tự động giới thiệu những loại nông sản đang vào chính vụ ngon nhất và phù hợp với thói quen mua sắm của gia đình bạn.
              </p>
              <Link href="/recommendations" className="text-link">
                Xem gợi ý hôm nay <ArrowRight size={13} />
              </Link>
            </article>

            <article className="lp-pillar-card">
              <span className="metric-icon blue"><BarChart3 size={19} /></span>
              <h3>Canh tác xanh & bền vững</h3>
              <p>
                Kiểm soát chặt chẽ chất lượng đất, nước tưới, mùa vụ và ưu tiên phân bón, chế phẩm sinh học thân thiện với môi trường.
              </p>
              <Link href="/trace" className="text-link">
                Kiểm tra nguồn gốc <ArrowRight size={13} />
              </Link>
            </article>

            <article className="lp-pillar-card">
              <span className="metric-icon violet"><Bot size={19} /></span>
              <h3>Trợ lý mua sắm 24/7</h3>
              <p>
                Hỏi nhanh giá bán, tìm món theo nhu cầu, theo dõi đơn hàng và hỗ trợ thêm sản phẩm vào giỏ có bước xác nhận rõ ràng.
              </p>
              <Link href="/contact" className="text-link">
                Liên hệ & Hỗ trợ <ArrowRight size={13} />
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* Live Featured / Recommended Products */}
      <section id="featured-products" className="lp-section lp-section-alt">
        <div className="lp-container">
          <div className="lp-section-row">
            <div>
              <div className="eyebrow">NÔNG SẢN THU HOẠCH TRONG NGÀY</div>
              <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#213026' }}>
                {strategy === 'personalized_hybrid' ? 'Gợi ý dành riêng cho bạn' : 'Nông sản tươi ngon được yêu thích'}
              </h2>
            </div>
            <Link href="/products" className="button secondary-button">
              Xem tất cả sản phẩm <ArrowRight size={15} />
            </Link>
          </div>

          {categories.length > 0 && (
            <div className="lp-cat-pills">
              {categories.map((cat) => (
                <Link key={cat.id} href="/products" className="checkbox-pill">
                  {cat.name}
                </Link>
              ))}
            </div>
          )}

          {loadingData ? (
            <p style={{ fontSize: 13, color: '#78857a', marginTop: 18 }}>Đang tải nông sản mới nhất...</p>
          ) : (
            <div className="store-grid" style={{ marginTop: 18 }}>
              {(recommendations.length > 0
                ? recommendations.map((r) => ({ product: r.product, score: r.score, reason: r.reasons[0] }))
                : fallbackProducts.map((p) => ({ product: p, score: null as number | null, reason: '' }))
              ).map(({ product: p, score, reason }) => (
                <article key={p.id} className="product-card">
                  <Link href={`/products/${p.id}`} className="product-card-media">
                    <div className="product-card-badges">
                      <span>
                        {p.is_organic && (
                          <span className="badge-pill">
                            <Leaf size={11} /> {p.certification || 'Hữu cơ'}
                          </span>
                        )}
                      </span>
                      {score !== null ? (
                        <span className="badge-pill amber">Phù hợp {score}%</span>
                      ) : (
                        <span className="badge-pill">Còn {p.stock_quantity} {p.unit}</span>
                      )}
                    </div>
                    <ProductImage src={p.image_url} alt={p.name} iconSize={40} />
                  </Link>

                  <div className="product-card-body">
                    <div className="product-card-meta">
                      <span>{p.category?.name || 'Nông sản sạch'}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#b5842a' }}>
                        <Star size={12} fill="currentColor" /> {Number(p.rating_avg || 0).toFixed(1)}
                      </span>
                    </div>

                    <Link href={`/products/${p.id}`} className="product-card-title">
                      {p.name}
                    </Link>

                    <div className="product-card-price-row">
                      <span className="product-card-price">
                        {formatVnd(p.price)} / {p.unit}
                      </span>
                      {p.original_price && Number(p.original_price) > Number(p.price) && (
                        <span className="product-card-original">{formatVnd(p.original_price)}</span>
                      )}
                    </div>

                    {reason && (
                      <div className="tag-chip" style={{ background: '#eaf3ea', color: '#2b5e3b', alignSelf: 'flex-start' }}>
                        ✓ {reason}
                      </div>
                    )}
                  </div>

                  <div className="product-card-foot">
                    <button
                      type="button"
                      className="button sm primary-button"
                      style={{ flex: 1 }}
                      disabled={p.stock_quantity <= 0}
                      onClick={() => addToCartQuick(p.id, 1)}
                    >
                      <ShoppingCart size={14} /> Thêm vào giỏ
                    </button>
                    <Link href={`/products/${p.id}`} className="button sm secondary-button">
                      Xem
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Interactive Traceability Section */}
      <section id="traceability" className="lp-section">
        <div className="lp-container">
          <div className="lp-trace-card">
            <div className="lp-trace-left">
              <div className="eyebrow">MINH BẠCH TỪ KHU VƯỜN ĐẾN TAY BẠN</div>
              <h2>Kiểm tra nguồn gốc lô thu hoạch ngay lập tức</h2>
              <p>
                Nhập mã lô in trên bao bì (VD: <b>LOT-2026-CC01</b>) hoặc mã đơn hàng (VD: <b>ORD-...</b>) để biết rõ khu vườn, mùa vụ và ngày hái.
              </p>

              <form onSubmit={handleQuickTrace} className="lp-trace-form">
                <label className="search-field" style={{ flex: 1, height: 40 }}>
                  <QrCode size={16} />
                  <input
                    value={batchCode}
                    onChange={(e) => setBatchCode(e.target.value)}
                    placeholder="Nhập mã lô (LOT-...) hoặc mã đơn hàng (ORD-...)..."
                  />
                </label>
                <button type="submit" className="button primary-button" style={{ height: 40 }} disabled={tracing}>
                  <Search size={15} /> {tracing ? 'Đang tra cứu...' : 'Truy xuất ngay'}
                </button>
              </form>

              {traceError && (
                <div className="error-banner" style={{ marginTop: 12, marginBottom: 0 }}>
                  {traceError}
                </div>
              )}

              {traceResult && (
                <div className="lp-trace-result">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <CheckCircle2 size={18} color="#2f7343" />
                    <strong>
                      {traceResult.batch_code} · {traceResult.product?.name || traceResult.crop?.name} (Hạng {traceResult.quality_grade})
                    </strong>
                  </div>
                  <div className="lp-trace-grid">
                    <span><Boxes size={13} /> Khu vực: <b>{traceResult.farm_zone?.name}</b></span>
                    <span><Sprout size={13} /> Mùa vụ: <b>{traceResult.season?.name}</b></span>
                    <span>Ngày hái: <b>{formatDate(traceResult.harvest_date)}</b></span>
                    <span>HSD: <b>{formatDate(traceResult.expiry_date)}</b></span>
                  </div>
                  <Link
                    href={`/trace?code=${encodeURIComponent(traceResult.batch_code)}`}
                    className="text-link"
                    style={{ marginTop: 8 }}
                  >
                    Xem hồ sơ truy xuất đầy đủ <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>

            <div className="lp-trace-steps">
              <div className="lp-step">
                <span>01</span>
                <div>
                  <strong>Canh tác chuẩn hóa</strong>
                  <p>Ghi nhận loại đất, độ pH, mùa vụ và nhật ký vật tư sinh học tại từng khu vực.</p>
                </div>
              </div>
              <div className="lp-step">
                <span>02</span>
                <div>
                  <strong>Đóng gói gắn mã lô</strong>
                  <p>Mỗi đợt thu hoạch được cấp mã lô riêng, phân hạng chất lượng A/B/C và hạn dùng rõ ràng.</p>
                </div>
              </div>
              <div className="lp-step">
                <span>03</span>
                <div>
                  <strong>Giao tươi tận tay đúng chuẩn</strong>
                  <p>Luôn ưu tiên chọn lô thu hoạch tươi mới nhất và đính kèm mã truy xuất trên từng đơn hàng.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Embedded Từ Đạt Farm Map */}
      <section id="contact-map" className="lp-section lp-section-alt">
        <div className="lp-container">
          <div className="contact-layout">
            <div className="panel panel-pad" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
              <div>
                <div className="eyebrow">GHÉ THĂM & LIÊN HỆ TRỰC TIẾP</div>
                <h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 700, color: '#213026' }}>
                  Dat Farm luôn sẵn sàng đón tiếp
                </h2>
                <p style={{ fontSize: 13.5, color: '#6b796d', lineHeight: 1.6, margin: 0 }}>
                  Đặt lịch tham quan nông trại, hợp tác cung ứng nông sản sạch cho nhà hàng/siêu thị hoặc nhận tư vấn trực tiếp từ đội ngũ kỹ sư nông nghiệp.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}>
                  <div className="kv-box">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={13} color="#326b4a" /> Địa chỉ nông trại
                    </span>
                    <strong>Dat Farm — Đường ĐH.17, Thôn Thuận An, Xã An Lương, Tỉnh Gia Lai</strong>
                  </div>
                  <div className="kv-box">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Phone size={13} color="#326b4a" /> Hotline & Email
                    </span>
                    <strong>0901 000 111 · admin@smartfarm.vn</strong>
                  </div>
                </div>
              </div>

              <div className="action-row">
                <a
                  href={MAP_SHARE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button primary-button"
                >
                  <Navigation size={15} /> Chỉ đường Google Maps <ExternalLink size={14} />
                </a>
                <Link href="/contact" className="button secondary-button">
                  Gửi lời nhắn liên hệ
                </Link>
              </div>
            </div>

            <div className="panel panel-pad">
              <div className="map-frame-wrap" style={{ minHeight: 380 }}>
                <iframe
                  title="Bản đồ Dat Farm"
                  src={MAP_EMBED_URL}
                  width="600"
                  height="450"
                  style={{ border: 0, minHeight: 380 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div>
            <div className="brand" style={{ padding: 0 }}>
              <img src="/logo.jpg" alt="Dat Farm" className="brand-logo-img" />
              <span className="brand-name">
                Dat<span> Farm</span>
              </span>
            </div>
            <p style={{ fontSize: 12, color: '#78857a', margin: '8px 0 0' }}>
              © 2026 Dat Farm — Nông sản sạch thu hoạch tươi mỗi ngày tại Gia Lai.
            </p>
          </div>
          <div className="lp-footer-links">
            <Link href="/products">Cửa hàng</Link>
            <Link href="/recommendations">Gợi ý sản phẩm</Link>
            <Link href="/trace">Truy xuất nguồn gốc</Link>
            <Link href="/contact">Liên hệ & Bản đồ</Link>
            <Link href={isStaff ? '/dashboard' : '/login'}>
              {isStaff ? 'Quản trị Farm' : 'Đăng nhập'}
            </Link>
          </div>
        </div>
      </footer>

      <ChatbotWidget />
    </div>
  )
}
