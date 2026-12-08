'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CreditCard, Eye, Loader2, QrCode, RefreshCw, Search, XCircle } from 'lucide-react'
import { ordersApi } from '@/lib/api'
import {
  formatDate,
  formatDateTime,
  formatVnd,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Order, PaginationMeta } from '@/lib/types'
import { Modal } from '@/components/ui/modal'
import { EmptyState, ErrorBanner, LoadingState, PaginationBar, StatusBadge } from '@/components/ui/feedback'

export function OrdersView() {
  const { user, authLoading, isStaff, notify } = useApp()

  const [orders, setOrders] = useState<Order[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('')

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [payingOrderId, setPayingOrderId] = useState<number | null>(null)

  // Staff update status modal
  const [statusModalOrder, setStatusModalOrder] = useState<Order | null>(null)
  const [nextStatus, setNextStatus] = useState('')
  const [nextPaymentStatus, setNextPaymentStatus] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const loadOrders = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError('')
    try {
      const res = await ordersApi.list({
        page,
        limit: 10,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        payment_status: paymentFilter || undefined,
      })
      setOrders(res.data || [])
      setMeta(res.meta || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng')
    } finally {
      setLoading(false)
    }
  }, [user, page, search, statusFilter, paymentFilter])

  useEffect(() => {
    if (user) loadOrders()
    else setLoading(false)
  }, [user, loadOrders])

  const openDetail = async (id: number) => {
    setDetailLoading(true)
    try {
      const res = await ordersApi.getById(id)
      setSelectedOrder(res.data)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xem chi tiết đơn hàng', 'error')
    } finally {
      setDetailLoading(false)
    }
  }

  const openStatusModal = (order: Order) => {
    const allowed = ORDER_STATUS_TRANSITIONS[order.status] || []
    setStatusModalOrder(order)
    setNextStatus(allowed[0] || order.status)
    setNextPaymentStatus(order.payment_status)
    setCancelReason('')
  }

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!statusModalOrder) return
    setUpdatingStatus(true)
    try {
      await ordersApi.updateStatus(statusModalOrder.id, {
        status: nextStatus,
        payment_status: nextPaymentStatus || undefined,
        cancelled_reason: nextStatus === 'cancelled' ? cancelReason || undefined : undefined,
      })
      notify(`Đã cập nhật đơn ${statusModalOrder.order_code}`, 'success')
      setStatusModalOrder(null)
      await loadOrders()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cập nhật trạng thái thất bại', 'error')
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleCustomerCancel = async (order: Order) => {
    const reason = window.prompt(`Nhập lý do hủy đơn ${order.order_code} (không bắt buộc):`)
    if (reason === null) return
    try {
      await ordersApi.cancel(order.id, reason || undefined)
      notify(`Đã hủy đơn ${order.order_code} và hoàn tồn kho`, 'info')
      await loadOrders()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể hủy đơn hàng', 'error')
    }
  }

  const handlePayVnpay = async (order: Order) => {
    setPayingOrderId(order.id)
    try {
      const res = await ordersApi.createVnpayUrl(order.id, { locale: 'vn' })
      if (!res.data?.payment_url) throw new Error('Không tạo được liên kết thanh toán VNPAY')
      window.location.href = res.data.payment_url
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể mở cổng thanh toán VNPAY', 'error')
      setPayingOrderId(null)
    }
  }

  if (authLoading) return <LoadingState />

  if (!user) {
    return (
      <div className="panel panel-pad">
        <EmptyState
          title="Đăng nhập để theo dõi đơn hàng"
          description="Xem lịch sử đặt hàng, trạng thái vận chuyển và mã lô truy xuất nguồn gốc nông sản."
          action={
            <Link href="/login" className="button primary-button">
              Đăng nhập ngay
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{isStaff ? 'QUẢN LÝ VẬN HÀNH ĐƠN HÀNG' : 'ĐƠN HÀNG CỦA TÔI'}</div>
          <h1>{isStaff ? 'Quản lý đơn hàng' : 'Theo dõi đơn hàng'}</h1>
          <p className="page-subtitle">
            {isStaff
              ? 'Xác nhận, đóng gói, giao hàng và truy xuất lô thu hoạch gắn liền với từng đơn.'
              : 'Theo dõi trạng thái xử lý đơn hàng và truy xuất nguồn gốc từng sản phẩm bạn đã đặt.'}
          </p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button secondary-button" onClick={loadOrders}>
            <RefreshCw size={15} /> Làm mới
          </button>
          <Link href="/products" className="button primary-button">
            Đặt thêm nông sản
          </Link>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadOrders} />

      <article className="panel section-table-panel">
        <div className="panel-heading">
          <div>
            <h2>Danh sách đơn hàng ({meta?.total ?? orders.length})</h2>
          </div>
          <div className="filter-bar" style={{ marginTop: 0 }}>
            <label className="search-field">
              <Search size={15} />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Mã đơn, tên, SĐT..."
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
              {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              className="form-select filter-select"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">Tất cả thanh toán</option>
              {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState text="Đang tải đơn hàng..." />
        ) : orders.length === 0 ? (
          <EmptyState title="Chưa có đơn hàng nào" description="Đơn hàng mới sẽ hiển thị ngay tại đây." />
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã đơn / Khách hàng</th>
                    <th>Ngày đặt</th>
                    <th>Thanh toán</th>
                    <th>Tổng tiền</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const transitions = ORDER_STATUS_TRANSITIONS[order.status] || []
                    return (
                      <tr key={order.id}>
                        <td>
                          <div className="customer-cell">
                            <span>
                              <strong>{order.order_code}</strong>
                              <small>
                                {order.shipping_name} · {order.shipping_phone}
                              </small>
                            </span>
                          </div>
                        </td>
                        <td className="muted-cell">{formatDateTime(order.created_at)}</td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <span style={{ fontSize: 12 }}>
                              {PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method}
                            </span>
                            <StatusBadge
                              status={order.payment_status}
                              label={PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status}
                            />
                          </div>
                        </td>
                        <td className="amount-cell">{formatVnd(order.total_amount)}</td>
                        <td>
                          <StatusBadge
                            status={order.status}
                            label={ORDER_STATUS_LABELS[order.status] || order.status}
                          />
                        </td>
                        <td>
                          <div className="action-row">
                            <button
                              type="button"
                              className="button sm secondary-button"
                              disabled={detailLoading}
                              onClick={() => openDetail(order.id)}
                            >
                              <Eye size={13} /> Chi tiết
                            </button>
                            {isStaff && transitions.length > 0 && (
                              <button
                                type="button"
                                className="button sm primary-button"
                                onClick={() => openStatusModal(order)}
                              >
                                Cập nhật
                              </button>
                            )}
                            {!isStaff &&
                              order.payment_status !== 'paid' &&
                              order.status !== 'cancelled' && (
                                <button
                                  type="button"
                                  className="button sm primary-button"
                                  style={{ background: '#005baa', borderColor: '#005baa' }}
                                  disabled={payingOrderId === order.id}
                                  onClick={() => handlePayVnpay(order)}
                                >
                                  {payingOrderId === order.id ? (
                                    <Loader2 size={13} className="animate-spin" />
                                  ) : (
                                    <CreditCard size={13} />
                                  )}
                                  Thanh toán VNPAY
                                </button>
                              )}
                            {!isStaff && order.status === 'pending' && (
                              <button
                                type="button"
                                className="button sm danger-button"
                                onClick={() => handleCustomerCancel(order)}
                              >
                                <XCircle size={13} /> Hủy đơn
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

      {/* Order Detail Modal with Batch Traceability */}
      <Modal
        open={Boolean(selectedOrder)}
        wide
        title={`Chi tiết đơn hàng ${selectedOrder?.order_code || ''}`}
        onClose={() => setSelectedOrder(null)}
      >
        {selectedOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="kv-grid">
              <div className="kv-box">
                <span>Người nhận & Điện thoại</span>
                <strong>
                  {selectedOrder.shipping_name} · {selectedOrder.shipping_phone}
                </strong>
              </div>
              <div className="kv-box">
                <span>Trạng thái & Thanh toán</span>
                <strong>
                  {ORDER_STATUS_LABELS[selectedOrder.status]} · {PAYMENT_STATUS_LABELS[selectedOrder.payment_status]}
                </strong>
              </div>
              <div className="kv-box" style={{ gridColumn: '1 / -1' }}>
                <span>Địa chỉ giao hàng</span>
                <strong>{selectedOrder.shipping_address}</strong>
              </div>
            </div>

            {selectedOrder.cancelled_reason && (
              <div className="error-banner" style={{ marginBottom: 0 }}>
                Lý do hủy: {selectedOrder.cancelled_reason}
              </div>
            )}

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    <th>Lô thu hoạch & Nguồn gốc</th>
                    <th>Đơn giá</th>
                    <th>SL</th>
                    <th>Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOrder.items || []).map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.product_name_snapshot}</strong>
                      </td>
                      <td>
                        {item.harvestBatch ? (
                          <div style={{ fontSize: 12 }}>
                            <Link
                              href={`/trace?code=${encodeURIComponent(item.harvestBatch.batch_code)}`}
                              className="text-link"
                              onClick={() => setSelectedOrder(null)}
                            >
                              <QrCode size={12} /> {item.harvestBatch.batch_code}
                            </Link>
                            <div style={{ color: '#78857a', fontSize: 11 }}>
                              {item.harvestBatch.farmZone?.name || ''} · Hái: {formatDate(item.harvestBatch.harvest_date)}
                            </div>
                          </div>
                        ) : (
                          <span className="muted-cell">—</span>
                        )}
                      </td>
                      <td>{formatVnd(item.unit_price)}</td>
                      <td>{item.quantity}</td>
                      <td className="amount-cell">{formatVnd(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 18, fontSize: 13 }}>
              <span>Tạm tính: {formatVnd(selectedOrder.subtotal)}</span>
              <span>Ship: {formatVnd(selectedOrder.shipping_fee)}</span>
              <strong style={{ color: '#326b4a', fontSize: 15 }}>
                Tổng cộng: {formatVnd(selectedOrder.total_amount)}
              </strong>
            </div>
          </div>
        )}
      </Modal>

      {/* Update Order Status Modal (Staff) */}
      <Modal
        open={Boolean(statusModalOrder)}
        title={`Cập nhật trạng thái ${statusModalOrder?.order_code || ''}`}
        onClose={() => setStatusModalOrder(null)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setStatusModalOrder(null)}>
              Hủy
            </button>
            <button type="submit" form="order-status-form" className="button primary-button" disabled={updatingStatus}>
              {updatingStatus ? 'Đang lưu...' : 'Xác nhận cập nhật'}
            </button>
          </>
        }
      >
        {statusModalOrder && (
          <form id="order-status-form" onSubmit={handleUpdateStatus} className="form-grid">
            <div className="form-field full">
              <label className="form-label">Trạng thái kế tiếp hợp lệ</label>
              <select
                className="form-select"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
              >
                <option value={statusModalOrder.status}>
                  Giữ nguyên ({ORDER_STATUS_LABELS[statusModalOrder.status]})
                </option>
                {(ORDER_STATUS_TRANSITIONS[statusModalOrder.status] || []).map((st) => (
                  <option key={st} value={st}>
                    {ORDER_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field full">
              <label className="form-label">Trạng thái thanh toán</label>
              <select
                className="form-select"
                value={nextPaymentStatus}
                onChange={(e) => setNextPaymentStatus(e.target.value)}
              >
                {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            {nextStatus === 'cancelled' && (
              <div className="form-field full">
                <label className="form-label">Lý do hủy đơn (tự động hoàn tồn kho)</label>
                <textarea
                  className="form-textarea"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Nhập lý do hủy đơn..."
                />
              </div>
            )}
          </form>
        )}
      </Modal>
    </>
  )
}
