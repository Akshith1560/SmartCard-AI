import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json(
    {
      status: 'healthy',
      service: 'SmartCard AI Frontend',
      version: process.env.NEXT_PUBLIC_APP_VERSION || '2.0.0',
      git_sha: process.env.NEXT_PUBLIC_GIT_SHA || 'dev',
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  )
}
