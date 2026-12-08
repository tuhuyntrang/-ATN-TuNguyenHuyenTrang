'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Edit3, Eye, Plus, QrCode, Search, Trash2 } from 'lucide-react'
import { cropsApi, farmZonesApi, harvestBatchesApi, productsApi, seasonsApi } from '@/lib/api'
import { BATCH_STATUS_LABELS, formatDate, formatUnit } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Crop, FarmZone, HarvestBatch, PaginationMeta, Product, Season } from '@/lib/types'
import { Modal } from '@/components/ui/modal'
import { EmptyState, ErrorBanner, LoadingState, PaginationBar, StatusBadge } from '@/components/ui/feedback'

const emptyBatchForm = {
  batch_code: '',
  farm_zone_id: '',
  season_id: '',
  crop_id: '',
  product_id: '',
  planted_date: '',
  harvest_date: new Date().toISOString().slice(0, 10),
  expiry_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  harvested_quantity: '50',
  remaining_quantity: '50',
  quality_grade: 'A',
  status: 'available',
  sync_product_stock: true,
  notes: '',
}

export function HarvestsView() {
  const { isStaff, notify } = useApp()

  const [batches, setBatches] = useState<HarvestBatch[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [zones, setZones] = useState<FarmZone[]>([])
  const [seasons, setSeasons] = useState<Season[]>([])
  const [crops, setCrops] = useState<Crop[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<HarvestBatch | null>(null)
  const [form, setForm] = useState(emptyBatchForm)
  const [saving, setSaving] = useState(false)
  const [detailBatch, setDetailBatch] = useState<HarvestBatch | null>(null)

  const loadBatches = useCallback(async () => {
    if (!isStaff) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await harvestBatchesApi.list({
        page,
        limit: 15,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      })
      setBatches(res.data || [])
      setMeta(res.meta || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách lô thu hoạch')
    } finally {
      setLoading(false)
    }
  }, [isStaff, page, search, statusFilter])

  useEffect(() => {
    loadBatches()
  }, [loadBatches])

  useEffect(() => {
    if (!isStaff) return
    Promise.all([
      farmZonesApi.list({ limit: 50 }),
      seasonsApi.list({ limit: 50 }),
      cropsApi.list({ limit: 50 }),
      productsApi.list({ limit: 100 }),
    ])
      .then(([z, s, c, p]) => {
        setZones(z.data || [])
        setSeasons(s.data || [])
        setCrops(c.data || [])
        setProducts(p.data || [])
      })
      .catch(() => {})
  }, [isStaff])

  if (!isStaff) {
    const selectedProduct = products.find((p) => String(p.id) === form.product_id)
  const batchUnitLabel = selectedProduct ? formatUnit(selectedProduct.unit) : 'đơn vị'

  return (
      <div className="panel panel-pad">
        <EmptyState
          title="Chức năng quản lý lô thu hoạch dành cho Quản lý & Admin"
          action={<Link href="/trace" className="button primary-button">Tra cứu truy xuất nguồn gốc</Link>}
        />
      </div>
    )
  }

  const findMatchingProductForCrop = (cropIdStr: string) => {
    if (!cropIdStr) return ''
    const matched = products.find((p) => String(p.crop_id || '') === cropIdStr)
    return matched ? String(matched.id) : ''
  }

  const applyZoneDefaults = (zoneIdStr: string) => {
    const z = zones.find((item) => String(item.id) === zoneIdStr)
    const cropIdStr = z?.current_crop_id ? String(z.current_crop_id) : (crops[0] ? String(crops[0].id) : '')
    return {
      farm_zone_id: zoneIdStr,
      season_id: z?.current_season_id ? String(z.current_season_id) : (seasons[0] ? String(seasons[0].id) : ''),
      crop_id: cropIdStr,
      planted_date: z?.planted_date ? z.planted_date.slice(0, 10) : '',
      product_id: findMatchingProductForCrop(cropIdStr),
    }
  }

  const openCreate = () => {
    setEditing(null)
    const firstZoneId = zones[0] ? String(zones[0].id) : ''
    const zoneDefaults = applyZoneDefaults(firstZoneId)
    setForm({
      ...emptyBatchForm,
      batch_code: `LOT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      ...zoneDefaults,
    })
    setModalOpen(true)
  }

  const openEdit = (b: HarvestBatch) => {
    setEditing(b)
    setForm({
      batch_code: b.batch_code,
      farm_zone_id: String(b.farm_zone_id),
      season_id: String(b.season_id),
      crop_id: String(b.crop_id),
      product_id: b.product_id ? String(b.product_id) : '',
      planted_date: b.planted_date?.slice(0, 10) || '',
      harvest_date: b.harvest_date?.slice(0, 10) || '',
      expiry_date: b.expiry_date?.slice(0, 10) || '',
      harvested_quantity: String(b.harvested_quantity),
      remaining_quantity: String(b.remaining_quantity),
      quality_grade: b.quality_grade,
      status: b.status,
      sync_product_stock: true,
      notes: b.notes || '',
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editing) {
        await harvestBatchesApi.update(editing.id, {
          product_id: form.product_id ? Number(form.product_id) : null,
          expiry_date: form.expiry_date,
          remaining_quantity: Number(form.remaining_quantity),
          quality_grade: form.quality_grade,
          status: form.status,
          notes: form.notes.trim() || null,
        })
        notify('Đã cập nhật lô thu hoạch & đồng bộ tồn kho sản phẩm', 'success')
      } else {
        await harvestBatchesApi.create({
          batch_code: form.batch_code.trim(),
          farm_zone_id: Number(form.farm_zone_id),
          season_id: Number(form.season_id),
          crop_id: Number(form.crop_id),
          product_id: form.product_id ? Number(form.product_id) : null,
          planted_date: form.planted_date || null,
          harvest_date: form.harvest_date,
          expiry_date: form.expiry_date,
          harvested_quantity: Number(form.harvested_quantity),
          remaining_quantity: Number(form.remaining_quantity),
          quality_grade: form.quality_grade,
          status: form.status,
          sync_product_stock: form.sync_product_stock,
          notes: form.notes.trim() || null,
        })
        notify('Đã tạo lô thu hoạch mới thành công', 'success')
      }
      setModalOpen(false)
      await loadBatches()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu lô thu hoạch thất bại', 'error')
    } finally {
      setSaving(false)
    }
  }

  const openDetail = async (id: number) => {
    try {
      const res = await harvestBatchesApi.getById(id)
      setDetailBatch(res.data)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xem chi tiết lô', 'error')
    }
  }

  const handleDelete = async (b: HarvestBatch) => {
    if (!window.confirm(`Xóa lô thu hoạch "${b.batch_code}"? (Tồn kho sản phẩm liên kết sẽ tự động trừ lại tương ứng)`)) {
      return
    }
    try {
      await harvestBatchesApi.delete(b.id)
      notify(`Đã xóa lô thu hoạch ${b.batch_code}`, 'info')
      await loadBatches()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa lô thu hoạch', 'error')
    }
  }

  const selectedProduct = products.find((p) => String(p.id) === form.product_id)
  const batchUnitLabel = selectedProduct ? formatUnit(selectedProduct.unit) : 'đơn vị'

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">QUẢN LÝ NÔNG TRẠI · LÔ THU HOẠCH & LIÊN KẾT ĐƠN HÀNG</div>
          <h1>Lô thu hoạch</h1>
          <p className="page-subtitle">
            Liên kết khu vực canh tác, mùa vụ, cây trồng với sản phẩm cửa hàng và tự động phân bổ vào đơn hàng theo chuẩn FEFO.
          </p>
        </div>
        <div className="heading-actions">
          <Link href="/trace" className="button secondary-button">
            <QrCode size={15} /> Trang truy xuất
          </Link>
          <button type="button" className="button primary-button" onClick={openCreate}>
            <Plus size={16} /> Ghi nhận lô thu hoạch
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadBatches} />

      <article className="panel section-table-panel">
        <div className="panel-heading">
          <div><h2>Danh sách lô thu hoạch ({meta?.total ?? batches.length})</h2></div>
          <div className="filter-bar" style={{ marginTop: 0 }}>
            <label className="search-field">
              <Search size={15} />
              <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Tìm theo mã lô..." />
            </label>
            <select className="form-select filter-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
              <option value="">Tất cả trạng thái</option>
              {Object.entries(BATCH_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : batches.length === 0 ? (
          <EmptyState title="Chưa có lô thu hoạch nào" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã lô / Hạng</th>
                    <th>Khu vực · Mùa vụ · Cây</th>
                    <th>Sản phẩm liên kết</th>
                    <th>Thu hoạch / Hạn dùng</th>
                    <th>Tồn / Tổng thu</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <strong>{b.batch_code}</strong>
                        <div style={{ fontSize: 11, color: '#7e8b80' }}>Chất lượng: Hạng {b.quality_grade}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <b>{b.farmZone?.code}</b> · {b.crop?.name}
                        <div style={{ fontSize: 11, color: '#7e8b80' }}>{b.season?.name}</div>
                      </td>
                      <td>{b.product ? b.product.name : <span className="muted-cell">Chưa gắn SP</span>}</td>
                      <td style={{ fontSize: 12 }}>
                        Hái: {formatDate(b.harvest_date)}
                        <div style={{ fontSize: 11, color: '#a55c32' }}>HSD: {formatDate(b.expiry_date)}</div>
                      </td>
                      <td className="amount-cell">
                        {b.remaining_quantity} / {b.harvested_quantity} {b.product?.unit ? formatUnit(b.product.unit) : 'đơn vị'}
                      </td>
                      <td>
                        <StatusBadge status={b.status} label={BATCH_STATUS_LABELS[b.status] || b.status} />
                      </td>
                      <td>
                        <div className="action-row">
                          <button type="button" className="button sm secondary-button" onClick={() => openDetail(b.id)} title="Xem đơn liên kết">
                            <Eye size={13} />
                          </button>
                          <Link href={`/trace?code=${encodeURIComponent(b.batch_code)}`} className="button sm secondary-button" title="Truy xuất nguồn gốc">
                            <QrCode size={13} />
                          </Link>
                          <button type="button" className="button sm secondary-button" onClick={() => openEdit(b)}>
                            <Edit3 size={13} /> Sửa
                          </button>
                          <button type="button" className="button sm danger-button" onClick={() => handleDelete(b)} title="Xóa lô thu hoạch">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar meta={meta} onPageChange={setPage} />
          </>
        )}
      </article>

      <Modal
        open={modalOpen}
        wide
        title={editing ? `Cập nhật lô: ${editing.batch_code}` : 'Ghi nhận lô thu hoạch mới'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setModalOpen(false)}>Hủy</button>
            <button type="submit" form="batch-form" className="button primary-button" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu lô thu hoạch'}
            </button>
          </>
        }
      >
        <form id="batch-form" onSubmit={handleSave} className="form-grid">
          <div className="form-field">
            <label className="form-label">Mã lô *</label>
            <input className="form-input" required disabled={Boolean(editing)} value={form.batch_code} onChange={(e) => setForm({ ...form, batch_code: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Sản phẩm liên kết</label>
            <select className="form-select" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
              <option value="">Chưa gắn sản phẩm cửa hàng</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} ({formatUnit(p.unit)})
                  {form.crop_id && String(p.crop_id || '') === form.crop_id ? ' ✓ Cùng giống cây' : ''}
                </option>
              ))}
            </select>
            {form.crop_id && !form.product_id && (
              <span className="form-hint">
                Cây trồng này chưa có sản phẩm tương ứng trên cửa hàng — bạn có thể để trống hoặc tạo sản phẩm gắn cây này ở mục Cửa hàng.
              </span>
            )}
          </div>
          {!editing && (
            <>
              <div className="form-field">
                <label className="form-label">Khu vực canh tác *</label>
                <select
                  className="form-select"
                  required
                  value={form.farm_zone_id}
                  onChange={(e) => {
                    const zoneDefaults = applyZoneDefaults(e.target.value)
                    setForm((prev) => ({ ...prev, ...zoneDefaults }))
                  }}
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.code} — {z.name}
                      {z.currentCrop ? ` (${z.currentCrop.name})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Mùa vụ *</label>
                <select className="form-select" required value={form.season_id} onChange={(e) => setForm({ ...form, season_id: e.target.value })}>
                  {seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Cây trồng *</label>
                <select
                  className="form-select"
                  required
                  value={form.crop_id}
                  onChange={(e) => {
                    const nextCropId = e.target.value
                    setForm((prev) => ({
                      ...prev,
                      crop_id: nextCropId,
                      product_id: findMatchingProductForCrop(nextCropId),
                    }))
                  }}
                >
                  {crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Ngày gieo trồng</label>
                <input type="date" className="form-input" value={form.planted_date} onChange={(e) => setForm({ ...form, planted_date: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Ngày thu hoạch *</label>
                <input type="date" className="form-input" required value={form.harvest_date} onChange={(e) => setForm({ ...form, harvest_date: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Sản lượng thu hoạch ({batchUnitLabel}) *</label>
                <input
                  type="number"
                  min={1}
                  className="form-input"
                  required
                  value={form.harvested_quantity}
                  onChange={(e) => setForm({ ...form, harvested_quantity: e.target.value, remaining_quantity: e.target.value })}
                />
                <span className="form-hint">Tính theo đơn vị bán của sản phẩm liên kết ({batchUnitLabel}).</span>
              </div>
            </>
          )}
          <div className="form-field">
            <label className="form-label">Hạn sử dụng *</label>
            <input type="date" className="form-input" required value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Tồn còn lại ({batchUnitLabel}) *</label>
            <input type="number" min={0} className="form-input" required value={form.remaining_quantity} onChange={(e) => setForm({ ...form, remaining_quantity: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Hạng chất lượng</label>
            <select className="form-select" value={form.quality_grade} onChange={(e) => setForm({ ...form, quality_grade: e.target.value })}>
              <option value="A">Hạng A (Tuyển chọn)</option>
              <option value="B">Hạng B (Tiêu chuẩn)</option>
              <option value="C">Hạng C (Chế biến)</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Trạng thái</label>
            <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {Object.entries(BATCH_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {!editing && (
            <div className="form-field full">
              <label className="checkbox-row">
                <input type="checkbox" checked={form.sync_product_stock} onChange={(e) => setForm({ ...form, sync_product_stock: e.target.checked })} />
                Tự động cộng sản lượng lô này vào tồn kho sản phẩm cửa hàng
              </label>
            </div>
          )}
          <div className="form-field full">
            <label className="form-label">Ghi chú kiểm định</label>
            <textarea className="form-textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailBatch)}
        wide
        title={`Lô ${detailBatch?.batch_code || ''} — Đơn hàng liên kết`}
        onClose={() => setDetailBatch(null)}
      >
        {detailBatch && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="kv-grid">
              <div className="kv-box"><span>Khu vực & Mùa vụ</span><strong>{detailBatch.farmZone?.name} · {detailBatch.season?.name}</strong></div>
              <div className="kv-box"><span>Sản phẩm & Tồn</span><strong>{detailBatch.product?.name || '—'} ({detailBatch.remaining_quantity}/{detailBatch.harvested_quantity})</strong></div>
            </div>
            <h4 style={{ margin: '6px 0 0', fontSize: 14 }}>Các đơn hàng đã xuất hàng từ lô này</h4>
            {detailBatch.orderItems && detailBatch.orderItems.length > 0 ? (
              <table className="data-table">
                <thead>
                  <tr><th>Mã đơn hàng</th><th>Số lượng xuất</th><th>Trạng thái đơn</th><th>Ngày đặt</th></tr>
                </thead>
                <tbody>
                  {detailBatch.orderItems.map((oi) => (
                    <tr key={oi.id}>
                      <td><strong>{oi.order?.order_code || '—'}</strong></td>
                      <td>{oi.quantity}</td>
                      <td><StatusBadge status={oi.order?.status || 'pending'} /></td>
                      <td>{formatDate(oi.order?.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState title="Chưa có đơn hàng nào phân bổ từ lô này" />
            )}
          </div>
        )}
      </Modal>
    </>
  )
}
