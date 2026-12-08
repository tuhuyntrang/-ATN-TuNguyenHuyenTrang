'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, BarChart3, Bot, Loader2, RefreshCw, Sparkles, Sprout, Warehouse, Wrench } from 'lucide-react'
import { cropsApi, decisionSupportApi, farmZonesApi, seasonsApi } from '@/lib/api'
import {
  formatDate,
  formatVnd,
  SEASON_TYPE_LABELS,
  SOIL_TYPE_LABELS,
  URGENCY_LABELS,
} from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type {
  Crop,
  CropRankingsResponse,
  FarmZone,
  InventoryForecastResponse,
  Season,
  SupplyAdviceResponse,
} from '@/lib/types'
import { EmptyState, ErrorBanner, LoadingState, StatusBadge } from '@/components/ui/feedback'
import { MarkdownText } from '@/components/ui/markdown-text'

export function AdvisorView() {
  const { isStaff } = useApp()

  const [tab, setTab] = useState<'ranking' | 'supplies' | 'forecast'>('ranking')
  const [zones, setZones] = useState<FarmZone[]>([])
  const [seasons, setSeasons] = useState<Season[]>([])
  const [crops, setCrops] = useState<Crop[]>([])
  const [error, setError] = useState('')

  // Tab 1: Crop Ranking state
  const [selectedZoneId, setSelectedZoneId] = useState('')
  const [selectedSeasonId, setSelectedSeasonId] = useState('')
  const [soilType, setSoilType] = useState('')
  const [soilPh, setSoilPh] = useState('')
  const [areaSqm, setAreaSqm] = useState('')
  const [maxGrowthDays, setMaxGrowthDays] = useState('')
  const [rankingData, setRankingData] = useState<CropRankingsResponse | null>(null)
  const [loadingRanking, setLoadingRanking] = useState(false)
  const [aiAdvice, setAiAdvice] = useState<{ provider: string; top_crop: string; advice: string } | null>(null)
  const [loadingAiAdvice, setLoadingAiAdvice] = useState(false)

  // Tab 2: Supply Advice state
  const [adviceCropId, setAdviceCropId] = useState('')
  const [adviceZoneId, setAdviceZoneId] = useState('')
  const [adviceArea, setAdviceArea] = useState('1000')
  const [adviceData, setAdviceData] = useState<SupplyAdviceResponse | null>(null)
  const [loadingAdvice, setLoadingAdvice] = useState(false)

  // Tab 3: Inventory Forecast state
  const [lookbackDays, setLookbackDays] = useState(30)
  const [forecastDays, setForecastDays] = useState(14)
  const [forecastData, setForecastData] = useState<InventoryForecastResponse | null>(null)
  const [loadingForecast, setLoadingForecast] = useState(false)

  useEffect(() => {
    if (!isStaff) return
    Promise.all([
      farmZonesApi.list({ limit: 50 }),
      seasonsApi.list({ limit: 50 }),
      cropsApi.list({ limit: 50 }),
    ])
      .then(([zRes, sRes, cRes]) => {
        const zList = zRes.data || []
        const sList = sRes.data || []
        const cList = cRes.data || []
        setZones(zList)
        setSeasons(sList)
        setCrops(cList)
        if (zList[0]) {
          setSelectedZoneId(String(zList[0].id))
          setAdviceZoneId(String(zList[0].id))
        }
        const activeS = sList.find((s) => s.status === 'active') || sList[0]
        if (activeS) setSelectedSeasonId(String(activeS.id))
        if (cList[0]) setAdviceCropId(String(cList[0].id))
      })
      .catch(() => {})
  }, [isStaff])

  const loadRankings = useCallback(async () => {
    if (!isStaff) return
    setLoadingRanking(true)
    setError('')
    try {
      const res = await decisionSupportApi.rankCrops({
        farm_zone_id: selectedZoneId || undefined,
        season_id: selectedSeasonId || undefined,
        soil_type: soilType || undefined,
        soil_ph: soilPh || undefined,
        area_sqm: areaSqm || undefined,
        max_growth_days: maxGrowthDays || undefined,
        limit: 10,
      })
      setRankingData(res.data)
      setAiAdvice(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tính toán xếp hạng cây trồng')
    } finally {
      setLoadingRanking(false)
    }
  }, [isStaff, selectedZoneId, selectedSeasonId, soilType, soilPh, areaSqm, maxGrowthDays])

  const loadSupplyAdvice = useCallback(async () => {
    if (!isStaff || !adviceCropId) return
    setLoadingAdvice(true)
    setError('')
    try {
      const res = await decisionSupportApi.supplyAdvice({
        crop_id: adviceCropId,
        farm_zone_id: adviceZoneId || undefined,
        area_sqm: !adviceZoneId && adviceArea ? adviceArea : undefined,
      })
      setAdviceData(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải tư vấn vật tư')
    } finally {
      setLoadingAdvice(false)
    }
  }, [isStaff, adviceCropId, adviceZoneId, adviceArea])

  const loadForecast = useCallback(async () => {
    if (!isStaff) return
    setLoadingForecast(true)
    setError('')
    try {
      const res = await decisionSupportApi.inventoryForecast({
        lookback_days: lookbackDays,
        forecast_days: forecastDays,
      })
      setForecastData(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dự báo bổ sung kho')
    } finally {
      setLoadingForecast(false)
    }
  }, [isStaff, lookbackDays, forecastDays])

  const handleGenerateAiAdvice = async () => {
    setLoadingAiAdvice(true)
    setError('')
    try {
      const res = await decisionSupportApi.aiAdvice({
        farm_zone_id: selectedZoneId || undefined,
        season_id: selectedSeasonId || undefined,
        soil_type: soilType || undefined,
        soil_ph: soilPh || undefined,
        area_sqm: areaSqm || undefined,
        max_growth_days: maxGrowthDays || undefined,
      })
      setAiAdvice(res.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo tư vấn AI lúc này')
    } finally {
      setLoadingAiAdvice(false)
    }
  }

  useEffect(() => {
    if (tab === 'ranking' && isStaff) loadRankings()
  }, [tab, isStaff, loadRankings])

  useEffect(() => {
    if (tab === 'supplies' && isStaff && adviceCropId) loadSupplyAdvice()
  }, [tab, isStaff, adviceCropId, loadSupplyAdvice])

  useEffect(() => {
    if (tab === 'forecast' && isStaff) loadForecast()
  }, [tab, isStaff, loadForecast])

  if (!isStaff) {
    return (
      <div className="panel panel-pad">
        <EmptyState
          title="Tư vấn canh tác dành cho Quản lý nông trại & Quản trị viên"
          description="Đăng nhập tài khoản manager hoặc admin để sử dụng hệ thống hỗ trợ quyết định canh tác."
          action={<Link href="/login" className="button primary-button">Đăng nhập</Link>}
        />
      </div>
    )
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">TƯ VẤN CANH TÁC · DỰ BÁO KHO</div>
          <h1>Trợ lý quyết định canh tác & Dự báo kho</h1>
          <p className="page-subtitle">
            Xếp hạng cây trồng đa tiêu chí (mùa vụ, đất/pH, lợi nhuận/ROI, chu kỳ, nhu cầu thị trường), tư vấn vật tư và dự báo bổ sung kho.
          </p>
        </div>
      </div>

      <div className="tabs-bar">
        <button type="button" className={`tab-btn ${tab === 'ranking' ? 'active' : ''}`} onClick={() => setTab('ranking')}>
          <BarChart3 size={15} /> Xếp hạng cây trồng
        </button>
        <button type="button" className={`tab-btn ${tab === 'supplies' ? 'active' : ''}`} onClick={() => setTab('supplies')}>
          <Wrench size={15} /> Tư vấn vật tư theo giống
        </button>
        <button type="button" className={`tab-btn ${tab === 'forecast' ? 'active' : ''}`} onClick={() => setTab('forecast')}>
          <Warehouse size={15} /> Dự báo bổ sung kho
        </button>
      </div>

      <ErrorBanner message={error} />

      {/* TAB 1: CROP RANKINGS */}
      {tab === 'ranking' && (
        <>
          <div className="panel panel-pad" style={{ marginBottom: 14 }}>
            <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
              <div className="form-field">
                <label className="form-label">Khu vực canh tác</label>
                <select className="form-select" value={selectedZoneId} onChange={(e) => setSelectedZoneId(e.target.value)}>
                  <option value="">Nhập thủ công</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.code} — {z.name} ({Number(z.area_sqm)}m²)
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Mùa vụ</label>
                <select className="form-select" value={selectedSeasonId} onChange={(e) => setSelectedSeasonId(e.target.value)}>
                  <option value="">Tự động theo vụ đang mở</option>
                  {seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({SEASON_TYPE_LABELS[s.season_type]})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Ghi đè loại đất</label>
                <select className="form-select" value={soilType} onChange={(e) => setSoilType(e.target.value)}>
                  <option value="">Theo khu vực</option>
                  {Object.entries(SOIL_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Ghi đè độ pH</label>
                <input type="number" step="0.1" className="form-input" value={soilPh} onChange={(e) => setSoilPh(e.target.value)} placeholder="VD: 6.4" />
              </div>
              <div className="form-field">
                <label className="form-label">Diện tích (m²)</label>
                <input type="number" className="form-input" value={areaSqm} onChange={(e) => setAreaSqm(e.target.value)} placeholder="Theo khu vực" />
              </div>
              <div className="form-field">
                <label className="form-label">Chu kỳ tối đa (ngày)</label>
                <input type="number" className="form-input" value={maxGrowthDays} onChange={(e) => setMaxGrowthDays(e.target.value)} placeholder="VD: 90" />
              </div>
            </div>
            <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 12, color: '#758277' }}>
                Ngữ cảnh phân tích:{' '}
                <b>{rankingData?.context?.farm_zone?.name || 'Tùy chỉnh'}</b> · Đất:{' '}
                <b>{SOIL_TYPE_LABELS[rankingData?.context?.soil_type || ''] || rankingData?.context?.soil_type || 'Mọi loại'}</b> · pH{' '}
                <b>{rankingData?.context?.soil_ph}</b> · Mùa vụ:{' '}
                <b>{SEASON_TYPE_LABELS[rankingData?.context?.season_type || ''] || rankingData?.context?.season_type}</b> · Diện tích:{' '}
                <b>{rankingData?.context?.area_sqm?.toLocaleString('vi-VN')} m²</b>
              </span>
              <button type="button" className="button sm primary-button" onClick={loadRankings}>
                <RefreshCw size={14} /> Chạy phân tích xếp hạng
              </button>
            </div>
          </div>

          {loadingRanking ? (
            <LoadingState text="Hệ thống đang tính toán điểm phù hợp & lợi nhuận..." />
          ) : !rankingData || rankingData.rankings.length === 0 ? (
            <div className="panel panel-pad"><EmptyState title="Không có cây trồng nào khớp điều kiện lọc" /></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Actionable Recommendation Summary + AI Advisor */}
              {rankingData.rankings[0] && (
                <article
                  className="panel panel-pad"
                  style={{
                    background: 'linear-gradient(135deg, #f3f9f3 0%, #ffffff 70%)',
                    borderColor: '#cfe3d0',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 260 }}>
                      <span className="badge-pill" style={{ marginBottom: 8 }}>
                        <Sparkles size={12} /> Kết luận tư vấn cho {rankingData.context.farm_zone?.name || 'khu vực này'}
                      </span>
                      <h3 style={{ margin: '0 0 6px', fontSize: 16, color: '#1f3526' }}>
                        Nên ưu tiên trồng <b>{rankingData.rankings[0].name}</b> ({rankingData.rankings[0].total_score}/100 điểm · lợi nhuận dự kiến{' '}
                        {formatVnd(rankingData.rankings[0].financial_projection.projected_profit_vnd)})
                      </h3>
                      <p style={{ margin: 0, fontSize: 13, color: '#506254', lineHeight: 1.55 }}>
                        {rankingData.rankings[1]
                          ? `Phương án luân canh/dự phòng tốt nhất là ${rankingData.rankings[1].name} (chu kỳ ${rankingData.rankings[1].growth_days} ngày, ROI ${rankingData.rankings[1].financial_projection.roi_percent}%). `
                          : ''}
                        Bấm nút bên cạnh để Kỹ sư AI phân tích chi tiết kỹ thuật cải tạo đất, lịch chăm sóc và vật tư cần chuẩn bị.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="button primary-button"
                      disabled={loadingAiAdvice}
                      onClick={handleGenerateAiAdvice}
                    >
                      {loadingAiAdvice ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                      {loadingAiAdvice ? 'AI đang lập tư vấn...' : 'AI tư vấn chi tiết'}
                    </button>
                  </div>

                  {aiAdvice && (
                    <div
                      style={{
                        marginTop: 14,
                        padding: 16,
                        borderRadius: 10,
                        background: '#ffffff',
                        border: '1px solid #d9e8da',
                        fontSize: 13.5,
                        lineHeight: 1.65,
                        color: '#28382c',
                      }}
                    >
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#326b4a', marginBottom: 8 }}>
                        ✨ Bản tư vấn canh tác chuyên sâu ({aiAdvice.provider === 'groq' ? 'Groq AI' : aiAdvice.provider})
                      </div>
                      <MarkdownText content={aiAdvice.advice} />
                    </div>
                  )}
                </article>
              )}

              {rankingData.rankings.map((item) => (
                <article key={item.crop_id} className="panel panel-pad">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 260 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                        <span className="badge-pill">
                          <Sprout size={12} /> Hạng #{item.rank} · {item.total_score}/100 điểm
                        </span>
                        <span className="tag-chip">Chu kỳ: {item.growth_days} ngày</span>
                        <span className="tag-chip">ROI dự kiến: {item.financial_projection.roi_percent}%</span>
                      </div>
                      <h3 style={{ margin: '0 0 6px', fontSize: 17, color: '#213026' }}>
                        {item.name} {item.variety ? `(${item.variety})` : ''}
                      </h3>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {item.reasons.map((r) => (
                          <span key={r} className="tag-chip" style={{ background: '#e9f4ea', color: '#2b5e3b' }}>
                            ✓ {r}
                          </span>
                        ))}
                        {item.warnings.map((w) => (
                          <span key={w} className="tag-chip" style={{ background: '#fff3e0', color: '#9c5a18' }}>
                            ⚠ {w}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 12, color: '#78857a' }}>
                        Sản lượng: <b>{item.financial_projection.expected_yield_kg.toLocaleString('vi-VN')} kg</b>
                      </div>
                      <div style={{ fontSize: 12, color: '#78857a' }}>
                        Doanh thu: {formatVnd(item.financial_projection.projected_revenue_vnd)} · Chi phí: {formatVnd(item.financial_projection.projected_cost_vnd)}
                      </div>
                      <div style={{ fontSize: 17, fontWeight: 700, color: '#326b4a', marginTop: 4 }}>
                        Lợi nhuận: {formatVnd(item.financial_projection.projected_profit_vnd)}
                      </div>
                      <button
                        type="button"
                        className="button sm secondary-button"
                        style={{ marginTop: 8 }}
                        onClick={() => {
                          setAdviceCropId(String(item.crop_id))
                          setAdviceZoneId(selectedZoneId)
                          setTab('supplies')
                        }}
                      >
                        <Wrench size={13} /> Xem tư vấn vật tư
                      </button>
                    </div>
                  </div>

                  <div className="score-grid">
                    <div className="score-item">
                      <span>Mùa vụ (25%)</span>
                      <strong>{item.score_breakdown.season_fit}%</strong>
                      <div className="score-bar"><i style={{ width: `${item.score_breakdown.season_fit}%` }} /></div>
                    </div>
                    <div className="score-item">
                      <span>Đất & pH (20%)</span>
                      <strong>{item.score_breakdown.soil_fit}%</strong>
                      <div className="score-bar"><i style={{ width: `${item.score_breakdown.soil_fit}%` }} /></div>
                    </div>
                    <div className="score-item">
                      <span>Lợi nhuận (25%)</span>
                      <strong>{item.score_breakdown.profitability}%</strong>
                      <div className="score-bar"><i style={{ width: `${item.score_breakdown.profitability}%` }} /></div>
                    </div>
                    <div className="score-item">
                      <span>Chu kỳ (10%)</span>
                      <strong>{item.score_breakdown.cycle_efficiency}%</strong>
                      <div className="score-bar"><i style={{ width: `${item.score_breakdown.cycle_efficiency}%` }} /></div>
                    </div>
                    <div className="score-item">
                      <span>Nhu cầu (20%)</span>
                      <strong>{item.score_breakdown.market_demand}%</strong>
                      <div className="score-bar"><i style={{ width: `${item.score_breakdown.market_demand}%` }} /></div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: SUPPLY ADVICE */}
      {tab === 'supplies' && (
        <>
          <div className="panel panel-pad" style={{ marginBottom: 14 }}>
            <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
              <div className="form-field">
                <label className="form-label">Chọn cây trồng *</label>
                <select className="form-select" value={adviceCropId} onChange={(e) => setAdviceCropId(e.target.value)}>
                  {crops.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.variety || c.code})</option>)}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Khu vực áp dụng</label>
                <select className="form-select" value={adviceZoneId} onChange={(e) => setAdviceZoneId(e.target.value)}>
                  <option value="">Nhập diện tích thủ công</option>
                  {zones.map((z) => <option key={z.id} value={z.id}>{z.code} — {z.name} ({Number(z.area_sqm)}m²)</option>)}
                </select>
              </div>
              {!adviceZoneId && (
                <div className="form-field">
                  <label className="form-label">Diện tích dự kiến (m²)</label>
                  <input type="number" min={10} className="form-input" value={adviceArea} onChange={(e) => setAdviceArea(e.target.value)} />
                </div>
              )}
            </div>
          </div>

          {loadingAdvice ? (
            <LoadingState text="Đang tính toán kế hoạch vật tư..." />
          ) : adviceData ? (
            <>
              <section className="metrics-grid">
                <div className="metric-card">
                  <div className="metric-top"><span>Diện tích tính toán</span></div>
                  <div className="metric-value">{adviceData.area_sqm.toLocaleString('vi-VN')} m²</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top"><span>Số hạng mục vật tư</span></div>
                  <div className="metric-value">{adviceData.summary.total_supply_items}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top"><span>Tổng chi phí vật tư dự toán</span></div>
                  <div className="metric-value">{formatVnd(adviceData.summary.total_estimated_supply_cost_vnd)}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top"><span>Cần mua bổ sung ngay</span></div>
                  <div className="metric-value" style={{ color: adviceData.summary.items_needing_restock > 0 ? '#b53f34' : '#326b4a' }}>
                    {formatVnd(adviceData.summary.total_procurement_needed_vnd)}
                  </div>
                </div>
              </section>

              <article className="panel section-table-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Kế hoạch định mức vật tư cho {adviceData.crop.name}</h2>
                    <p>{adviceData.crop.care_guide || 'Định mức tự động quy đổi theo diện tích từ dữ liệu chuẩn.'}</p>
                  </div>
                </div>

                {adviceData.supply_plan.length === 0 ? (
                  <EmptyState
                    title="Cây trồng này chưa có định mức vật tư"
                    description="Bạn có thể thêm định mức tại trang Mùa vụ & Cây trồng."
                    action={<Link href="/seasons" className="button sm primary-button">Cấu hình định mức</Link>}
                  />
                ) : (
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Vật tư / Giai đoạn</th>
                          <th>Định mức / 100m²</th>
                          <th>Cần dùng</th>
                          <th>Tồn kho</th>
                          <th>Thiếu hụt</th>
                          <th>Chi phí mua thêm</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adviceData.supply_plan.map((sp) => (
                          <tr key={`${sp.supply_id}-${sp.application_stage}`}>
                            <td>
                              <strong>{sp.supply_name}</strong>
                              <div style={{ fontSize: 11, color: '#7e8b80' }}>{sp.application_stage}</div>
                            </td>
                            <td>{sp.quantity_per_100sqm} {sp.unit}</td>
                            <td className="amount-cell">{sp.required_quantity} {sp.unit}</td>
                            <td>{sp.current_stock} {sp.unit}</td>
                            <td style={{ color: sp.shortfall_quantity > 0 ? '#b53f34' : '#326b4a', fontWeight: 700 }}>
                              {sp.shortfall_quantity} {sp.unit}
                            </td>
                            <td className="amount-cell">{formatVnd(sp.procurement_cost_vnd)}</td>
                            <td>
                              <StatusBadge
                                status={sp.status}
                                label={sp.status === 'need_restock' ? `Cần nhập (${sp.lead_time_days}d)` : 'Đủ kho'}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            </>
          ) : null}
        </>
      )}

      {/* TAB 3: INVENTORY REPLENISHMENT FORECAST */}
      {tab === 'forecast' && (
        <>
          <div className="panel panel-pad" style={{ marginBottom: 14, display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="form-field">
              <label className="form-label">Chu kỳ quan sát lịch sử (ngày)</label>
              <input type="number" min={7} max={180} className="form-input" value={lookbackDays} onChange={(e) => setLookbackDays(Number(e.target.value) || 30)} />
            </div>
            <div className="form-field">
              <label className="form-label">Số ngày dự báo tới</label>
              <input type="number" min={7} max={90} className="form-input" value={forecastDays} onChange={(e) => setForecastDays(Number(e.target.value) || 14)} />
            </div>
            <button type="button" className="button primary-button" onClick={loadForecast}>
              <RefreshCw size={15} /> Cập nhật dự báo
            </button>
          </div>

          {loadingForecast ? (
            <LoadingState text="Đang phân tích tốc độ tiêu thụ vật tư và sức bán sản phẩm..." />
          ) : forecastData ? (
            <>
              <section className="metrics-grid">
                <div className="metric-card">
                  <div className="metric-top"><span>Vật tư khẩn cấp</span><span className="metric-icon red"><AlertTriangle size={16} /></span></div>
                  <div className="metric-value">{forecastData.summary.supplies_critical}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top"><span>Vật tư cảnh báo</span><span className="metric-icon amber"><Warehouse size={16} /></span></div>
                  <div className="metric-value">{forecastData.summary.supplies_warning}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top"><span>Nông sản khẩn cấp</span><span className="metric-icon red"><AlertTriangle size={16} /></span></div>
                  <div className="metric-value">{forecastData.summary.products_critical}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-top"><span>Nông sản cảnh báo</span><span className="metric-icon amber"><Bot size={16} /></span></div>
                  <div className="metric-value">{forecastData.summary.products_warning}</div>
                </div>
              </section>

              <article className="panel section-table-panel" style={{ marginBottom: 14 }}>
                <div className="panel-heading">
                  <div>
                    <h2>Dự báo bổ sung kho Vật tư canh tác</h2>
                    <p>Tính theo tốc độ sử dụng thực tế {lookbackDays} ngày qua + thời gian chờ nhập hàng từ NCC</p>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Vật tư</th>
                        <th>Tồn hiện tại</th>
                        <th>Tiêu thụ TB/ngày</th>
                        <th>Số ngày còn đủ</th>
                        <th>Đề xuất nhập thêm</th>
                        <th>Dự toán chi phí</th>
                        <th>Mức độ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forecastData.supply_replenishment.map((s) => (
                        <tr key={s.supply_id}>
                          <td>
                            <strong>{s.name}</strong>
                            <div style={{ fontSize: 11, color: '#7e8b80' }}>{s.sku} · Chờ nhập: {s.lead_time_days} ngày</div>
                          </td>
                          <td>{s.current_stock} {s.unit}</td>
                          <td>{s.avg_daily_usage} {s.unit}</td>
                          <td>{s.days_of_stock_left !== null ? `${s.days_of_stock_left} ngày` : '—'}</td>
                          <td className="amount-cell">{s.recommended_reorder_qty} {s.unit}</td>
                          <td>{formatVnd(s.estimated_reorder_cost_vnd)}</td>
                          <td><StatusBadge status={s.urgency} label={URGENCY_LABELS[s.urgency] || s.urgency} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>

              <article className="panel section-table-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Dự báo bổ sung kho Nông sản cửa hàng & Lô sắp hết hạn</h2>
                    <p>Phân tích tốc độ bán thực tế từ đơn hàng + các lô sắp hết hạn trong 5 ngày tới</p>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Sản phẩm</th>
                        <th>Tồn hiện tại</th>
                        <th>Bán TB/ngày</th>
                        <th>Số ngày đủ bán</th>
                        <th>Đề xuất thu hoạch thêm</th>
                        <th>Lô sắp hết hạn</th>
                        <th>Mức độ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forecastData.product_replenishment.map((p) => (
                        <tr key={p.product_id}>
                          <td><strong>{p.name}</strong><div style={{ fontSize: 11, color: '#7e8b80' }}>{p.sku}</div></td>
                          <td>{p.current_stock} {p.unit}</td>
                          <td>{p.avg_daily_sales} {p.unit}</td>
                          <td>{p.days_of_stock_left !== null ? `${p.days_of_stock_left} ngày` : '—'}</td>
                          <td className="amount-cell">{p.recommended_replenish_qty} {p.unit}</td>
                          <td style={{ fontSize: 12 }}>
                            {p.expiring_soon_batches.length > 0
                              ? p.expiring_soon_batches.map((b) => `${b.batch_code} (${formatDate(b.expiry_date)})`).join(', ')
                              : 'Không có'}
                          </td>
                          <td><StatusBadge status={p.urgency} label={URGENCY_LABELS[p.urgency] || p.urgency} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            </>
          ) : null}
        </>
      )}
    </>
  )
}
