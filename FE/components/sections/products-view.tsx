'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  Edit3,
  FolderTree,
  ImagePlus,
  Leaf,
  Loader2,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { categoriesApi, cropsApi, productsApi, uploadsApi } from '@/lib/api'
import { formatVnd, SEASON_TYPE_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Category, Crop, PaginationMeta, Product } from '@/lib/types'
import { Modal } from '@/components/ui/modal'
import { EmptyState, ErrorBanner, LoadingState, PaginationBar, StatusBadge } from '@/components/ui/feedback'
import { getAllProductImages, ProductImage } from '@/components/ui/product-image'

const SEASON_KEYS = Object.keys(SEASON_TYPE_LABELS)

const emptyProductForm = {
  sku: '',
  name: '',
  category_id: '',
  crop_id: '',
  price: '',
  original_price: '',
  unit: 'kg',
  stock_quantity: '0',
  min_stock_threshold: '15',
  image_url: '',
  gallery_urls: [] as string[],
  tags: '',
  season_tags: ['quanh_nam'] as string[],
  is_organic: true,
  certification: 'VietGAP',
  description: '',
  is_active: true,
}

const emptyCategoryForm = {
  name: '',
  slug: '',
  description: '',
  image_url: '',
  is_active: true,
}

export function ProductsView() {
  const searchParams = useSearchParams()
  const { isStaff, isAdmin, addToCartQuick, notify } = useApp()

  const [activeTab, setActiveTab] = useState<'store' | 'categories'>('store')
  const [products, setProducts] = useState<Product[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [crops, setCrops] = useState<Crop[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [categoryId, setCategoryId] = useState('')
  const [season, setSeason] = useState('')
  const [onlyOrganic, setOnlyOrganic] = useState(false)
  const [onlyInStock, setOnlyInStock] = useState(false)
  const [sort, setSort] = useState('newest')

  // Product Modal
  const [productModalOpen, setProductModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [productForm, setProductForm] = useState(emptyProductForm)
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [uploadingImages, setUploadingImages] = useState(false)
  const [savingProduct, setSavingProduct] = useState(false)

  // Category Modal
  const [categoryModalOpen, setCategoryModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [categoryForm, setCategoryForm] = useState(emptyCategoryForm)
  const [savingCategory, setSavingCategory] = useState(false)

  const loadCategoriesAndCrops = useCallback(async () => {
    try {
      const catRes = await categoriesApi.list()
      setCategories(catRes.data || [])
    } catch {
      // handled below
    }
    if (isStaff) {
      cropsApi
        .list({ limit: 100 })
        .then((res) => setCrops(res.data || []))
        .catch(() => {})
    }
  }, [isStaff])

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await productsApi.list({
        page,
        limit: 12,
        search: search.trim() || undefined,
        category_id: categoryId || undefined,
        season: season || undefined,
        is_organic: onlyOrganic ? true : undefined,
        in_stock: onlyInStock ? true : undefined,
        sort,
      })
      setProducts(res.data || [])
      setMeta(res.meta || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách sản phẩm')
    } finally {
      setLoading(false)
    }
  }, [page, search, categoryId, season, onlyOrganic, onlyInStock, sort])

  useEffect(() => {
    loadCategoriesAndCrops()
  }, [loadCategoriesAndCrops])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const openCreateProduct = () => {
    setEditingProduct(null)
    setImageUrlInput('')
    setProductForm({
      ...emptyProductForm,
      category_id: categories[0] ? String(categories[0].id) : '',
    })
    setProductModalOpen(true)
  }

  const openEditProduct = (p: Product) => {
    setEditingProduct(p)
    setImageUrlInput('')
    const allImgs = getAllProductImages(p.image_url, p.gallery_urls)
    setProductForm({
      sku: p.sku,
      name: p.name,
      category_id: String(p.category_id),
      crop_id: p.crop_id ? String(p.crop_id) : '',
      price: String(p.price),
      original_price: p.original_price ? String(p.original_price) : '',
      unit: p.unit,
      stock_quantity: String(p.stock_quantity),
      min_stock_threshold: String(p.min_stock_threshold),
      image_url: allImgs[0] || '',
      gallery_urls: allImgs.slice(1),
      tags: Array.isArray(p.tags) ? p.tags.join(', ') : '',
      season_tags: Array.isArray(p.season_tags) ? p.season_tags : [],
      is_organic: Boolean(p.is_organic),
      certification: p.certification || '',
      description: p.description || '',
      is_active: Boolean(p.is_active),
    })
    setProductModalOpen(true)
  }

  const formAllImages = [
    ...(productForm.image_url ? [productForm.image_url] : []),
    ...productForm.gallery_urls.filter((u) => u && u !== productForm.image_url),
  ]

  const applyImagesList = (nextList: string[]) => {
    const deduped = Array.from(new Set(nextList.map((u) => u.trim()).filter(Boolean)))
    setProductForm((prev) => ({
      ...prev,
      image_url: deduped[0] || '',
      gallery_urls: deduped.slice(1),
    }))
  }

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    setUploadingImages(true)
    try {
      const res = await uploadsApi.uploadProductImages(files)
      const uploadedUrls = res.data?.urls || []
      applyImagesList([...formAllImages, ...uploadedUrls])
      notify(`Đã tải lên ${uploadedUrls.length} ảnh sản phẩm`, 'success')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Tải ảnh lên thất bại', 'error')
    } finally {
      setUploadingImages(false)
      e.target.value = ''
    }
  }

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim()
    if (!trimmed) return
    applyImagesList([...formAllImages, trimmed])
    setImageUrlInput('')
  }

  const handleSetPrimaryImage = (targetUrl: string) => {
    applyImagesList([targetUrl, ...formAllImages.filter((u) => u !== targetUrl)])
  }

  const handleRemoveImage = (targetUrl: string) => {
    applyImagesList(formAllImages.filter((u) => u !== targetUrl))
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProduct(true)
    try {
      const payload = {
        sku: productForm.sku.trim(),
        name: productForm.name.trim(),
        category_id: Number(productForm.category_id),
        crop_id: productForm.crop_id ? Number(productForm.crop_id) : null,
        price: Number(productForm.price),
        original_price: productForm.original_price ? Number(productForm.original_price) : null,
        unit: productForm.unit.trim() || 'kg',
        stock_quantity: Number(productForm.stock_quantity),
        min_stock_threshold: Number(productForm.min_stock_threshold),
        image_url: formAllImages[0] || null,
        gallery_urls: formAllImages.slice(1),
        tags: productForm.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        season_tags: productForm.season_tags,
        is_organic: productForm.is_organic,
        certification: productForm.certification.trim() || null,
        description: productForm.description.trim() || null,
        is_active: productForm.is_active,
      }

      if (editingProduct) {
        await productsApi.update(editingProduct.id, payload)
        notify('Đã cập nhật sản phẩm thành công', 'success')
      } else {
        await productsApi.create(payload)
        notify('Đã tạo sản phẩm mới thành công', 'success')
      }
      setProductModalOpen(false)
      await loadProducts()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu sản phẩm thất bại', 'error')
    } finally {
      setSavingProduct(false)
    }
  }

  const handleDeleteProduct = async (p: Product) => {
    if (!window.confirm(`Ngừng kinh doanh sản phẩm "${p.name}"?`)) return
    try {
      await productsApi.delete(p.id)
      notify('Đã ngừng kinh doanh sản phẩm', 'info')
      await loadProducts()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa sản phẩm', 'error')
    }
  }

  const toggleSeasonTag = (key: string) => {
    setProductForm((prev) => ({
      ...prev,
      season_tags: prev.season_tags.includes(key)
        ? prev.season_tags.filter((k) => k !== key)
        : [...prev.season_tags, key],
    }))
  }

  const openCreateCategory = () => {
    setEditingCategory(null)
    setCategoryForm(emptyCategoryForm)
    setCategoryModalOpen(true)
  }

  const openEditCategory = (cat: Category) => {
    setEditingCategory(cat)
    setCategoryForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      image_url: cat.image_url || '',
      is_active: Boolean(cat.is_active),
    })
    setCategoryModalOpen(true)
  }

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingCategory(true)
    try {
      const payload = {
        name: categoryForm.name.trim(),
        ...(categoryForm.slug.trim() ? { slug: categoryForm.slug.trim() } : {}),
        description: categoryForm.description.trim() || null,
        image_url: categoryForm.image_url.trim() || null,
        is_active: categoryForm.is_active,
      }
      if (editingCategory) {
        await categoriesApi.update(editingCategory.id, payload)
        notify('Cập nhật danh mục thành công', 'success')
      } else {
        await categoriesApi.create(payload)
        notify('Tạo danh mục thành công', 'success')
      }
      setCategoryModalOpen(false)
      await loadCategoriesAndCrops()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu danh mục thất bại', 'error')
    } finally {
      setSavingCategory(false)
    }
  }

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Xóa danh mục "${cat.name}"?`)) return
    try {
      await categoriesApi.delete(cat.id)
      notify('Đã xóa danh mục', 'info')
      await loadCategoriesAndCrops()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa danh mục', 'error')
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">CỬA HÀNG NÔNG SẢN SẠCH</div>
          <h1>Cửa hàng nông sản</h1>
          <p className="page-subtitle">
            Tìm kiếm nông sản tươi thu hoạch tại vườn, xem giá bán, tồn kho thời gian thực và đặt hàng trực tiếp.
          </p>
        </div>
        <div className="heading-actions">
          <Link href="/recommendations" className="button secondary-button">
            <Leaf size={15} /> Gợi ý thông minh
          </Link>
          {isStaff && (
            <button
              type="button"
              className="button primary-button"
              onClick={activeTab === 'categories' ? openCreateCategory : openCreateProduct}
            >
              <Plus size={16} />
              {activeTab === 'categories' ? 'Thêm danh mục' : 'Thêm sản phẩm'}
            </button>
          )}
        </div>
      </div>

      {isStaff && (
        <div className="tabs-bar">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'store' ? 'active' : ''}`}
            onClick={() => setActiveTab('store')}
          >
            <ShoppingBag size={15} /> Sản phẩm ({meta?.total ?? products.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
            onClick={() => setActiveTab('categories')}
          >
            <FolderTree size={15} /> Danh mục ({categories.length})
          </button>
        </div>
      )}

      <ErrorBanner message={error} onRetry={loadProducts} />

      {activeTab === 'store' ? (
        <>
          <div className="panel panel-pad">
            <div className="filter-bar" style={{ marginTop: 0 }}>
              <label className="search-field" style={{ flex: 1, minWidth: 220 }}>
                <Search size={15} />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(1)
                  }}
                  placeholder="Tìm theo tên sản phẩm, mã SKU, mô tả..."
                />
              </label>

              <select
                className="form-select filter-select"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value)
                  setPage(1)
                }}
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
                onChange={(e) => {
                  setSeason(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Tất cả mùa vụ</option>
                {SEASON_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {SEASON_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>

              <select
                className="form-select filter-select"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value)
                  setPage(1)
                }}
              >
                <option value="newest">Mới nhất</option>
                <option value="popular">Bán chạy nhất</option>
                <option value="rating">Đánh giá cao</option>
                <option value="price_asc">Giá tăng dần</option>
                <option value="price_desc">Giá giảm dần</option>
              </select>

              <label className="checkbox-row" style={{ marginLeft: 4 }}>
                <input
                  type="checkbox"
                  checked={onlyOrganic}
                  onChange={(e) => {
                    setOnlyOrganic(e.target.checked)
                    setPage(1)
                  }}
                />
                Hữu cơ
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => {
                    setOnlyInStock(e.target.checked)
                    setPage(1)
                  }}
                />
                Còn hàng
              </label>
            </div>
          </div>

          {loading ? (
            <LoadingState text="Đang tải danh sách nông sản..." />
          ) : products.length === 0 ? (
            <div className="panel" style={{ marginTop: 14 }}>
              <EmptyState
                title="Không tìm thấy sản phẩm phù hợp"
                description="Thử thay đổi bộ lọc danh mục, mùa vụ hoặc từ khóa tìm kiếm."
                action={
                  <button
                    type="button"
                    className="button sm secondary-button"
                    onClick={() => {
                      setSearch('')
                      setCategoryId('')
                      setSeason('')
                      setOnlyOrganic(false)
                      setOnlyInStock(false)
                      setPage(1)
                    }}
                  >
                    Xóa bộ lọc
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <div className="store-grid">
                {products.map((p) => {
                  const outOfStock = p.stock_quantity <= 0
                  const lowStock = !outOfStock && p.stock_quantity <= p.min_stock_threshold
                  const totalPhotos = getAllProductImages(p.image_url, p.gallery_urls).length
                  return (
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
                          {!p.is_active ? (
                            <span className="badge-pill danger">Ngừng bán</span>
                          ) : outOfStock ? (
                            <span className="badge-pill danger">Hết hàng</span>
                          ) : lowStock ? (
                            <span className="badge-pill amber">Sắp hết ({p.stock_quantity})</span>
                          ) : (
                            <span className="badge-pill">Còn {p.stock_quantity} {p.unit}</span>
                          )}
                        </div>
                        <ProductImage src={p.image_url} alt={p.name} />
                        {totalPhotos > 1 && (
                          <span className="media-count-badge">
                            <ImagePlus size={11} /> {totalPhotos} ảnh
                          </span>
                        )}
                      </Link>

                      <div className="product-card-body">
                        <div className="product-card-meta">
                          <span>{p.category?.name || 'Nông sản'}</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#b5842a' }}>
                            <Star size={12} fill="currentColor" /> {Number(p.rating_avg || 0).toFixed(1)} ({p.review_count})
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

                        <div className="product-card-meta">
                          <span>SKU: {p.sku}</span>
                          <span>Đã bán: {p.sold_count}</span>
                        </div>

                        {Array.isArray(p.season_tags) && p.season_tags.length > 0 && (
                          <div className="product-card-tags">
                            {p.season_tags.slice(0, 3).map((st) => (
                              <span key={st} className="tag-chip">
                                {SEASON_TYPE_LABELS[st] || st}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="product-card-foot">
                        <button
                          type="button"
                          className="button sm primary-button"
                          style={{ flex: 1 }}
                          disabled={outOfStock || !p.is_active}
                          onClick={() => addToCartQuick(p.id, 1)}
                        >
                          <ShoppingCart size={14} /> Thêm vào giỏ
                        </button>
                        {isStaff && (
                          <>
                            <button
                              type="button"
                              className="button sm secondary-button"
                              onClick={() => openEditProduct(p)}
                              title="Chỉnh sửa sản phẩm"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              className="button sm danger-button"
                              onClick={() => handleDeleteProduct(p)}
                              title="Ngừng kinh doanh"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>

              <div className="panel" style={{ marginTop: 14, padding: '0 16px' }}>
                <PaginationBar meta={meta} onPageChange={setPage} />
              </div>
            </>
          )}
        </>
      ) : (
        <article className="panel section-table-panel">
          <div className="panel-heading">
            <div>
              <h2>Danh mục sản phẩm nông sản</h2>
              <p>Quản lý nhóm danh mục dùng cho cửa hàng, cây trồng và bộ lọc gợi ý.</p>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tên danh mục</th>
                  <th>Slug</th>
                  <th>Mô tả</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <strong>{cat.name}</strong>
                    </td>
                    <td className="muted-cell">{cat.slug}</td>
                    <td className="muted-cell" style={{ maxWidth: 340 }}>
                      {cat.description || '—'}
                    </td>
                    <td>
                      <StatusBadge status={cat.is_active ? 'active' : 'cancelled'} label={cat.is_active ? 'Hoạt động' : 'Ẩn'} />
                    </td>
                    <td>
                      <div className="action-row">
                        <button type="button" className="button sm secondary-button" onClick={() => openEditCategory(cat)}>
                          <Edit3 size={13} /> Sửa
                        </button>
                        {isAdmin && (
                          <button type="button" className="button sm danger-button" onClick={() => handleDeleteCategory(cat)}>
                            <Trash2 size={13} /> Xóa
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {/* Product Create / Edit Modal */}
      <Modal
        open={productModalOpen}
        wide
        title={editingProduct ? `Chỉnh sửa: ${editingProduct.name}` : 'Thêm sản phẩm nông sản mới'}
        onClose={() => setProductModalOpen(false)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setProductModalOpen(false)}>
              Hủy
            </button>
            <button type="submit" form="product-crud-form" className="button primary-button" disabled={savingProduct}>
              {savingProduct ? 'Đang lưu...' : editingProduct ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
            </button>
          </>
        }
      >
        <form id="product-crud-form" onSubmit={handleSaveProduct} className="form-grid">
          <div className="form-field">
            <label className="form-label">Mã SKU *</label>
            <input
              className="form-input"
              required
              value={productForm.sku}
              onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
              placeholder="SP-CCBI-02"
            />
          </div>
          <div className="form-field">
            <label className="form-label">Tên sản phẩm *</label>
            <input
              className="form-input"
              required
              value={productForm.name}
              onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
              placeholder="Cà chua bi hữu cơ Đà Lạt"
            />
          </div>
          <div className="form-field">
            <label className="form-label">Danh mục *</label>
            <select
              className="form-select"
              required
              value={productForm.category_id}
              onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}
            >
              <option value="">Chọn danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Cây trồng liên kết (nguồn gốc)</label>
            <select
              className="form-select"
              value={productForm.crop_id}
              onChange={(e) => setProductForm({ ...productForm, crop_id: e.target.value })}
            >
              <option value="">Không liên kết</option>
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Giá bán (VNĐ) *</label>
            <input
              type="number"
              min={1000}
              className="form-input"
              required
              value={productForm.price}
              onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Giá gốc (VNĐ)</label>
            <input
              type="number"
              min={0}
              className="form-input"
              value={productForm.original_price}
              onChange={(e) => setProductForm({ ...productForm, original_price: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Đơn vị tính *</label>
            <input
              className="form-input"
              required
              value={productForm.unit}
              onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
              placeholder="kg, hop, bo, trai..."
            />
          </div>
          <div className="form-field">
            <label className="form-label">Chứng nhận</label>
            <input
              className="form-input"
              value={productForm.certification}
              onChange={(e) => setProductForm({ ...productForm, certification: e.target.value })}
              placeholder="VietGAP, GlobalGAP, Hữu cơ USDA"
            />
          </div>
          <div className="form-field">
            <label className="form-label">Số lượng tồn kho</label>
            <input
              type="number"
              min={0}
              className="form-input"
              value={productForm.stock_quantity}
              onChange={(e) => setProductForm({ ...productForm, stock_quantity: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Ngưỡng cảnh báo tồn thấp</label>
            <input
              type="number"
              min={0}
              className="form-input"
              value={productForm.min_stock_threshold}
              onChange={(e) => setProductForm({ ...productForm, min_stock_threshold: e.target.value })}
            />
          </div>
          <div className="form-field full">
            <label className="form-label">Hình ảnh sản phẩm (tải lên 1 hoặc nhiều ảnh — tối đa 10 ảnh/lần)</label>
            <div className="upload-toolbar">
              <label className="button sm primary-button upload-trigger-btn">
                {uploadingImages ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {uploadingImages ? 'Đang tải ảnh...' : 'Chọn ảnh từ máy tính'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={uploadingImages}
                  onChange={handleUploadFiles}
                  style={{ display: 'none' }}
                />
              </label>

              <div className="upload-url-row">
                <input
                  className="form-input"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddImageUrl()
                    }
                  }}
                  placeholder="Hoặc dán đường dẫn URL ảnh (https://...)"
                />
                <button
                  type="button"
                  className="button sm secondary-button"
                  onClick={handleAddImageUrl}
                  disabled={!imageUrlInput.trim()}
                >
                  + Thêm link
                </button>
              </div>
            </div>

            {formAllImages.length > 0 ? (
              <div className="upload-thumb-grid">
                {formAllImages.map((imgUrl, idx) => (
                  <div key={imgUrl} className={`upload-thumb-card ${idx === 0 ? 'primary' : ''}`}>
                    <img src={imgUrl} alt={`Ảnh ${idx + 1}`} />
                    <button
                      type="button"
                      className="upload-thumb-remove"
                      onClick={() => handleRemoveImage(imgUrl)}
                      title="Xóa ảnh này"
                    >
                      <X size={12} />
                    </button>
                    {idx === 0 ? (
                      <span className="upload-thumb-badge">Ảnh chính</span>
                    ) : (
                      <button
                        type="button"
                        className="upload-thumb-setmain"
                        onClick={() => handleSetPrimaryImage(imgUrl)}
                      >
                        Đặt ảnh chính
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <span className="form-hint">Chưa có ảnh nào. Ảnh đầu tiên sẽ tự động làm ảnh đại diện sản phẩm.</span>
            )}
          </div>
          <div className="form-field full">
            <label className="form-label">Thẻ đặc tính (phân tách bằng dấu phẩy — dùng cho gợi ý sản phẩm)</label>
            <input
              className="form-input"
              value={productForm.tags}
              onChange={(e) => setProductForm({ ...productForm, tags: e.target.value })}
              placeholder="huu-co, salad, giau-vitamin, nha-mang"
            />
          </div>
          <div className="form-field full">
            <label className="form-label">Mùa vụ phù hợp</label>
            <div className="checkbox-pills">
              {SEASON_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`checkbox-pill ${productForm.season_tags.includes(key) ? 'selected' : ''}`}
                  onClick={() => toggleSeasonTag(key)}
                >
                  {SEASON_TYPE_LABELS[key]}
                </button>
              ))}
            </div>
          </div>
          <div className="form-field full">
            <label className="form-label">Mô tả sản phẩm</label>
            <textarea
              className="form-textarea"
              value={productForm.description}
              onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={productForm.is_organic}
                onChange={(e) => setProductForm({ ...productForm, is_organic: e.target.checked })}
              />
              Sản phẩm hữu cơ (Organic)
            </label>
          </div>
          <div className="form-field">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={productForm.is_active}
                onChange={(e) => setProductForm({ ...productForm, is_active: e.target.checked })}
              />
              Đang mở bán trên cửa hàng
            </label>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={categoryModalOpen}
        title={editingCategory ? `Sửa danh mục: ${editingCategory.name}` : 'Thêm danh mục mới'}
        onClose={() => setCategoryModalOpen(false)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setCategoryModalOpen(false)}>
              Hủy
            </button>
            <button type="submit" form="category-crud-form" className="button primary-button" disabled={savingCategory}>
              {savingCategory ? 'Đang lưu...' : 'Lưu danh mục'}
            </button>
          </>
        }
      >
        <form id="category-crud-form" onSubmit={handleSaveCategory} className="form-grid">
          <div className="form-field full">
            <label className="form-label">Tên danh mục *</label>
            <input
              className="form-input"
              required
              value={categoryForm.name}
              onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
            />
          </div>
          <div className="form-field full">
            <label className="form-label">Slug (bỏ trống để tự sinh)</label>
            <input
              className="form-input"
              value={categoryForm.slug}
              onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value })}
            />
          </div>
          <div className="form-field full">
            <label className="form-label">Mô tả</label>
            <textarea
              className="form-textarea"
              value={categoryForm.description}
              onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
            />
          </div>
          <div className="form-field full">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={categoryForm.is_active}
                onChange={(e) => setCategoryForm({ ...categoryForm, is_active: e.target.checked })}
              />
              Hiển thị danh mục
            </label>
          </div>
        </form>
      </Modal>
    </>
  )
}
