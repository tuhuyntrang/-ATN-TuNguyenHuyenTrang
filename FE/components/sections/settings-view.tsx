'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { KeyRound, Save, User as UserIcon } from 'lucide-react'
import { authApi } from '@/lib/api'
import { ROLE_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import { EmptyState } from '@/components/ui/feedback'

export function SettingsView() {
  const { user, refreshUser, notify } = useApp()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [savingPass, setSavingPass] = useState(false)

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '')
      setPhone(user.phone || '')
      setAddress(user.address || '')
    }
  }, [user])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await authApi.updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
      })
      await refreshUser()
      notify('Cập nhật hồ sơ cá nhân thành công', 'success')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cập nhật hồ sơ thất bại', 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingPass(true)
    try {
      await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      notify('Đổi mật khẩu thành công', 'success')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại', 'error')
    } finally {
      setSavingPass(false)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">TÀI KHOẢN & CÀI ĐẶT</div>
          <h1>Hồ sơ cá nhân</h1>
          <p className="page-subtitle">Cập nhật thông tin giao hàng và bảo mật tài khoản của bạn.</p>
        </div>
      </div>

      {!user ? (
        <div className="panel panel-pad" style={{ marginBottom: 14 }}>
          <EmptyState
            title="Bạn chưa đăng nhập"
            description="Đăng nhập để quản lý hồ sơ cá nhân và đổi mật khẩu."
            action={<Link href="/login" className="button primary-button">Đăng nhập</Link>}
          />
        </div>
      ) : (
        <div className="split-grid-2" style={{ marginBottom: 14 }}>
          <form onSubmit={handleSaveProfile} className="panel panel-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="panel-heading">
              <div>
                <h2><UserIcon size={15} style={{ display: 'inline', marginRight: 6 }} />Thông tin cá nhân</h2>
                <p>Email: {user.email} · Vai trò: {ROLE_LABELS[user.role] || user.role}</p>
              </div>
            </div>
            <div className="form-field">
              <label className="form-label">Họ và tên *</label>
              <input className="form-input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">Số điện thoại</label>
              <input className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">Địa chỉ mặc định</label>
              <textarea className="form-textarea" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div>
              <button type="submit" className="button primary-button" disabled={savingProfile}>
                <Save size={15} /> {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
              </button>
            </div>
          </form>

          <form onSubmit={handleChangePassword} className="panel panel-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="panel-heading">
              <div>
                <h2><KeyRound size={15} style={{ display: 'inline', marginRight: 6 }} />Đổi mật khẩu</h2>
                <p>Mật khẩu mới tối thiểu 6 ký tự để bảo vệ tài khoản của bạn</p>
              </div>
            </div>
            <div className="form-field">
              <label className="form-label">Mật khẩu hiện tại *</label>
              <input type="password" className="form-input" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">Mật khẩu mới *</label>
              <input type="password" minLength={6} className="form-input" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div>
              <button type="submit" className="button primary-button" disabled={savingPass}>
                <KeyRound size={15} /> {savingPass ? 'Đang đổi...' : 'Cập nhật mật khẩu'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
