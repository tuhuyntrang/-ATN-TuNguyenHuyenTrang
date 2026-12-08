'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Send,
  ShoppingBag,
  Sprout,
} from 'lucide-react'
import { chatbotApi } from '@/lib/api'
import { useApp } from '@/contexts/app-context'

const MAP_EMBED_URL =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3868.98157775832!2d109.1173903!3d14.137180700000002!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x316f3780cc20b517%3A0x8889d5c0b51ca313!2zVOG7qyDEkOG6oXQgRmFybQ!5e0!3m2!1svi!2s!4v1796540306302!5m2!1svi!2s'

const MAP_SHARE_URL = 'https://maps.app.goo.gl/xH6uYwx26XBT7EcGA'

export function ContactView() {
  const { user, activeSeason, notify } = useApp()

  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [replyText, setReplyText] = useState('')

  const handleQuickInquiry = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) return
    setSending(true)
    setReplyText('')
    try {
      const combined = subject.trim() ? `[Liên hệ: ${subject.trim()}] ${message.trim()}` : message.trim()
      const res = await chatbotApi.sendMessage({ message: combined })
      setReplyText(res.data.assistant_message?.content || 'Đã tiếp nhận yêu cầu liên hệ của bạn.')
      notify('Đã gửi lời nhắn và nhận phản hồi từ hệ thống!', 'success')
      setSubject('')
      setMessage('')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi tin nhắn lúc này', 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">LIÊN HỆ & ĐỊA ĐIỂM NÔNG TRẠI</div>
          <h1>Liên hệ Dat Farm</h1>
          <p className="page-subtitle">
            Ghé thăm trực tiếp trang trại, xem bản đồ chỉ đường hoặc gửi câu hỏi về đơn hàng, nông sản sạch và hợp tác cung ứng.
          </p>
        </div>
        <div className="heading-actions">
          <a
            href={MAP_SHARE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="button primary-button"
          >
            <Navigation size={15} /> Mở trên Google Maps
            <ExternalLink size={14} />
          </a>
          <Link href="/products" className="button secondary-button">
            <ShoppingBag size={15} /> Xem cửa hàng
          </Link>
        </div>
      </div>

      <div className="contact-layout">
        {/* Left: Contact Info + Quick Inquiry */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <article className="panel panel-pad">
            <div className="panel-heading" style={{ marginBottom: 14 }}>
              <div>
                <h2>Thông tin nông trại</h2>
                <p>Hỗ trợ tham quan vườn, mua sỉ/lẻ và truy xuất lô thu hoạch</p>
              </div>
              <span className="badge-pill">
                <Sprout size={12} /> Dat Farm
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="kv-box">
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={13} color="#326b4a" /> Địa chỉ nông trại
                </span>
                <strong>Dat Farm — Đường ĐH.17, Thôn Thuận An, Xã An Lương, Tỉnh Gia Lai</strong>
                <a
                  href={MAP_SHARE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-link"
                  style={{ marginTop: 4 }}
                >
                  Xem chỉ đường trực tiếp trên Google Maps <ExternalLink size={12} />
                </a>
              </div>

              <div className="kv-grid">
                <div className="kv-box">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Phone size={13} color="#326b4a" /> Hotline tư vấn
                  </span>
                  <strong>0901 000 111</strong>
                </div>
                <div className="kv-box">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Mail size={13} color="#326b4a" /> Email hỗ trợ
                  </span>
                  <strong>admin@smartfarm.vn</strong>
                </div>
              </div>

              <div className="kv-grid">
                <div className="kv-box">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={13} color="#326b4a" /> Giờ tiếp khách & giao hàng
                  </span>
                  <strong>06:30 – 18:00 (Thứ 2 – Chủ nhật)</strong>
                </div>
                <div className="kv-box">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Sprout size={13} color="#326b4a" /> Mùa vụ đang mở
                  </span>
                  <strong>{activeSeason ? activeSeason.name : 'Canh tác quanh năm'}</strong>
                </div>
              </div>
            </div>
          </article>

          <article className="panel panel-pad">
            <div className="panel-heading" style={{ marginBottom: 12 }}>
              <div>
                <h2>
                  <MessageCircle size={15} style={{ display: 'inline', marginRight: 6 }} />
                  Gửi lời nhắn trực tiếp
                </h2>
                <p>
                  {user
                    ? `Đang gửi dưới tài khoản ${user.full_name} (${user.email})`
                    : 'Gửi câu hỏi về nông sản, đơn hàng hoặc lịch tham quan nông trại'}
                </p>
              </div>
            </div>

            <form onSubmit={handleQuickInquiry} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="form-field">
                <label className="form-label">Chủ đề</label>
                <input
                  className="form-input"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="VD: Hỏi giá sỉ cà chua bi, đặt lịch tham quan vườn..."
                />
              </div>
              <div className="form-field">
                <label className="form-label">Nội dung cần hỗ trợ *</label>
                <textarea
                  className="form-textarea"
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Nhập câu hỏi của bạn..."
                />
              </div>
              <div>
                <button type="submit" className="button primary-button" disabled={sending || !message.trim()}>
                  <Send size={14} /> {sending ? 'Đang gửi...' : 'Gửi yêu cầu'}
                </button>
              </div>
            </form>

            {replyText && (
              <div className="info-banner" style={{ marginTop: 12, marginBottom: 0, flexDirection: 'column', alignItems: 'flex-start' }}>
                <strong>Phản hồi tự động từ trợ lý Dat Farm:</strong>
                <span style={{ whiteSpace: 'pre-wrap' }}>{replyText}</span>
              </div>
            )}
          </article>
        </div>

        {/* Right: Embedded Google Map */}
        <article className="panel panel-pad" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="panel-heading" style={{ marginBottom: 12 }}>
            <div>
              <h2>Bản đồ vị trí Dat Farm</h2>
              <p>Bản đồ tương tác Google Maps — phóng to, xem vệ tinh hoặc lấy chỉ đường trực tiếp</p>
            </div>
            <a
              href={MAP_SHARE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="button sm secondary-button"
            >
              <ExternalLink size={13} /> Phóng to bản đồ
            </a>
          </div>

          <div className="map-frame-wrap">
            <iframe
              title="Bản đồ Dat Farm"
              src={MAP_EMBED_URL}
              width="600"
              height="450"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </article>
      </div>
    </>
  )
}
