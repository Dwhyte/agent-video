import tailwindcss from "@tailwindcss/vite";
import { existsSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { transformWithEsbuild, type Plugin } from "vite";
import vuetify, { transformAssetUrls } from "vite-plugin-vuetify";

const packageRoot = dirname(fileURLToPath(import.meta.url));
const vuetifySettingsScss = resolve(
  packageRoot,
  "app/assets/css/vuetify/settings.scss",
);
const vuetifyLib = resolve(packageRoot, "node_modules/vuetify/lib");
const VUETIFY_VIRTUAL_PREFIX = "virtual:plugin-vuetify:";

function normalizeVirtualVuetifyId(source: string): string | null {
  const withoutVitePrefix = source
    .replace(/^\/@id\//, "")
    .replace(/^\0/, "")
    .replace(/^\//, "");
  const [withoutQuery] = withoutVitePrefix.split("?");

  if (!withoutQuery?.startsWith(VUETIFY_VIRTUAL_PREFIX)) {
    return null;
  }

  return withoutQuery;
}

function vuetifyVirtualStylesFallback(): Plugin {
  const posixConfig = vuetifySettingsScss.split(sep).join("/");

  return {
    name: "vuetify-virtual-styles-fallback",
    enforce: "pre",
    resolveId(source) {
      return normalizeVirtualVuetifyId(source);
    },
    load(id) {
      const virtualId = normalizeVirtualVuetifyId(id);

      if (!virtualId) {
        return null;
      }

      const relativeFile = virtualId.slice(VUETIFY_VIRTUAL_PREFIX.length);
      const target = join(vuetifyLib, relativeFile);

      if (!existsSync(target)) {
        return null;
      }

      const posixTarget = target.split(sep).join("/");
      const suffix = target.endsWith(".scss") ? ";\n" : "\n";

      return `@use "${posixConfig}"${suffix}@use "${posixTarget}"${suffix}`;
    },
  };
}
const certPath = resolve(packageRoot, "certs/cert.pem");
const keyPath = resolve(packageRoot, "certs/key.pem");

const watchIgnored = [
  "**/app/remotion/tsconfig.json",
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

  modules: ["@pinia/nuxt", "@pinia/colada-nuxt", "@nuxtjs/supabase", "@nuxtjs/mcp-toolkit"],

  mcp: {
    name: "agentvideo",
  },

  components: {
    dirs: [
      {
        path: "~/components",
        ignore: [
          "**/ui/button/**",
          "**/ui/input/**",
          "**/ui/label/**",
          "**/ui/textarea/**",
        ],
      },
    ],
  },

  css: [
    "~/assets/css/tailwind.css",
    "~/assets/css/main.css",
    "~/assets/css/floating-surfaces.css",
    "~/assets/css/vuetify-overrides.css",
    "vue-sonner/style.css",
  ],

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
    remotionFallbackVideoUrl: process.env.REMOTION_FALLBACK_VIDEO_URL ?? "",
    public: {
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

  build: {
    transpile: ["vuetify"],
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

  compatibilityDate: "2026-06-30",

  alias: {
    "#shared": resolve(packageRoot, "shared"),
  },

  ignore: ["app/remotion/tsconfig.json"],

  watchers: {
    chokidar: {
      ignored: watchIgnored,
    },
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
    optimizeDeps: {
      exclude: ["vuetify"],
    },
    vue: {
      template: {
        transformAssetUrls,
      },
    },
    server: {
      https: localHttps ?? undefined,
      hmr: localHttps ? { protocol: "wss" } : undefined,
      watch: {
        ignored: watchIgnored,
      },
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: "modern-compiler",
        },
        sass: {
          api: "modern-compiler",
        },
      },
    },
    plugins: [
      tailwindcss(),
      vuetify({
        autoImport: true,
        styles: {
          configFile: vuetifySettingsScss,
        },
      }),
      vuetifyVirtualStylesFallback(),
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
            tsconfigRaw: {
              compilerOptions: {
                jsx: "react-jsx",
                jsxImportSource: "react",
              },
            },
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
