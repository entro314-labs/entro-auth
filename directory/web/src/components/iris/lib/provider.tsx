'use client'

/**
 * Lets an app swap the link and image elements Iris UI components render.
 *
 * Without a provider, Iris UI renders a plain `<a>` and `<img>`, so components work in any React
 * app (Vite, Remix, Astro, plain React). Wrap the app once to use your framework's or your own
 * components instead:
 *
 * Import Link from "next/link"; import Image from "next/image"; import { IrisProvider } from
 * "@/components/iris/lib/provider";
 *
 * <IrisProvider link={Link} image={Image}>{children}</IrisProvider>
 *
 * Any component that accepts these props works, such as a locale-aware Link from next-intl or a
 * React Router Link wrapped to map `href` to `to`.
 */
import { createContext, createElement, useContext, useMemo } from 'react'
import type { AnchorHTMLAttributes, ComponentType, ImgHTMLAttributes, ReactNode, Ref } from 'react'

/** The props Iris UI passes to a link: an href plus ordinary anchor attributes. */
export interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string
  ref?: Ref<HTMLAnchorElement>
}

/**
 * The props Iris UI passes to an image. A subset of next/image's props, so next/image can be passed
 * as is: either `fill` (cover the positioned parent) or `width` and `height`, plus `sizes` and
 * `priority` as hints.
 */
export interface ImageProps extends Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | 'alt' | 'width' | 'height' | 'loading' | 'srcSet'
> {
  src: string
  alt: string
  width?: number
  height?: number
  /** Fills the nearest positioned parent, like next/image's `fill`. */
  fill?: boolean
  /** Loads the image eagerly with high priority, like next/image's `priority`. */
  priority?: boolean
  loading?: 'eager' | 'lazy'
  ref?: Ref<HTMLImageElement>
}

export type LinkComponent = ComponentType<LinkProps>
export type ImageComponent = ComponentType<ImageProps>

/** The default link: a plain anchor. */
export function DefaultLink({ children, ...props }: LinkProps) {
  return <a {...props}>{children}</a>
}

const fillStyle = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const

/** The default image: a plain, lazily decoded `<img>` that understands `fill` and `priority`. */
export function DefaultImage({ alt, fill, priority, loading, style, ...props }: ImageProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the framework-free default; pass next/image through IrisProvider instead.
    <img
      alt={alt}
      decoding="async"
      {...props}
      loading={loading ?? (priority ? 'eager' : 'lazy')}
      fetchPriority={priority ? 'high' : props.fetchPriority}
      style={fill ? { ...fillStyle, ...style } : style}
    />
  )
}

interface ProviderComponents {
  link: LinkComponent
  image: ImageComponent
}

const ProviderContext = createContext<ProviderComponents>({
  link: DefaultLink,
  image: DefaultImage,
})

export interface IrisProviderProps {
  /**
   * The link component Iris UI renders for navigation, such as next/link or your own wrapped Link.
   * Defaults to `<a>`.
   */
  link?: LinkComponent
  /** The image component Iris UI renders for photos, such as next/image. Defaults to `<img>`. */
  image?: ImageComponent
  children: ReactNode
}

/**
 * Sets the link and image components for every Iris UI component inside it. Nested providers
 * inherit what they do not set.
 */
export function IrisProvider({ link, image, children }: IrisProviderProps) {
  const parent = useContext(ProviderContext)
  const value = useMemo(
    () => ({ link: link ?? parent.link, image: image ?? parent.image }),
    [link, image, parent],
  )
  return <ProviderContext.Provider value={value}>{children}</ProviderContext.Provider>
}

/** The link component from the nearest IrisProvider, or a plain anchor. */
export const useLinkComponent = () => useContext(ProviderContext).link
/** The image component from the nearest IrisProvider, or a plain img. */
export const useImageComponent = () => useContext(ProviderContext).image

/** What Iris UI components render for a link: the provider's link component, or a plain anchor. */
export function ProvidedLink(props: LinkProps) {
  return createElement(useLinkComponent(), props)
}

/** What Iris UI components render for an image: the provider's image component, or a plain img. */
export function ProvidedImage(props: ImageProps) {
  return createElement(useImageComponent(), props)
}
