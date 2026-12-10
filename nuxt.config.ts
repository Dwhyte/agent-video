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

// Cloudflare Workers Builds sets NITRO_PRESET=cloudflare_module; local dev and Node builds leave it unset.
const nitroPreset = process.env.NITRO_PRESET || undefined;
const isWorkerBuild = nitroPreset?.startsWith("cloudflare") ?? false;

// Disk-backed upload/playback routes only exist where there is a disk. The Worker uses R2.
const localStorageHandlers = isWorkerBuild
  ? []
  : [
      {
        route: "/api/media/**:path",
        method: "get" as const,
        handler: resolve(packageRoot, "server/local/media.get.ts"),
      },
      {
        route: "/api/uploads/direct",
        method: "put" as const,
        handler: resolve(packageRoot, "server/local/uploads-direct.put.ts"),
      },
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

// Video.js 10 player tags (web components), so Vue doesn't try to resolve them as components.
const videoJsElements = new Set(["video-player", "video-skin"]);

export default defineNuxtConfig({
  ssr: false,

  vue: {
    compilerOptions: {
      isCustomElement: (tag) => videoJsElements.has(tag),
    },
  },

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
    preference: "system",
    fallback: "dark",
    storageKey: "agentvideo-color-mode",
  },

  mcp: {
    name: "agentvideo",
  },

  css: ["~/assets/css/main.css"],

  runtimeConfig: {
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    triggerSecretKey: process.env.TRIGGER_SECRET_KEY ?? "",
    triggerProjectRef: process.env.TRIGGER_PROJECT_REF ?? "",
    r2AccountId: process.env.R2_ACCOUNT_ID ?? "",
    r2AccessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
    r2Bucket: process.env.R2_BUCKET ?? "",
    r2Endpoint: process.env.R2_ENDPOINT ?? "",
    r2PublicUrl: process.env.R2_PUBLIC_URL ?? "",
    studioOwnerUserId: process.env.STUDIO_OWNER_USER_ID ?? "",
    mcpAllowStudioOwner: process.env.MCP_ALLOW_STUDIO_OWNER === "1",
    mcpOauthClientId: process.env.NUXT_MCP_OAUTH_CLIENT_ID ?? "evie",
    public: {
      mcpUrl: process.env.NUXT_PUBLIC_MCP_URL ?? "",
      appName: process.env.NUXT_PUBLIC_APP_NAME ?? "Agent Video",
      // Production sets NUXT_PUBLIC_SITE_URL. Pages preview builds leave it unset and use the
      // per-deploy CF_PAGES_URL, which changes every deploy.
      siteUrl:
        process.env.NUXT_PUBLIC_SITE_URL ||
        process.env.CF_PAGES_URL ||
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

  serverHandlers: localStorageHandlers,

  nitro: {
    preset: nitroPreset,
    experimental: {
      asyncContext: true,
      // Prisma's Worker client loads its query engine as `query_engine_bg.wasm?module`.
      wasm: isWorkerBuild,
    },
    // pg's optional native binding can't exist on workerd.
    alias: isWorkerBuild
      ? { "pg-native": resolve(packageRoot, "server/stubs/pg-native.ts") }
      : {},
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      // Merged into the generated wrangler.json that Workers Builds' `npx wrangler deploy` reads.
      wrangler: {
        // Must match the Worker's name in the dashboard, or wrangler deploys a second Worker.
        name: process.env.CLOUDFLARE_WORKER_NAME || "agent-video",
        // Keep the plain-text variables set in the dashboard; without this every deploy removes them.
        keep_vars: true,
        // Workers Logs. Set here because this file overwrites dashboard settings on each deploy.
        observability: { enabled: true },
        // Bindings come from this file on every deploy, so Hyperdrive is set here, not in the dashboard.
        ...(process.env.CLOUDFLARE_HYPERDRIVE_ID
          ? { hyperdrive: [{ binding: "HYPERDRIVE", id: process.env.CLOUDFLARE_HYPERDRIVE_ID }] }
          : {}),
      },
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
