import { NextResponse } from 'next/server'

import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'

import { AutoExamSetError, generateAutoExamSet } from '@/libs/autoExamSet'

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  const agencyId = Number(session?.user?.agency_id)

  if (!session?.user?.id || !agencyId) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()

  try {
    const result = await generateAutoExamSet({
      agencyId,
      sscId: Number(body.sscId),
      qpId: Number(body.qpId),
      totalQuestions: Number(body.totalQuestions),
      easy: Number(body.easy || 0),
      medium: Number(body.medium || 0),
      hard: Number(body.hard || 0)
    })

    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof AutoExamSetError) {
      return NextResponse.json({ message: error.message }, { status: error.status })
    }

    console.error('Error generating auto exam set preview:', error)

    return NextResponse.json({ message: 'Failed to generate auto exam set preview.' }, { status: 500 })
  }
}
