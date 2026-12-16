import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

export async function proxy(request: NextRequest) {
  // Function to redirect to login (optionally clearing stale auth cookies)
  const redirectToLogin = (clearCookies = false) => {
    const res = NextResponse.redirect(new URL('/login', request.url));
    if (clearCookies) {
      res.cookies.delete('token');
      res.cookies.delete('role');
    }
    return res;
  };

  // Secret key matching the Go backend.
  const rawSecret = process.env.JWT_SECRET?.trim();
  if (!rawSecret) {
    console.error('JWT_SECRET is not configured in frontend environment');
    return redirectToLogin(true);
  }
  const secretKey = new TextEncoder().encode(rawSecret);

  // 1. Ambil cookie token
  const token = request.cookies.get('token')?.value;

  // Jika tidak ada token sama sekali, tolak
  if (!token) {
    return redirectToLogin();
  }

  // SF-04: never verify against a missing/placeholder secret — tokens would be forgeable.
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === "undefined") {
    return redirectToLogin();
  }

  try {
    // 2. Verifikasi token JWT menggunakan jose (jalan di Edge Runtime)
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
    });
    const role = (payload.role as string)?.toUpperCase();

    // 3. Cek Role Based Access Control
    if (request.nextUrl.pathname.startsWith('/admin')) {
      if (role !== 'ADMIN') {
        return redirectToLogin();
      }
    }

    if (request.nextUrl.pathname.startsWith('/cashier')) {
      if (role !== 'CASHIER' && role !== 'ADMIN') {
        return redirectToLogin();
      }
    }

    if (request.nextUrl.pathname.startsWith('/worker')) {
      if (role !== 'CAPSTER') {
        return redirectToLogin();
      }
    }

    // Jika aman, persilakan masuk
    return NextResponse.next();
  } catch (err) {
    // Jika token tidak valid, kadaluarsa, atau rusak
    console.error("JWT Verification failed:", err);
    return redirectToLogin(true);
  }
}

// Konfigurasi URL mana saja yang harus dicegat
export const config = {
  matcher: [
    '/admin/:path*',
    '/cashier/:path*',
    '/worker/:path*'
  ],
};
