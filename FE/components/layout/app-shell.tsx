'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Activity,
  ArrowRight,
  Bell,
  Bot,
  Boxes,
  CalendarDays,
  ChevronRight,
  Command,
  Leaf,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Package,
  QrCode,
  Search,
  Settings2,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Sprout,
  Users,
  Warehouse,
  X,
} from 'lucide-react'
import { dashboardApi } from '@/lib/api'
import { getInitials, ROLE_LABELS, SEASON_TYPE_LABELS } from '@/lib/format'
import { useApp } from '@/contexts/app-context'
import type { DashboardOverviewData } from '@/lib/types'
import { ChatbotWidget } from './chatbot-widget'

const SECTION_TITLES: Record<string, string> = {
  dashboard: 'Tổng quan điều hành',
  products: 'Cửa hàng nông sản',
  cart: 'Giỏ hàng & Thanh toán',
  orders: 'Quản lý đơn hàng',
  fields: 'Khu vực canh tác',
  seasons: 'Mùa vụ & Cây trồng',
  inventory: 'Vật tư & Kho',
  harvests: 'Lô thu hoạch',
  trace: 'Truy xuất nguồn gốc',
  recommendations: 'Gợi ý sản phẩm thông minh',
  advisor: 'Tư vấn canh tác & Dự báo kho',
  customers: 'Quản lý tài khoản & Phân quyền',
  contact: 'Liên hệ & Bản đồ nông trại',
  settings: 'Hồ sơ & Cài đặt',
}

interface NavItem {
  label: string
  href: string
  icon: typeof Activity
  badge?: string | number
}

interface NavGroup {
  title: string
  items: NavItem[]
}

export function AppShell({
  section,
  children,
}: {
  section: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isStaff, isAdmin, cart, activeSeason, logout } = useApp()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [globalSearch, setGlobalSearch] = useState('')
  const [notifOpen, setNotifOpen] = useState(false)
  const [staffOverview, setStaffOverview] = useState<DashboardOverviewData | null>(null)

  useEffect(() => {
    if (!isStaff) {
      setStaffOverview(null)
      return
    }
    dashboardApi
      .overview()
      .then((res) => setStaffOverview(res.data))
      .catch(() => {})
  }, [isStaff, pathname])

  const cartQty = cart?.summary?.total_quantity || 0
  const alertCount = staffOverview?.system_status?.active_alerts_count || 0

  const navGroups: NavGroup[] = []

  if (isStaff) {
    navGroups.push({
      title: 'TỔNG QUAN QUẢN TRỊ',
      items: [{ label: 'Bảng điều khiển', href: '/dashboard', icon: Activity }],
    })
    navGroups.push({
      title: 'QUẢN LÝ NÔNG TRẠI',
      items: [
        { label: 'Khu vực canh tác', href: '/fields', icon: Sprout },
        { label: 'Mùa vụ & cây trồng', href: '/seasons', icon: CalendarDays },
        {
          label: 'Vật tư & kho',
          href: '/inventory',
          icon: Warehouse,
          badge: staffOverview?.products_and_inventory?.low_stock_supplies || undefined,
        },
        {
          label: 'Lô thu hoạch',
          href: '/harvests',
          icon: Boxes,
          badge: staffOverview?.products_and_inventory?.expiring_batches_next_5_days || undefined,
        },
        { label: 'Truy xuất nguồn gốc', href: '/trace', icon: QrCode },
      ],
    })
    navGroups.push({
      title: 'CỬA HÀNG & ĐƠN HÀNG',
      items: [
        {
          label: 'Cửa hàng nông sản',
          href: '/products',
          icon: ShoppingBag,
          badge: staffOverview?.products_and_inventory?.active_products || undefined,
        },
        { label: 'Giỏ hàng', href: '/cart', icon: ShoppingCart, badge: cartQty || undefined },
        {
          label: 'Đơn hàng',
          href: '/orders',
          icon: Package,
          badge: staffOverview?.orders_and_sales?.by_status?.pending || undefined,
        },
        ...(isAdmin ? [{ label: 'Tài khoản & Phân quyền', href: '/customers', icon: Users }] : []),
      ],
    })
    navGroups.push({
      title: 'HỆ THỐNG THÔNG MINH',
      items: [
        { label: 'Tư vấn canh tác', href: '/advisor', icon: Bot },
        { label: 'Liên hệ & Bản đồ', href: '/contact', icon: MapPin },
      ],
    })
  } else {
    navGroups.push({
      title: 'CỬA HÀNG NÔNG SẢN',
      items: [
        { label: 'Cửa hàng nông sản', href: '/products', icon: ShoppingBag },
        { label: 'Gợi ý cho bạn', href: '/recommendations', icon: Sparkles },
        { label: 'Giỏ hàng của tôi', href: '/cart', icon: ShoppingCart, badge: cartQty || undefined },
        { label: 'Đơn hàng của tôi', href: '/orders', icon: Package },
        { label: 'Truy xuất lô thu hoạch', href: '/trace', icon: QrCode },
        { label: 'Liên hệ & Bản đồ', href: '/contact', icon: MapPin },
      ],
    })
  }

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (globalSearch.trim()) {
      router.push(`/products?search=${encodeURIComponent(globalSearch.trim())}`)
    }
  }

  const renderSidebarContent = (onNavigate?: () => void) => (
    <aside className="sidebar-inner">
      <Link href={isStaff ? '/dashboard' : '/products'} className="brand" onClick={onNavigate}>
        <img src="/logo.jpg" alt="Dat Farm" className="brand-logo-img" />
        <span className="brand-name">
          Dat<span> Farm</span>
        </span>
      </Link>

      <nav className="side-nav" aria-label="Điều hướng chính">
        {navGroups.map((group) => (
          <section className="nav-group" key={group.title}>
            <p className="nav-heading">{group.title}</p>
            {group.items.map(({ label, href, icon: Icon, badge }) => {
              const active =
                pathname === href || (href !== '/dashboard' && pathname.startsWith(`${href}/`))
              return (
                <Link
                  className={`nav-link ${active ? 'active' : ''}`}
                  key={href}
                  href={href}
                  onClick={onNavigate}
                >
                  <Icon size={16} strokeWidth={1.8} />
                  <span>{label}</span>
                  {badge !== undefined && badge !== 0 && <small>{badge}</small>}
                </Link>
              )
            })}
          </section>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <Link
          className={`nav-link ${pathname === '/settings' ? 'active' : ''}`}
          href="/settings"
          onClick={onNavigate}
        >
          <Settings2 size={16} />
          <span>Hồ sơ & Cài đặt</span>
        </Link>

        {user ? (
          <div className="profile-row">
            <span className="profile-avatar">{getInitials(user.full_name)}</span>
            <span className="profile-copy">
              <strong>{user.full_name}</strong>
              <small>{ROLE_LABELS[user.role] || user.role}</small>
            </span>
            <button
              type="button"
              className="icon-quiet"
              onClick={() => {
                logout()
                router.push('/login')
              }}
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <div className="profile-row">
            <Link href="/login" className="button primary-button" style={{ width: '100%' }} onClick={onNavigate}>
              <LogIn size={15} /> Đăng nhập
            </Link>
          </div>
        )}
      </div>
    </aside>
  )

  return (
    <div className="app-shell">
      <div className="sidebar">{renderSidebarContent()}</div>

      {mobileOpen && (
        <div className="mobile-overlay" onClick={() => setMobileOpen(false)}>
          <div className="mobile-sidebar" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="mobile-close"
              onClick={() => setMobileOpen(false)}
              aria-label="Đóng menu"
            >
              <X size={18} />
            </button>
            {renderSidebarContent(() => setMobileOpen(false))}
          </div>
        </div>
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumb">
              <Link href="/" style={{ fontWeight: 600 }}>Dat Farm</Link>
              <ChevronRight size={14} />
              <strong>{SECTION_TITLES[section] || 'Hệ thống quản lý'}</strong>
              {activeSeason && (
                <span className="top-season-pill">
                  <CalendarDays size={12} /> {activeSeason.name}
                </span>
              )}
            </div>
          </div>

          <div className="topbar-right">
            <form className="global-search" onSubmit={handleGlobalSearch}>
              <Search size={15} />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Tìm nông sản..."
                aria-label="Tìm nông sản"
              />
              <kbd>
                <Command size={10} /> K
              </kbd>
            </form>

            <Link href="/cart" className="top-icon" aria-label="Giỏ hàng" title="Giỏ hàng">
              <ShoppingCart size={18} />
              {cartQty > 0 && <span className="top-badge">{cartQty}</span>}
            </Link>

            {isStaff && (
              <button
                type="button"
                className="top-icon"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Cảnh báo hệ thống"
                title="Cảnh báo tồn kho & lô thu hoạch"
              >
                <Bell size={18} />
                {alertCount > 0 && <span className="top-badge">{alertCount}</span>}
              </button>
            )}

            <span className="top-divider" />

            {user ? (
              <Link href="/settings" className="header-profile">
                <span className="profile-avatar small">{getInitials(user.full_name)}</span>
                <span>{user.full_name}</span>
              </Link>
            ) : (
              <Link href="/login" className="button sm primary-button">
                <LogIn size={14} /> Đăng nhập
              </Link>
            )}
          </div>
        </header>

        {notifOpen && isStaff && (
          <div className="notification-popover">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>Cảnh báo vận hành ({alertCount})</strong>
              <button type="button" className="icon-quiet" onClick={() => setNotifOpen(false)}>
                <X size={15} />
              </button>
            </div>
            {staffOverview ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12, color: '#536155' }}>
                <div>
                  • Sản phẩm hết hàng: <b>{staffOverview.products_and_inventory.out_of_stock_products}</b> · Sắp hết:{' '}
                  <b>{staffOverview.products_and_inventory.low_stock_products}</b>
                </div>
                <div>
                  • Vật tư dưới ngưỡng cảnh báo: <b>{staffOverview.products_and_inventory.low_stock_supplies}</b>
                </div>
                <div>
                  • Lô thu hoạch sắp hết hạn (5 ngày):{' '}
                  <b>{staffOverview.products_and_inventory.expiring_batches_next_5_days}</b>
                </div>
                <Link
                  href="/advisor"
                  className="text-link"
                  style={{ marginTop: 4 }}
                  onClick={() => setNotifOpen(false)}
                >
                  Mở dự báo bổ sung kho <ArrowRight size={13} />
                </Link>
              </div>
            ) : (
              <p style={{ fontSize: 12, color: '#7b877c' }}>Không có cảnh báo mới.</p>
            )}
          </div>
        )}

        <div className="content-area">{children}</div>

        <footer className="app-footer">
          <span>
            © 2026 Dat Farm ·{' '}
            <Link href="/contact" className="text-link" style={{ fontSize: 11 }}>
              Liên hệ & Bản đồ
            </Link>
          </span>
          <span>
            <i className="live-dot" />
            {isStaff
              ? staffOverview?.system_status?.database?.connected
                ? `Hệ thống vận hành ổn định (${staffOverview.system_status.database.latency_ms}ms)`
                : 'Kết nối dữ liệu trực tiếp'
              : 'Dat Farm · Nông sản sạch từ vườn đến bàn ăn'}
          </span>
        </footer>
      </main>

      <ChatbotWidget />
    </div>
  )
}
