'use client'

import React, { useState } from 'react'

export const AdminCsvImporter: React.FC = () => {
  const [status, setStatus] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(false)
  const [isError, setIsError] = useState<boolean>(false)

  const [file, setFile] = useState<File | null>(null)

  const handleImport = async () => {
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
        setStatus(data.error || 'Помилка імпорту файлу')
      } else {
        const r = data.report
        setStatus(
          `Товари оновлено! Оброблено: ${r.totalRows} | Додано нових: ${r.created} | Оновлено цін/залишків: ${r.updated} | Знято з наявності: ${r.outOfStockCount}`,
        )
      }
    } catch {
      setIsError(true)
      setStatus('Помилка з’єднання під час імпорту')
    } finally {
      setLoading(false)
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
            Оновлення товарів з Excel
          </strong>
          <span style={{ fontSize: '13px', opacity: 0.8 }}>
            1. <a href="/api/catalog/export">Скачайте поточний прайс</a>. 2. Відредагуйте в Excel.
            3. Оберіть файл і натисніть «Оновити товари». Товари шукаються за артикулом; приймаються
            <code> .xlsx</code> і <code>.csv</code>.
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
          <input
            type="file"
            aria-label="Файл прайсу"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null)
              setStatus('')
            }}
            disabled={loading}
          />
          <button
            type="button"
            onClick={handleImport}
            disabled={loading || !file}
            style={{
              padding: '9px 16px',
              border: 'none',
              borderRadius: '6px',
              background: '#292E2B',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 600,
              cursor: loading ? 'wait' : file ? 'pointer' : 'not-allowed',
              opacity: loading || !file ? 0.55 : 1,
            }}
          >
            {loading ? 'Оновлення бази...' : 'Оновити товари'}
          </button>
        </div>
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
