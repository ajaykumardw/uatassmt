// Next Imports
import Link from 'next/link'

import { getServerSession } from 'next-auth'

// MUI Imports
import Grid from '@mui/material/Grid'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'

// Data Imports
import { authOptions } from '@/libs/auth'
import prisma from '@/libs/prisma'
import { getUserEffectivePermissions } from '@/libs/permissions'
import { STUDENT_RESULT } from '@/configs/customDataConfig'
import BatchesTable from '@/views/agency/dashboard/BatchesTable'

// Util Imports
import { getLocalizedUrl } from '@/utils/i18n'

// Type Imports
import type { Locale } from '@configs/i18n'

const statCards = [
  { key: 'totalBatches', title: 'Total Batches', icon: 'tabler-stack-2', color: 'primary' },
  { key: 'pendingBatches', title: 'Pending Batches', icon: 'tabler-clock', color: 'warning' },
  { key: 'completedBatches', title: 'Completed Batches', icon: 'tabler-circle-check', color: 'success' },
  { key: 'totalCandidates', title: 'Total Candidates', icon: 'tabler-users', color: 'info' }
] as const

const TrainingCenterDashboard = async ({ params }: { params: { lang: Locale } }) => {
  const session = await getServerSession(authOptions)
  const trainingCenterId = Number(session?.user?.id)

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)

  const [
    totalBatches,
    pendingBatches,
    completedBatches,
    totalCandidates,
    todayBatchesDetail,
    thisMonthBatchesDetail
  ] = await Promise.all([
    prisma.batches.count({ where: { training_centre_id: trainingCenterId } }),
    prisma.batches.count({ where: { training_centre_id: trainingCenterId, batch_completed: 0 } }),
    prisma.batches.count({ where: { training_centre_id: trainingCenterId, batch_completed: 1 } }),
    prisma.students.count({ where: { batch: { training_centre_id: trainingCenterId } } }),
    prisma.batches.findMany({
      where: {
        training_centre_id: trainingCenterId,
        deleted_at: null,
        assessment_start_datetime: { gte: startOfToday, lt: endOfToday }
      },
      include: { scheme: true, students: { select: { result: true } }, training_center: { include: { city: true, state: true } } },
      orderBy: { assessment_start_datetime: 'asc' }
    }),
    prisma.batches.findMany({
      where: {
        training_centre_id: trainingCenterId,
        deleted_at: null,
        assessment_start_datetime: { gte: startOfMonth, lt: startOfNextMonth }
      },
      include: { scheme: true, students: { select: { result: true } }, training_center: { include: { city: true, state: true } } },
      orderBy: { assessment_start_datetime: 'asc' }
    })
  ])

  const stats = { totalBatches, pendingBatches, completedBatches, totalCandidates }
  const permissions = await getUserEffectivePermissions(session?.user)
  const canAccessBatches = permissions.includes('batch')
  const canAccessReports = permissions.includes('report')

  const formatBatches = (list: typeof todayBatchesDetail) =>
    list.map(batch => {
      const total = batch.students.length
      const passed = batch.students.filter(student => student.result === STUDENT_RESULT.PASS).length
      const failed = batch.students.filter(student => student.result === STUDENT_RESULT.FAIL).length
      const pending = total - passed - failed
      const trainingCenter = batch.training_center
      const parts = [trainingCenter?.address, trainingCenter?.city?.city_name, trainingCenter?.state?.state_name].filter(Boolean)
      const centerAddress = parts.length ? parts.join(', ') : (trainingCenter?.company_name ?? '')

      return {
        id: batch.id,
        batch_name: batch.batch_name ?? '',
        scheme_name: batch.scheme.scheme_name,
        assessment_date: batch.assessment_start_datetime?.toISOString() ?? null,
        totalStudents: total,
        passedStudents: passed,
        failedStudents: failed,
        pendingStudents: pending,
        passRate: total > 0 ? Math.round((passed / total) * 100) : 0,
        isCompleted: batch.batch_completed === 1,
        center_address: centerAddress
      }
    })

  const todayBatchesTable = formatBatches(todayBatchesDetail)
  const thisMonthBatchesTable = formatBatches(thisMonthBatchesDetail)

  return (
    <Grid container spacing={6}>
      {statCards.map(card => (
        <Grid item xs={12} sm={6} md={3} key={card.key}>
          <Card>
            <CardContent className='flex items-start justify-between gap-4'>
              <div className='flex flex-col gap-1'>
                <Typography color='text.secondary'>{card.title}</Typography>
                <Typography variant='h4'>{stats[card.key]}</Typography>
              </div>
              <div className={`flex items-center justify-center is-12 bs-12 rounded ${card.color}`}>
                <i className={`${card.icon} text-2xl`} />
              </div>
            </CardContent>
          </Card>
        </Grid>
      ))}
      <Grid item xs={12}>
        <Card>
          <CardContent className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
            <div>
              <Typography variant='h5'>Quick actions</Typography>
              <Typography color='text.secondary'>Manage your batches, candidates and assessment reports.</Typography>
            </div>
            <div className='flex flex-wrap gap-3'>
              {canAccessBatches && (
                <>
                  <Button component={Link} href={getLocalizedUrl('/training-center/batches/create', params.lang)} variant='contained' startIcon={<i className='tabler-plus' />}>
                    Create Batch
                  </Button>
                  <Button component={Link} href={getLocalizedUrl('/training-center/candidates', params.lang)} variant='tonal' startIcon={<i className='tabler-users' />}>
                    Candidates
                  </Button>
                </>
              )}
              {canAccessReports && (
                <Button component={Link} href={getLocalizedUrl('/training-center/reports/pc-wise', params.lang)} variant='tonal' startIcon={<i className='tabler-chart-bar' />}>
                  Reports
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </Grid>
      {(canAccessBatches || canAccessReports) && (
        <Grid item xs={12}>
          <BatchesTable
            todayBatches={todayBatchesTable}
            thisMonthBatches={thisMonthBatchesTable}
            batchEditBasePath='training-center/batches/edit'
            canOpenBatch={canAccessBatches}
          />
        </Grid>
      )}
    </Grid>
  )
}

export default TrainingCenterDashboard
