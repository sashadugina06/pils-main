import { useEffect } from 'react'

export interface SeoProps {
  title: string
  description: string
  canonicalUrl: string
  ogType?: string
  /** Закрыть от индексации (личные / служебные страницы) */
  noindex?: boolean
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  const sel = `meta[${attr}="${key}"]`
  let el = document.querySelector(sel)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/**
 * Динамические meta для SPA: title, description, canonical, Open Graph, robots.
 */
export function Seo({
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  noindex = false,
}: SeoProps) {
  useEffect(() => {
    document.title = title

    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }
    link.href = canonicalUrl

    setMeta('name', 'description', description)
    if (noindex) {
      setMeta('name', 'robots', 'noindex, nofollow')
    } else {
      setMeta('name', 'robots', 'index, follow')
    }

    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:type', ogType)
    setMeta('property', 'og:url', canonicalUrl)
  }, [title, description, canonicalUrl, ogType, noindex])

  return null
}
