import { NextResponse } from 'next/server'

import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import prisma from '@/libs/prisma'
import { PERMISSION_CATALOG } from '@/libs/permissions'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  try {
    const permissions = await prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { name: 'asc' }],
      select: {
        key: true,
        name: true,
        module: true,
        description: true
      }
    })

    return NextResponse.json(permissions.length ? permissions : PERMISSION_CATALOG)
  } catch {
    return NextResponse.json(PERMISSION_CATALOG)
  }
}
