// Next Imports
import { NextResponse } from 'next/server'


// Data Imports
import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';
import { isTrainingPartner, sessionHasPermission } from '@/libs/permissions';
import { decrypt, maskAadhaar } from '@/utils/encryption';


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
      qualification_pack: {
        include: {
          ssc: {
            select: {
              id: true,
              ssc_code: true,
              ssc_name: true
            }
          },
          version: true,
          nos: {
            include: {
              pc: true
            }
          }
        }
      },
      theory_exam_set: {
        include: {
          exam_sets_questions: {
            select: {
              questions: {
                select: {
                  pc_questions: {
                    include: {
                      pc: {
                        include: {
                          nos: true
                        }
                      }
                    }
                  }
                }
              }
            }
          },
        }
      },
      practical_exam_set: {
        include: {
          exam_sets_questions: {
            select: {
              questions: {
                select: {
                  pc_questions: {
                    include: {
                      pc: {
                        include: {
                          nos: true
                        }
                      }
                    }
                  }
                }
              }
            }
          },
        }
      },
      viva_exam_set: {
        include: {
          exam_sets_questions: {
            select: {
              questions: {
                select: {
                  pc_questions: {
                    include: {
                      pc: {
                        include: {
                          nos: true
                        }
                      }
                    }
                  }
                }
              }
            }
          },
        }
      },
      students: {
        include: {
          batch: true,
          student_exam_set_results: true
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
      training_partner: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          company_name: true,
          user_name: true
        }
      },
      training_center: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          company_name: true,
          user_name: true
        }
      },
      assessor: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          company_name: true,
          user_name: true
        }
      }
    }
  })

  const batchWithFormattedStudentAadhaar = {
    ...batch,
    students: batch?.students.map(student =>  {
      return {
        ...student,
        aadhaar_no: student.aadhaar_no ? maskAadhaar(decrypt(student.aadhaar_no)) : null
      };
    })
  }

  // console.log(batch)

  if(batch){
    return NextResponse.json(batchWithFormattedStudentAadhaar);
  }

  return NextResponse.json({message: "Batch not found!"}, {status: 404});

}


export async function POST(
  req: Request,
  context: { params: { id: number } }
) {

  const id = Number(context.params.id);

  const data = await req.json();

  const {qpId, theoryExamSetId, practicalExamSetId, vivaExamSetId, batchName, batchSize, scheme, subScheme, trainingPartner, trainingCenter, assessmentStartDate, assessmentEndDate, loginRestrictCount, modeOfAssessment, captureImage, captureImageInSeconds, batchAllocatedDate, batchAcceptance, batchType, isSidhBatch, isNsqfAligned, fundingType, trainingType, batchStartDate, batchEndDate} = data;

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const agencyId = Number(session.user.agency_id);
  const userId = Number(session.user.id);
  const isTrainingCenter = session.user.user_type === 'TC';

  if (isTrainingPartner(session.user)) {
    return NextResponse.json({ message: 'Training partners cannot update batches.' }, { status: 403 })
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
    if (batchExist.batch_completed === 1) {
      return NextResponse.json({ message: 'Completed batches cannot be edited.' }, { status: 400 })
    }

    const result = await prisma.batches.update({
      where: {
        id: id
      },
      data: {
        batch_name: batchName,
        qp_id: Number(qpId),
        theory_exam_set_id: theoryExamSetId ? Number(theoryExamSetId) : null,
        practical_exam_set_id: practicalExamSetId ? Number(practicalExamSetId) : null,
        viva_exam_set_id: vivaExamSetId ? Number(vivaExamSetId) : null,
        scheme_id: Number(scheme),
        sub_scheme_id: Number(subScheme),
        batch_size: batchSize,
        ...(isTrainingCenter
          ? {}
          : {
            training_partner_id: Number(trainingPartner),
            training_centre_id: Number(trainingCenter)
          }),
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
      }
    });

    if(result){
      return NextResponse.json({message: 'Batch updated successfully!'})
    }else{
      return NextResponse.json({message: 'Batch not updated!'}, {status: 500})
    }
  }else{
    return NextResponse.json({message: 'Batch not found!'}, {status: 404})
  }


}
