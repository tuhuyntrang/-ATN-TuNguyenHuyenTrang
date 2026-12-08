import FarmDashboard from '@/components/layout/farm-dashboard'

export default async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <FarmDashboard section="products" productId={id} />
}
