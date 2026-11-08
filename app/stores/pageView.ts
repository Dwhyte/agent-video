import { defineStore } from 'pinia'

export type PageViewMode = 'list' | 'grid'

const STORAGE_KEY = 'agentvideo:page-view'
const DEFAULT_VIEW: PageViewMode = 'list'

function readViews(): Record<string, PageViewMode> {
  if (typeof window === 'undefined') {
    return {}
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return {}
    }

    return JSON.parse(raw) as Record<string, PageViewMode>
  } catch {
    return {}
  }
}

function writeViews(views: Record<string, PageViewMode>): void {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(views))
}

export const usePageViewStore = defineStore('pageView', () => {
  const views = ref<Record<string, PageViewMode>>(readViews())

  function viewFor(page: string, fallback: PageViewMode = DEFAULT_VIEW): PageViewMode {
    return views.value[page] ?? fallback
  }

  function setView(page: string, view: PageViewMode): void {
    views.value = { ...views.value, [page]: view }
    writeViews(views.value)
  }

  return { views, viewFor, setView }
})
