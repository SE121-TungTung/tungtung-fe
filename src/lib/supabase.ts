import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl =
    (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const supabaseKey =
    (
        import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
    )?.trim() ||
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
    ''

export const isSupabaseOAuthConfigured = Boolean(supabaseUrl && supabaseKey)

export const supabase: SupabaseClient | null = isSupabaseOAuthConfigured
    ? createClient(supabaseUrl, supabaseKey, {
          auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true,
          },
      })
    : null

export const POST_AUTH_REDIRECT_KEY = 'post_auth_redirect'
export const OAUTH_INTENT_KEY = 'oauth_intent'

export function sanitizeRelativeRedirect(
    rawRedirect?: string | null
): string | null {
    if (!rawRedirect) return null
    const trimmed = rawRedirect.trim()
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
        return null
    }
    return trimmed
}

export async function startGoogleOAuth(
    redirectAfterLogin?: string,
    intent: 'login' | 'link' = 'login'
): Promise<void> {
    if (!supabase) {
        throw new Error(
            'Đăng nhập Google chưa được cấu hình trên môi trường này.'
        )
    }

    const safePath = sanitizeRelativeRedirect(redirectAfterLogin)
    if (typeof window !== 'undefined') {
        sessionStorage.setItem(OAUTH_INTENT_KEY, intent)
        if (safePath) {
            sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, safePath)
        } else {
            sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY)
        }
    }

    const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: `${window.location.origin}/auth/callback`,
        },
    })

    if (error) {
        throw error
    }
}
