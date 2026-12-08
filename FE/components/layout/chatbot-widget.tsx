'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Bot, Check, Loader2, MessageCircle, RotateCcw, ShoppingCart, X } from 'lucide-react'
import { chatbotApi } from '@/lib/api'
import { formatVnd } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { ChatbotMessageItem } from '@/lib/types'
import { MarkdownText } from '@/components/ui/markdown-text'

const CHAT_TOKEN_KEY = 'smartfarm_chat_session_token'

export function ChatbotWidget() {
  const { user, isStaff, refreshCart, notify } = useApp()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [confirmingId, setConfirmingId] = useState<number | null>(null)
  const [sessionToken, setSessionToken] = useState<string | null>(null)
  const [aiBadge, setAiBadge] = useState<string>('')
  const [messages, setMessages] = useState<ChatbotMessageItem[]>([])
  const scrollRef = useRef<HTMLDivElement | null>(null)

  // Restore saved chat session history when opened
  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    const saved = window.localStorage.getItem(CHAT_TOKEN_KEY)
    if (saved && !sessionToken) {
      setSessionToken(saved)
      chatbotApi
        .sessionHistory(saved)
        .then((res) => {
          if (res.data?.messages) setMessages(res.data.messages)
        })
        .catch(() => {
          window.localStorage.removeItem(CHAT_TOKEN_KEY)
          setSessionToken(null)
        })
    }
  }, [open, sessionToken])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, open])

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim()
    if (!text || sending) return
    setInput('')
    setSending(true)

    try {
      const res = await chatbotApi.sendMessage({
        session_token: sessionToken,
        message: text,
      })
      const data = res.data
      if (data.ai_provider) {
        setAiBadge(data.ai_provider === 'groq' ? 'Groq AI' : data.ai_provider === 'gemini' ? 'Gemini AI' : 'Local')
      }
      if (data.session_token) {
        setSessionToken(data.session_token)
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(CHAT_TOKEN_KEY, data.session_token)
        }
      }
      setMessages((prev) => [...prev, data.user_message, data.assistant_message])
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi tin nhắn tới trợ lý', 'error')
    } finally {
      setSending(false)
    }
  }

  const handleConfirmAction = async (msg: ChatbotMessageItem, confirm: boolean) => {
    if (!msg.pending_action) return
    setConfirmingId(msg.id)
    try {
      const res = await chatbotApi.confirmAction({
        message_id: msg.id,
        action_token: msg.pending_action.action_token,
        confirm,
      })
      const nextStatus = res.data.action_status as ChatbotMessageItem['action_status']
      const sysMsg = res.data.message as ChatbotMessageItem
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msg.id ? { ...m, action_status: nextStatus } : m)),
        ...(sysMsg ? [sysMsg] : []),
      ])
      if (confirm) {
        await refreshCart()
        notify('Đã xác nhận và cập nhật giỏ hàng', 'success')
      } else {
        notify('Đã hủy thao tác giỏ hàng', 'info')
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xác nhận thao tác thất bại', 'error')
    } finally {
      setConfirmingId(null)
    }
  }

  const startNewSession = () => {
    setSessionToken(null)
    setMessages([])
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(CHAT_TOKEN_KEY)
    }
  }

  const quickPrompts = isStaff
    ? ['Mùa vụ này nên trồng cây gì?', 'Kiểm tra tồn kho sắp hết', 'Cách trồng cà chua bi']
    : ['Gợi ý nông sản ngon hôm nay', 'Thêm 2 hộp cà chua bi vào giỏ', 'Xem giỏ hàng của tôi', 'Trạng thái đơn hàng']

  return (
    <>
      <button
        type="button"
        className="assistant-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Đóng trợ lý' : 'Mở trợ lý Dat Farm'}
      >
        {open ? <X size={19} /> : <MessageCircle size={19} />}
        <span>{isStaff ? 'Trợ lý Canh tác' : 'Trợ lý Dat Farm'}</span>
      </button>

      {open && (
        <aside className="chat-panel" aria-label="Trợ lý thông minh Dat Farm">
          <div className="chat-header">
            <span className="chat-bot">
              <Bot size={18} />
            </span>
            <div>
              <strong>{isStaff ? 'Trợ lý Quản trị & Canh tác' : 'Trợ lý Cửa hàng Dat Farm'}</strong>
              <small>
                <span className="live-dot" />
                {isStaff
                  ? `${user?.role === 'admin' ? 'Quản trị viên' : 'Quản lý nông trại'}${aiBadge ? ` · ${aiBadge}` : ' · Dữ liệu nông trại'}`
                  : 'Tư vấn chọn món & đặt hàng · Sẵn sàng hỗ trợ'}
              </small>
            </div>
            <button
              type="button"
              className="icon-quiet"
              onClick={startNewSession}
              title="Tạo cuộc trò chuyện mới"
              aria-label="Tạo cuộc trò chuyện mới"
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              className="icon-quiet"
              onClick={() => setOpen(false)}
              aria-label="Đóng"
            >
              <X size={17} />
            </button>
          </div>

          <div className="chat-messages" ref={scrollRef}>
            {messages.length === 0 && (
              <div className="chat-message">
                {isStaff
                  ? 'Xin chào quản trị/quản lý! Tôi kết nối trực tiếp dữ liệu nông trại để tư vấn kỹ thuật canh tác, xếp hạng cây trồng và cảnh báo tồn kho.'
                  : 'Xin chào! Tôi có thể tìm sản phẩm, gợi ý nông sản phù hợp và hỗ trợ thêm vào giỏ hàng (luôn yêu cầu bạn xác nhận trước khi thao tác).'}
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-message ${msg.sender === 'user' ? 'user' : msg.sender === 'system' ? 'system' : ''}`}
              >
                {msg.sender === 'user' ? (
                  <div>{msg.content}</div>
                ) : (
                  <MarkdownText content={msg.content} />
                )}

                {Array.isArray(msg.suggested_products) && msg.suggested_products.length > 0 && (
                  <div className="chat-products-strip">
                    {msg.suggested_products.map((p) => (
                      <Link
                        key={p.id}
                        href={`/products/${p.id}`}
                        className="chat-product-mini"
                        onClick={() => setOpen(false)}
                      >
                        <span style={{ fontWeight: 600, color: '#24352a' }}>{p.name}</span>
                        <span style={{ color: '#326b4a', fontWeight: 700, whiteSpace: 'nowrap' }}>
                          {formatVnd(p.price)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                {msg.pending_action && (
                  <div className="chat-confirm-box">
                    <strong>
                      <ShoppingCart size={13} style={{ display: 'inline', marginRight: 5 }} />
                      Yêu cầu xác nhận thao tác giỏ hàng
                    </strong>
                    <div>
                      Sản phẩm: <b>{msg.pending_action.product_name}</b>
                      {msg.pending_action.quantity ? ` × ${msg.pending_action.quantity} ${msg.pending_action.unit || ''}` : ''}
                      {msg.pending_action.estimated_total
                        ? ` (${formatVnd(msg.pending_action.estimated_total)})`
                        : ''}
                    </div>
                    {msg.action_status === 'pending' ? (
                      <div className="chat-confirm-actions">
                        <button
                          type="button"
                          className="button sm primary-button"
                          disabled={confirmingId === msg.id}
                          onClick={() => handleConfirmAction(msg, true)}
                        >
                          {confirmingId === msg.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                          Xác nhận
                        </button>
                        <button
                          type="button"
                          className="button sm secondary-button"
                          disabled={confirmingId === msg.id}
                          onClick={() => handleConfirmAction(msg, false)}
                        >
                          Hủy bỏ
                        </button>
                      </div>
                    ) : (
                      <div style={{ marginTop: 6, fontSize: 11, fontWeight: 600 }}>
                        Trạng thái:{' '}
                        {msg.action_status === 'confirmed'
                          ? 'Đã xác nhận & cập nhật giỏ hàng'
                          : msg.action_status === 'rejected'
                            ? 'Đã hủy bởi bạn'
                            : 'Đã hết hạn'}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="chat-message">
                <Loader2 size={14} className="animate-spin" style={{ display: 'inline', marginRight: 6 }} />
                {isStaff ? 'Đang kiểm tra dữ liệu nông trại...' : 'Đang tìm thông tin cho bạn...'}
              </div>
            )}
          </div>

          <div className="suggestions">
            {quickPrompts.map((prompt) => (
              <button key={prompt} type="button" onClick={() => sendMessage(prompt)}>
                {prompt}
              </button>
            ))}
          </div>

          <form
            className="chat-input"
            onSubmit={(e) => {
              e.preventDefault()
              sendMessage()
            }}
          >
            <input
              aria-label="Nhập câu hỏi cho trợ lý"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isStaff ? 'Hỏi canh tác, mùa vụ, tồn kho...' : 'Tìm sản phẩm hoặc thêm vào giỏ...'}
            />
            <button type="submit" disabled={sending || !input.trim()} aria-label="Gửi">
              <ArrowRight size={16} />
            </button>
          </form>
        </aside>
      )}
    </>
  )
}
