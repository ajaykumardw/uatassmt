'use client'

import { useEffect, useState } from 'react'

export type PermissionKey = 'batch' | 'report'

const permissionKeys: PermissionKey[] = ['batch', 'report']

const isPermissionKey = (value: string): value is PermissionKey =>
  permissionKeys.includes(value as PermissionKey)

export const usePermissions = () => {
  const [permissions, setPermissions] = useState<PermissionKey[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    fetch(`${process.env.NEXT_PUBLIC_API_URL}/my/permissions`, { cache: 'no-store' })
      .then(async response => {
        if (!response.ok) return null

        return response.json()
      })
      .then(data => {
        if (!isMounted) return

        const nextPermissions = Array.isArray(data?.permissions)
          ? data.permissions.filter((permission: unknown): permission is PermissionKey =>
              typeof permission === 'string' && isPermissionKey(permission)
            )
          : []

        setPermissions(nextPermissions)
      })
      .catch(() => {
        if (isMounted) setPermissions([])
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [])

  const hasPermission = (permission: PermissionKey) => permissions.includes(permission)

  return {
    permissions,
    hasPermission,
    loading
  }
}
