import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { magicLink } from 'better-auth/plugins'
import type { H3Event } from 'h3'
import { Resend } from 'resend'
import { prisma } from './prisma'
import { getSiteUrl } from './env'

interface AuthRuntimeConfig {
  siteUrl: string
  secret: string
  googleClientId: string
  googleClientSecret: string
  resendApiKey: string
  resendFromEmail: string
  appName: string
}

function createResend(apiKey: string) {
  if (!apiKey) {
    return null
  }
  return new Resend(apiKey)
}

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

function resolveAuthRuntimeConfig(event?: H3Event): AuthRuntimeConfig {
  try {
    const config = useRuntimeConfig(event)
    return {
      siteUrl: config.public.siteUrl || getSiteUrl(),
      secret: config.betterAuthSecret || readEnv('BETTER_AUTH_SECRET') || 'dev-secret-change-me',
      googleClientId: config.googleClientId || readEnv('GOOGLE_CLIENT_ID'),
      googleClientSecret: config.googleClientSecret || readEnv('GOOGLE_CLIENT_SECRET'),
      resendApiKey: config.resendApiKey || readEnv('RESEND_API_KEY'),
      resendFromEmail:
        config.resendFromEmail || readEnv('RESEND_FROM_EMAIL') || 'Agent Video <onboarding@resend.dev>',
      appName: config.public.appName || readEnv('NUXT_PUBLIC_APP_NAME') || 'Agent Video',
    }
  } catch {
    return {
      siteUrl: getSiteUrl(),
      secret: readEnv('BETTER_AUTH_SECRET') || 'dev-secret-change-me',
      googleClientId: readEnv('GOOGLE_CLIENT_ID'),
      googleClientSecret: readEnv('GOOGLE_CLIENT_SECRET'),
      resendApiKey: readEnv('RESEND_API_KEY'),
      resendFromEmail:
        readEnv('RESEND_FROM_EMAIL') || 'Agent Video <onboarding@resend.dev>',
      appName: readEnv('NUXT_PUBLIC_APP_NAME') || 'Agent Video',
    }
  }
}

function createAuthInstance(config: AuthRuntimeConfig) {
  const googleClientId = config.googleClientId.trim()
  const googleClientSecret = config.googleClientSecret.trim()
  const hasGoogle = Boolean(googleClientId && googleClientSecret)

  return betterAuth({
    baseURL: config.siteUrl,
    secret: config.secret,
    database: prismaAdapter(prisma, {
      provider: 'postgresql',
    }),
    user: {
      additionalFields: {
        onboardingCompletedAt: { type: 'date', required: false },
      },
    },
    socialProviders: hasGoogle
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : {},
    plugins: [
      magicLink({
        sendMagicLink: async ({ email, url }) => {
          const resend = createResend(config.resendApiKey)
          if (!resend) {
            console.info(`[dev] Magic link for ${email}: ${url}`)
            return
          }

          await resend.emails.send({
            from: config.resendFromEmail,
            to: email,
            subject: `Sign in to ${config.appName}`,
            html: `<p>Click to sign in:</p><p><a href="${url}">${url}</a></p>`,
          })
        },
      }),
    ],
  })
}

type AuthInstance = ReturnType<typeof createAuthInstance>

let cachedAuth: AuthInstance | null = null
let cachedAuthKey = ''

export function getAuth(event?: H3Event): AuthInstance {
  const config = resolveAuthRuntimeConfig(event)
  const cacheKey = [
    config.siteUrl,
    config.secret,
    config.googleClientId,
    config.googleClientSecret,
    config.resendApiKey,
    config.resendFromEmail,
    config.appName,
  ].join('\0')

  if (!cachedAuth || cachedAuthKey !== cacheKey) {
    cachedAuth = createAuthInstance(config)
    cachedAuthKey = cacheKey
  }

  return cachedAuth
}

export type AuthSession = AuthInstance['$Infer']['Session']
