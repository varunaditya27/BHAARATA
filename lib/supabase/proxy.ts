import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const isPublicPath = (pathname: string) =>
  pathname === "/" ||
  pathname === "/auth" ||
  pathname.startsWith("/auth/");

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Keep local development usable before Supabase credentials are configured.
  // Production must have both variables configured for the guard to activate.
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  let authenticated = false;
  try {
    const { data, error } = await supabase.auth.getClaims();
    authenticated = !error && Boolean(data?.claims?.sub);
  } catch {
    // Fail closed for protected routes if Auth cannot validate the session.
    authenticated = false;
  }

  if (isPublicPath(request.nextUrl.pathname) || authenticated) {
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  if (request.nextUrl.pathname.startsWith("/api/")) {
    const unauthorized = NextResponse.json(
      { error: "Authentication required" },
      { status: 401 },
    );
    response.cookies.getAll().forEach((cookie) => {
      unauthorized.cookies.set(cookie);
    });
    unauthorized.headers.set("Cache-Control", "private, no-store");
    return unauthorized;
  }

  const destination = new URL("/", request.url);
  destination.searchParams.set("auth", "required");
  destination.searchParams.set(
    "next",
    request.nextUrl.pathname + request.nextUrl.search,
  );

  const redirectResponse = NextResponse.redirect(destination);
  response.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  redirectResponse.headers.set("Cache-Control", "private, no-store");
  return redirectResponse;
}
