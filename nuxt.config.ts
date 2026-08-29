import tailwindcss from "@tailwindcss/vite";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { transformWithEsbuild } from "vite";
import vuetify, { transformAssetUrls } from "vite-plugin-vuetify";

const packageRoot = dirname(fileURLToPath(import.meta.url));
const certPath = resolve(packageRoot, "certs/cert.pem");
const keyPath = resolve(packageRoot, "certs/key.pem");

const isDev = process.env.NODE_ENV !== "production";
const localHttps =
  isDev && existsSync(certPath) && existsSync(keyPath)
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
    viewTransition: true,
  },

  experimental: {
    viewTransition: true,
  },

  devtools: {
    enabled: true,
  },

  modules: ["@pinia/nuxt", "@pinia/colada-nuxt", "@nuxtjs/mcp-toolkit"],

  mcp: {
    name: "agentvideo",
  },

  css: [
    "~/assets/css/tailwind.css",
    "~/assets/css/main.css",
    "~/assets/css/vuetify-overrides.css",
    "vuetify/styles",
  ],

  runtimeConfig: {
    betterAuthSecret: process.env.BETTER_AUTH_SECRET ?? "",
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    resendApiKey: process.env.RESEND_API_KEY ?? "",
    resendFromEmail:
      process.env.RESEND_FROM_EMAIL ?? "Agent Video <onboarding@resend.dev>",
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
    remotionFallbackVideoUrl: process.env.REMOTION_FALLBACK_VIDEO_URL ?? "",
    pusherAppId: process.env.PUSHER_APP_ID ?? "",
    pusherAppKey: process.env.PUSHER_APP_KEY ?? "",
    pusherAppSecret: process.env.PUSHER_APP_SECRET ?? "",
    pusherHost: process.env.PUSHER_HOST ?? "127.0.0.1",
    pusherPort: process.env.PUSHER_PORT ?? "6001",
    pusherScheme: process.env.PUSHER_SCHEME ?? (localHttps ? "https" : "http"),
    public: {
      appName: process.env.NUXT_PUBLIC_APP_NAME ?? "Agent Video",
      siteUrl:
        process.env.NUXT_PUBLIC_SITE_URL ??
        (localHttps ? "https://localhost:3000" : "http://localhost:3000"),
      pusherKey: process.env.NUXT_PUBLIC_PUSHER_KEY ?? "",
      pusherHost: process.env.NUXT_PUBLIC_PUSHER_HOST ?? "127.0.0.1",
      pusherPort: process.env.NUXT_PUBLIC_PUSHER_PORT ?? "6001",
      pusherScheme:
        process.env.NUXT_PUBLIC_PUSHER_SCHEME ?? (localHttps ? "https" : "http"),
    },
  },

  build: {
    transpile: ["vuetify"],
  },

  routeRules: {
    "/dashboard": { redirect: "/" },
    "/example": { redirect: "/" },
    "/queue": { redirect: "/reels" },
    "/queue/**": { redirect: "/reels/**" },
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

  compatibilityDate: "2026-06-30",

  alias: {
    "#shared": resolve(packageRoot, "shared"),
  },

  typescript: {
    tsConfig: {
      exclude: ["app/remotion/**/*.tsx", "app/remotion/**/*.ts"],
    },
  },

  hooks: {
    "vite:extendConfig"(config) {
      const viteConfig = config as typeof config & {
        vueJsx?: { exclude?: Array<string | RegExp> }
      }

      viteConfig.vueJsx = {
        ...viteConfig.vueJsx,
        exclude: [...(viteConfig.vueJsx?.exclude ?? []), /\/app\/remotion\//],
      }
    },
  },

  vite: {
    vue: {
      template: {
        transformAssetUrls,
      },
    },
    server: {
      https: localHttps ?? undefined,
      hmr: localHttps ? { protocol: "wss" } : undefined,
    },
    plugins: [
      tailwindcss(),
      vuetify({ autoImport: true }),
      {
        name: "remotion-react-jsx",
        enforce: "pre",
        async transform(code, id) {
          const filepath = id.split("?")[0] ?? "";

          if (
            !filepath.includes("/app/remotion/") ||
            !filepath.endsWith(".tsx")
          ) {
            return;
          }

          const result = await transformWithEsbuild(code, filepath, {
            loader: "tsx",
            jsx: "automatic",
            jsxImportSource: "react",
          });

          return {
            code: result.code,
            map: result.map as unknown as string,
          };
        },
        configResolved(config) {
          const viteConfig = config as typeof config & {
            oxc?: {
              jsx?: {
                refresh?: boolean
                runtime?: string
                importSource?: string
              }
            }
          }
          const jsx = viteConfig.oxc?.jsx

          if (jsx && typeof jsx === "object") {
            jsx.refresh = false
            jsx.runtime = "automatic"
            jsx.importSource = "react"
          }
        },
      },
    ],
  },
});
