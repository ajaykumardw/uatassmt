// Next Imports
import { NextResponse } from 'next/server';

import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';
import { isTrainingPartner, sessionHasAnyPermission, sessionHasPermission } from '@/libs/permissions';

export async function GET(req: Request) {

  const url = new URL(await req.url);
  const qpId = url.searchParams.get('qpId');
  const tpId = url.searchParams.get('tpId');
  const sscId = url.searchParams.get('sscId');
  const batchIdParam = url.searchParams.get('batchId') || url.searchParams.get('id');
  const batchName = url.searchParams.get('batchName') || url.searchParams.get('batch_name');
  const isToday = url.searchParams.get('today');
  const isCompleted = url.searchParams.get('completed');

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const agencyId = Number(session.user.agency_id);
  const userId = Number(session.user.id);
  const isTrainingCenter = session.user.user_type === 'TC';
  const isTP = isTrainingPartner(session.user);

  if ((isTrainingCenter || isTP) && !(await sessionHasAnyPermission(session, ['batch', 'report']))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const whereCondition: any = {
    ...(isTrainingCenter ? { training_centre_id: userId } : {}),
    ...(isTP ? { training_partner_id: userId } : {}),
    ...(batchIdParam ? { id: Number(batchIdParam) } : {}),
    agency_id: agencyId,
    ...(batchName ? { batch_name: batchName } : {}),
    ...(qpId ? { qp_id: Number(qpId) } : {}),
    ...(tpId && !isTP ? { training_partner_id: Number(tpId) } : {}),
    ...(sscId && !batchName ? { qualification_pack: { ssc_id: Number(sscId) } } : {}),
    ...(isToday && isToday == 'true' ? {
      assessment_start_datetime: {
        gte: new Date(new Date().setHours(0, 0, 0, 0)),
        lte: new Date(new Date().setHours(23, 59, 59, 999))
      }
    } : {}),
    ...(isCompleted ? (isCompleted == 'true' ? { batch_completed: 1 } : { batch_completed: 0 }) : {})
  };

  const batches = await prisma.batches.findMany({
    where: whereCondition,
    select: {
      id: true,
      status: true,
      batch_completed: true,
      batch_name: true,
      batch_size: true,
      assessment_start_datetime: true,
      assessment_end_datetime: true,
      assessor_id: true,
      question_paper: true,
      omr_sheet: true,
      hard_copy_received: true,
      qualification_pack: {
        select: {
          id: true,
          qualification_pack_id: true,
          qualification_pack_name: true,
          ssc: {
            select: {
              id: true,
              ssc_code: true,
              ssc_name: true
            }
          }
        }
      },
      training_partner: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          company_name: true
        }
      },
      training_center: {
        select: {
          user_name: true
        }
      },
      assessor: {
        select: {
          id: true,
          first_name: true,
          last_name: true
        }
      },
      theory_exam_set: {
        select: {
          id: true,
          set_name: true,
          set_type: true,
        }
      },
      practical_exam_set: {
        select: {
          id: true,
          set_name: true,
          set_type: true,
        }
      },
      viva_exam_set: {
        select: {
          id: true,
          set_name: true,
          set_type: true,
        }
      },
      scheme: {
        select: {
          id: true,
          scheme_name: true,
          scheme_code: true
        }
      },
      sub_scheme: {
        select:{
          id: true,
          scheme_name: true,
          scheme_code: true
        }
      },

      // students: true,

      _count: {
        select: {
          students: true
        }
      }
    },
    orderBy: {
      assessment_start_datetime: "desc"
    }
  });

  const path = 'storage/uploads/agency/batches/'

  const optimizedBatches = batches.map(batch => {
    return {
      ...batch,
      question_paper: batch.question_paper ? path + batch.id +"/question-paper/"+batch.question_paper : null,
      omr_sheet: batch.omr_sheet ? path + batch.id + "/omr-sheet/" + batch.omr_sheet : null,
      total_students: batch._count.students || null
    }
  })

  // console.log(batches)

  return NextResponse.json(optimizedBatches);
}

export async function POST(req: Request) {

  const data = await req.json();

  const {qpId, theoryExamSetId, practicalExamSetId, vivaExamSetId, batchName, batchSize, scheme, subScheme, trainingPartner, trainingCenter, assessmentStartDate, assessmentEndDate, loginRestrictCount, modeOfAssessment, captureImage, captureImageInSeconds, batchAllocatedDate, batchAcceptance, batchType, isSidhBatch, isNsqfAligned, fundingType, trainingType, batchStartDate, batchEndDate} = data;

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const createdBy = Number(session.user.id);
  const agencyId = Number(session.user.agency_id);
  const isTrainingCenter = session.user.user_type === 'TC';

  if (isTrainingPartner(session.user)) {
    return NextResponse.json({ message: 'Training partners cannot create batches.' }, { status: 403 })
  }

  if (isTrainingCenter && !(await sessionHasPermission(session, 'batch'))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const trainingCenterUser = isTrainingCenter
    ? await prisma.users.findUnique({
      where: { id: createdBy },
      select: { tp_id: true }
    })
    : null

  const trainingPartnerId = isTrainingCenter
    ? Number(trainingCenterUser?.tp_id)
    : Number(trainingPartner)

  const trainingCentreId = isTrainingCenter ? createdBy : Number(trainingCenter)

  if (!trainingPartnerId || !trainingCentreId) {
    return NextResponse.json({ message: 'Training partner and training center are required.' }, { status: 400 })
  }

  const result = await prisma.batches.create({
    data: {
      batch_name: batchName,
      qp_id: Number(qpId),
      theory_exam_set_id: theoryExamSetId ? Number(theoryExamSetId) : null,
      practical_exam_set_id: practicalExamSetId ? Number(practicalExamSetId) : null,
      viva_exam_set_id: vivaExamSetId ? Number(vivaExamSetId) : null,
      scheme_id: Number(scheme),
      sub_scheme_id: Number(subScheme),
      batch_size: batchSize,
      training_partner_id: trainingPartnerId,
      training_centre_id: trainingCentreId,
      assessment_start_datetime: assessmentStartDate,
      assessment_end_datetime: assessmentEndDate,
      login_restrict: Number(loginRestrictCount),
      assessment_mode: Number(modeOfAssessment),
      capture_image_in_seconds: captureImage ? Number(captureImageInSeconds) : null,
      batch_allocated_date: batchAllocatedDate || null,
      batch_acceptance: batchAcceptance || null,
      batch_type: batchType || null,
      is_sidh_batch: isSidhBatch || null,
      is_nsqf_aligned: isNsqfAligned || null,
      funding_type: fundingType || null,
      training_type: trainingType || null,
      batch_start_date: batchStartDate || null,
      batch_end_date: batchEndDate || null,
      agency_id: agencyId,
      created_by: createdBy,
    }
  });

  if(result){
    return NextResponse.json({message: 'Batch created successfully!'})
  }else{
    return NextResponse.json({message: 'Batch not created!'}, {status: 500})
  }


}
