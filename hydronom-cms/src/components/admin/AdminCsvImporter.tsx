'use client'

import React, { useState } from 'react'

export const AdminCsvImporter: React.FC = () => {
  const [status, setStatus] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(false)
  const [isError, setIsError] = useState<boolean>(false)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setLoading(true)
    setIsError(false)
    setStatus('Імпортуємо товари в базу даних...')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const res = await fetch('/api/catalog/import', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      })

      const data = await res.json()
      if (!res.ok || !data.ok) {
        setIsError(true)
        setStatus(data.error || 'Помилка імпорту CSV-файлу')
      } else {
        const r = data.report
        setStatus(
          `Імпорт успішний! Оброблено: ${r.totalRows} | Додано нових: ${r.created} | Оновлено цін/залишків: ${r.updated} | Знято з наявності: ${r.outOfStockCount}`,
        )
      }
    } catch {
      setIsError(true)
      setStatus('Помилка з’єднання під час імпорту')
    } finally {
      setLoading(false)
      e.target.value = ''
    }
  }

  return (
    <div
      style={{
        marginBottom: '24px',
        padding: '18px 22px',
        borderRadius: '8px',
        border: '1px solid var(--theme-elevation-150)',
        background: 'var(--theme-elevation-50)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div>
          <strong style={{ fontSize: '15px', display: 'block', marginBottom: '4px' }}>
            Масове оновлення прайсу з CSV (Hydronom Catalog Importer)
          </strong>
          <span style={{ fontSize: '13px', opacity: 0.8 }}>
            Завантажте оновлений файл <code>.csv</code> з Excel (підтримуються UTF-8 та Windows-1251,
            роздільники <code>,</code> і <code>;</code>). Ціни й наявність оновляться за артикулом.
          </span>
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '9px 16px',
            borderRadius: '6px',
            background: '#292E2B',
            color: '#FFFFFF',
            fontSize: '13px',
            fontWeight: 600,
            cursor: loading ? 'wait' : 'pointer',
            opacity: loading ? 0.65 : 1,
          }}
        >
          {loading ? 'Оновлення бази...' : 'Завантажити прайс (.csv)'}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            disabled={loading}
            style={{ display: 'none' }}
          />
        </label>
      </div>

      {status ? (
        <div
          style={{
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: '6px',
            fontSize: '13px',
            background: isError ? 'rgba(220, 38, 38, 0.12)' : 'rgba(127, 144, 131, 0.18)',
            color: isError ? '#b91c1c' : 'inherit',
          }}
        >
          {status}
        </div>
      ) : null}
    </div>
  )
}
