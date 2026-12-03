import type { exam_sets } from '@prisma/client'

type ExamSetBatchCounts = {
  batch?: number
  practical_batch?: number
  viva_batch?: number
}

export const isAssignedToBatch = (examSet: exam_sets) => {
  const counts = (examSet as exam_sets & { _count?: ExamSetBatchCounts })._count || {}

  return Boolean(
    (counts.batch || 0) +
      (counts.practical_batch || 0) +
      (counts.viva_batch || 0)
  )
}
