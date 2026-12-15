'use client'

import React, { useState } from 'react'

export function CopyTextButton({
  value,
  label = 'Копіювати',
  dark = false,
}: {
  value: string
  label?: string
  dark?: boolean
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {}
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`px-3 py-1.5 rounded-[4px] text-xs font-medium shrink-0 transition-colors ${
        dark
          ? 'bg-[#14293D] hover:bg-[#0E1E2E] text-white'
          : 'bg-white border border-[#ECEBEB] hover:border-[#14293D] text-[#14293D]'
      }`}
    >
      {copied ? 'Скопійовано ✓' : label}
    </button>
  )
}
