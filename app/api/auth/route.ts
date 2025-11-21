import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function POST(req: Request) {
  const { password } = await req.json()
  
  if (password === process.env.SITE_PASSWORD) {
    const cookieStore = await cookies()
    cookieStore.set('site_pass', password, {
      path: '/',
      httpOnly: true,
      maxAge: 60 * 60 * 24, // 1 day
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
    })
    return NextResponse.json({ success: true })
  }

  return NextResponse.json({ success: false, message: 'Incorrect password' }, { status: 401 })
}
