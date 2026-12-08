'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CheckCircle2, Leaf, Package, QrCode, Search } from 'lucide-react'
import { harvestBatchesApi } from '@/lib/api'
import {
  BATCH_STATUS_LABELS,
  formatDate,
  formatDateTime,
  ORDER_STATUS_LABELS,
  SEASON_TYPE_LABELS,
  SOIL_TYPE_LABELS,
} from '@/lib/format'
import type { BatchTraceData } from '@/lib/types'
import { ErrorBanner, LoadingState, StatusBadge } from '@/components/ui/feedback'

function BatchTraceCard({ item }: { item: BatchTraceData }) {
  return (
    <div className="panel panel-pad">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CheckCircle2 size={28} color="#326b4a" />
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>
              Lô {item.batch_code} · Hạng {item.quality_grade}
              {item.ordered_quantity ? ` (SL trong đơn: ${item.ordered_quantity})` : ''}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#6c7a6e' }}>
              Xác thực chính hãng từ nông trại Dat Farm
            </p>
          </div>
        </div>
        <StatusBadge status={item.status} label={BATCH_STATUS_LABELS[item.status] || item.status} />
      </div>

      <div className="kv-grid">
        <div className="kv-box">
          <span>Sản phẩm nông sản</span>
          <strong>
            {item.product ? (
              <Link href={`/products/${item.product.id}`} className="text-link" style={{ fontSize: 14 }}>
                {item.product.name}
              </Link>
            ) : (
              item.product_name_snapshot || '—'
            )}
          </strong>
          {item.product?.is_organic && (
            <span style={{ marginTop: 4, color: '#2f7343' }}>
              <Leaf size={12} style={{ display: 'inline', marginRight: 4 }} />
              {item.product.certification || 'Hữu cơ'}
            </span>
          )}
        </div>

        <div className="kv-box">
          <span>Giống cây trồng</span>
          <strong>
            {item.crop?.name} ({item.crop?.variety || item.crop?.code})
          </strong>
          <span>Chu kỳ sinh trưởng: {item.crop?.growth_days} ngày</span>
        </div>

        <div className="kv-box">
          <span>Khu vực canh tác</span>
          <strong>
            {item.farm_zone?.name} ({item.farm_zone?.code})
          </strong>
          <span>
            Đất: {SOIL_TYPE_LABELS[item.farm_zone?.soil_type || ''] || item.farm_zone?.soil_type} · pH{' '}
            {item.farm_zone?.soil_ph}
          </span>
        </div>

        <div className="kv-box">
          <span>Mùa vụ sản xuất</span>
          <strong>{item.season?.name}</strong>
          <span>{SEASON_TYPE_LABELS[item.season?.season_type || ''] || item.season?.season_type}</span>
        </div>

        <div className="kv-box">
          <span>Mốc thời gian</span>
          <strong>
            Gieo: {formatDate(item.planted_date)} · Thu hoạch: {formatDate(item.harvest_date)}
          </strong>
          <span>Hạn sử dụng khuyến nghị: {formatDate(item.expiry_date)}</span>
        </div>

        <div className="kv-box">
          <span>Sản lượng & Đơn hàng liên kết</span>
          <strong>
            Còn {item.remaining_quantity} / {item.harvested_quantity} {item.product?.unit || ''}
          </strong>
          <span>Đã phân bổ cho {item.linked_order_items_count} dòng đơn hàng</span>
        </div>
      </div>

      {item.notes && (
        <div className="info-banner" style={{ marginTop: 14, marginBottom: 0 }}>
          <span>Ghi chú thu hoạch: {item.notes}</span>
        </div>
      )}
    </div>
  )
}

export function TraceView() {
  const searchParams = useSearchParams()
  const initialCode = searchParams.get('code') || ''

  const [code, setCode] = useState(initialCode)
  const [trace, setTrace] = useState<BatchTraceData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const runLookup = useCallback(async (inputCode: string) => {
    const trimmed = inputCode.trim()
    if (!trimmed) return
    setLoading(true)
    setError('')
    try {
      const res = await harvestBatchesApi.trace(trimmed)
      setTrace(res.data)
    } catch (err) {
      setTrace(null)
      setError(err instanceof Error ? err.message : 'Không tìm thấy thông tin truy xuất')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (initialCode) runLookup(initialCode)
  }, [initialCode, runLookup])

  const batchList: BatchTraceData[] = trace
    ? trace.lookup_type === 'order' && Array.isArray(trace.batches) && trace.batches.length > 0
      ? trace.batches
      : [trace]
    : []

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">TRUY XUẤT NGUỒN GỐC NÔNG SẢN</div>
          <h1>Tra cứu nguồn gốc lô thu hoạch</h1>
          <p className="page-subtitle">
            Nhập <b>mã lô thu hoạch</b> in trên bao bì (VD: <code>LOT-2026-CC01</code>) hoặc{' '}
            <b>mã đơn hàng</b> của bạn (VD: <code>ORD-20261206-9622</code>) để xác minh nguồn gốc tại vườn.
          </p>
        </div>
      </div>

      <form
        className="panel panel-pad"
        onSubmit={(e) => {
          e.preventDefault()
          runLookup(code)
        }}
        style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}
      >
        <label className="search-field" style={{ flex: 1, minWidth: 260, height: 38 }}>
          <QrCode size={16} />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Nhập mã lô (LOT-2026-CC01) hoặc mã đơn hàng (ORD-...)..."
          />
        </label>
        <button type="submit" className="button primary-button" disabled={loading || !code.trim()}>
          <Search size={15} /> Tra cứu nguồn gốc
        </button>
      </form>

      <ErrorBanner message={error} />
      {loading && <LoadingState text="Đang xác minh nguồn gốc từ nông trại..." />}

      {trace?.lookup_type === 'order' && trace.order && (
        <div className="info-banner" style={{ marginBottom: 14, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Package size={16} color="#2f7343" />
            <span>
              Đơn hàng <b>{trace.order.order_code}</b> (đặt lúc {formatDateTime(trace.order.created_at)}) · Tìm thấy{' '}
              <b>{batchList.length}</b> lô thu hoạch liên kết
            </span>
          </span>
          <StatusBadge
            status={trace.order.status}
            label={ORDER_STATUS_LABELS[trace.order.status] || trace.order.status}
          />
        </div>
      )}

      {batchList.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {batchList.map((item, idx) => (
            <BatchTraceCard key={`${item.batch_code}-${idx}`} item={item} />
          ))}
        </div>
      )}

      {trace?.unlinked_items && trace.unlinked_items.length > 0 && (
        <div className="panel panel-pad" style={{ marginTop: 14, fontSize: 13, color: '#6b796d' }}>
          Sản phẩm khác trong đơn hàng chưa gắn mã lô riêng:{' '}
          {trace.unlinked_items.map((u) => `${u.product_name} (×${u.quantity})`).join(', ')}.
        </div>
      )}
    </>
  )
}
