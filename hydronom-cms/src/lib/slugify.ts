const UA_TRANSLIT_MAP: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ye',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'yi',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ь: '',
  ю: 'yu',
  я: 'ya',
  ё: 'yo',
  э: 'e',
  ы: 'y',
  ъ: '',
}

export function slugifyUa(input: string): string {
  const lower = input.trim().toLowerCase()
  let out = ''

  for (const ch of lower) {
    if (ch in UA_TRANSLIT_MAP) {
      out += UA_TRANSLIT_MAP[ch]
    } else if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) {
      out += ch
    } else {
      out += '-'
    }
  }

  return out.replace(/-+/g, '-').replace(/^-|-$/g, '') || 'item'
}
