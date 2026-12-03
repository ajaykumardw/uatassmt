// Next Imports
import { NextResponse } from 'next/server'

// Data Imports
import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';

import { AutoExamSetError, generateAutoExamSet, validateAutoExamSetSelection } from '@/libs/autoExamSet';

export async function GET(
  req: Request,
  context: { params: { id: number } }
) {

  const session = await getServerSession(authOptions);
  const agency_id = Number(session?.user?.agency_id);
  const id = Number(context.params.id);

  const examSets = await prisma.exam_sets.findUnique({
    where:{
      id: id,
      agency_id: agency_id
    },
    include: {
      qp: {
        select: {
          total_theory_marks: true
        }
      },
      exam_sets_questions: {
        include: {
          questions: {
            select: {
              id: true,
              question: true,
              question_level: true,
              marks: true,
              pc_questions: {
                select: {
                  pc: {
                    select: {
                      id: true,
                      pc_id: true,
                      pc_name: true,
                      nos: {
                        select: {
                          id: true,
                          nos_id: true,
                          nos_name: true
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        orderBy: {
          id: 'asc'
        }
      }
    }
  });

  return NextResponse.json(examSets);
}

export async function POST(
  req: Request,
  context: { params: { id: number } }
) {
  const id = Number(context.params.id);

  const {
    sscId,
    qpId,
    setName,
    mode,
    totalQuestions,
    status,
    examDuration,
    easy,
    medium,
    hard,
    questionRandom,
    optionRandom,
    qbConsultation,
    selectedQuestions
  } = await req.json();

  const session = await getServerSession(authOptions);
  const agency_id = Number(session?.user?.agency_id)
  const createdBy = Number(session?.user.id);

  const existingExamSet = await prisma.exam_sets.findUnique({
    where: {
      id: id,
      agency_id: agency_id
    },
    include: {
      exam_sets_questions: true
    }
  })

  if(existingExamSet){

    const assignedBatchCount = await prisma.batches.count({
      where: {
        OR: [
          { theory_exam_set_id: id },
          { practical_exam_set_id: id },
          { viva_exam_set_id: id }
        ]
      }
    })

    if (assignedBatchCount > 0) {
      return NextResponse.json(
        { message: 'Exam set assigned to a batch cannot be edited.' },
        { status: 403 }
      )
    }

    if(mode === 'Manual'){

      const existingQuestions = existingExamSet?.exam_sets_questions.map(q => q.question_id) || [];

      // Determine which questions to add
      const questionsToAdd = selectedQuestions.filter((id: number) => !existingQuestions.includes(id));

      // Determine which questions to remove
      const questionsToRemove = existingQuestions.filter(id => !selectedQuestions.includes(id));

      // Fetch details for questions to be added
      const questions = await prisma.questions.findMany({
        where: {
          id: {
            in: questionsToAdd
          }
        },
        select: {
          id: true,
          marks: true
        }
      });

      // Update the exam set
      const result = await prisma.exam_sets.update({
        where: {
          id: id,
          agency_id: agency_id
        },
        data: {
          ssc_id: Number(sscId),
          qp_id: Number(qpId),
          set_name: setName,
          mode: mode,
          total_questions: Number(totalQuestions),
          status: Number(status),
          exam_duration: Number(examDuration),
          question_random: questionRandom ? 1 : 0,
          option_random: optionRandom ? 1 : 0,
          qb_consultation: qbConsultation || 'None',
        }
      });

      if (result) {
        // Add new questions to the exam set
        for (const question of questions) {
          await prisma.exam_sets_questions.create({
            data: {
              agency_id: agency_id,
              exam_set_id: result.id,
              question_id: question.id,
              marks: question.marks,  // Use the individual marks here
              created_by: createdBy
            }
          });
        }

        // Remove questions that are no longer selected
        for (const questionId of questionsToRemove) {
          await prisma.exam_sets_questions.deleteMany({
            where: {
              exam_set_id: result.id,
              question_id: questionId
            }
          });
        }

        return NextResponse.json({ message: 'Exam Set updated successfully!' });
      } else {
        return NextResponse.json({ message: 'Exam Set not updated!' }, { status: 500 });
      }

    }else if(mode === 'Auto'){
      try {
        const autoInput = {
          agencyId: agency_id,
          sscId: Number(sscId),
          qpId: Number(qpId),
          totalQuestions: Number(totalQuestions),
          easy: Number(easy || 0),
          medium: Number(medium || 0),
          hard: Number(hard || 0)
        }

        const selectedQuestionIds = Array.isArray(selectedQuestions)
          ? selectedQuestions.map(Number).filter(Number.isFinite)
          : []

        const autoResult = selectedQuestionIds.length > 0
          ? await validateAutoExamSetSelection({
            ...autoInput,
            selectedQuestionIds
          })
          : await generateAutoExamSet(autoInput)

        const result = await prisma.$transaction(async transaction => {
          const updatedExamSet = await transaction.exam_sets.update({
            where: {
              id: id,
              agency_id: agency_id
            },
            data: {
              ssc_id: Number(sscId),
              qp_id: Number(qpId),
              set_name: setName,
              set_type: 'T',
              mode: mode,
              total_questions: Number(totalQuestions),
              status: Number(status),
              exam_duration: Number(examDuration),
              question_levels: autoResult.counts,
              question_random: questionRandom ? 1 : 0,
              option_random: optionRandom ? 1 : 0,
              qb_consultation: qbConsultation || 'None'
            }
          })

          await transaction.exam_sets_questions.deleteMany({
            where: {
              exam_set_id: id,
              agency_id: agency_id
            }
          })

          await transaction.exam_sets_questions.createMany({
            data: autoResult.questions.map(question => ({
              agency_id: agency_id,
              exam_set_id: id,
              question_id: question.id,
              marks: question.marks,
              created_by: createdBy
            }))
          })

          return updatedExamSet
        })

        return NextResponse.json({
          message: 'Exam Set updated successfully!',
          data: {
            id: result.id,
            questions: autoResult.questions,
            totalMarks: autoResult.totalMarks,
            targetMarks: autoResult.targetMarks
          }
        })
      } catch (error) {
        if (error instanceof AutoExamSetError) {
          return NextResponse.json({ message: error.message }, { status: error.status })
        }

        console.error('Error updating auto exam set:', error)

        return NextResponse.json({ message: 'Exam Set not updated!' }, { status: 500 })
      }
    }
  } else {
    return NextResponse.json({message: "Exam set not found."}, {status: 404});
  }

}
