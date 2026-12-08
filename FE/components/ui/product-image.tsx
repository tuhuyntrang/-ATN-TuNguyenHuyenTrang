'use client'

import React, { useEffect, useState } from 'react'
import { ShoppingBag } from 'lucide-react'
import { API_BASE_URL } from '@/lib/api'

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url || !url.trim()) return null
  const trimmed = url.trim()
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed
  }
  if (trimmed.startsWith('/uploads/')) {
    const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, '')
    return `${origin}${trimmed}`
  }
  return trimmed
}

export function getAllProductImages(imageUrl?: string | null, galleryUrls?: string[] | null): string[] {
  const raw = [imageUrl, ...(Array.isArray(galleryUrls) ? galleryUrls : [])]
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of raw) {
    const resolved = resolveMediaUrl(item)
    if (resolved && !seen.has(resolved)) {
      seen.add(resolved)
      result.push(resolved)
    }
  }
  return result
}

export function ProductImage({
  src,
  alt,
  className = 'product-media-img',
  iconSize = 42,
}: {
  src?: string | null
  alt: string
  className?: string
  iconSize?: number
}) {
  const resolved = resolveMediaUrl(src)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [resolved])

  if (!resolved || failed) {
    return <ShoppingBag size={iconSize} strokeWidth={1.4} opacity={0.75} />
  }

  return (
    <img
      src={resolved}
      alt={alt}
      className={className}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  )
}
