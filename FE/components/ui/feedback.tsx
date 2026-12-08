'use client'

import React from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw } from 'lucide-react'
import type { PaginationMeta } from '@/lib/types'
import { statusTone } from '@/lib/format'

export function LoadingState({ text = 'Đang tải dữ liệu từ máy chủ...' }: { text?: string }) {
  return (
    <div className="empty-state">
      <Loader2 size={26} className="animate-spin text-[#326b4a]" />
      <strong>{text}</strong>
    </div>
  )
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  if (!message) return null
  return (
    <div className="error-banner" role="alert">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <AlertTriangle size={17} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="button sm secondary-button" onClick={onRetry}>
          <RefreshCw size={13} /> Thử lại
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="empty-state">
      <Inbox size={28} />
      <strong>{title}</strong>
      {description && <span>{description}</span>}
      {action}
    </div>
  )
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={`status ${statusTone(status)}`}>
      <i />
      {label || status}
    </span>
  )
}

export function PaginationBar({
  meta,
  onPageChange,
}: {
  meta?: PaginationMeta | null
  onPageChange: (page: number) => void
}) {
  if (!meta || meta.total === 0) return null
  const { page, limit, total, totalPages } = meta
  const from = (page - 1) * limit + 1
  const to = Math.min(page * limit, total)

  return (
    <div className="table-pagination">
      <span>
        Hiển thị <strong>{from}–{to}</strong> trên tổng số <strong>{total}</strong> bản ghi
      </span>
      <div>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Trang trước"
        >
          <ChevronLeft size={15} />
        </button>
        <button type="button" className="page-current">
          {page} / {Math.max(1, totalPages)}
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Trang tiếp"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}
