import { defineConfig } from '@trigger.dev/sdk'

export default defineConfig({
  project: process.env.TRIGGER_PROJECT_REF ?? 'proj_SET_TRIGGER_PROJECT_REF',
  dirs: ['./server/trigger'],
  maxDuration: 3600,
  retries: {
    enabledInDev: false,
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1000,
      maxTimeoutInMs: 10_000,
      factor: 2,
      randomize: true,
    },
  },
  build: {
    // Remotion/rspack ship native bindings; bundling them rewrites
    // `require = createRequire(...)` and throws "Assignment to constant variable".
    external: [
      '@prisma/client',
      '.prisma/client',
      '@remotion/bundler',
      '@remotion/renderer',
      '@rspack/binding',
      '@rspack/core',
      'ffmpeg-static',
    ],
  },
})
