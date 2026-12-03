// Next Imports
import { NextResponse } from 'next/server'


// Data Imports
import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';
import { isTrainingPartner, sessionHasPermission } from '@/libs/permissions';


// export async function GET(
//   req: Request,
//   context: { params: { id: number } }
// ) {

//   const session = await getServerSession(authOptions);
//   const agencyId = Number(session?.user.agency_id);
//   const id = Number(context.params.id);

//   const batch = await prisma.batches.findFirst({
//     where: {
//       id: id,
//       agency_id: agencyId
//     },
//     include: {
//       qualification_pack: true
//     }
//   })

//   // console.log(batch)

//   if(batch){
//     return NextResponse.json(batch);
//   }

//   return NextResponse.json({message: "Batch not found!"}, {status: 404});

// }


export async function POST(
  req: Request,
  context: { params: { id: number } }
) {

  const id = Number(context.params.id);

  // const {assessorId} = await req.json();

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const agencyId = Number(session.user.agency_id);
  const userId = Number(session.user.id);
  const isTrainingCenter = session.user.user_type === 'TC';

  if (isTrainingPartner(session.user)) {
    return NextResponse.json({ message: 'Training partners cannot remove assessors.' }, { status: 403 })
  }

  if (isTrainingCenter && !(await sessionHasPermission(session, 'batch'))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const batchExist = await prisma.batches.findFirst({
    where: {
      id: id,
      agency_id: agencyId,
      ...(isTrainingCenter ? { training_centre_id: userId, created_by: userId } : {})
    }
  });

  if(batchExist){
    const assessmentStart = batchExist.assessment_start_datetime

    if (assessmentStart && new Date(assessmentStart).getTime() <= Date.now()) {
      return NextResponse.json({ message: 'Assessor can only be removed before batch start.' }, { status: 400 })
    }

    const result = await prisma.batches.update({
      where: {
        id: id
      },
      data: {
        assessor_id: null,
        assessor_assign_datetime: null
      }
    });

    if(result){
      return NextResponse.json({message: 'Removed Assessor successfully!'})
    }else{
      return NextResponse.json({message: 'Assessor not removed!'}, {status: 500})
    }
  }else{
    return NextResponse.json({message: 'Batch not found!'}, {status: 404})
  }


}
