import type { Prisma } from '@prisma/client'

import prisma from '@/libs/prisma'

export class AutoExamSetError extends Error {
  status = 400
}

export type AutoExamSetQuestion = {
  id: number
  question: string
  marks: number
  question_level: string
  pc: Array<{
    id: number
    pc_id: string
    pc_name: string
    nos: {
      id: number
      nos_id: string
      nos_name: string
    } | null
  }>
}

export type AutoExamSetCounts = {
  E: number
  M: number
  H: number
}

export type AutoExamSetResult = {
  questions: AutoExamSetQuestion[]
  targetMarks: number
  totalMarks: number
  counts: AutoExamSetCounts
}

type AutoExamSetInput = {
  agencyId: number
  sscId: number
  qpId: number
  totalQuestions: number
  easy: number
  medium: number
  hard: number
}

type AutoExamSetSelectionInput = AutoExamSetInput & {
  selectedQuestionIds: number[]
}

const questionSelect = {
  id: true,
  question: true,
  marks: true,
  question_level: true,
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
} satisfies Prisma.questionsSelect

type AutoQuestionRow = Prisma.questionsGetPayload<{ select: typeof questionSelect }>

const formatQuestion = (question: AutoQuestionRow): AutoExamSetQuestion => ({
  id: question.id,
  question: question.question,
  marks: Number(question.marks),
  question_level: question.question_level,
  pc: question.pc_questions.map(row => row.pc)
})

const getCounts = (questions: AutoExamSetQuestion[], counts: AutoExamSetCounts): AutoExamSetCounts => {
  const result = { ...counts }

  questions.forEach(question => {
    const level = question.question_level as keyof AutoExamSetCounts

    if (level in result) {
      result[level] += 1
    }
  })

  return result
}

const getTargetMarks = async (qpId: number) => {
  const qualificationPack = await prisma.qualification_packs.findFirst({
    where: {
      id: qpId
    },
    select: {
      total_theory_marks: true
    }
  })

  if (!qualificationPack) {
    throw new AutoExamSetError('Qualification pack not found.')
  }

  const targetMarks = Number(qualificationPack.total_theory_marks)

  if (!Number.isFinite(targetMarks) || targetMarks <= 0) {
    throw new AutoExamSetError('Qualification pack total theory marks are not configured.')
  }

  if (!Number.isInteger(targetMarks)) {
    throw new AutoExamSetError('Auto mode requires whole-number total theory marks.')
  }

  return targetMarks
}

const getQuestions = async (input: AutoExamSetInput) => {
  const questions = await prisma.questions.findMany({
    where: {
      agency_id: input.agencyId,
      question_type: 'theory',
      pc_questions: {
        some: {
          pc: {
            nos: {
              qualification_packs: {
                some: {
                  id: input.qpId
                }
              }
            }
          }
        }
      }
    },
    select: questionSelect
  })

  return questions.map(formatQuestion)
}

const getSelectedQuestions = async (input: AutoExamSetSelectionInput) => {
  const selectedQuestionIds = new Set(input.selectedQuestionIds.map(Number))
  const questions = await getQuestions(input)

  return questions.filter(question => selectedQuestionIds.has(question.id))
}

const normalizeInput = (input: AutoExamSetInput) => {
  const totalQuestions = Number(input.totalQuestions)
  const easy = Number(input.easy)
  const medium = Number(input.medium)
  const hard = Number(input.hard)

  if (![totalQuestions, easy, medium, hard].every(Number.isInteger)) {
    throw new AutoExamSetError('Question counts must be whole numbers.')
  }

  if (totalQuestions <= 0 || easy < 0 || medium < 0 || hard < 0) {
    throw new AutoExamSetError('Question counts must be greater than or equal to zero.')
  }

  if (easy + medium + hard !== totalQuestions) {
    throw new AutoExamSetError('Easy, Medium and Hard counts must equal Total Questions.')
  }

  return { totalQuestions, easy, medium, hard }
}

const shuffle = <T,>(items: T[]) => {
  const shuffled = [...items]

  for (let index = shuffled.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    const current = shuffled[index]

    shuffled[index] = shuffled[randomIndex]
    shuffled[randomIndex] = current
  }

  return shuffled
}

const buildMarksDp = (questions: AutoExamSetQuestion[], maxCount: number) => {
  const dp: Array<Map<number, AutoExamSetQuestion[]>> = Array.from(
    { length: maxCount + 1 },
    () => new Map<number, AutoExamSetQuestion[]>()
  )

  dp[0].set(0, [])

  for (const question of questions) {
    for (let count = maxCount; count >= 1; count--) {
      const previous = dp[count - 1]
      const current = dp[count]

      for (const [marks, selected] of previous) {
        const nextMarks = marks + question.marks

        if (!current.has(nextMarks)) {
          current.set(nextMarks, [...selected, question])
        }
      }
    }
  }

  return dp
}

const pickExactMarkQuestions = (
  questions: AutoExamSetQuestion[],
  counts: AutoExamSetCounts,
  targetMarks: number
) => {
  const easyQuestions = shuffle(questions.filter(question => question.question_level === 'E'))
  const mediumQuestions = shuffle(questions.filter(question => question.question_level === 'M'))
  const hardQuestions = shuffle(questions.filter(question => question.question_level === 'H'))

  if (easyQuestions.length < counts.E) {
    throw new AutoExamSetError(`Only ${easyQuestions.length} Easy questions are available, but ${counts.E} are required.`)
  }

  if (mediumQuestions.length < counts.M) {
    throw new AutoExamSetError(`Only ${mediumQuestions.length} Medium questions are available, but ${counts.M} are required.`)
  }

  if (hardQuestions.length < counts.H) {
    throw new AutoExamSetError(`Only ${hardQuestions.length} Hard questions are available, but ${counts.H} are required.`)
  }

  const easyDp = buildMarksDp(easyQuestions, counts.E)
  const mediumDp = buildMarksDp(mediumQuestions, counts.M)
  const hardDp = buildMarksDp(hardQuestions, counts.H)

  for (const [easyMarks, easySelection] of easyDp[counts.E]) {
    for (const [mediumMarks, mediumSelection] of mediumDp[counts.M]) {
      const hardMarks = targetMarks - easyMarks - mediumMarks
      const hardSelection = hardDp[counts.H].get(hardMarks)

      if (hardSelection) {
        return [
          ...easySelection,
          ...mediumSelection,
          ...hardSelection
        ]
      }
    }
  }

  throw new AutoExamSetError(
    `Exact ${targetMarks} marks are not possible with the selected Easy, Medium and Hard counts. Please change the counts and try again.`
  )
}

export const generateAutoExamSet = async (input: AutoExamSetInput): Promise<AutoExamSetResult> => {
  const normalized = normalizeInput(input)
  const targetMarks = await getTargetMarks(input.qpId)
  const questions = await getQuestions(input)

  const expectedCounts = {
    E: normalized.easy,
    M: normalized.medium,
    H: normalized.hard
  }

  const selectedQuestions = pickExactMarkQuestions(questions, expectedCounts, targetMarks)
  const totalMarks = selectedQuestions.reduce((sum, question) => sum + question.marks, 0)

  return {
    questions: selectedQuestions,
    targetMarks,
    totalMarks,
    counts: getCounts(selectedQuestions, { E: 0, M: 0, H: 0 })
  }
}

export const validateAutoExamSetSelection = async (
  input: AutoExamSetSelectionInput
): Promise<AutoExamSetResult> => {
  const normalized = normalizeInput(input)
  const targetMarks = await getTargetMarks(input.qpId)
  const selectedQuestionIds = Array.from(new Set(input.selectedQuestionIds.map(Number)))

  if (selectedQuestionIds.length !== normalized.totalQuestions) {
    throw new AutoExamSetError('Selected question count does not match Total Questions.')
  }

  const selectedQuestions = await getSelectedQuestions({
    ...input,
    selectedQuestionIds
  })

  if (selectedQuestions.length !== selectedQuestionIds.length) {
    throw new AutoExamSetError('Some selected questions are invalid for the chosen Qualification Pack.')
  }

  const counts = getCounts(selectedQuestions, { E: 0, M: 0, H: 0 })

  if (
    counts.E !== normalized.easy ||
    counts.M !== normalized.medium ||
    counts.H !== normalized.hard
  ) {
    throw new AutoExamSetError('Selected questions do not match the Easy, Medium and Hard counts.')
  }

  const totalMarks = selectedQuestions.reduce((sum, question) => sum + question.marks, 0)

  if (totalMarks !== targetMarks) {
    throw new AutoExamSetError(
      `Selected questions total ${totalMarks} marks, but the Qualification Pack requires ${targetMarks}.`
    )
  }

  return {
    questions: selectedQuestions,
    targetMarks,
    totalMarks,
    counts
  }
}
