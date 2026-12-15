'use client'

import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback, useEffect, useState } from 'react'

export interface HeroSlide {
  title: string
  text: string
  href: string
  cta: string
  /** Фонове фото на всю ширину слайдера. */
  image: string
}

/** Слайдер на головній: фото на всю ширину, темний градієнт ліворуч, білий текст і кнопка. */
export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = slides.length

  const go = useCallback((next: number) => setIndex((next + count) % count), [count])

  useEffect(() => {
    if (paused || count < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), 7000)
    return () => clearInterval(timer)
  }, [paused, count])

  if (count === 0) return null
  const slide = slides[index]

  return (
    <section
      aria-roledescription="карусель"
      aria-label="Головні пропозиції"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative overflow-hidden bg-[#1B2B3A] text-white"
    >
      <div className="relative h-[360px] sm:h-[340px] lg:h-[clamp(300px,22.5vw,420px)]">
        {slides.map((item, position) => (
          <img
            key={item.image}
            src={item.image}
            alt=""
            aria-hidden="true"
            loading={position === 0 ? 'eager' : 'lazy'}
            className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${position === index ? 'opacity-100' : 'opacity-0'}`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1E2E]/90 via-[#0E1E2E]/55 to-[#0E1E2E]/5 sm:via-[#0E1E2E]/40" />

        <div className="relative max-w-[1440px] mx-auto h-full px-4 sm:px-6 lg:px-10 flex items-center">
          <div aria-live="polite" className="max-w-xl sm:max-w-[48%] lg:max-w-[27rem] lg:pl-14 space-y-4 box-content">
            <h1 className="font-display font-bold text-[30px] sm:text-4xl lg:text-[clamp(32px,3vw,46px)] leading-[1.14] tracking-[-0.015em]">
              {slide.title}
            </h1>
            <p className="text-[15px] sm:text-base text-white/90 leading-relaxed">{slide.text}</p>
            <Link
              href={slide.href}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] border border-white/85 hover:bg-white hover:text-[#14293D] text-sm font-medium transition-colors"
            >
              {slide.cta}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Попередній слайд"
              onClick={() => go(index - 1)}
              className="absolute left-4 top-1/2 -translate-y-1/2 size-9 rounded-full bg-black/40 hover:bg-black/60 hidden sm:flex items-center justify-center"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Наступний слайд"
              onClick={() => go(index + 1)}
              className="absolute right-4 top-1/2 -translate-y-1/2 size-9 rounded-full bg-black/40 hover:bg-black/60 hidden sm:flex items-center justify-center"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <div className="absolute bottom-4 left-0 right-0">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
                <div className="flex gap-2 lg:pl-14">
                  {slides.map((item, dot) => (
                    <button
                      key={item.title}
                      type="button"
                      aria-label={`Слайд ${dot + 1}`}
                      aria-current={dot === index ? 'true' : undefined}
                      onClick={() => go(dot)}
                      className={`h-2.5 rounded-full transition-all ${dot === index ? 'w-6 bg-white' : 'w-2.5 bg-white/55 hover:bg-white/80'}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
