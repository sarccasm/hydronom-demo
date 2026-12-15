'use client'

import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback, useEffect, useState } from 'react'

export interface HeroSlide {
  title: string
  text: string
  href: string
  cta: string
  image: string
}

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
      <div className="relative min-h-[340px] sm:min-h-[400px] lg:min-h-[460px]">
        <div className="absolute inset-0 bg-gradient-to-br from-[#1B3A52] to-[#0E1E2E]" />
        <div className="absolute right-[5%] top-1/2 -translate-y-1/2 hidden sm:flex w-[34%] max-w-[400px] aspect-square rounded-2xl bg-white/95 p-6 items-center justify-center shadow-xl">
          <img src={slide.image} alt="" className="max-w-full max-h-full object-contain" />
        </div>

        <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 sm:py-16 flex items-center min-h-[340px] sm:min-h-[400px] lg:min-h-[460px]">
          <div aria-live="polite" className="max-w-xl sm:max-w-[52%] space-y-5">
            <h1 className="font-display font-semibold text-3xl sm:text-4xl lg:text-5xl leading-[1.12] tracking-[-0.02em]">
              {slide.title}
            </h1>
            <p className="text-base sm:text-lg text-white/85 leading-relaxed">{slide.text}</p>
            <Link
              href={slide.href}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-[6px] border border-white/80 hover:bg-white hover:text-[#14293D] text-sm font-medium transition-colors"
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
              className="absolute left-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-black/35 hover:bg-black/55 hidden sm:flex items-center justify-center"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Наступний слайд"
              onClick={() => go(index + 1)}
              className="absolute right-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-black/35 hover:bg-black/55 hidden sm:flex items-center justify-center"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2">
              {slides.map((item, dot) => (
                <button
                  key={item.title}
                  type="button"
                  aria-label={`Слайд ${dot + 1}`}
                  aria-current={dot === index ? 'true' : undefined}
                  onClick={() => go(dot)}
                  className={`h-2 rounded-full transition-all ${dot === index ? 'w-7 bg-white' : 'w-2 bg-white/55 hover:bg-white/80'}`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
