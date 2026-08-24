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
    pusherAppId: string
    pusherAppKey: string
    pusherAppSecret: string
    pusherHost: string
    pusherPort: string
    pusherScheme: string
  }

  interface PublicRuntimeConfig {
    pusherKey: string
    pusherHost: string
    pusherPort: string
    pusherScheme: string
  }
}

declare module '#app' {
  interface NuxtApp {
    $pusher: import('pusher-js').default | null
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $pusher: import('pusher-js').default | null
  }
}

export {}
