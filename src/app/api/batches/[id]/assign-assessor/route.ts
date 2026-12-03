// Next Imports
import { NextResponse } from 'next/server'


// Data Imports
import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';
import { isTrainingPartner, sessionHasPermission } from '@/libs/permissions';


export async function GET(
  req: Request,
  context: { params: { id: number } }
) {

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const agencyId = Number(session.user.agency_id);
  const userId = Number(session.user.id);
  const isTrainingCenter = session.user.user_type === 'TC';
  const isTP = isTrainingPartner(session.user);
  const id = Number(context.params.id);

  if ((isTrainingCenter || isTP) && !(await sessionHasPermission(session, 'batch'))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const batch = await prisma.batches.findFirst({
    where: {
      id: id,
      agency_id: agencyId,
      ...(isTrainingCenter ? { training_centre_id: userId } : {}),
      ...(isTP ? { training_partner_id: userId } : {})
    },
    include: {
      qualification_pack: true
    }
  })

  // console.log(batch)

  if(batch){
    return NextResponse.json(batch);
  }

  return NextResponse.json({message: "Batch not found!"}, {status: 404});

}


export async function POST(
  req: Request,
  context: { params: { id: number } }
) {

  const id = Number(context.params.id);

  const {assessorId} = await req.json();

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const agencyId = Number(session.user.agency_id);
  const userId = Number(session.user.id);
  const isTrainingCenter = session.user.user_type === 'TC';

  if (isTrainingPartner(session.user)) {
    return NextResponse.json({ message: 'Training partners cannot assign assessors.' }, { status: 403 })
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

    const result = await prisma.batches.update({
      where: {
        id: id
      },
      data: {
        assessor_id: Number(assessorId),
        assessor_assign_datetime: new Date()
      }
    });

    if(result){
      return NextResponse.json({message: 'Assigned Assessor successfully!'})
    }else{
      return NextResponse.json({message: 'Assessor not assigned!'}, {status: 500})
    }
  }else{
    return NextResponse.json({message: 'Batch not found!'}, {status: 404})
  }


}
