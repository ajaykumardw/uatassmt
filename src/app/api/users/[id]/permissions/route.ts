import { NextResponse } from 'next/server'

import { getServerSession } from 'next-auth'

import type { Session } from 'next-auth'

import { authOptions } from '@/libs/auth'
import prisma from '@/libs/prisma'
import {
  getAssignablePermissionKeys,
  getDirectPermissionKeys,
  isAgencyAdmin,
  isTrainingPartner,
  normalizePermissionKeys,
  PERMISSION_KEYS
} from '@/libs/permissions'

export const dynamic = 'force-dynamic'

const canManageTarget = (
  sessionUser: Session['user'] | undefined,
  target: {
    id: number
    user_type: string
    role_id: number | null
    master_id: number
    tp_id: number | null
  }
) => {
  if (!sessionUser?.id) return false

  const sessionUserId = Number(sessionUser.id)
  const agencyId = Number(sessionUser.agency_id)

  if (isAgencyAdmin(sessionUser)) {
    if (target.master_id !== agencyId) return false

    if (target.user_type === 'U' && target.role_id === 2) return true

    return target.user_type === 'TC' && Boolean(target.tp_id)
  }

  if (isTrainingPartner(sessionUser)) {
    return target.user_type === 'TC' && target.tp_id === sessionUserId && target.master_id === agencyId
  }

  return false
}

const getAvailablePermissionKeys = async (
  session: Session,
  target: NonNullable<Awaited<ReturnType<typeof getTarget>>>
) => {
  if (!isAgencyAdmin(session.user)) {
    return getAssignablePermissionKeys(session)
  }

  if (target.user_type !== 'TC') {
    return [...PERMISSION_KEYS]
  }

  if (!target.tp_id) return []

  const trainingPartner = await prisma.users.findFirst({
    where: {
      id: target.tp_id,
      master_id: Number(session.user.agency_id),
      user_type: 'U',
      role_id: 2
    },
    select: {
      id: true
    }
  })

  if (!trainingPartner) return []

  return getDirectPermissionKeys(trainingPartner.id)
}

const getTarget = async (id: number) => {
  return prisma.users.findUnique({
    where: { id },
    select: {
      id: true,
      company_name: true,
      first_name: true,
      last_name: true,
      user_name: true,
      email: true,
      user_type: true,
      role_id: true,
      master_id: true,
      tp_id: true
    }
  })
}

const getTargetLabel = (target: NonNullable<Awaited<ReturnType<typeof getTarget>>>) => {
  return (
    target.company_name ||
    [target.first_name, target.last_name].filter(Boolean).join(' ') ||
    target.user_name ||
    target.email ||
    `User ${target.id}`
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

  const target = await getTarget(Number(context.params.id))

  if (!target || !canManageTarget(session.user, target)) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const [available, assignedRows] = await Promise.all([
    getAvailablePermissionKeys(session, target),
    prisma.user_permission.findMany({
      where: { user_id: target.id },
      select: { permission_key: true }
    })
  ])

  const assigned = assignedRows
    .map(row => row.permission_key)
    .filter(key => PERMISSION_KEYS.includes(key as (typeof PERMISSION_KEYS)[number]))

  return NextResponse.json({
    target: {
      id: target.id,
      name: getTargetLabel(target),
      user_type: target.user_type,
      role_id: target.role_id
    },
    available,
    assigned
  })
}

export async function POST(
  req: Request,
  context: { params: { id: number } }
) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const target = await getTarget(Number(context.params.id))

  if (!target || !canManageTarget(session.user, target)) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  const permissions = normalizePermissionKeys(body?.permissions)

  if (!Array.isArray(body?.permissions)) {
    return NextResponse.json({ message: 'Permissions must be an array.' }, { status: 400 })
  }

  const available = await getAvailablePermissionKeys(session, target)
  const invalidPermission = permissions.find(permission => !available.includes(permission))

  if (invalidPermission) {
    return NextResponse.json(
      { message: 'You cannot assign a permission that is not available to you.' },
      { status: 403 }
    )
  }

  await prisma.$transaction(async tx => {
    await tx.user_permission.deleteMany({
      where: { user_id: target.id }
    })

    if (permissions.length) {
      await tx.user_permission.createMany({
        data: permissions.map(permission => ({
          user_id: target.id,
          permission_key: permission,
          granted_by: Number(session.user.id)
        }))
      })
    }
  })

  return NextResponse.json({
    success: true,
    message: 'Permissions updated successfully.',
    permissions
  })
}
