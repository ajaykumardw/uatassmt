import type { ReactNode } from 'react'

import { redirect } from 'next/navigation'

import { getServerSession } from 'next-auth'

import type { Locale } from '@configs/i18n'

import { authOptions } from '@/libs/auth'
import { sessionHasPermission } from '@/libs/permissions'
import { getLocalizedUrl } from '@/utils/i18n'

const CandidatesLayout = async ({ children, params }: { children: ReactNode; params: { lang: Locale } }) => {
  const session = await getServerSession(authOptions)
  const allowed = await sessionHasPermission(session, 'batch')

  if (!allowed) {
    redirect(getLocalizedUrl('/training-center', params.lang))
  }

  return children
}

export default CandidatesLayout
