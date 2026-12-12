'use client'

import React, { useEffect, useState } from 'react'
import type { StorefrontProduct } from '@/lib/catalog-queries'
import { formatUah, getColorHex } from '@/lib/store-config'
import { useStore } from './StoreContext'

export function ProductDetailActions({ product }: { product: StorefrontProduct }) {
  const {
    addToCart,
    wishlist,
    toggleWishlist,
    compareList,
    toggleCompare,
    trackRecentlyViewed,
  } = useStore()
  const options = product.purchaseOptions
  const defaultOption = options.find((option) => option.available) ?? options[0]
  const [selectedKey, setSelectedKey] = useState(defaultOption.variantSku ?? defaultOption.finish)
  const selected = options.find((option) => (option.variantSku ?? option.finish) === selectedKey)
    ?? defaultOption
  const [quantity, setQuantity] = useState(1)

  useEffect(() => {
    trackRecentlyViewed(product.sku)
  }, [product.sku])

  const isWished = wishlist.includes(product.sku)
  const isCompared = compareList.includes(product.sku)

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-3">
        <span className="font-display font-semibold text-3xl text-[#292E2B]">
          {formatUah(selected.price)}
        </span>
        {product.oldPrice && product.oldPrice > product.price && (
          <span className="text-base text-[#737B75] line-through mb-1">
            {formatUah(product.oldPrice)}
          </span>
        )}
      </div>

      {/* Вибір кольору покриття */}
      {options.some((option) => option.finish) && (
      <div>
        <p className="text-xs text-[#737B75] mb-2">
          Колір / Покриття: <strong className="text-[#292E2B]">{selected.finish}</strong>
        </p>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <button
              key={option.variantSku ?? option.finish}
              type="button"
              aria-pressed={selected === option}
              onClick={() => {
                setSelectedKey(option.variantSku ?? option.finish)
                setQuantity(1)
              }}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-[6px] border text-xs font-medium transition-colors ${
                selected === option
                  ? 'border-[#292E2B] bg-[#292E2B] text-white'
                  : 'border-[#ECEBEB] bg-white text-[#292E2B] hover:border-[#7F9083]'
              }`}
            >
              <span
                style={{ backgroundColor: getColorHex(option.finish) }}
                className="w-3.5 h-3.5 rounded-full border border-black/15"
              />
              <span>{option.finish}{option.variantSku && ` · ${option.sku}`}</span>
            </button>
          ))}
        </div>
      </div>

      )}
      {selected.variantSku && (
        <p className="text-sm text-[#737B75]">
          Артикул {selected.sku} · {selected.stock ? `У наявності ${selected.stock} шт.` : 'Немає в наявності'}
        </p>
      )}

      {/* Кількість та Кнопка покупки */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center border border-[#ECEBEB] bg-white rounded-[6px] h-11">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="px-3.5 text-base"
          >
            −
          </button>
          <span className="px-3 text-sm font-semibold">{quantity}</span>
          <button
            type="button"
            disabled={selected.stock !== null && quantity >= selected.stock}
            onClick={() => setQuantity((q) => q + 1)}
            className="px-3.5 text-base"
          >
            +
          </button>
        </div>

        <button
          type="button"
          disabled={!selected.available || (selected.stock !== null && quantity > selected.stock)}
          onClick={() =>
            addToCart(
              {
                sku: product.sku,
                slug: product.slug,
                title: product.title,
                price: selected.price,
                variantSku: selected.variantSku,
                stock: selected.stock,
                imageUrl: product.imageUrl,
                color: selected.finish,
              },
              quantity,
            )
          }
          className="flex-1 min-w-[190px] h-11 px-6 rounded-[6px] bg-[#292E2B] hover:bg-[#1a1e1c] disabled:bg-[#ECEBEB] disabled:text-[#737B75] text-white text-sm font-medium transition-colors"
        >
          {selected.available ? 'Додати у кошик' : 'Немає в наявності'}
        </button>

        <button
          type="button"
          onClick={() => toggleWishlist(product.sku)}
          className={`h-11 px-4 rounded-[6px] border text-xs font-medium transition-colors ${
            isWished
              ? 'border-[#292E2B] bg-[#292E2B] text-white'
              : 'border-[#ECEBEB] bg-white text-[#292E2B]'
          }`}
        >
          {isWished ? '♥ В обраному' : '♡ В обране'}
        </button>

        <button
          type="button"
          onClick={() => toggleCompare(product.sku)}
          className={`h-11 px-4 rounded-[6px] border text-xs font-medium transition-colors ${
            isCompared
              ? 'border-[#7F9083] bg-[#7F9083] text-white'
              : 'border-[#ECEBEB] bg-white text-[#292E2B]'
          }`}
        >
          {isCompared ? '⇄ У порівнянні' : '⇄ Порівняти'}
        </button>
      </div>
    </div>
  )
}
