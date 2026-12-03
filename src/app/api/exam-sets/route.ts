// Next Imports
import { NextResponse } from 'next/server';

// Data Imports
import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';

import { AutoExamSetError, generateAutoExamSet, validateAutoExamSetSelection } from '@/libs/autoExamSet';

export async function GET(req: Request) {

  const session = await getServerSession(authOptions);
  const agency_id = Number(session?.user?.agency_id)

  const url = new URL(await req.url);
  const setType = url.searchParams.get('setType');

  const whereCondition = {
    agency_id: agency_id,
    set_type: (setType ? setType : 'T') as 'T' | 'P' | 'V',
  };

  const examSets = await prisma.exam_sets.findMany({
    where: whereCondition,
    include: {
      _count: {
        select: {
          batch: true,
          practical_batch: true,
          viva_batch: true
        }
      }
    }
  });

  return NextResponse.json(examSets);
}

export async function POST(req: Request) {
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
    selectedQuestions,
    set_type
  } = await req.json();

  const session = await getServerSession(authOptions);
  const agency_id = Number(session?.user?.agency_id)
  const createdBy = Number(session?.user.id);

  if(mode === 'Manual'){

    const questions = await prisma.questions.findMany({
      where: {
        id: {
          in: selectedQuestions
        }
      },
      select: {
        id: true,
        marks: true
      }
    });

    // const groupedQuestions = questions.reduce((acc, question) => {
    //   const level = question.question_level;
    //   if (!acc[level]) {
    //     acc[level] = 0; // Initialize count for this level
    //   }
    //   acc[level] += 1; // Increment count
    //   return acc;
    // }, {'E': 0, 'M': 0, 'H': 0});

    const result = await prisma.exam_sets.create({
      data: {
        agency_id: agency_id,
        ssc_id: Number(sscId),
        qp_id: Number(qpId),
        set_name: setName,
        set_type: set_type,
        mode: mode,
            total_questions: Number(totalQuestions),
            status: Number(status),
            exam_duration: Number(examDuration),
            question_random: questionRandom ? 1 : 0,
            option_random: optionRandom ? 1 : 0,
            qb_consultation: qbConsultation || 'None',
            created_by: createdBy
          }
        })


        if(result){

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

      return NextResponse.json({message: 'Exam Set created successfully!'})
    }
    else{

      return NextResponse.json({message: 'Exam Set not created!'},{status: 500})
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
        const examSet = await transaction.exam_sets.create({
          data: {
            agency_id: agency_id,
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
            qb_consultation: qbConsultation || 'None',
            created_by: createdBy
          }
        })

        await transaction.exam_sets_questions.createMany({
          data: autoResult.questions.map(question => ({
            agency_id: agency_id,
            exam_set_id: examSet.id,
            question_id: question.id,
            marks: question.marks,
            created_by: createdBy
          }))
        })

        return examSet
      })

      return NextResponse.json({
        message: 'Exam Set created successfully!',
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

      console.error('Error creating auto exam set:', error)

      return NextResponse.json({ message: 'Exam Set not created!' }, { status: 500 })
    }
  }
}
