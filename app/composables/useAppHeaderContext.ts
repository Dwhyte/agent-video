import type { AppHeaderBreadcrumb } from '~/types/app-shell'

type AppHeaderContext = {
  title: string | null
  subtitle: string | null
  breadcrumbs: AppHeaderBreadcrumb[] | null
  backDisabled: boolean
  hasPageActions: boolean
  filterRowOpen: boolean
}

const title = ref<string | null>(null)
const subtitle = ref<string | null>(null)
const breadcrumbs = ref<AppHeaderBreadcrumb[] | null>(null)
const backDisabled = ref(false)
const hasPageActions = ref(false)
const filterRowOpen = ref(false)

export function useAppHeaderContext(): {
  title: typeof title
  subtitle: typeof subtitle
  breadcrumbs: typeof breadcrumbs
  backDisabled: typeof backDisabled
  hasPageActions: typeof hasPageActions
  filterRowOpen: typeof filterRowOpen
  setAppHeader: (context: Partial<AppHeaderContext>) => void
  resetAppHeader: () => void
  toggleFilterRow: () => void
  setFilterRowOpen: (open: boolean) => void
} {
  function setAppHeader(context: Partial<AppHeaderContext>): void {
    if (context.title !== undefined) {
      title.value = context.title
    }

    if (context.subtitle !== undefined) {
      subtitle.value = context.subtitle
    }

    if (context.breadcrumbs !== undefined) {
      breadcrumbs.value = context.breadcrumbs
    }

    if (context.backDisabled !== undefined) {
      backDisabled.value = context.backDisabled
    }

    if (context.hasPageActions !== undefined) {
      hasPageActions.value = context.hasPageActions
    }

    if (context.filterRowOpen !== undefined) {
      filterRowOpen.value = context.filterRowOpen
    }
  }

  function resetAppHeader(): void {
    title.value = null
    subtitle.value = null
    breadcrumbs.value = null
    backDisabled.value = false
    hasPageActions.value = false
    filterRowOpen.value = false
  }

  function toggleFilterRow(): void {
    filterRowOpen.value = !filterRowOpen.value
  }

  function setFilterRowOpen(open: boolean): void {
    filterRowOpen.value = open
  }

  return {
    title,
    subtitle,
    breadcrumbs,
    backDisabled,
    hasPageActions,
    filterRowOpen,
    setAppHeader,
    resetAppHeader,
    toggleFilterRow,
    setFilterRowOpen,
  }
}
