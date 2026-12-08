export function formatVnd(amount: number | string | null | undefined): string {
  const num = Number(amount || 0)
  return `${Math.round(num).toLocaleString('vi-VN')} ₫`
}

export function formatShortVnd(amount: number | string | null | undefined): string {
  const num = Number(amount || 0)
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)} tỷ`
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)} tr`
  if (num >= 1_000) return `${Math.round(num / 1_000)}k`
  return `${Math.round(num)} ₫`
}

export function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('vi-VN')
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function getInitials(name?: string | null): string {
  if (!name) return 'MX'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Quản trị viên',
  manager: 'Quản lý nông trại',
  customer: 'Khách hàng',
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  packing: 'Đang đóng gói',
  shipping: 'Đang giao hàng',
  delivered: 'Hoàn tất',
  cancelled: 'Đã hủy',
}

export const ORDER_STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['packing', 'cancelled'],
  packing: ['shipping', 'cancelled'],
  shipping: ['delivered'],
  delivered: [],
  cancelled: [],
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: 'Thanh toán khi nhận hàng (COD)',
  bank_transfer: 'Chuyển khoản ngân hàng',
  momo: 'Ví MoMo',
  vnpay: 'VNPay QR',
}

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  unpaid: 'Chưa thanh toán',
  paid: 'Đã thanh toán',
  refunded: 'Đã hoàn tiền',
}

export const SOIL_TYPE_LABELS: Record<string, string> = {
  nha_mang_gia_the: 'Nhà màng giá thể',
  dat_do_bazan: 'Đất đỏ bazan',
  dat_phu_sa: 'Đất phù sa',
  dat_thit: 'Đất thịt',
  dat_cat_pha: 'Đất cát pha',
}

export const IRRIGATION_TYPE_LABELS: Record<string, string> = {
  nho_giot: 'Tưới nhỏ giọt',
  phun_suong: 'Tưới phun sương',
  phun_mua: 'Tưới phun mưa',
  tuoi_ranh: 'Tưới rãnh / tự chảy',
  thuy_canh: 'Tuần hoàn thủy canh',
  thu_cong: 'Tưới thủ công',
}

export const SEASON_TYPE_LABELS: Record<string, string> = {
  xuan: 'Vụ Xuân',
  ha: 'Vụ Hạ',
  thu: 'Vụ Thu',
  dong: 'Vụ Đông',
  dong_xuan: 'Đông Xuân',
  he_thu: 'Hè Thu',
  quanh_nam: 'Quanh năm',
}

export const ZONE_STATUS_LABELS: Record<string, string> = {
  active: 'Đang canh tác',
  fallow: 'Nghỉ đất / Luân canh',
  maintenance: 'Đang cải tạo',
}

export const SEASON_STATUS_LABELS: Record<string, string> = {
  planned: 'Kế hoạch',
  active: 'Đang triển khai',
  completed: 'Đã kết thúc',
}

export const SUPPLY_TYPE_LABELS: Record<string, string> = {
  seed: 'Hạt giống',
  fertilizer: 'Phân bón',
  pesticide: 'Bảo vệ thực vật sinh học',
  substrate: 'Giá thể',
  tool: 'Dụng cụ',
}

export const BATCH_STATUS_LABELS: Record<string, string> = {
  harvesting: 'Đang thu hoạch',
  available: 'Đang bán',
  depleted: 'Đã xuất hết',
  expired: 'Hết hạn',
  recalled: 'Thu hồi',
}

export const URGENCY_LABELS: Record<string, string> = {
  critical: 'Khẩn cấp',
  warning: 'Cảnh báo',
  healthy: 'Ổn định',
}

export const WATER_NEED_LABELS: Record<string, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
}

export const UNIT_LABELS: Record<string, string> = {
  kg: 'kg',
  hop: 'hộp',
  bo: 'bó',
  goi: 'gói',
  trai: 'trái',
  hu: 'hũ',
  lit: 'lít',
  bao: 'bao',
  cai: 'cái',
}

export function formatUnit(unit?: string | null): string {
  if (!unit) return 'đơn vị'
  return UNIT_LABELS[unit.toLowerCase()] || unit
}

export function statusTone(status: string): 'complete' | 'confirmed' | 'shipping' | 'pending' | 'danger' {
  if (['delivered', 'active', 'available', 'healthy', 'sufficient', 'paid', 'confirmed_action'].includes(status)) {
    return 'complete'
  }
  if (['confirmed', 'packing', 'planned', 'harvesting', 'warning', 'fallow'].includes(status)) {
    return 'confirmed'
  }
  if (['shipping', 'completed', 'depleted'].includes(status)) {
    return 'shipping'
  }
  if (['cancelled', 'expired', 'recalled', 'critical', 'need_restock', 'refunded'].includes(status)) {
    return 'danger'
  }
  return 'pending'
}
