'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowDownUp, Edit3, History, Plus, Search, Trash2 } from 'lucide-react'
import { cropsApi, farmZonesApi, seasonsApi, suppliesApi } from '@/lib/api'
import { formatDate, formatVnd, SUPPLY_TYPE_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Crop, FarmZone, PaginationMeta, Season, Supply } from '@/lib/types'
import { Modal } from '@/components/ui/modal'
import { EmptyState, ErrorBanner, LoadingState, PaginationBar, StatusBadge } from '@/components/ui/feedback'

const emptySupplyForm = {
  sku: '',
  name: '',
  supply_type: 'fertilizer',
  unit: 'kg',
  stock_quantity: '0',
  min_stock_threshold: '15',
  unit_cost: '0',
  lead_time_days: '5',
  supplier_name: '',
  expiry_date: '',
  description: '',
}

export function InventoryView() {
  const { isStaff, isAdmin, notify } = useApp()

  const [supplies, setSupplies] = useState<Supply[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [zones, setZones] = useState<FarmZone[]>([])
  const [seasons, setSeasons] = useState<Season[]>([])
  const [crops, setCrops] = useState<Crop[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)

  // CRUD Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Supply | null>(null)
  const [form, setForm] = useState(emptySupplyForm)
  const [saving, setSaving] = useState(false)

  // Stock Log Modal (import/usage/adjustment)
  const [logSupply, setLogSupply] = useState<Supply | null>(null)
  const [logForm, setLogForm] = useState({
    action_type: 'usage',
    quantity: '10',
    farm_zone_id: '',
    season_id: '',
    crop_id: '',
    usage_date: new Date().toISOString().slice(0, 10),
    notes: '',
  })

  // History modal
  const [historySupply, setHistorySupply] = useState<Supply | null>(null)

  const loadSupplies = useCallback(async () => {
    if (!isStaff) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await suppliesApi.list({
        page,
        limit: 15,
        search: search.trim() || undefined,
        supply_type: typeFilter || undefined,
        low_stock: lowStockOnly ? true : undefined,
      })
      setSupplies(res.data || [])
      setMeta(res.meta || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách vật tư')
    } finally {
      setLoading(false)
    }
  }, [isStaff, page, search, typeFilter, lowStockOnly])

  useEffect(() => {
    loadSupplies()
  }, [loadSupplies])

  useEffect(() => {
    if (!isStaff) return
    Promise.all([
      farmZonesApi.list({ limit: 50 }),
      seasonsApi.list({ limit: 50 }),
      cropsApi.list({ limit: 50 }),
    ])
      .then(([z, s, c]) => {
        setZones(z.data || [])
        setSeasons(s.data || [])
        setCrops(c.data || [])
      })
      .catch(() => {})
  }, [isStaff])

  if (!isStaff) {
    return (
      <div className="panel panel-pad">
        <EmptyState
          title="Chức năng dành cho Quản lý & Quản trị viên"
          action={<Link href="/login" className="button primary-button">Đăng nhập</Link>}
        />
      </div>
    )
  }

  const openCreate = () => {
    setEditing(null)
    setForm(emptySupplyForm)
    setModalOpen(true)
  }

  const openEdit = (s: Supply) => {
    setEditing(s)
    setForm({
      sku: s.sku,
      name: s.name,
      supply_type: s.supply_type,
      unit: s.unit,
      stock_quantity: String(s.stock_quantity),
      min_stock_threshold: String(s.min_stock_threshold),
      unit_cost: String(s.unit_cost),
      lead_time_days: String(s.lead_time_days),
      supplier_name: s.supplier_name || '',
      expiry_date: s.expiry_date ? s.expiry_date.slice(0, 10) : '',
      description: s.description || '',
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        sku: form.sku.trim(),
        name: form.name.trim(),
        supply_type: form.supply_type,
        unit: form.unit.trim(),
        stock_quantity: Number(form.stock_quantity),
        min_stock_threshold: Number(form.min_stock_threshold),
        unit_cost: Number(form.unit_cost),
        lead_time_days: Number(form.lead_time_days),
        supplier_name: form.supplier_name.trim() || null,
        expiry_date: form.expiry_date || null,
        description: form.description.trim() || null,
      }
      if (editing) {
        await suppliesApi.update(editing.id, payload)
        notify('Đã cập nhật vật tư nông nghiệp', 'success')
      } else {
        await suppliesApi.create(payload)
        notify('Đã thêm vật tư mới', 'success')
      }
      setModalOpen(false)
      await loadSupplies()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu vật tư thất bại', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (s: Supply) => {
    if (!window.confirm(`Ngừng sử dụng vật tư "${s.name}"?`)) return
    try {
      await suppliesApi.delete(s.id)
      notify('Đã ngừng hoạt động vật tư', 'info')
      await loadSupplies()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xóa vật tư thất bại', 'error')
    }
  }

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!logSupply) return
    setSaving(true)
    try {
      await suppliesApi.logUsage(logSupply.id, {
        action_type: logForm.action_type,
        quantity: Number(logForm.quantity),
        farm_zone_id: logForm.farm_zone_id ? Number(logForm.farm_zone_id) : null,
        season_id: logForm.season_id ? Number(logForm.season_id) : null,
        crop_id: logForm.crop_id ? Number(logForm.crop_id) : null,
        usage_date: logForm.usage_date,
        notes: logForm.notes.trim() || null,
      })
      notify('Đã ghi nhận xuất/nhập kho vật tư thành công', 'success')
      setLogSupply(null)
      await loadSupplies()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ghi nhận nhật ký thất bại', 'error')
    } finally {
      setSaving(false)
    }
  }

  const openHistory = async (id: number) => {
    try {
      const res = await suppliesApi.getById(id)
      setHistorySupply(res.data)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể tải lịch sử vật tư', 'error')
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">QUẢN LÝ NÔNG TRẠI · VẬT TƯ & KHO</div>
          <h1>Vật tư & Kho nông nghiệp</h1>
          <p className="page-subtitle">
            Theo dõi tồn kho hạt giống, phân bón, chế phẩm sinh học và ghi nhận xuất/nhập kho phục vụ dự báo bổ sung kho.
          </p>
        </div>
        <div className="heading-actions">
          <Link href="/advisor" className="button secondary-button">Dự báo bổ sung kho</Link>
          <button type="button" className="button primary-button" onClick={openCreate}>
            <Plus size={16} /> Thêm vật tư
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadSupplies} />

      <article className="panel section-table-panel">
        <div className="panel-heading">
          <div><h2>Danh sách vật tư ({meta?.total ?? supplies.length})</h2></div>
          <div className="filter-bar" style={{ marginTop: 0 }}>
            <label className="search-field">
              <Search size={15} />
              <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="SKU, tên, nhà cung cấp..." />
            </label>
            <select className="form-select filter-select" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }}>
              <option value="">Tất cả loại</option>
              {Object.entries(SUPPLY_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <label className="checkbox-row">
              <input type="checkbox" checked={lowStockOnly} onChange={(e) => { setLowStockOnly(e.target.checked); setPage(1) }} />
              Chỉ xem sắp hết
            </label>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : supplies.length === 0 ? (
          <EmptyState title="Không có vật tư nào" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã / Tên vật tư</th>
                    <th>Phân loại</th>
                    <th>Tồn kho / Ngưỡng</th>
                    <th>Đơn giá / Chờ nhập</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {supplies.map((s) => {
                    const isLow = Number(s.stock_quantity) <= Number(s.min_stock_threshold)
                    return (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.name}</strong>
                          <div style={{ fontSize: 11, color: '#7e8b80' }}>{s.sku} · {s.supplier_name || '—'}</div>
                        </td>
                        <td>{SUPPLY_TYPE_LABELS[s.supply_type] || s.supply_type}</td>
                        <td className="amount-cell">
                          {Number(s.stock_quantity)} {s.unit}
                          <div style={{ fontSize: 11, color: '#7e8b80', fontWeight: 400 }}>
                            Ngưỡng tối thiểu: {Number(s.min_stock_threshold)} {s.unit}
                          </div>
                        </td>
                        <td>
                          {formatVnd(s.unit_cost)}/{s.unit}
                          <div style={{ fontSize: 11, color: '#7e8b80' }}>Chờ nhập hàng: {s.lead_time_days} ngày</div>
                        </td>
                        <td>
                          <StatusBadge status={isLow ? 'critical' : 'healthy'} label={isLow ? 'Cần nhập thêm' : 'Đủ dùng'} />
                        </td>
                        <td>
                          <div className="action-row">
                            <button
                              type="button"
                              className="button sm primary-button"
                              onClick={() => {
                                setLogSupply(s)
                                setLogForm({
                                  action_type: 'usage',
                                  quantity: '5',
                                  farm_zone_id: '',
                                  season_id: '',
                                  crop_id: '',
                                  usage_date: new Date().toISOString().slice(0, 10),
                                  notes: '',
                                })
                              }}
                            >
                              <ArrowDownUp size={13} /> Xuất/Nhập
                            </button>
                            <button type="button" className="button sm secondary-button" onClick={() => openHistory(s.id)} title="Lịch sử">
                              <History size={13} />
                            </button>
                            <button type="button" className="button sm secondary-button" onClick={() => openEdit(s)}>
                              <Edit3 size={13} />
                            </button>
                            {isAdmin && (
                              <button type="button" className="button sm danger-button" onClick={() => handleDelete(s)}>
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar meta={meta} onPageChange={setPage} />
          </>
        )}
      </article>

      {/* Supply CRUD Modal */}
      <Modal
        open={modalOpen}
        wide
        title={editing ? `Sửa vật tư: ${editing.name}` : 'Thêm vật tư nông nghiệp'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setModalOpen(false)}>Hủy</button>
            <button type="submit" form="supply-form" className="button primary-button" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu vật tư'}
            </button>
          </>
        }
      >
        <form id="supply-form" onSubmit={handleSave} className="form-grid">
          <div className="form-field">
            <label className="form-label">Mã SKU *</label>
            <input className="form-input" required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Tên vật tư *</label>
            <input className="form-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Loại vật tư *</label>
            <select className="form-select" value={form.supply_type} onChange={(e) => setForm({ ...form, supply_type: e.target.value })}>
              {Object.entries(SUPPLY_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Đơn vị tính *</label>
            <input className="form-input" required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="kg, lit, bao, goi" />
          </div>
          <div className="form-field">
            <label className="form-label">Tồn kho hiện tại</label>
            <input type="number" step="0.1" min={0} className="form-input" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Ngưỡng cảnh báo tối thiểu</label>
            <input type="number" step="0.1" min={0} className="form-input" value={form.min_stock_threshold} onChange={(e) => setForm({ ...form, min_stock_threshold: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Đơn giá (VNĐ)</label>
            <input type="number" min={0} className="form-input" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Thời gian chờ nhập hàng (ngày)</label>
            <input type="number" min={1} className="form-input" value={form.lead_time_days} onChange={(e) => setForm({ ...form, lead_time_days: e.target.value })} />
            <span className="form-hint">Số ngày từ lúc đặt mua đến khi NCC giao vật tư về kho (dùng cho dự báo kho).</span>
          </div>
          <div className="form-field">
            <label className="form-label">Nhà cung cấp</label>
            <input className="form-input" value={form.supplier_name} onChange={(e) => setForm({ ...form, supplier_name: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Hạn sử dụng</label>
            <input type="date" className="form-input" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
          </div>
          <div className="form-field full">
            <label className="form-label">Mô tả</label>
            <textarea className="form-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Supply Usage / Import Log Modal */}
      <Modal
        open={Boolean(logSupply)}
        title={`Ghi nhận kho: ${logSupply?.name || ''} (Tồn: ${logSupply?.stock_quantity} ${logSupply?.unit})`}
        onClose={() => setLogSupply(null)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setLogSupply(null)}>Hủy</button>
            <button type="submit" form="supply-log-form" className="button primary-button" disabled={saving}>
              {saving ? 'Đang ghi nhận...' : 'Xác nhận cập nhật kho'}
            </button>
          </>
        }
      >
        <form id="supply-log-form" onSubmit={handleSaveLog} className="form-grid">
          <div className="form-field">
            <label className="form-label">Loại giao dịch *</label>
            <select className="form-select" value={logForm.action_type} onChange={(e) => setLogForm({ ...logForm, action_type: e.target.value })}>
              <option value="usage">Xuất sử dụng canh tác (Trừ kho)</option>
              <option value="import">Nhập thêm hàng mới (Cộng kho)</option>
              <option value="adjustment">Kiểm kê điều chỉnh (Đặt tồn mới)</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Số lượng ({logSupply?.unit}) *</label>
            <input type="number" step="0.1" min={0.1} className="form-input" required value={logForm.quantity} onChange={(e) => setLogForm({ ...logForm, quantity: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Ngày thực hiện</label>
            <input type="date" className="form-input" value={logForm.usage_date} onChange={(e) => setLogForm({ ...logForm, usage_date: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Khu vực canh tác</label>
            <select className="form-select" value={logForm.farm_zone_id} onChange={(e) => setLogForm({ ...logForm, farm_zone_id: e.target.value })}>
              <option value="">Không gắn khu vực</option>
              {zones.map((z) => <option key={z.id} value={z.id}>{z.code} — {z.name}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Mùa vụ</label>
            <select className="form-select" value={logForm.season_id} onChange={(e) => setLogForm({ ...logForm, season_id: e.target.value })}>
              <option value="">Không gắn mùa vụ</option>
              {seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Cây trồng</label>
            <select className="form-select" value={logForm.crop_id} onChange={(e) => setLogForm({ ...logForm, crop_id: e.target.value })}>
              <option value="">Không gắn cây trồng</option>
              {crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-field full">
            <label className="form-label">Ghi chú</label>
            <input className="form-input" value={logForm.notes} onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Supply History Modal */}
      <Modal
        open={Boolean(historySupply)}
        wide
        title={`Nhật ký xuất/nhập kho: ${historySupply?.name || ''}`}
        onClose={() => setHistorySupply(null)}
      >
        {historySupply?.usageLogs && historySupply.usageLogs.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr><th>Ngày</th><th>Loại</th><th>Số lượng</th><th>Khu vực / Cây</th><th>Người thực hiện</th><th>Ghi chú</th></tr>
            </thead>
            <tbody>
              {historySupply.usageLogs.map((log) => (
                <tr key={log.id}>
                  <td>{formatDate(log.usage_date)}</td>
                  <td>
                    <StatusBadge
                      status={log.action_type === 'import' ? 'complete' : log.action_type === 'usage' ? 'confirmed' : 'shipping'}
                      label={log.action_type === 'import' ? 'Nhập kho' : log.action_type === 'usage' ? 'Xuất dùng' : 'Điều chỉnh'}
                    />
                  </td>
                  <td className="amount-cell">{log.quantity} {historySupply.unit}</td>
                  <td>{[log.farmZone?.code, log.crop?.name].filter(Boolean).join(' · ') || '—'}</td>
                  <td>{log.performer?.full_name || '—'}</td>
                  <td className="muted-cell">{log.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState title="Chưa có lịch sử xuất/nhập kho" />
        )}
      </Modal>
    </>
  )
}
