import { getServerSession } from 'next-auth'

import type { Session } from 'next-auth'

import { authOptions } from '@/libs/auth'
import prisma from '@/libs/prisma'

export const PERMISSION_KEYS = ['batch', 'report'] as const

export type PermissionKey = (typeof PERMISSION_KEYS)[number]

export const PERMISSION_CATALOG: Array<{
  key: PermissionKey
  name: string
  module: string
  description: string
}> = [
  {
    key: 'batch',
    name: 'Batch Module',
    module: 'batch',
    description: 'Manage batches and candidates'
  },
  {
    key: 'report',
    name: 'Report Module',
    module: 'report',
    description: 'View assessment reports'
  }
]

type PermissionUser = {
  id?: string | number | null
  user_type?: string | null
  role_id?: string | number | null
  is_master?: boolean | null
}

export const isPermissionKey = (value: unknown): value is PermissionKey =>
  typeof value === 'string' && PERMISSION_KEYS.includes(value as PermissionKey)

export const normalizePermissionKeys = (values: unknown) => {
  if (!Array.isArray(values)) return []

  return [...new Set(values.filter(isPermissionKey))]
}

export const isAgencyAdmin = (user?: PermissionUser | null) =>
  Boolean(user && (user.user_type === 'AG' || user.user_type === 'SA'))

export const isTrainingPartner = (user?: PermissionUser | null) =>
  Boolean(user && user.user_type === 'U' && Number(user.role_id) === 2)

export const isTrainingCenter = (user?: PermissionUser | null) =>
  Boolean(user && user.user_type === 'TC')

export const getDirectPermissionKeys = async (userId: number) => {
  if (!userId) return []

  const rows = await prisma.user_permission.findMany({
    where: { user_id: userId },
    select: { permission_key: true }
  })

  const keys = new Set(rows.map(row => row.permission_key))

  return PERMISSION_KEYS.filter(key => keys.has(key))
}

export const getUserEffectivePermissions = async (user?: PermissionUser | null) => {
  if (!user?.id) return []

  if (isAgencyAdmin(user)) {
    return [...PERMISSION_KEYS]
  }

  const userId = Number(user.id)

  if (isTrainingPartner(user)) {
    return getDirectPermissionKeys(userId)
  }

  if (isTrainingCenter(user)) {
    const trainingCenter = await prisma.users.findUnique({
      where: { id: userId },
      select: { tp_id: true }
    })

    if (!trainingCenter?.tp_id) return []

    const [ownPermissions, trainingPartnerPermissions] = await Promise.all([
      getDirectPermissionKeys(userId),
      getDirectPermissionKeys(Number(trainingCenter.tp_id))
    ])

    const trainingPartnerKeys = new Set(trainingPartnerPermissions)

    return ownPermissions.filter(key => trainingPartnerKeys.has(key))
  }

  return [...PERMISSION_KEYS]
}

export const sessionHasPermission = async (
  session: Session | null | undefined,
  permission: PermissionKey
) => {
  const permissions = await getUserEffectivePermissions(session?.user)

  return permissions.includes(permission)
}

export const sessionHasAnyPermission = async (
  session: Session | null | undefined,
  permissions: PermissionKey[]
) => {
  const effectivePermissions = await getUserEffectivePermissions(session?.user)

  return permissions.some(permission => effectivePermissions.includes(permission))
}

export const getAssignablePermissionKeys = async (session: Session | null | undefined) => {
  if (!session?.user?.id) return []

  if (isAgencyAdmin(session.user)) {
    return [...PERMISSION_KEYS]
  }

  if (isTrainingPartner(session.user)) {
    return getDirectPermissionKeys(Number(session.user.id))
  }

  return []
}

export const getSessionWithPermissions = async () => {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return { session: null, permissions: [] as PermissionKey[] }
  }

  const permissions = await getUserEffectivePermissions(session.user)

  return { session, permissions }
}
