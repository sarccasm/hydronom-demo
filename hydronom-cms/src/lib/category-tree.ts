/**
 * Дерево категорій каталогу: розділи верхнього рівня (Опалення, Сантехніка...) і підкатегорії.
 * Файл без зовнішніх залежностей, щоб його можна було перевіряти тестами.
 */

export type CategoryId = string | number

export interface FlatCategory {
  id: CategoryId
  title: string
  slug: string
  description: string
  /** Власна картинка категорії; порожньо — береться картинка першого товару. */
  imageUrl: string
  sortOrder: number
  parentId: CategoryId | null
  /** Назви характеристик, які стають фільтрами; порожньо — фільтри підбираються автоматично. */
  filterSpecs: string[]
}

export interface CategoryNode extends FlatCategory {
  /** Кількість товарів у категорії та всіх її підкатегоріях. */
  count: number
  children: CategoryNode[]
}

const MAX_DEPTH = 8

function compareNodes(a: FlatCategory, b: FlatCategory): number {
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder
  return a.title.localeCompare(b.title, 'uk')
}

export function buildCategoryTree(
  flat: FlatCategory[],
  directCounts: Map<string, number>,
  firstImageBySlug: Map<string, string>,
  fallbackImage = '/assets/category-placeholder.svg',
): CategoryNode[] {
  const byId = new Map<CategoryId, CategoryNode>()
  for (const category of flat) {
    byId.set(category.id, { ...category, count: 0, children: [] })
  }

  const createsLoop = (node: CategoryNode): boolean => {
    let cursor: CategoryId | null = node.parentId
    for (let depth = 0; cursor !== null && depth < MAX_DEPTH * 4; depth++) {
      if (cursor === node.id) return true
      cursor = byId.get(cursor)?.parentId ?? null
    }
    return false
  }

  const roots: CategoryNode[] = []
  for (const node of byId.values()) {
    const parent = node.parentId !== null ? byId.get(node.parentId) : undefined
    if (parent && parent !== node && !createsLoop(node)) parent.children.push(node)
    else roots.push(node)
  }

  const finish = (node: CategoryNode, depth: number): string => {
    node.children.sort(compareNodes)
    let image = node.imageUrl || firstImageBySlug.get(node.slug) || ''
    let count = directCounts.get(node.slug) ?? 0
    if (depth < MAX_DEPTH) {
      for (const child of node.children) {
        const childImage = finish(child, depth + 1)
        count += child.count
        if (!image) image = childImage
      }
    }
    node.count = count
    node.imageUrl = image || fallbackImage
    return node.imageUrl
  }

  roots.sort(compareNodes)
  for (const root of roots) finish(root, 0)
  return roots
}

export function findNode(tree: CategoryNode[], slug: string): CategoryNode | null {
  for (const node of tree) {
    if (node.slug === slug) return node
    const inner = findNode(node.children, slug)
    if (inner) return inner
  }
  return null
}

/** Шлях від кореня до категорії: для хлібних крихт. */
export function breadcrumbTrail(tree: CategoryNode[], slug: string): CategoryNode[] {
  for (const node of tree) {
    if (node.slug === slug) return [node]
    const inner = breadcrumbTrail(node.children, slug)
    if (inner.length) return [node, ...inner]
  }
  return []
}

/** Слаги категорії та всіх її нащадків. */
export function subtreeSlugs(node: CategoryNode): string[] {
  return [node.slug, ...node.children.flatMap(subtreeSlugs)]
}

export function flattenTree(tree: CategoryNode[]): CategoryNode[] {
  return tree.flatMap((node) => [node, ...flattenTree(node.children)])
}
