// Next Imports
import { NextResponse } from 'next/server';

import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';
import { sessionHasPermission } from '@/libs/permissions';

export async function GET(req: Request) {

  const url = new URL(await req.url);
  const id = url.searchParams.get('batchId');
  const isId = url.searchParams.get('isId');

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

  const batchExist = await prisma.batches.findFirst({
    where: {
      agency_id: agencyId,
      ...(isTrainingCenter ? { training_centre_id: userId } : {}),
      ...(isId && isId == 'true' ? {
        id: Number(id)
      } : {
        batch_name: id?.toString()
      }),
    },
    select: {
      id: true,
      batch_size: true,
      students: {
        select: {
          id: true
        }
      }
    }
  })

  if(batchExist?.batch_size){

    const existingStudents = batchExist?.students.length || 0;

    const allowedStudents = Number(batchExist.batch_size) - existingStudents;

    const totalStudents = existingStudents + allowedStudents;

    const batchSizeNotExceeds = Boolean(totalStudents <= Number(batchExist.batch_size))

    return NextResponse.json({isBatchExist: !!batchExist, batchId: batchExist?.id, batchSize: Number(batchExist.batch_size), existingStudentsCount: batchExist?.students.length, batchSizeNotExceeds});
  }

  return NextResponse.json({isBatchExist: !!batchExist, batchId: batchExist?.id, batchSize: Number(batchExist?.batch_size) });
}
