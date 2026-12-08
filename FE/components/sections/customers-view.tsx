'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Edit3, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { usersApi } from '@/lib/api'
import { formatDateTime, getInitials, ROLE_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { PaginationMeta, Role, User } from '@/lib/types'
import { Modal } from '@/components/ui/modal'
import { EmptyState, ErrorBanner, LoadingState, PaginationBar, StatusBadge } from '@/components/ui/feedback'

const emptyUserForm = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  address: '',
  role: 'customer' as Role,
  is_active: true,
}

export function CustomersView() {
  const { user: currentUser, isAdmin, notify } = useApp()

  const [users, setUsers] = useState<User[]>([])
  const [meta, setMeta] = useState<PaginationMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [form, setForm] = useState(emptyUserForm)
  const [saving, setSaving] = useState(false)

  const loadUsers = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await usersApi.list({
        page,
        limit: 12,
        search: search.trim() || undefined,
        role: roleFilter || undefined,
      })
      setUsers(res.data || [])
      setMeta(res.meta || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách tài khoản')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, page, search, roleFilter])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  if (!isAdmin) {
    return (
      <div className="panel panel-pad">
        <EmptyState
          title="Khu vực chỉ dành cho Quản trị viên (Admin)"
          description="Chỉ quản trị viên mới có quyền quản lý tài khoản và phân quyền hệ thống."
          action={<Link href="/dashboard" className="button primary-button">Quay về Tổng quan</Link>}
        />
      </div>
    )
  }

  const openCreate = () => {
    setEditing(null)
    setForm(emptyUserForm)
    setModalOpen(true)
  }

  const openEdit = (u: User) => {
    setEditing(u)
    setForm({
      full_name: u.full_name,
      email: u.email,
      password: '',
      phone: u.phone || '',
      address: u.address || '',
      role: u.role,
      is_active: Boolean(u.is_active),
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editing) {
        await usersApi.update(editing.id, {
          full_name: form.full_name.trim(),
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          role: form.role,
          is_active: form.is_active,
        })
        notify('Đã cập nhật thông tin & quyền tài khoản', 'success')
      } else {
        await usersApi.create({
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          role: form.role,
          is_active: form.is_active,
        })
        notify('Đã tạo tài khoản mới thành công', 'success')
      }
      setModalOpen(false)
      await loadUsers()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu tài khoản thất bại', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDisable = async (u: User) => {
    if (!window.confirm(`Vô hiệu hóa tài khoản "${u.email}"?`)) return
    try {
      await usersApi.delete(u.id)
      notify('Đã vô hiệu hóa tài khoản', 'info')
      await loadUsers()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể khóa tài khoản', 'error')
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">QUẢN TRỊ HỆ THỐNG · TÀI KHOẢN & PHÂN QUYỀN</div>
          <h1>Quản lý người dùng</h1>
          <p className="page-subtitle">
            Phân quyền linh hoạt giữa Khách hàng (customer), Quản lý nông trại (manager) và Quản trị viên (admin).
          </p>
        </div>
        <button type="button" className="button primary-button" onClick={openCreate}>
          <Plus size={16} /> Tạo tài khoản
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadUsers} />

      <article className="panel section-table-panel">
        <div className="panel-heading">
          <div><h2>Danh sách tài khoản ({meta?.total ?? users.length})</h2></div>
          <div className="filter-bar" style={{ marginTop: 0 }}>
            <label className="search-field">
              <Search size={15} />
              <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Tên, email, SĐT..." />
            </label>
            <select className="form-select filter-select" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1) }}>
              <option value="">Tất cả vai trò</option>
              <option value="customer">Khách hàng</option>
              <option value="manager">Quản lý nông trại</option>
              <option value="admin">Quản trị viên</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : users.length === 0 ? (
          <EmptyState title="Không tìm thấy tài khoản nào" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Điện thoại</th>
                    <th>Vai trò</th>
                    <th>Đăng nhập gần nhất</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div className="customer-cell">
                          <span className="customer-avatar">{getInitials(u.full_name)}</span>
                          <span>
                            <strong>{u.full_name}</strong>
                            <small>{u.email}</small>
                          </span>
                        </div>
                      </td>
                      <td className="muted-cell">{u.phone || '—'}</td>
                      <td>
                        <span className="badge-pill">
                          <ShieldCheck size={12} /> {ROLE_LABELS[u.role] || u.role}
                        </span>
                      </td>
                      <td className="muted-cell">{formatDateTime(u.last_login_at)}</td>
                      <td>
                        <StatusBadge status={u.is_active ? 'active' : 'cancelled'} label={u.is_active ? 'Hoạt động' : 'Đã khóa'} />
                      </td>
                      <td>
                        <div className="action-row">
                          <button type="button" className="button sm secondary-button" onClick={() => openEdit(u)}>
                            <Edit3 size={13} /> Sửa
                          </button>
                          {currentUser?.id !== u.id && u.is_active && (
                            <button type="button" className="button sm danger-button" onClick={() => handleDisable(u)}>
                              <Trash2 size={13} /> Khóa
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
        title={editing ? `Cập nhật tài khoản: ${editing.email}` : 'Tạo tài khoản mới'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="button secondary-button" onClick={() => setModalOpen(false)}>Hủy</button>
            <button type="submit" form="user-crud-form" className="button primary-button" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu tài khoản'}
            </button>
          </>
        }
      >
        <form id="user-crud-form" onSubmit={handleSave} className="form-grid">
          <div className="form-field full">
            <label className="form-label">Họ và tên *</label>
            <input className="form-input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          {!editing && (
            <>
              <div className="form-field">
                <label className="form-label">Email *</label>
                <input type="email" className="form-input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="form-label">Mật khẩu *</label>
                <input type="password" minLength={6} className="form-input" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
            </>
          )}
          <div className="form-field">
            <label className="form-label">Số điện thoại</label>
            <input className="form-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Vai trò *</label>
            <select className="form-select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="customer">Khách hàng (customer)</option>
              <option value="manager">Quản lý nông trại (manager)</option>
              <option value="admin">Quản trị viên (admin)</option>
            </select>
          </div>
          <div className="form-field full">
            <label className="form-label">Địa chỉ</label>
            <input className="form-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="form-field full">
            <label className="checkbox-row">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Tài khoản đang hoạt động
            </label>
          </div>
        </form>
      </Modal>
    </>
  )
}
