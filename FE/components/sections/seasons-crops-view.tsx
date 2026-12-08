'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarDays, Edit3, Loader2, Plus, Search, Sparkles, Sprout, Trash2, Wrench } from 'lucide-react'
import { categoriesApi, cropsApi, seasonsApi, suppliesApi } from '@/lib/api'
import {
  formatDate,
  formatVnd,
  SEASON_STATUS_LABELS,
  SEASON_TYPE_LABELS,
  SOIL_TYPE_LABELS,
  WATER_NEED_LABELS,
} from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Category, Crop, Season, Supply } from '@/lib/types'
import { Modal } from '@/components/ui/modal'
import { EmptyState, ErrorBanner, LoadingState, StatusBadge } from '@/components/ui/feedback'

const emptySeasonForm = {
  code: '',
  name: '',
  season_type: 'dong_xuan',
  start_date: '',
  end_date: '',
  avg_temperature: '20',
  avg_rainfall_mm: '90',
  status: 'planned',
  description: '',
}

const emptyCropForm = {
  code: '',
  name: '',
  variety: '',
  category_id: '',
  suitable_soil_types: ['nha_mang_gia_the'] as string[],
  min_ph: '5.8',
  max_ph: '6.8',
  suitable_seasons: ['dong_xuan'] as string[],
  growth_days: '60',
  expected_yield_kg_per_sqm: '4.5',
  estimated_cost_per_sqm: '65000',
  expected_price_per_kg: '55000',
  market_demand_index: '80',
  water_need_level: 'medium',
  care_guide: '',
  is_active: true,
}

export function SeasonsCropsView() {
  const { isStaff, isAdmin, notify } = useApp()

  const [tab, setTab] = useState<'seasons' | 'crops'>('seasons')
  const [seasons, setSeasons] = useState<Season[]>([])
  const [crops, setCrops] = useState<Crop[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [supplies, setSupplies] = useState<Supply[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  // Season modal
  const [seasonModal, setSeasonModal] = useState(false)
  const [editingSeason, setEditingSeason] = useState<Season | null>(null)
  const [seasonForm, setSeasonForm] = useState(emptySeasonForm)
  const [saving, setSaving] = useState(false)

  // Crop modal
  const [cropModal, setCropModal] = useState(false)
  const [editingCrop, setEditingCrop] = useState<Crop | null>(null)
  const [cropForm, setCropForm] = useState(emptyCropForm)
  const [suggestingAi, setSuggestingAi] = useState(false)

  // Supply norm modal
  const [normCrop, setNormCrop] = useState<Crop | null>(null)
  const [normForm, setNormForm] = useState({
    supply_id: '',
    quantity_per_100sqm: '10',
    application_stage: 'Bón lót / Chuẩn bị đất',
    notes: '',
  })

  const loadAll = useCallback(async () => {
    if (!isStaff) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [sRes, cRes, catRes, supRes] = await Promise.all([
        seasonsApi.list({ limit: 50, search: tab === 'seasons' ? search.trim() || undefined : undefined }),
        cropsApi.list({ limit: 50, search: tab === 'crops' ? search.trim() || undefined : undefined }),
        categoriesApi.list(),
        suppliesApi.list({ limit: 100 }),
      ])
      setSeasons(sRes.data || [])
      setCrops(cRes.data || [])
      setCategories(catRes.data || [])
      setSupplies(supRes.data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu mùa vụ & cây trồng')
    } finally {
      setLoading(false)
    }
  }, [isStaff, tab, search])

  useEffect(() => {
    loadAll()
  }, [loadAll])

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

  const openCreateSeason = () => {
    setEditingSeason(null)
    setSeasonForm(emptySeasonForm)
    setSeasonModal(true)
  }

  const openEditSeason = (s: Season) => {
    setEditingSeason(s)
    setSeasonForm({
      code: s.code,
      name: s.name,
      season_type: s.season_type,
      start_date: s.start_date?.slice(0, 10) || '',
      end_date: s.end_date?.slice(0, 10) || '',
      avg_temperature: s.avg_temperature != null ? String(s.avg_temperature) : '',
      avg_rainfall_mm: s.avg_rainfall_mm != null ? String(s.avg_rainfall_mm) : '',
      status: s.status,
      description: s.description || '',
    })
    setSeasonModal(true)
  }

  const handleSaveSeason = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        code: seasonForm.code.trim(),
        name: seasonForm.name.trim(),
        season_type: seasonForm.season_type,
        start_date: seasonForm.start_date,
        end_date: seasonForm.end_date,
        avg_temperature: seasonForm.avg_temperature ? Number(seasonForm.avg_temperature) : null,
        avg_rainfall_mm: seasonForm.avg_rainfall_mm ? Number(seasonForm.avg_rainfall_mm) : null,
        status: seasonForm.status,
        description: seasonForm.description.trim() || null,
      }
      if (editingSeason) {
        await seasonsApi.update(editingSeason.id, payload)
        notify('Cập nhật mùa vụ thành công', 'success')
      } else {
        await seasonsApi.create(payload)
        notify('Tạo mùa vụ mới thành công', 'success')
      }
      setSeasonModal(false)
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu mùa vụ thất bại', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteSeason = async (s: Season) => {
    if (!window.confirm(`Xóa mùa vụ "${s.name}"?`)) return
    try {
      await seasonsApi.delete(s.id)
      notify('Đã xóa mùa vụ', 'info')
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa mùa vụ', 'error')
    }
  }

  const openCreateCrop = () => {
    setEditingCrop(null)
    setCropForm({ ...emptyCropForm, category_id: categories[0] ? String(categories[0].id) : '' })
    setCropModal(true)
  }

  const openEditCrop = (c: Crop) => {
    setEditingCrop(c)
    setCropForm({
      code: c.code,
      name: c.name,
      variety: c.variety || '',
      category_id: c.category_id ? String(c.category_id) : '',
      suitable_soil_types: Array.isArray(c.suitable_soil_types) ? c.suitable_soil_types : [],
      min_ph: String(c.min_ph),
      max_ph: String(c.max_ph),
      suitable_seasons: Array.isArray(c.suitable_seasons) ? c.suitable_seasons : [],
      growth_days: String(c.growth_days),
      expected_yield_kg_per_sqm: String(c.expected_yield_kg_per_sqm),
      estimated_cost_per_sqm: String(c.estimated_cost_per_sqm),
      expected_price_per_kg: String(c.expected_price_per_kg),
      market_demand_index: String(c.market_demand_index),
      water_need_level: c.water_need_level,
      care_guide: c.care_guide || '',
      is_active: Boolean(c.is_active),
    })
    setCropModal(true)
  }

  const handleSaveCrop = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        code: cropForm.code.trim(),
        name: cropForm.name.trim(),
        variety: cropForm.variety.trim() || null,
        category_id: cropForm.category_id ? Number(cropForm.category_id) : null,
        suitable_soil_types: cropForm.suitable_soil_types,
        min_ph: Number(cropForm.min_ph),
        max_ph: Number(cropForm.max_ph),
        suitable_seasons: cropForm.suitable_seasons,
        growth_days: Number(cropForm.growth_days),
        expected_yield_kg_per_sqm: Number(cropForm.expected_yield_kg_per_sqm),
        estimated_cost_per_sqm: Number(cropForm.estimated_cost_per_sqm),
        expected_price_per_kg: Number(cropForm.expected_price_per_kg),
        market_demand_index: Number(cropForm.market_demand_index),
        water_need_level: cropForm.water_need_level,
        care_guide: cropForm.care_guide.trim() || null,
        is_active: cropForm.is_active,
      }
      if (editingCrop) {
        await cropsApi.update(editingCrop.id, payload)
        notify('Đã cập nhật cây trồng', 'success')
      } else {
        await cropsApi.create(payload)
        notify('Đã tạo cây trồng mới', 'success')
      }
      setCropModal(false)
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu cây trồng thất bại', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteCrop = async (c: Crop) => {
    if (!window.confirm(`Ngừng sử dụng giống cây "${c.name}"?`)) return
    try {
      await cropsApi.delete(c.id)
      notify('Đã ngừng sử dụng giống cây trồng', 'info')
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa cây trồng', 'error')
    }
  }

  const openNormModal = (c: Crop) => {
    setNormCrop(c)
    setNormForm({
      supply_id: supplies[0] ? String(supplies[0].id) : '',
      quantity_per_100sqm: '10',
      application_stage: 'Bón thúc định kỳ',
      notes: '',
    })
  }

  const handleSaveNorm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!normCrop) return
    setSaving(true)
    try {
      await cropsApi.upsertSupplyNorm(normCrop.id, {
        supply_id: Number(normForm.supply_id),
        quantity_per_100sqm: Number(normForm.quantity_per_100sqm),
        application_stage: normForm.application_stage.trim(),
        notes: normForm.notes.trim() || undefined,
      })
      notify('Đã cập nhật định mức vật tư cho cây trồng', 'success')
      setNormCrop(null)
      await loadAll()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu định mức thất bại', 'error')
    } finally {
      setSaving(false)
    }
  }

  const toggleMulti = (field: 'suitable_soil_types' | 'suitable_seasons', key: string) => {
    setCropForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(key) ? prev[field].filter((x) => x !== key) : [...prev[field], key],
    }))
  }

  const handleAiSuggestCrop = async () => {
    if (!cropForm.name.trim()) {
      notify('Vui lòng nhập Tên cây trồng trước khi bấm AI gợi ý', 'info')
      return
    }
    setSuggestingAi(true)
    try {
      const res = await cropsApi.aiSuggest({
        name: cropForm.name.trim(),
      })
      const s = res.data.suggestion
      setCropForm((prev) => ({
        ...prev,
        code: editingCrop ? prev.code : s.code,
        variety: s.variety,
        suitable_soil_types: s.suitable_soil_types,
        min_ph: String(s.min_ph),
        max_ph: String(s.max_ph),
        suitable_seasons: s.suitable_seasons,
        growth_days: String(s.growth_days),
        expected_yield_kg_per_sqm: String(s.expected_yield_kg_per_sqm),
        estimated_cost_per_sqm: String(s.estimated_cost_per_sqm),
        expected_price_per_kg: String(s.expected_price_per_kg),
        market_demand_index: String(s.market_demand_index),
        water_need_level: s.water_need_level,
        care_guide: s.care_guide,
      }))
      notify(`AI đã cập nhật thông số nông học cho "${cropForm.name.trim()}"!`, 'success')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'AI gợi ý thất bại', 'error')
    } finally {
      setSuggestingAi(false)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">QUẢN LÝ NÔNG TRẠI · MÙA VỤ & CÂY TRỒNG</div>
          <h1>Mùa vụ & Cây trồng</h1>
          <p className="page-subtitle">
            Thiết lập lịch mùa vụ, thông số nông học & định mức vật tư chuẩn (nền tảng dữ liệu cho gợi ý sản phẩm và tư vấn canh tác).
          </p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="button primary-button"
            onClick={tab === 'seasons' ? openCreateSeason : openCreateCrop}
          >
            <Plus size={16} /> {tab === 'seasons' ? 'Thêm mùa vụ' : 'Thêm cây trồng'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div className="tabs-bar">
          <button type="button" className={`tab-btn ${tab === 'seasons' ? 'active' : ''}`} onClick={() => setTab('seasons')}>
            <CalendarDays size={15} /> Mùa vụ ({seasons.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'crops' ? 'active' : ''}`} onClick={() => setTab('crops')}>
            <Sprout size={15} /> Cây trồng & Định mức ({crops.length})
          </button>
        </div>

        <label className="search-field" style={{ marginBottom: 14 }}>
          <Search size={15} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm kiếm..." />
        </label>
      </div>

      <ErrorBanner message={error} onRetry={loadAll} />

      {loading ? (
        <LoadingState />
      ) : tab === 'seasons' ? (
        <article className="panel section-table-panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mã / Tên mùa vụ</th>
                  <th>Loại vụ</th>
                  <th>Thời gian</th>
                  <th>Khí hậu TB</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {seasons.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong>
                      <div style={{ fontSize: 11, color: '#7e8b80' }}>{s.code}</div>
                    </td>
                    <td>{SEASON_TYPE_LABELS[s.season_type] || s.season_type}</td>
                    <td>{formatDate(s.start_date)} → {formatDate(s.end_date)}</td>
                    <td className="muted-cell">
                      {s.avg_temperature ? `${s.avg_temperature}°C` : '—'} · {s.avg_rainfall_mm ? `${s.avg_rainfall_mm}mm` : '—'}
                    </td>
                    <td>
                      <StatusBadge status={s.status} label={SEASON_STATUS_LABELS[s.status] || s.status} />
                    </td>
                    <td>
                      <div className="action-row">
                        <button type="button" className="button sm secondary-button" onClick={() => openEditSeason(s)}>
                          <Edit3 size={13} /> Sửa
                        </button>
                        {isAdmin && (
                          <button type="button" className="button sm danger-button" onClick={() => handleDeleteSeason(s)}>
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
        </article>
      ) : (
        <article className="panel section-table-panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Cây trồng / Giống</th>
                  <th>Đất & pH</th>
                  <th>Chu kỳ / Năng suất</th>
                  <th>Kinh tế dự kiến</th>
                  <th>Định mức VT</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {crops.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <div style={{ fontSize: 11, color: '#7e8b80' }}>
                        {c.code} · {c.variety || 'Tiêu chuẩn'} · Nhu cầu: {c.market_demand_index}/100
                      </div>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {(c.suitable_soil_types || []).map((st) => SOIL_TYPE_LABELS[st] || st).join(', ')}
                      <div style={{ fontSize: 11, color: '#7e8b80' }}>
                        pH {c.min_ph}–{c.max_ph} · Nước: {WATER_NEED_LABELS[c.water_need_level] || c.water_need_level}
                      </div>
                    </td>
                    <td>
                      <strong>{c.growth_days} ngày</strong>
                      <div style={{ fontSize: 11, color: '#7e8b80' }}>{c.expected_yield_kg_per_sqm} kg/m²</div>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      Giá: <b>{formatVnd(c.expected_price_per_kg)}/kg</b>
                      <div style={{ fontSize: 11, color: '#7e8b80' }}>Chi phí: {formatVnd(c.estimated_cost_per_sqm)}/m²</div>
                    </td>
                    <td>
                      <span className="badge-pill">{c.supplyNorms?.length || 0} hạng mục</span>
                    </td>
                    <td>
                      <div className="action-row">
                        <button type="button" className="button sm secondary-button" onClick={() => openNormModal(c)}>
                          <Wrench size={13} /> Định mức
                        </button>
                        <button type="button" className="button sm secondary-button" onClick={() => openEditCrop(c)}>
                          <Edit3 size={13} /> Sửa
                        </button>
                        {isAdmin && (
                          <button type="button" className="button sm danger-button" onClick={() => handleDeleteCrop(c)}>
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
        </article>
      )}

      {/* Season Modal */}
      <Modal
        open={seasonModal}
        title={editingSeason ? `Sửa mùa vụ: ${editingSeason.name}` : 'Thêm mùa vụ mới'}
        onClose={() => setSeasonModal(false)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setSeasonModal(false)}>Hủy</button>
            <button type="submit" form="season-form" className="button primary-button" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu mùa vụ'}
            </button>
          </>
        }
      >
        <form id="season-form" onSubmit={handleSaveSeason} className="form-grid">
          <div className="form-field">
            <label className="form-label">Mã mùa vụ *</label>
            <input className="form-input" required value={seasonForm.code} onChange={(e) => setSeasonForm({ ...seasonForm, code: e.target.value })} placeholder="VU-HE-2027" />
          </div>
          <div className="form-field">
            <label className="form-label">Tên mùa vụ *</label>
            <input className="form-input" required value={seasonForm.name} onChange={(e) => setSeasonForm({ ...seasonForm, name: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Loại mùa vụ *</label>
            <select className="form-select" value={seasonForm.season_type} onChange={(e) => setSeasonForm({ ...seasonForm, season_type: e.target.value })}>
              {Object.entries(SEASON_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Trạng thái</label>
            <select className="form-select" value={seasonForm.status} onChange={(e) => setSeasonForm({ ...seasonForm, status: e.target.value })}>
              {Object.entries(SEASON_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Ngày bắt đầu *</label>
            <input type="date" className="form-input" required value={seasonForm.start_date} onChange={(e) => setSeasonForm({ ...seasonForm, start_date: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Ngày kết thúc *</label>
            <input type="date" className="form-input" required value={seasonForm.end_date} onChange={(e) => setSeasonForm({ ...seasonForm, end_date: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Nhiệt độ TB (°C)</label>
            <input type="number" step="0.1" className="form-input" value={seasonForm.avg_temperature} onChange={(e) => setSeasonForm({ ...seasonForm, avg_temperature: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Lượng mưa TB (mm)</label>
            <input type="number" step="0.1" className="form-input" value={seasonForm.avg_rainfall_mm} onChange={(e) => setSeasonForm({ ...seasonForm, avg_rainfall_mm: e.target.value })} />
          </div>
          <div className="form-field full">
            <label className="form-label">Mô tả</label>
            <textarea className="form-textarea" value={seasonForm.description} onChange={(e) => setSeasonForm({ ...seasonForm, description: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Crop Modal */}
      <Modal
        open={cropModal}
        wide
        title={editingCrop ? `Sửa cây trồng: ${editingCrop.name}` : 'Thêm cây trồng mới'}
        onClose={() => setCropModal(false)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setCropModal(false)}>Hủy</button>
            <button type="submit" form="crop-form" className="button primary-button" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu cây trồng'}
            </button>
          </>
        }
      >
        <form id="crop-form" onSubmit={handleSaveCrop} className="form-grid">
          <div className="form-field">
            <label className="form-label">Tên cây trồng *</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="form-input"
                required
                value={cropForm.name}
                onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })}
                placeholder="VD: Dưa hấu không hạt"
              />
              <button
                type="button"
                className="button primary-button"
                style={{ height: 38, flex: 'none' }}
                disabled={suggestingAi}
                onClick={handleAiSuggestCrop}
                title="AI tự điền mã cây, đất, pH, mùa vụ, năng suất và hướng dẫn chăm sóc"
              >
                {suggestingAi ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                {suggestingAi ? 'Đang gợi ý...' : 'AI gợi ý'}
              </button>
            </div>
            <span className="form-hint">Nhập tên cây rồi bấm "AI gợi ý" để tự điền toàn bộ thông số bên dưới.</span>
          </div>
          <div className="form-field">
            <label className="form-label">Mã cây trồng *</label>
            <input
              className="form-input"
              required
              value={cropForm.code}
              onChange={(e) => setCropForm({ ...cropForm, code: e.target.value })}
              placeholder="VD: CROP-DUAHAU (tự sinh khi bấm AI)"
            />
          </div>
          <div className="form-field">
            <label className="form-label">Giống cây</label>
            <input className="form-input" value={cropForm.variety} onChange={(e) => setCropForm({ ...cropForm, variety: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Danh mục</label>
            <select className="form-select" value={cropForm.category_id} onChange={(e) => setCropForm({ ...cropForm, category_id: e.target.value })}>
              <option value="">Không chọn</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Chu kỳ sinh trưởng (ngày) *</label>
            <input type="number" min={1} className="form-input" required value={cropForm.growth_days} onChange={(e) => setCropForm({ ...cropForm, growth_days: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Năng suất dự kiến (kg/m²) *</label>
            <input type="number" step="0.1" min={0.1} className="form-input" required value={cropForm.expected_yield_kg_per_sqm} onChange={(e) => setCropForm({ ...cropForm, expected_yield_kg_per_sqm: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Chi phí dự kiến (VNĐ/m²) *</label>
            <input type="number" min={0} className="form-input" required value={cropForm.estimated_cost_per_sqm} onChange={(e) => setCropForm({ ...cropForm, estimated_cost_per_sqm: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Giá bán dự kiến (VNĐ/kg) *</label>
            <input type="number" min={1000} className="form-input" required value={cropForm.expected_price_per_kg} onChange={(e) => setCropForm({ ...cropForm, expected_price_per_kg: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">pH tối thiểu *</label>
            <input type="number" step="0.1" className="form-input" required value={cropForm.min_ph} onChange={(e) => setCropForm({ ...cropForm, min_ph: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">pH tối đa *</label>
            <input type="number" step="0.1" className="form-input" required value={cropForm.max_ph} onChange={(e) => setCropForm({ ...cropForm, max_ph: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Chỉ số nhu cầu thị trường (0–100)</label>
            <input type="number" min={0} max={100} className="form-input" value={cropForm.market_demand_index} onChange={(e) => setCropForm({ ...cropForm, market_demand_index: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Nhu cầu nước</label>
            <select className="form-select" value={cropForm.water_need_level} onChange={(e) => setCropForm({ ...cropForm, water_need_level: e.target.value })}>
              {Object.entries(WATER_NEED_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="form-field full">
            <label className="form-label">Loại đất phù hợp *</label>
            <div className="checkbox-pills">
              {Object.entries(SOIL_TYPE_LABELS).map(([k, v]) => (
                <button key={k} type="button" className={`checkbox-pill ${cropForm.suitable_soil_types.includes(k) ? 'selected' : ''}`} onClick={() => toggleMulti('suitable_soil_types', k)}>
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="form-field full">
            <label className="form-label">Mùa vụ phù hợp *</label>
            <div className="checkbox-pills">
              {Object.entries(SEASON_TYPE_LABELS).map(([k, v]) => (
                <button key={k} type="button" className={`checkbox-pill ${cropForm.suitable_seasons.includes(k) ? 'selected' : ''}`} onClick={() => toggleMulti('suitable_seasons', k)}>
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="form-field full">
            <label className="form-label">Hướng dẫn chăm sóc (dùng cho Chatbot Admin & Quản lý)</label>
            <textarea className="form-textarea" value={cropForm.care_guide} onChange={(e) => setCropForm({ ...cropForm, care_guide: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Crop Supply Norm Modal */}
      <Modal
        open={Boolean(normCrop)}
        title={`Định mức vật tư (trên 100m²): ${normCrop?.name || ''}`}
        onClose={() => setNormCrop(null)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setNormCrop(null)}>Đóng</button>
            <button type="submit" form="norm-form" className="button primary-button" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu định mức'}
            </button>
          </>
        }
      >
        {normCrop && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {normCrop.supplyNorms && normCrop.supplyNorms.length > 0 && (
              <div className="kv-box">
                <span style={{ marginBottom: 6 }}>Định mức hiện có:</span>
                {normCrop.supplyNorms.map((n) => (
                  <div key={n.id} style={{ fontSize: 12.5, padding: '3px 0' }}>
                    • <b>{n.supply?.name}</b>: {n.quantity_per_100sqm} {n.supply?.unit}/100m² ({n.application_stage})
                  </div>
                ))}
              </div>
            )}
            <form id="norm-form" onSubmit={handleSaveNorm} className="form-grid">
              <div className="form-field full">
                <label className="form-label">Vật tư *</label>
                <select className="form-select" required value={normForm.supply_id} onChange={(e) => setNormForm({ ...normForm, supply_id: e.target.value })}>
                  {supplies.map((s) => (
                    <option key={s.id} value={s.id}>{s.sku} — {s.name} ({s.unit})</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Định mức / 100m² *</label>
                <input type="number" step="0.1" min={0.1} className="form-input" required value={normForm.quantity_per_100sqm} onChange={(e) => setNormForm({ ...normForm, quantity_per_100sqm: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Giai đoạn áp dụng *</label>
                <input className="form-input" required value={normForm.application_stage} onChange={(e) => setNormForm({ ...normForm, application_stage: e.target.value })} />
              </div>
              <div className="form-field full">
                <label className="form-label">Ghi chú kỹ thuật</label>
                <input className="form-input" value={normForm.notes} onChange={(e) => setNormForm({ ...normForm, notes: e.target.value })} />
              </div>
            </form>
          </div>
        )}
      </Modal>
    </>
  )
}
