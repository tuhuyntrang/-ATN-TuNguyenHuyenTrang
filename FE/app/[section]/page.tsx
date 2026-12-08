import { notFound } from 'next/navigation'
import FarmDashboard from '@/components/layout/farm-dashboard'

const sections = [
  'products',
  'cart',
  'orders',
  'fields',
  'seasons',
  'inventory',
  'harvests',
  'trace',
  'recommendations',
  'advisor',
  'customers',
  'contact',
  'settings',
]

export function generateStaticParams() {
  return sections.map((section) => ({ section }))
}

export default async function SectionRoute({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!sections.includes(section)) notFound()
  return <FarmDashboard section={section} />
}
