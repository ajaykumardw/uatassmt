'use client'

// React Imports
import { useEffect, useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'

// MUI Imports
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'

// Third-party Imports
import { format } from 'date-fns'

// Type Imports
import type { batches, exam_sets, schemes, students, users } from '@prisma/client'

import type { Locale } from '@configs/i18n'
import type { QPType } from '@/types/qualification-pack/qpType'

// Component Imports
import SkeletonForm from '@/components/skeleton/SkeletonForm'

// Util Imports
import { formatDate } from '@/utils/formateDate'
import { getLocalizedUrl } from '@/utils/i18n'

// Config Imports
import {
  BatchAcceptanceOptions,
  BatchTypeOptions,
  FundingTypeOptions,
  ModeOfAssessment,
  NSQFAlignedOptions,
  TrainingTypeOptions,
  YesNoOptions
} from '@/configs/customDataConfig'

type SchemeSummary = Pick<schemes, 'id' | 'scheme_name' | 'scheme_code'>

type ExamSetDetails = exam_sets & {
  exam_sets_questions?: unknown[]
}

type BatchDetails = batches & {
  qualification_pack?: QPType | null
  training_partner?: users | null
  training_center?: users | null
  scheme?: SchemeSummary | null
  sub_scheme?: SchemeSummary | null
  assessor?: users | null
  theory_exam_set?: ExamSetDetails | null
  practical_exam_set?: ExamSetDetails | null
  viva_exam_set?: ExamSetDetails | null
  students?: students[] | null
}

type Option = {
  id: string
  label: string
}

const dateTime = (value?: string | Date | null) => {
  if (!value) {
    return '-'
  }

  return formatDate(value)
}

const dateOnly = (value?: string | Date | null) => {
  if (!value) {
    return '-'
  }

  return format(new Date(value), 'dd-MMM-yyyy')
}

const optionLabel = (options: Option[], value?: string | number | null) => {
  if (value === null || value === undefined || value === '') {
    return '-'
  }

  return options.find(option => option.id === value.toString())?.label || value.toString()
}

const marks = (value?: number | string | null) => {
  if (value === null || value === undefined || value === '') {
    return '-'
  }

  return Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

const userName = (user?: users | null) => {
  if (!user) {
    return '-'
  }

  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ')

  return fullName || user.company_name || user.user_name || '-'
}

const InfoItem = ({
  label,
  value,
  fullWidth
}: {
  label: string
  value?: React.ReactNode
  fullWidth?: boolean
}) => (
  <Grid item xs={12} sm={fullWidth ? 12 : 6} md={fullWidth ? 12 : 4}>
    <Typography variant='body2' color='text.secondary'>
      {label}
    </Typography>
    <Typography color='text.primary' className='font-medium break-words'>
      {value === null || value === undefined || value === '' ? '-' : value}
    </Typography>
  </Grid>
)

const SectionCard = ({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}) => (
  <Card>
    <CardHeader title={title} />
    <Divider />
    <CardContent>
      <Grid container spacing={4}>
        {children}
      </Grid>
    </CardContent>
  </Card>
)

const BatchDetailsView = ({ id }: { id: number }) => {
  const pathname = usePathname()
  const { lang: locale } = useParams()

  const isTrainingCenter = pathname.includes('/training-center')

  const [batch, setBatch] = useState<BatchDetails | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchBatch = async () => {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/batches/${id}`)

        if (!res.ok) {
          setBatch(null)

          return
        }

        setBatch(await res.json())
      } catch {
        setBatch(null)
      } finally {
        setLoading(false)
      }
    }

    fetchBatch()
  }, [id])

  if (loading) {
    return <SkeletonForm />
  }

  if (!batch) {
    return (
      <Card>
        <CardContent>
          <Typography>Batch not found.</Typography>
        </CardContent>
      </Card>
    )
  }

  const qp = batch.qualification_pack
  const listPath = isTrainingCenter ? '/training-center/batches/list' : '/batches/list'

  return (
    <Grid container spacing={6}>
      <Grid item xs={12}>
        <Card>
          <CardContent className='flex flex-wrap items-center justify-between gap-4'>
            <div className='flex flex-col gap-1'>
              <Typography variant='h4'>{batch.batch_name || 'Batch'}</Typography>
              <Typography color='text.secondary'>
                {qp?.qualification_pack_name || '-'} {qp?.qualification_pack_id ? `(${qp.qualification_pack_id})` : ''}
              </Typography>
            </div>
            <div className='flex flex-wrap items-center gap-3'>
              <Chip
                label={batch.batch_completed === 1 ? 'Completed' : 'Pending'}
                color={batch.batch_completed === 1 ? 'success' : 'warning'}
                variant='tonal'
              />
              <Button
                component={Link}
                href={getLocalizedUrl(listPath, locale as Locale)}
                variant='tonal'
                color='secondary'
                startIcon={<i className='tabler-arrow-left' />}
              >
                Back
              </Button>
              {batch.batch_completed !== 1 && (
                <Button
                  component={Link}
                  href={getLocalizedUrl(`${isTrainingCenter ? '/training-center/batches' : '/batches'}/edit/${batch.id}`, locale as Locale)}
                  variant='contained'
                  startIcon={<i className='tabler-edit' />}
                >
                  Edit Batch
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12}>
        <SectionCard title='Qualification Details'>
          <InfoItem label='SSC Name' value={qp?.ssc?.ssc_name} />
          <InfoItem label='SSC Code' value={qp?.ssc?.ssc_code} />
          <InfoItem label='Qualification Pack' value={qp?.qualification_pack_name} />
          <InfoItem label='QP Code' value={qp?.qualification_pack_id} />
          <InfoItem label='NSQF Level' value={qp?.nsqf_level} />
          <InfoItem label='Qualification Type' value={qp?.qualification_type} />
          <InfoItem label='Version' value={qp?.version?.version_name || qp?.version?.version_number} />
          <InfoItem label='Total Marks' value={marks(qp?.total_marks)} />
          <InfoItem label='Theory Marks' value={marks(qp?.total_theory_marks)} />
          <InfoItem label='Practical Marks' value={marks(qp?.total_practical_marks)} />
          <InfoItem label='Viva Marks' value={marks(qp?.total_viva_marks)} />
          <InfoItem label='Project Marks' value={marks(qp?.total_project_marks)} />
        </SectionCard>
      </Grid>

      <Grid item xs={12}>
        <SectionCard title='Batch Details'>
          <InfoItem label='Batch Name' value={batch.batch_name} />
          <InfoItem label='Batch Size' value={batch.batch_size} />
          <InfoItem label='Batch Allocated Date' value={dateOnly(batch.batch_allocated_date)} />
          <InfoItem label='Batch Accepted/Rejected' value={optionLabel(BatchAcceptanceOptions, batch.batch_acceptance)} />
          <InfoItem label='Batch Start Date' value={dateOnly(batch.batch_start_date)} />
          <InfoItem label='Batch End Date' value={dateOnly(batch.batch_end_date)} />
          <InfoItem label='Batch Type' value={optionLabel(BatchTypeOptions, batch.batch_type)} />
          <InfoItem label='Is SIDH Batch' value={optionLabel(YesNoOptions, batch.is_sidh_batch)} />
          <InfoItem label='Is NSQF Aligned' value={optionLabel(NSQFAlignedOptions, batch.is_nsqf_aligned)} />
          <InfoItem label='Funding Type' value={optionLabel(FundingTypeOptions, batch.funding_type)} />
          <InfoItem label='Training Type' value={optionLabel(TrainingTypeOptions, batch.training_type)} />
          <InfoItem label='Login Restrict Count' value={batch.login_restrict} />
          <InfoItem label='Batch Status' value={batch.status === 1 ? 'Active' : 'Inactive'} />
          <InfoItem label='Completion Status' value={batch.batch_completed === 1 ? 'Completed' : 'Pending'} />
          <InfoItem label='Hard Copy' value={batch.hard_copy_received === 1 ? 'Received' : 'Not Received'} />
          <InfoItem label='Assessor' value={userName(batch.assessor)} />
          <InfoItem label='Students' value={batch.students?.length ?? 0} />
          <InfoItem label='Created On' value={dateTime(batch.created_at)} />
        </SectionCard>
      </Grid>

      <Grid item xs={12}>
        <SectionCard title='Scheme, Partner & Center'>
          <InfoItem label='Scheme' value={batch.scheme?.scheme_name} />
          <InfoItem label='Sub Scheme' value={batch.sub_scheme?.scheme_name} />
          <InfoItem label='Training Partner' value={batch.training_partner?.company_name || userName(batch.training_partner)} />
          <InfoItem label='Training Center' value={batch.training_center?.company_name || batch.training_center?.user_name} />
          <InfoItem label='Center SPOC Name' value={batch.center_spoc_person_name} />
          <InfoItem label='Center SPOC Email' value={batch.center_spoc_person_email} />
          <InfoItem label='Center SPOC Phone' value={batch.center_spoc_person_phone} />
        </SectionCard>
      </Grid>

      <Grid item xs={12}>
        <SectionCard title='Assessment & Exam Sets'>
          <InfoItem label='Mode Of Assessment' value={optionLabel(ModeOfAssessment, batch.assessment_mode)} />
          <InfoItem label='Assessment Start Date/Time' value={dateTime(batch.assessment_start_datetime)} />
          <InfoItem label='Assessment End Date/Time' value={dateTime(batch.assessment_end_datetime)} />
          <InfoItem
            label='Capture Image'
            value={batch.capture_image_in_seconds ? `Yes (every ${batch.capture_image_in_seconds} seconds)` : 'No'}
          />
          <InfoItem label='Auto Update' value={batch.auto_update === 1 ? 'Enabled' : 'Disabled'} />
          <InfoItem
            label='Theory Exam Set'
            value={
              batch.theory_exam_set
                ? `${batch.theory_exam_set.set_name} (${batch.theory_exam_set.exam_sets_questions?.length ?? 0} questions)`
                : '-'
            }
          />
          <InfoItem
            label='Practical Exam Set'
            value={
              batch.practical_exam_set
                ? `${batch.practical_exam_set.set_name} (${batch.practical_exam_set.exam_sets_questions?.length ?? 0} questions)`
                : '-'
            }
          />
          <InfoItem
            label='Viva Exam Set'
            value={
              batch.viva_exam_set
                ? `${batch.viva_exam_set.set_name} (${batch.viva_exam_set.exam_sets_questions?.length ?? 0} questions)`
                : '-'
            }
          />
          <InfoItem
            label='Question Paper'
            value={
              batch.question_paper ? (
                <a
                  href={`${process.env.NEXT_PUBLIC_APP_URL}/${batch.question_paper}`}
                  target='_blank'
                  rel='noreferrer'
                  className='text-primary'
                >
                  View Question Paper
                </a>
              ) : (
                '-'
              )
            }
          />
          <InfoItem
            label='OMR Sheet'
            value={
              batch.omr_sheet ? (
                <a
                  href={`${process.env.NEXT_PUBLIC_APP_URL}/${batch.omr_sheet}`}
                  target='_blank'
                  rel='noreferrer'
                  className='text-primary'
                >
                  View OMR Sheet
                </a>
              ) : (
                '-'
              )
            }
          />
        </SectionCard>
      </Grid>

      <Grid item xs={12}>
        <SectionCard title='System Information'>
          <InfoItem label='Batch ID' value={batch.id} />
          <InfoItem label='Agency ID' value={batch.agency_id} />
          <InfoItem label='Created By' value={batch.created_by} />
          <InfoItem label='Created At' value={dateTime(batch.created_at)} />
          <InfoItem label='Updated At' value={dateTime(batch.updated_at)} />
        </SectionCard>
      </Grid>
    </Grid>
  )
}

export default BatchDetailsView
