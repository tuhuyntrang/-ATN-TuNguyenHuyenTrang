'use client'

import React, { Suspense } from 'react'
import { AppShell } from './app-shell'
import { LoadingState } from '@/components/ui/feedback'
import { DashboardView } from '@/components/sections/dashboard-view'
import { ProductsView } from '@/components/sections/products-view'
import { ProductDetailView } from '@/components/sections/product-detail-view'
import { CartView } from '@/components/sections/cart-view'
import { OrdersView } from '@/components/sections/orders-view'
import { RecommendationsView } from '@/components/sections/recommendations-view'
import { FieldsView } from '@/components/sections/fields-view'
import { SeasonsCropsView } from '@/components/sections/seasons-crops-view'
import { InventoryView } from '@/components/sections/inventory-view'
import { HarvestsView } from '@/components/sections/harvests-view'
import { TraceView } from '@/components/sections/trace-view'
import { AdvisorView } from '@/components/sections/advisor-view'
import { CustomersView } from '@/components/sections/customers-view'
import { ContactView } from '@/components/sections/contact-view'
import { SettingsView } from '@/components/sections/settings-view'

export default function FarmDashboard({
  section = 'dashboard',
  productId,
}: {
  section?: string
  productId?: string
}) {
  const renderSection = () => {
    if (productId) return <ProductDetailView productId={productId} />

    switch (section) {
      case 'dashboard':
        return <DashboardView />
      case 'products':
        return <ProductsView />
      case 'cart':
        return <CartView />
      case 'orders':
        return <OrdersView />
      case 'recommendations':
        return <RecommendationsView />
      case 'fields':
        return <FieldsView />
      case 'seasons':
        return <SeasonsCropsView />
      case 'inventory':
        return <InventoryView />
      case 'harvests':
        return <HarvestsView />
      case 'trace':
        return <TraceView />
      case 'advisor':
        return <AdvisorView />
      case 'customers':
        return <CustomersView />
      case 'contact':
        return <ContactView />
      case 'settings':
        return <SettingsView />
      default:
        return <ProductsView />
    }
  }

  return (
    <AppShell section={section}>
      <Suspense fallback={<LoadingState />}>{renderSection()}</Suspense>
    </AppShell>
  )
}
