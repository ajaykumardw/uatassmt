'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import tableStyles from '@core/styles/table.module.css'

import type { AutoExamSetQuestion } from '@/libs/autoExamSet'

const sortNaturally = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

const getUniqueNosIds = (question: AutoExamSetQuestion) =>
  Array.from(new Set(question.pc.map(pc => pc.nos?.nos_id).filter((nosId): nosId is string => Boolean(nosId)))).sort(sortNaturally)

const getUniquePcIds = (question: AutoExamSetQuestion) =>
  Array.from(new Set(question.pc.map(pc => pc.pc_id).filter(Boolean))).sort(sortNaturally)

const levelProps: Record<string, { label: string; color: 'success' | 'warning' | 'error' | 'default' }> = {
  E: { label: 'Easy', color: 'success' },
  M: { label: 'Medium', color: 'warning' },
  H: { label: 'Hard', color: 'error' }
}

const AutoExamSetPreviewTable = ({ questions }: { questions: AutoExamSetQuestion[] }) => {
  return (
    <div className='overflow-x-auto'>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th>S. No.</th>
            <th>Level</th>
            <th>Marks</th>
            <th>NOS ID</th>
            <th>PC ID</th>
            <th>Question</th>
          </tr>
        </thead>
        {questions.length === 0 ? (
          <tbody>
            <tr>
              <td colSpan={6} className='text-center'>
                No preview generated
              </td>
            </tr>
          </tbody>
        ) : (
          <tbody>
            {questions.map((question, index) => {
              const level = levelProps[question.question_level] || {
                label: question.question_level,
                color: 'default' as const
              }

              const nosIds = getUniqueNosIds(question)
              const pcIds = getUniquePcIds(question)

              return (
                <tr key={question.id}>
                  <td>{index + 1}</td>
                  <td>
                    <Chip variant='tonal' label={level.label} color={level.color} size='small' />
                  </td>
                  <td>{question.marks}</td>
                  <td>
                    {nosIds.length > 0 ? (
                      <div className='flex flex-wrap gap-1'>
                        {nosIds.map(nosId => (
                          <Chip key={nosId} label={nosId} color='info' size='small' variant='tonal' />
                        ))}
                      </div>
                    ) : (
                      <Typography color='text.secondary'>-</Typography>
                    )}
                  </td>
                  <td>
                    {pcIds.length > 0 ? (
                      <div className='flex flex-wrap gap-1'>
                        {pcIds.map(pcId => (
                          <Chip key={pcId} label={pcId} color='primary' size='small' variant='tonal' />
                        ))}
                      </div>
                    ) : (
                      <Typography color='text.secondary'>-</Typography>
                    )}
                  </td>
                  <td>
                    <Typography color='text.primary' className='font-medium'>
                      {question.question}
                    </Typography>
                  </td>
                </tr>
              )
            })}
          </tbody>
        )}
      </table>
    </div>
  )
}

export default AutoExamSetPreviewTable
