// Next Imports
import { NextResponse } from 'next/server';

import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';
import { sessionHasPermission } from '@/libs/permissions';

export async function GET(req: Request) {

  const url = new URL(await req.url);
  const candidateId = url.searchParams.get('candidateId');

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const agencyId = Number(session.user.agency_id);
  const userId = Number(session.user.id);
  const isTrainingCenter = session.user.user_type === 'TC';

  if (isTrainingCenter && !(await sessionHasPermission(session, 'batch'))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const uniqueEnrollmentNo = await prisma.students.findFirst({
    where: {
      candidate_id: candidateId?.toString(),
      agency_id: agencyId,
      ...(isTrainingCenter ? { batch: { training_centre_id: userId } } : {})
    },
    select: {
      id: true
    }
  })

  return NextResponse.json({isUnique: !uniqueEnrollmentNo});
}
