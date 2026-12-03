import { NextResponse } from 'next/server'

import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import prisma from '@/libs/prisma'
import { getDirectPermissionKeys, isAgencyAdmin, PERMISSION_CATALOG } from '@/libs/permissions'

export const dynamic = 'force-dynamic'

const getDisplayName = (user: {
  company_name: string | null
  first_name: string | null
  last_name: string | null
  user_name: string | null
  email: string
}) => {
  return (
    user.company_name ||
    [user.first_name, user.last_name].filter(Boolean).join(' ') ||
    user.user_name ||
    user.email
  )
}

export async function GET(
  req: Request,
  context: { params: { id: number } }
) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  if (!isAgencyAdmin(session.user)) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const agencyId = Number(session.user.agency_id)
  const trainingPartnerId = Number(context.params.id)

  const trainingPartner = await prisma.users.findFirst({
    where: {
      id: trainingPartnerId,
      master_id: agencyId,
      user_type: 'U',
      role_id: 2
    },
    select: {
      id: true,
      company_name: true,
      first_name: true,
      last_name: true,
      user_name: true,
      email: true
    }
  })

  if (!trainingPartner) {
    return NextResponse.json({ message: 'Training partner not found.' }, { status: 404 })
  }

  const trainingCenters = await prisma.users.findMany({
    where: {
      master_id: agencyId,
      tp_id: trainingPartnerId,
      user_type: 'TC'
    },
    select: {
      id: true,
      company_name: true,
      first_name: true,
      last_name: true,
      user_name: true,
      email: true,
      status: true
    },
    orderBy: {
      company_name: 'asc'
    }
  })

  const trainingCenterIds = trainingCenters.map(trainingCenter => trainingCenter.id)

  const [trainingPartnerPermissionKeys, permissionRows] = await Promise.all([
    getDirectPermissionKeys(trainingPartnerId),
    trainingCenterIds.length
      ? prisma.user_permission.findMany({
        where: {
          user_id: { in: trainingCenterIds }
        },
        select: {
          user_id: true,
          permission_key: true
        }
      })
      : []
  ])

  const permissionNames = new Map<string, string>(PERMISSION_CATALOG.map(permission => [permission.key, permission.name]))
  const permissionsByUser = new Map<number, Array<{ key: string; name: string }>>()

  const trainingPartnerPermissions = trainingPartnerPermissionKeys.map(key => ({
    key,
    name: permissionNames.get(key) || key
  }))

  permissionRows.forEach(row => {
    if (!permissionNames.has(row.permission_key)) return

    const current = permissionsByUser.get(row.user_id) || []

    current.push({
      key: row.permission_key,
      name: permissionNames.get(row.permission_key) as string
    })

    permissionsByUser.set(row.user_id, current)
  })

  return NextResponse.json({
    trainingPartner: {
      id: trainingPartner.id,
      name: getDisplayName(trainingPartner),
      permissions: trainingPartnerPermissions
    },
    trainingCenters: trainingCenters.map(trainingCenter => ({
      id: trainingCenter.id,
      name: getDisplayName(trainingCenter),
      user_name: trainingCenter.user_name,
      email: trainingCenter.email,
      status: trainingCenter.status,
      permissions: permissionsByUser.get(trainingCenter.id) || []
    }))
  })
}
