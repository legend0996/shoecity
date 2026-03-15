import { NextRequest, NextResponse } from 'next/server';
export function middleware(request: NextRequest) {
  const token = request.cookies.get('shoescity_token')?.value;
  const admin = request.nextUrl.pathname.startsWith('/admin');
  const protectedPage = request.nextUrl.pathname.startsWith('/checkout') || request.nextUrl.pathname.startsWith('/wishlist');
  if ((admin || protectedPage) && !token) return NextResponse.redirect(new URL('/login', request.url));
  return NextResponse.next();
}
export const config = { matcher: ['/admin/:path*', '/checkout/:path*', '/wishlist/:path*'] };
