import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = dirname(fileURLToPath(import.meta.url));
const certPath = resolve(packageRoot, "certs/cert.pem");
const keyPath = resolve(packageRoot, "certs/key.pem");

const watchIgnored = [
  "**/.nuxt/**",
  "**/.output/**",
  "**/.trigger/**",
  "**/.data/**",
  "**/.turbo/**",
  "**/.cursor/**",
];

const isDev = process.env.NODE_ENV !== "production";
const wantLocalHttps = process.env.NUXT_DEV_HTTPS === "1";
const localHttps =
  isDev && wantLocalHttps && existsSync(certPath) && existsSync(keyPath)
    ? {
        key: keyPath,
        cert: certPath,
      }
    : null;

export default defineNuxtConfig({
  ssr: false,

  app: {
    head: {
      meta: [
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
        },
      ],
    },
    pageTransition: {
      name: "page",
    },
    viewTransition: false,
  },

  experimental: {
    viewTransition: false,
  },

  devtools: {
    enabled: true,
  },

  modules: [
    "@nuxt/ui",
    "@pinia/nuxt",
    "@pinia/colada-nuxt",
    "@nuxtjs/supabase",
    "@nuxtjs/mcp-toolkit",
  ],

  colorMode: {
    preference: "dark",
    fallback: "dark",
    storageKey: "agentvideo-color-mode",
  },

  mcp: {
    name: "agentvideo",
  },

  css: ["~/assets/css/main.css", "vue-sonner/style.css"],

  runtimeConfig: {
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    triggerSecretKey: process.env.TRIGGER_SECRET_KEY ?? "",
    triggerProjectRef: process.env.TRIGGER_PROJECT_REF ?? "",
    vidiqMcpUrl: process.env.VIDIQ_MCP_URL ?? "https://mcp.vidiq.com/mcp",
    vidiqApiKey: process.env.VIDIQ_API_KEY ?? "",
    r2AccountId: process.env.R2_ACCOUNT_ID ?? "",
    r2AccessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
    r2Bucket: process.env.R2_BUCKET ?? "",
    r2Endpoint: process.env.R2_ENDPOINT ?? "",
    r2PublicUrl: process.env.R2_PUBLIC_URL ?? "",
    studioOwnerUserId: process.env.STUDIO_OWNER_USER_ID ?? "",
    mcpAllowStudioOwner: process.env.MCP_ALLOW_STUDIO_OWNER === "1",
    mcpOauthClientId: process.env.NUXT_MCP_OAUTH_CLIENT_ID ?? "evie",
    remotionFallbackVideoUrl: process.env.REMOTION_FALLBACK_VIDEO_URL ?? "",
    public: {
      mcpUrl: process.env.NUXT_PUBLIC_MCP_URL ?? "",
      appName: process.env.NUXT_PUBLIC_APP_NAME ?? "Agent Video",
      siteUrl:
        process.env.NUXT_PUBLIC_SITE_URL ??
        (localHttps ? "https://localhost:3000" : "http://localhost:3000"),
    },
  },

  supabase: {
    redirect: false,
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_KEY ?? "",
  },

  routeRules: {
    "/dashboard": { redirect: "/" },
    "/example": { redirect: "/" },
    "/reels": { redirect: "/" },
    "/queue": { redirect: "/" },
    "/queue/**": { redirect: "/reels/**" },
    "/auth/google/callback": { redirect: "/auth/callback" },
    "/auth/magic-link/complete": { redirect: "/auth/callback" },
    "/auth/magic-link/**": { redirect: "/login" },
    "/**": {
      headers: {
        "Accept-CH": "Sec-CH-Prefers-Color-Scheme",
        "Critical-CH": "Sec-CH-Prefers-Color-Scheme",
      },
    },
  },

  devServer: {
    port: 3000,
    ...(localHttps ? { https: localHttps } : {}),
  },

  nitro: {
    experimental: {
      asyncContext: true,
    },
  },

  compatibilityDate: "2026-06-30",

  alias: {
    "#shared": resolve(packageRoot, "shared"),
  },

  watchers: {
    chokidar: {
      ignored: watchIgnored,
    },
  },

  vite: {
    server: {
      https: localHttps ?? undefined,
      hmr: localHttps ? { protocol: "wss" } : undefined,
      watch: {
        ignored: watchIgnored,
      },
    },
  },
});
