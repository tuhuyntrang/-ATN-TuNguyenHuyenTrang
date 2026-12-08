'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Edit3, Eye, Plus, Search, Sprout, Trash2 } from 'lucide-react'
import { cropsApi, farmZonesApi, seasonsApi } from '@/lib/api'
import { formatDate, IRRIGATION_TYPE_LABELS, SOIL_TYPE_LABELS, ZONE_STATUS_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Crop, FarmZone, PaginationMeta, Season } from '@/lib/types'
import { Modal } from '@/components/ui/modal'
import { EmptyState, ErrorBanner, LoadingState, PaginationBar, StatusBadge } from '@/components/ui/feedback'

const emptyZoneForm = {
  code: '',
  name: '',
  area_sqm: '1000',
  soil_type: 'nha_mang_gia_the',
  soil_ph: '6.5',
  irrigation_type: 'nho_giot',
  custom_irrigation: '',
  current_crop_id: '',
  current_season_id: '',
  planted_date: '',
  location_note: '',
  status: 'active',
}

export function FieldsView() {
  const { isStaff, isAdmin, notify } = useApp()

  const [zones, setZones] = useState<FarmZone[]>([])
  const [crops, setCrops] = useState<Crop[]>([])
  const [seasons, setSeasons] = useState<Season[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<FarmZone | null>(null)
  const [form, setForm] = useState(emptyZoneForm)
  const [saving, setSaving] = useState(false)
  const [detailZone, setDetailZone] = useState<FarmZone | null>(null)

  const loadZones = useCallback(async () => {
    if (!isStaff) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await farmZonesApi.list({
        page,
        limit: 15,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      })
      setZones(res.data || [])
      setMeta(res.meta || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách khu vực canh tác')
    } finally {
      setLoading(false)
    }
  }, [isStaff, page, search, statusFilter])

  useEffect(() => {
    loadZones()
  }, [loadZones])

  useEffect(() => {
    if (!isStaff) return
    Promise.all([cropsApi.list({ limit: 100 }), seasonsApi.list({ limit: 50 })])
      .then(([cRes, sRes]) => {
        setCrops(cRes.data || [])
        setSeasons(sRes.data || [])
      })
      .catch(() => {})
  }, [isStaff])

  if (!isStaff) {
    return (
      <div className="panel panel-pad">
        <EmptyState
          title="Khu vực dành cho Quản lý nông trại & Quản trị viên"
          description="Vui lòng đăng nhập bằng tài khoản manager hoặc admin để quản lý khu vực canh tác."
          action={<Link href="/login" className="button primary-button">Đăng nhập</Link>}
        />
      </div>
    )
  }

  const openCreate = () => {
    setEditing(null)
    setForm(emptyZoneForm)
    setModalOpen(true)
  }

  const openEdit = (z: FarmZone) => {
    const rawIrr = z.irrigation_type || ''
    const isPreset = !rawIrr || Boolean(IRRIGATION_TYPE_LABELS[rawIrr])
    setEditing(z)
    setForm({
      code: z.code,
      name: z.name,
      area_sqm: String(z.area_sqm),
      soil_type: z.soil_type,
      soil_ph: String(z.soil_ph),
      irrigation_type: isPreset ? rawIrr : '__other__',
      custom_irrigation: isPreset ? '' : rawIrr,
      current_crop_id: z.current_crop_id ? String(z.current_crop_id) : '',
      current_season_id: z.current_season_id ? String(z.current_season_id) : '',
      planted_date: z.planted_date ? z.planted_date.slice(0, 10) : '',
      location_note: z.location_note || '',
      status: z.status,
    })
    setModalOpen(true)
  }

  const openDetail = async (id: number) => {
    try {
      const res = await farmZonesApi.getById(id)
      setDetailZone(res.data)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể tải chi tiết khu vực', 'error')
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const finalIrrigation =
        form.irrigation_type === '__other__'
          ? form.custom_irrigation.trim() || null
          : form.irrigation_type.trim() || null

      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        area_sqm: Number(form.area_sqm),
        soil_type: form.soil_type,
        soil_ph: Number(form.soil_ph),
        irrigation_type: finalIrrigation,
        current_crop_id: form.current_crop_id ? Number(form.current_crop_id) : null,
        current_season_id: form.current_season_id ? Number(form.current_season_id) : null,
        planted_date: form.planted_date || null,
        location_note: form.location_note.trim() || null,
        status: form.status,
      }
      if (editing) {
        await farmZonesApi.update(editing.id, payload)
        notify('Đã cập nhật khu vực canh tác', 'success')
      } else {
        await farmZonesApi.create(payload)
        notify('Đã thêm khu vực canh tác mới', 'success')
      }
      setModalOpen(false)
      await loadZones()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu khu vực thất bại', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (z: FarmZone) => {
    if (!window.confirm(`Xóa khu vực "${z.name}"?`)) return
    try {
      await farmZonesApi.delete(z.id)
      notify('Đã xóa khu vực canh tác', 'info')
      await loadZones()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa khu vực', 'error')
    }
  }

  const totalArea = zones.reduce((acc, z) => acc + Number(z.area_sqm || 0), 0)

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">QUẢN LÝ NÔNG TRẠI · KHU VỰC CANH TÁC</div>
          <h1>Khu vực canh tác</h1>
          <p className="page-subtitle">
            Quản lý diện tích, loại đất, độ pH và hệ thống tưới phục vụ trực tiếp cho tư vấn chọn cây trồng.
          </p>
        </div>
        <div className="heading-actions">
          <Link href="/advisor" className="button secondary-button">
            <Sprout size={15} /> Tư vấn chọn cây
          </Link>
          <button type="button" className="button primary-button" onClick={openCreate}>
            <Plus size={16} /> Thêm khu vực
          </button>
        </div>
      </div>

      <section className="metrics-grid">
        <div className="metric-card">
          <div className="metric-top"><span>Tổng số khu vực</span></div>
          <div className="metric-value">{meta?.total ?? zones.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top"><span>Tổng diện tích (trang hiện tại)</span></div>
          <div className="metric-value">{totalArea.toLocaleString('vi-VN')} m²</div>
        </div>
        <div className="metric-card">
          <div className="metric-top"><span>Đang canh tác</span></div>
          <div className="metric-value">{zones.filter((z) => z.status === 'active').length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-top"><span>Độ pH trung bình</span></div>
          <div className="metric-value">
            {zones.length > 0
              ? (zones.reduce((s, z) => s + Number(z.soil_ph || 6.5), 0) / zones.length).toFixed(2)
              : '—'}
          </div>
        </div>
      </section>

      <ErrorBanner message={error} onRetry={loadZones} />

      <article className="panel section-table-panel">
        <div className="panel-heading">
          <div><h2>Danh sách khu vực canh tác</h2></div>
          <div className="filter-bar" style={{ marginTop: 0 }}>
            <label className="search-field">
              <Search size={15} />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Tìm mã hoặc tên khu vực..."
              />
            </label>
            <select
              className="form-select filter-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(ZONE_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : zones.length === 0 ? (
          <EmptyState title="Chưa có khu vực canh tác" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã / Tên khu vực</th>
                    <th>Đang trồng</th>
                    <th>Diện tích</th>
                    <th>Loại đất & pH</th>
                    <th>Tưới tiêu</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {zones.map((z) => (
                    <tr key={z.id}>
                      <td>
                        <div className="customer-cell">
                          <span>
                            <strong>{z.name}</strong>
                            <small>{z.code}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        {z.currentCrop ? (
                          <div>
                            <strong style={{ color: '#2b5e3b' }}>{z.currentCrop.name}</strong>
                            <div style={{ fontSize: 11, color: '#7e8b80' }}>
                              {z.currentSeason?.name || 'Chưa gắn mùa vụ'}
                              {z.planted_date ? ` · Gieo ${formatDate(z.planted_date)}` : ''}
                            </div>
                          </div>
                        ) : (
                          <span className="muted-cell">Chưa xuống giống</span>
                        )}
                      </td>
                      <td className="amount-cell">{Number(z.area_sqm).toLocaleString('vi-VN')} m²</td>
                      <td>
                        {SOIL_TYPE_LABELS[z.soil_type] || z.soil_type} · <b>pH {z.soil_ph}</b>
                      </td>
                      <td className="muted-cell">
                        {z.irrigation_type ? IRRIGATION_TYPE_LABELS[z.irrigation_type] || z.irrigation_type : '—'}
                      </td>
                      <td>
                        <StatusBadge status={z.status} label={ZONE_STATUS_LABELS[z.status] || z.status} />
                      </td>
                      <td>
                        <div className="action-row">
                          <button type="button" className="button sm secondary-button" onClick={() => openDetail(z.id)}>
                            <Eye size={13} />
                          </button>
                          <button type="button" className="button sm secondary-button" onClick={() => openEdit(z)}>
                            <Edit3 size={13} /> Sửa
                          </button>
                          {isAdmin && (
                            <button type="button" className="button sm danger-button" onClick={() => handleDelete(z)}>
                              <Trash2 size={13} />
                            </button>
                          )}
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
        title={editing ? `Sửa khu vực: ${editing.name}` : 'Thêm khu vực canh tác'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setModalOpen(false)}>Hủy</button>
            <button type="submit" form="zone-form" className="button primary-button" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu khu vực'}
            </button>
          </>
        }
      >
        <form id="zone-form" onSubmit={handleSave} className="form-grid">
          <div className="form-field">
            <label className="form-label">Mã khu vực *</label>
            <input className="form-input" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ZONE-D1" />
          </div>
          <div className="form-field">
            <label className="form-label">Tên khu vực *</label>
            <input className="form-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nhà màng D1" />
          </div>
          <div className="form-field">
            <label className="form-label">Diện tích (m²) *</label>
            <input type="number" min={1} className="form-input" required value={form.area_sqm} onChange={(e) => setForm({ ...form, area_sqm: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Độ pH đất *</label>
            <input type="number" step="0.1" min={3} max={10} className="form-input" required value={form.soil_ph} onChange={(e) => setForm({ ...form, soil_ph: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Loại đất *</label>
            <select className="form-select" value={form.soil_type} onChange={(e) => setForm({ ...form, soil_type: e.target.value })}>
              {Object.entries(SOIL_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Hệ thống tưới</label>
            <select
              className="form-select"
              value={form.irrigation_type}
              onChange={(e) => setForm({ ...form, irrigation_type: e.target.value })}
            >
              <option value="">Chưa lắp đặt</option>
              {Object.entries(IRRIGATION_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
              <option value="__other__">Khác (tự nhập)...</option>
            </select>
            {form.irrigation_type === '__other__' && (
              <input
                className="form-input"
                style={{ marginTop: 6 }}
                value={form.custom_irrigation}
                onChange={(e) => setForm({ ...form, custom_irrigation: e.target.value })}
                placeholder="Nhập loại hệ thống tưới tùy chỉnh..."
              />
            )}
          </div>
          <div className="form-field">
            <label className="form-label">Cây đang trồng hiện tại</label>
            <select
              className="form-select"
              value={form.current_crop_id}
              onChange={(e) => setForm({ ...form, current_crop_id: e.target.value })}
            >
              <option value="">Trống / Đang nghỉ đất</option>
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.variety ? `(${c.variety})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Mùa vụ hiện tại</label>
            <select
              className="form-select"
              value={form.current_season_id}
              onChange={(e) => setForm({ ...form, current_season_id: e.target.value })}
            >
              <option value="">Chưa chọn mùa vụ</option>
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Ngày gieo trồng</label>
            <input
              type="date"
              className="form-input"
              value={form.planted_date}
              onChange={(e) => setForm({ ...form, planted_date: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Trạng thái</label>
            <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {Object.entries(ZONE_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="form-field full">
            <label className="form-label">Ghi chú vị trí</label>
            <textarea className="form-textarea" value={form.location_note} onChange={(e) => setForm({ ...form, location_note: e.target.value })} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailZone)}
        wide
        title={`Chi tiết khu vực: ${detailZone?.name || ''}`}
        onClose={() => setDetailZone(null)}
      >
        {detailZone && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="kv-grid">
              <div className="kv-box"><span>Mã & Diện tích</span><strong>{detailZone.code} · {Number(detailZone.area_sqm).toLocaleString('vi-VN')} m²</strong></div>
              <div className="kv-box"><span>Đất & pH</span><strong>{SOIL_TYPE_LABELS[detailZone.soil_type] || detailZone.soil_type} · pH {detailZone.soil_ph}</strong></div>
              <div className="kv-box">
                <span>Cây đang trồng hiện tại</span>
                <strong>{detailZone.currentCrop ? `${detailZone.currentCrop.name} (${detailZone.currentCrop.variety || detailZone.currentCrop.code})` : 'Chưa xuống giống'}</strong>
              </div>
              <div className="kv-box">
                <span>Mùa vụ & Ngày gieo</span>
                <strong>
                  {detailZone.currentSeason?.name || '—'}
                  {detailZone.planted_date ? ` · Gieo ${formatDate(detailZone.planted_date)}` : ''}
                </strong>
              </div>
            </div>
            <h4 style={{ margin: '6px 0 0', fontSize: 14 }}>Lô thu hoạch gần nhất tại khu vực</h4>
            {detailZone.harvestBatches && detailZone.harvestBatches.length > 0 ? (
              <table className="data-table">
                <thead>
                  <tr><th>Mã lô</th><th>Cây trồng</th><th>Mùa vụ</th><th>Thu hoạch</th><th>Còn lại</th></tr>
                </thead>
                <tbody>
                  {detailZone.harvestBatches.map((b) => (
                    <tr key={b.id}>
                      <td><strong>{b.batch_code}</strong></td>
                      <td>{b.crop?.name || '—'}</td>
                      <td>{b.season?.name || '—'}</td>
                      <td>{formatDate(b.harvest_date)}</td>
                      <td>{b.remaining_quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState title="Chưa có lô thu hoạch tại khu vực này" />
            )}
          </div>
        )}
      </Modal>
    </>
  )
}
