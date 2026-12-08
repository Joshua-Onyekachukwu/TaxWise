import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },
    }
  )

  // getSession() reads the JWT from cookies locally — no network call per
  // request. getUser() would hit the Supabase Auth API on every navigation,
  // adding hundreds of ms to each page transition. Data access is still
  // protected by RLS; this is only a routing gate.
  const { data: { session } } = await supabase.auth.getSession()
  const user = session?.user ?? null



  // Protect API routes. Requests carrying a Bearer token are validated by
  // the route handler itself (cookie-based getUser() doesn't see them).
  if (request.nextUrl.pathname.startsWith('/api/')) {
    const hasBearer = !!request.headers.get('authorization')?.startsWith('Bearer ');
    if (!user && !hasBearer) {
      return new NextResponse(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }
  }

  // Protect Dashboard, Onboarding and Admin routes
  if (
    request.nextUrl.pathname.startsWith('/dashboard') ||
    request.nextUrl.pathname.startsWith('/onboarding') ||
    request.nextUrl.pathname.startsWith('/admin')
  ) {
    if (!user) {
      return NextResponse.redirect(new URL('/auth/sign-in', request.url))
    }
  }

  // Redirect authenticated users away from Auth pages
  if (request.nextUrl.pathname.startsWith('/auth/sign-in') || request.nextUrl.pathname.startsWith('/auth/sign-up')) {
    if (user) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     * - api/webhooks (Paystack webhooks must be publicly accessible)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$|api/webhooks).*)',
  ],
}
