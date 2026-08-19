declare module 'vue-router' {
  interface RouteMeta {
    appHeaderMode?: import('~/types/app-shell').AppHeaderMode
    hideBottomNav?: boolean
    appHeaderBackTo?: string
    hideAppHeader?: boolean
    hideAppHeaderTitle?: boolean
  }
}

declare module 'nuxt/schema' {
  interface RuntimeConfig {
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
