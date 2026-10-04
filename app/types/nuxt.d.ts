declare module 'vue-router' {
  interface RouteMeta {
    appHeaderMode?: import('~/types/app-shell').AppHeaderMode
    appHeaderLayout?: import('~/types/app-shell').AppHeaderLayout
    appHeaderHideDefaults?: boolean
    appHeaderBottomBorder?: boolean
    appHeaderBackButton?: boolean
    appHeaderShowTitle?: boolean
    hideBottomNav?: boolean
    appHeaderBackTo?: string
    hideAppHeader?: boolean
    hideAppHeaderTitle?: boolean
    appSidebarOverlay?: boolean
    appSidebarRail?: boolean
    hideSidebar?: boolean
    appPanelEnd?: import('~/types/app-shell').PanelEndView | false
    appHeaderFlush?: boolean
  }
}

declare module 'nuxt/schema' {
  interface RuntimeConfig {
    supabaseServiceRoleKey: string
    vidiqMcpUrl: string
    vidiqApiKey: string
    r2AccountId: string
    r2AccessKeyId: string
    r2SecretAccessKey: string
    r2Bucket: string
    r2Endpoint: string
    r2PublicUrl: string
  }
}

export {}
