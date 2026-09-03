export type AppHeaderMode = 'bar' | 'hub' | 'stack'

export type AppHeaderLayout = 'title' | 'breadcrumbs'

export type PanelEndView = 'assistant' | 'create'

export type AppHeaderBreadcrumb = {
  label: string
  to?: string
  icon?: string
  count?: number
  runningCount?: number
}
