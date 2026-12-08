'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Eye,
  EyeOff,
  Home,
  Leaf,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Sprout,
  User as UserIcon,
  UserPlus,
} from 'lucide-react'
import { authApi } from '@/lib/api'
import { useApp } from '@/contexts/app-context'
import { ErrorBanner } from '@/components/ui/feedback'

export function AuthView({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter()
  const { loginWithTokens, notify } = useApp()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back()
    } else {
      router.push('/')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res =
        mode === 'login'
          ? await authApi.login({ email, password })
          : await authApi.register({
              full_name: fullName,
              email,
              password,
              phone: phone || undefined,
              address: address || undefined,
            })

      await loginWithTokens(res.data.user, res.data.accessToken, res.data.refreshToken)
      notify(mode === 'login' ? 'Đăng nhập thành công!' : 'Đăng ký tài khoản thành công!', 'success')

      const target =
        res.data.user.role === 'admin' || res.data.user.role === 'manager'
          ? '/dashboard'
          : '/products'
      router.push(target)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xác thực thất bại')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-split-card">
        {/* Left Botanical Brand Showcase */}
        <aside className="auth-hero-panel">
          <div>
            <Link href="/" className="auth-brand-light">
              <img src="/logo.jpg" alt="Dat Farm" className="brand-logo-img lg" />
              <div>
                <strong>Dat Farm</strong>
                <small>NÔNG SẢN SẠCH · TƯƠI MỖI NGÀY</small>
              </div>
            </Link>

            <h2 className="auth-hero-title">
              Nông sản tươi sạch từ vườn Dat Farm đến bàn ăn gia đình
            </h2>
            <p className="auth-hero-copy">
              Rau củ và trái cây được thu hoạch mới mỗi sáng sớm tại nông trại, kiểm soát chất lượng kỹ lưỡng và giao tươi nhanh chóng trong ngày.
            </p>

            <div className="auth-feature-list">
              <div className="auth-feature-item">
                <span><Sprout size={16} /></span>
                <div>
                  <strong>Tươi sạch đạt chuẩn tại vườn</strong>
                  <small>Canh tác theo quy trình VietGAP và hữu cơ, không dư lượng hóa chất</small>
                </div>
              </div>
              <div className="auth-feature-item">
                <span><Sparkles size={16} /></span>
                <div>
                  <strong>Gợi ý nông sản đúng mùa</strong>
                  <small>Tự động giới thiệu những món tươi ngon, đúng vụ và hợp gu gia đình bạn</small>
                </div>
              </div>
              <div className="auth-feature-item">
                <span><Bot size={16} /></span>
                <div>
                  <strong>Trợ lý mua sắm thân thiện 24/7</strong>
                  <small>Tư vấn chọn hàng, kiểm tra đơn và hỗ trợ đặt mua nhanh chóng, an toàn</small>
                </div>
              </div>
            </div>
          </div>

          <div className="auth-hero-foot">
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12 }}>
              <MapPin size={14} />
              <span>Dat Farm — Đường ĐH.17, Thôn Thuận An, Xã An Lương, Tỉnh Gia Lai</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11.5, opacity: 0.85, marginTop: 6 }}>
              <ShieldCheck size={14} />
              <span>Miễn phí giao hàng cho đơn từ 300.000₫ · Minh bạch nguồn gốc từng lô</span>
            </div>
          </div>
        </aside>

        {/* Right Form Panel */}
        <section className="auth-form-panel">
          <div className="auth-top-nav">
            <button type="button" className="button sm secondary-button" onClick={handleBack}>
              <ArrowLeft size={14} /> Quay lại
            </button>
            <Link href="/" className="button sm secondary-button">
              <Home size={14} /> Trang chủ
            </Link>
          </div>

          <div className="auth-mode-tabs">
            <Link href="/login" className={`auth-mode-tab ${mode === 'login' ? 'active' : ''}`}>
              <LogIn size={14} /> Đăng nhập
            </Link>
            <Link href="/register" className={`auth-mode-tab ${mode === 'register' ? 'active' : ''}`}>
              <UserPlus size={14} /> Đăng ký
            </Link>
          </div>

          <div style={{ marginBottom: 18 }}>
            <h1 className="auth-form-title">
              {mode === 'login' ? 'Chào mừng trở lại!' : 'Tạo tài khoản mới'}
            </h1>
            <p className="auth-form-sub">
              {mode === 'login'
                ? 'Đăng nhập để tiếp tục mua sắm nông sản tươi sạch và theo dõi đơn hàng của bạn.'
                : 'Đăng ký nhanh tài khoản để đặt mua nông sản sạch và theo dõi đơn hàng dễ dàng.'}
            </p>
          </div>

          <ErrorBanner message={error} />

          <form onSubmit={handleSubmit} className="auth-form">
            {mode === 'register' && (
              <div className="form-field">
                <label className="form-label">Họ và tên *</label>
                <div className="input-with-icon">
                  <UserIcon size={15} />
                  <input
                    className="form-input"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                  />
                </div>
              </div>
            )}

            <div className="form-field">
              <label className="form-label">Email *</label>
              <div className="input-with-icon">
                <Mail size={15} />
                <input
                  type="email"
                  className="form-input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">Mật khẩu *</label>
              <div className="input-with-icon">
                <Lock size={15} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)"
                />
                <button
                  type="button"
                  className="input-eye-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label">Số điện thoại</label>
                  <div className="input-with-icon">
                    <Phone size={15} />
                    <input
                      className="form-input"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0901234567"
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label className="form-label">Địa chỉ giao hàng</label>
                  <div className="input-with-icon">
                    <MapPin size={15} />
                    <input
                      className="form-input"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Quận/Huyện, Tỉnh/Thành"
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="button primary-button auth-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <Loader2 size={17} className="animate-spin" />
              ) : mode === 'login' ? (
                <LogIn size={17} />
              ) : (
                <UserPlus size={17} />
              )}
              {mode === 'login' ? 'Đăng nhập ngay' : 'Hoàn tất đăng ký'}
            </button>
          </form>

          <div className="auth-bottom-link">
            <span>{mode === 'login' ? 'Chưa có tài khoản khách hàng?' : 'Đã có tài khoản?'}</span>
            <Link href={mode === 'login' ? '/register' : '/login'} className="text-link">
              {mode === 'login' ? 'Đăng ký miễn phí' : 'Đăng nhập tại đây'} <ArrowRight size={13} />
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
