'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  XCircle,
} from 'lucide-react'
import { cartApi, ordersApi } from '@/lib/api'
import { formatVnd } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { Order } from '@/lib/types'
import { EmptyState, ErrorBanner, LoadingState } from '@/components/ui/feedback'
import { ProductImage } from '@/components/ui/product-image'

const FREESHIP_THRESHOLD = 300000

const PAYMENT_OPTIONS = [
  {
    id: 'vnpay',
    title: 'Thanh toán online qua VNPAY',
    subtitle: 'Quét mã VNPAY-QR, thẻ ATM nội địa, Visa / Mastercard',
    badge: 'VNPAY',
    icon: CreditCard,
  },
  {
    id: 'cod',
    title: 'Thanh toán khi nhận hàng (COD)',
    subtitle: 'Kiểm tra nông sản tươi rồi mới thanh toán tiền mặt',
    badge: '',
    icon: Banknote,
  },
] as const

export function CartView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, authLoading, cart, refreshCart, notify } = useApp()

  const [busyId, setBusyId] = useState<number | null>(null)
  const [clearing, setClearing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [retryingVnpay, setRetryingVnpay] = useState(false)
  const [error, setError] = useState('')
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null)

  const [shippingName, setShippingName] = useState('')
  const [shippingPhone, setShippingPhone] = useState('')
  const [shippingAddress, setShippingAddress] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<string>('vnpay')
  const [note, setNote] = useState('')

  // VNPay redirect params
  const vnpayStatus = searchParams.get('vnpay')
  const vnpayOrderId = Number(searchParams.get('order_id') || 0)
  const vnpayOrderCode = searchParams.get('order_code') || ''
  const vnpayTxn = searchParams.get('txn') || ''
  const vnpayBank = searchParams.get('bank') || ''
  const vnpayAmount = Number(searchParams.get('amount') || 0)
  const vnpayMessage = searchParams.get('message') || ''

  useEffect(() => {
    if (user) {
      setShippingName((v) => v || user.full_name || '')
      setShippingPhone((v) => v || user.phone || '')
      setShippingAddress((v) => v || user.address || '')
      refreshCart()
    }
  }, [user, refreshCart])

  // Load paid order details automatically when redirected back from VNPay
  useEffect(() => {
    if (vnpayStatus === 'success' && vnpayOrderId > 0 && user) {
      ordersApi
        .getById(vnpayOrderId)
        .then((res) => setCreatedOrder(res.data))
        .catch(() => {})
    }
  }, [vnpayStatus, vnpayOrderId, user])

  const updateQty = async (itemId: number, qty: number) => {
    if (qty < 1) return
    setBusyId(itemId)
    try {
      await cartApi.updateItem(itemId, qty)
      await refreshCart()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cập nhật số lượng thất bại', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const removeItem = async (itemId: number) => {
    setBusyId(itemId)
    try {
      await cartApi.removeItem(itemId)
      await refreshCart()
      notify('Đã xóa sản phẩm khỏi giỏ hàng', 'info')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xóa sản phẩm thất bại', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const clearAll = async () => {
    if (!window.confirm('Xóa toàn bộ sản phẩm trong giỏ hàng?')) return
    setClearing(true)
    try {
      await cartApi.clear()
      await refreshCart()
      notify('Đã làm trống giỏ hàng', 'info')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể làm trống giỏ hàng', 'error')
    } finally {
      setClearing(false)
    }
  }

  const redirectToVnpay = async (orderId: number) => {
    const payRes = await ordersApi.createVnpayUrl(orderId, { locale: 'vn' })
    const url = payRes.data?.payment_url
    if (!url) throw new Error('Không tạo được liên kết thanh toán VNPAY')
    window.location.href = url
  }

  const handleRetryVnpay = async () => {
    if (!vnpayOrderId) return
    setRetryingVnpay(true)
    try {
      await redirectToVnpay(vnpayOrderId)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể khởi tạo lại thanh toán VNPAY', 'error')
      setRetryingVnpay(false)
    }
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await ordersApi.create({
        shipping_name: shippingName.trim(),
        shipping_phone: shippingPhone.trim(),
        shipping_address: shippingAddress.trim(),
        payment_method: paymentMethod,
        note: note.trim() || undefined,
      })

      if (paymentMethod === 'vnpay') {
        notify(`Đã tạo đơn ${res.data.order_code}, đang chuyển sang cổng VNPAY...`, 'info')
        await redirectToVnpay(res.data.id)
        return
      }

      setCreatedOrder(res.data)
      await refreshCart()
      notify(`Đặt đơn hàng ${res.data.order_code} thành công!`, 'success')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đặt đơn hàng thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  if (authLoading) return <LoadingState />

  // VNPay payment return confirmation screen (success)
  if (vnpayStatus === 'success' || createdOrder) {
    const order = createdOrder
    const isVnpayPaid = vnpayStatus === 'success' || order?.payment_status === 'paid'

    return (
      <div className="panel panel-pad" style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#2f7343', marginBottom: 16 }}>
          <CheckCircle2 size={32} />
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>
              {isVnpayPaid
                ? `Thanh toán VNPAY thành công · ${order?.order_code || vnpayOrderCode}`
                : `Đặt hàng thành công · ${order?.order_code}`}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: '#647266' }}>
              {isVnpayPaid
                ? 'Đơn hàng đã được xác nhận thanh toán và gắn mã lô thu hoạch tươi mới nhất từ nông trại.'
                : 'Đơn hàng của bạn đã được ghi nhận và gắn mã lô thu hoạch tươi mới nhất từ nông trại.'}
            </p>
          </div>
        </div>

        {isVnpayPaid && (vnpayTxn || vnpayBank || vnpayAmount > 0) && (
          <div className="kv-grid" style={{ marginBottom: 16 }}>
            <div className="kv-box">
              <span>Cổng thanh toán</span>
              <strong>VNPAY {vnpayBank ? `(${vnpayBank})` : ''}</strong>
            </div>
            {vnpayTxn && (
              <div className="kv-box">
                <span>Mã giao dịch VNPAY</span>
                <strong>{vnpayTxn}</strong>
              </div>
            )}
            <div className="kv-box">
              <span>Số tiền đã thanh toán</span>
              <strong style={{ color: '#2f7343' }}>
                {formatVnd(order?.total_amount || vnpayAmount)}
              </strong>
            </div>
          </div>
        )}

        {order && (order.items || []).length > 0 && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Lô thu hoạch</th>
                  <th>SL</th>
                  <th style={{ textAlign: 'right' }}>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map((item) => (
                  <tr key={item.id}>
                    <td>{item.product_name_snapshot}</td>
                    <td>
                      {item.harvestBatch ? (
                        <Link
                          href={`/trace?code=${encodeURIComponent(item.harvestBatch.batch_code)}`}
                          className="text-link"
                        >
                          {item.harvestBatch.batch_code}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{item.quantity}</td>
                    <td className="amount-cell" style={{ textAlign: 'right' }}>
                      {formatVnd(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: '1px solid #edf0ec',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <strong style={{ fontSize: 16, color: '#1f3226' }}>
            Tổng thanh toán: {formatVnd(order?.total_amount || vnpayAmount)}
          </strong>
          <div className="action-row">
            <button type="button" className="button secondary-button" onClick={() => router.push('/products')}>
              Tiếp tục mua sắm
            </button>
            <button type="button" className="button primary-button" onClick={() => router.push('/orders')}>
              Theo dõi đơn hàng <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="panel panel-pad">
        <EmptyState
          title="Vui lòng đăng nhập để sử dụng giỏ hàng"
          description="Đăng nhập tài khoản để lưu giỏ hàng, đặt đơn nông sản và theo dõi lô thu hoạch."
          action={
            <Link href="/login" className="button primary-button">
              Đăng nhập ngay
            </Link>
          }
        />
      </div>
    )
  }

  const items = cart?.items || []
  const summary = cart?.summary
  const subtotal = Number(summary?.subtotal || 0)
  const freeshipRemaining = Math.max(0, FREESHIP_THRESHOLD - subtotal)
  const freeshipProgress = Math.min(100, Math.round((subtotal / FREESHIP_THRESHOLD) * 100))

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">GIỎ HÀNG & THANH TOÁN</div>
          <h1>Giỏ hàng của tôi</h1>
          <p className="page-subtitle">
            Miễn phí vận chuyển cho đơn từ 300.000₫ · Hỗ trợ thanh toán nhanh qua VNPAY hoặc COD.
          </p>
        </div>
        {items.length > 0 && (
          <button type="button" className="button danger-button" disabled={clearing} onClick={clearAll}>
            <Trash2 size={15} /> Làm trống giỏ
          </button>
        )}
      </div>

      {vnpayStatus === 'failed' && (
        <div className="vnpay-fail-banner">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: 1 }}>
            <XCircle size={20} color="#b43c32" style={{ flex: 'none', marginTop: 2 }} />
            <div>
              <strong>
                Thanh toán VNPAY chưa hoàn tất{vnpayOrderCode ? ` (${vnpayOrderCode})` : ''}
              </strong>
              <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#7a352f' }}>
                {vnpayMessage || 'Giao dịch đã bị hủy hoặc gặp lỗi từ ngân hàng.'} Đơn hàng vẫn được giữ nguyên để bạn thanh toán lại.
              </p>
            </div>
          </div>
          <div className="action-row">
            {vnpayOrderId > 0 && (
              <button
                type="button"
                className="button sm primary-button"
                disabled={retryingVnpay}
                onClick={handleRetryVnpay}
              >
                {retryingVnpay ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />}
                Thanh toán lại VNPAY
              </button>
            )}
            <Link href="/orders" className="button sm secondary-button">
              Xem đơn hàng
            </Link>
          </div>
        </div>
      )}

      <ErrorBanner message={error} />

      {items.length === 0 ? (
        <div className="panel panel-pad">
          <EmptyState
            title="Giỏ hàng đang trống"
            description="Hãy chọn nông sản sạch từ cửa hàng hoặc nhờ Trợ lý Dat Farm gợi ý giúp bạn."
            action={
              <Link href="/products" className="button primary-button">
                <ShoppingBag size={15} /> Khám phá cửa hàng
              </Link>
            }
          />
        </div>
      ) : (
        <div className="cart-layout">
          {/* Left: Modern Cart Items Panel */}
          <div className="panel panel-pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#1f3025' }}>
                  Sản phẩm trong giỏ ({summary?.total_quantity || 0})
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#748176' }}>
                  Thu hoạch tươi trong ngày · Tồn kho cập nhật theo thực tế tại vườn
                </p>
              </div>
              <Link href="/products" className="text-link">
                + Chọn thêm nông sản
              </Link>
            </div>

            {/* Free-shipping Progress Bar */}
            <div className="freeship-box">
              <div className="freeship-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Truck size={15} color="#326b4a" />
                  {freeshipRemaining > 0 ? (
                    <>
                      Mua thêm <b>{formatVnd(freeshipRemaining)}</b> để được <b>miễn phí giao hàng</b>
                    </>
                  ) : (
                    <b style={{ color: '#28643e' }}>Chúc mừng! Đơn hàng của bạn được miễn phí giao hàng</b>
                  )}
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: '#326b4a' }}>{freeshipProgress}%</span>
              </div>
              <div className="freeship-track">
                <div className="freeship-fill" style={{ width: `${freeshipProgress}%` }} />
              </div>
            </div>

            {/* Clean Card List for Cart Items */}
            <div className="cart-item-list">
              {items.map((item) => {
                const isBusy = busyId === item.id
                return (
                  <article key={item.id} className="cart-item-row">
                    <Link href={`/products/${item.product_id}`} className="cart-item-img">
                      <ProductImage
                        src={item.product?.image_url}
                        alt={item.product?.name || 'Sản phẩm'}
                        iconSize={26}
                      />
                    </Link>

                    <div className="cart-item-info">
                      <Link href={`/products/${item.product_id}`} className="cart-item-title">
                        {item.product?.name}
                      </Link>
                      <div className="cart-item-unit-price">
                        {formatVnd(item.unit_price)}
                        <span> / {item.product?.unit || 'đơn vị'}</span>
                      </div>
                      <div className={`cart-item-stock ${!item.in_stock ? 'warn' : ''}`}>
                        {!item.in_stock && <AlertTriangle size={12} />}
                        <span>
                          {item.in_stock
                            ? `Còn sẵn ${item.available_stock} ${item.product?.unit || ''}`
                            : `Vượt tồn kho (chỉ còn ${item.available_stock})`}
                        </span>
                      </div>
                    </div>

                    <div className="cart-item-controls">
                      <div className="qty-stepper" aria-label="Điều chỉnh số lượng">
                        <button
                          type="button"
                          className="qty-btn"
                          disabled={isBusy || item.quantity <= 1}
                          onClick={() => updateQty(item.id, item.quantity - 1)}
                          aria-label="Giảm số lượng"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="qty-val">
                          {isBusy ? <Loader2 size={13} className="animate-spin" /> : item.quantity}
                        </span>
                        <button
                          type="button"
                          className="qty-btn"
                          disabled={isBusy || item.quantity >= item.available_stock}
                          onClick={() => updateQty(item.id, item.quantity + 1)}
                          aria-label="Tăng số lượng"
                        >
                          <Plus size={13} />
                        </button>
                      </div>

                      <div className="cart-item-total">{formatVnd(item.line_total)}</div>

                      <button
                        type="button"
                        className="cart-item-remove"
                        disabled={isBusy}
                        onClick={() => removeItem(item.id)}
                        title="Xóa sản phẩm"
                        aria-label="Xóa sản phẩm khỏi giỏ"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>

          {/* Right: Checkout & VNPay Sidebar */}
          <form onSubmit={handlePlaceOrder} className="panel panel-pad checkout-card">
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#1f3025' }}>
              Thông tin giao hàng & Thanh toán
            </h2>

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Người nhận *</label>
                <input
                  className="form-input"
                  required
                  value={shippingName}
                  onChange={(e) => setShippingName(e.target.value)}
                  placeholder="Họ và tên"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Số điện thoại *</label>
                <input
                  className="form-input"
                  required
                  value={shippingPhone}
                  onChange={(e) => setShippingPhone(e.target.value)}
                  placeholder="0901234567"
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">Địa chỉ nhận hàng *</label>
              <textarea
                className="form-textarea"
                style={{ minHeight: 68 }}
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
              />
            </div>

            <div className="form-field">
              <label className="form-label">Phương thức thanh toán</label>
              <div className="payment-method-list">
                {PAYMENT_OPTIONS.map((opt) => {
                  const Icon = opt.icon
                  const selected = paymentMethod === opt.id
                  return (
                    <label
                      key={opt.id}
                      className={`payment-method-card ${selected ? 'selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        value={opt.id}
                        checked={selected}
                        onChange={() => setPaymentMethod(opt.id)}
                      />
                      <span className="payment-method-icon">
                        <Icon size={17} />
                      </span>
                      <span className="payment-method-copy">
                        <strong>
                          {opt.title}
                          {opt.badge && <span className="vnpay-pill">{opt.badge}</span>}
                        </strong>
                        <small>{opt.subtitle}</small>
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">Ghi chú giao hàng</label>
              <input
                className="form-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Giao giờ hành chính, giữ lạnh..."
              />
            </div>

            <div className="checkout-summary">
              <div>
                <span>Tạm tính ({summary?.total_quantity || 0} sản phẩm)</span>
                <strong>{formatVnd(summary?.subtotal)}</strong>
              </div>
              <div>
                <span>Phí giao hàng</span>
                <strong style={{ color: summary?.estimated_shipping_fee === 0 ? '#2b7343' : undefined }}>
                  {summary?.estimated_shipping_fee === 0
                    ? 'Miễn phí'
                    : formatVnd(summary?.estimated_shipping_fee)}
                </strong>
              </div>
              <div className="checkout-grand-total">
                <strong>Tổng thanh toán</strong>
                <strong>{formatVnd(summary?.estimated_total)}</strong>
              </div>
            </div>

            <button
              type="submit"
              className={`button primary-button checkout-submit-btn ${paymentMethod === 'vnpay' ? 'vnpay-btn' : ''}`}
              disabled={submitting || items.some((i) => !i.in_stock)}
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {paymentMethod === 'vnpay' ? 'Đang chuyển tới VNPAY...' : 'Đang tạo đơn hàng...'}
                </>
              ) : paymentMethod === 'vnpay' ? (
                <>
                  <CreditCard size={16} /> Đặt hàng & Thanh toán VNPAY <ArrowRight size={15} />
                </>
              ) : (
                <>
                  Xác nhận đặt đơn hàng <ArrowRight size={15} />
                </>
              )}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 11.5, color: '#748176' }}>
              <ShieldCheck size={14} color="#326b4a" />
              <span>Giao dịch được bảo mật · Minh bạch nguồn gốc từng lô</span>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
