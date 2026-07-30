import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseConfig, hasSupabaseConfig } from "@/lib/supabase/config";

const AUTH_PATHS = ["/admin/login", "/admin/signup"];
const SUPER_AUTH_PATH = "/super/login";

function withoutCache(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

export async function proxy(request: NextRequest) {
  if (!hasSupabaseConfig()) return withoutCache(NextResponse.next({ request }));

  let response = NextResponse.next({ request });
  const { url, publishableKey } = getSupabaseConfig();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin") && !AUTH_PATHS.includes(pathname) && !user) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return withoutCache(NextResponse.redirect(loginUrl));
  }

  if (pathname.startsWith("/super") && pathname !== SUPER_AUTH_PATH && !user) {
    const loginUrl = new URL(SUPER_AUTH_PATH, request.url);
    loginUrl.searchParams.set("next", pathname);
    return withoutCache(NextResponse.redirect(loginUrl));
  }

  if (AUTH_PATHS.includes(pathname) && user) {
    return withoutCache(
      NextResponse.redirect(new URL("/admin/dashboard", request.url)),
    );
  }

  return withoutCache(response);
}

export const config = {
  matcher: ["/admin/:path*", "/super/:path*"],
};
