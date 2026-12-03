'use client'

import { useEffect, useState } from 'react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'

import SkeletonForm from '@/components/skeleton/SkeletonForm'

const TrainingPartnerBatchDetail = ({ params }: { params: { id: string } }) => {
  const [batch, setBatch] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchBatch = async () => {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/batches/${params.id}`)

        if (!res.ok) {
          setBatch(null)
        } else {
          const data = await res.json()

          setBatch(data)
        }
      } catch {
        setBatch(null)
      } finally {
        setLoading(false)
      }
    }

    fetchBatch()
  }, [params.id])

  if (loading) return <SkeletonForm />

  if (!batch) {
    return (
      <Card>
        <CardContent>
          <Typography>Batch not found.</Typography>
        </CardContent>
      </Card>
    )
  }

  return (
    <Grid container spacing={6}>
      <Grid item xs={12}>
        <Card>
          <CardContent className='flex flex-col gap-4'>
            <div className='flex flex-wrap items-center justify-between gap-4'>
              <div>
                <Typography variant='h4'>{batch.batch_name || 'Batch'}</Typography>
                <Typography color='text.secondary'>
                  {batch.scheme?.scheme_name || '-'} • {batch.training_center?.company_name || batch.training_center?.user_name || '-'}
                </Typography>
              </div>
              <Chip
                label={batch.batch_completed === 1 ? 'Completed' : 'Pending'}
                color={batch.batch_completed === 1 ? 'success' : 'warning'}
                variant='tonal'
              />
            </div>
            <Grid container spacing={4}>
              <Grid item xs={12} sm={6} md={3}>
                <Typography color='text.secondary'>Batch Size</Typography>
                <Typography>{batch.batch_size ?? '-'}</Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography color='text.secondary'>Students</Typography>
                <Typography>{batch.students?.length ?? 0}</Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography color='text.secondary'>Start</Typography>
                <Typography>{batch.assessment_start_datetime || '-'}</Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography color='text.secondary'>End</Typography>
                <Typography>{batch.assessment_end_datetime || '-'}</Typography>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  )
}

export default TrainingPartnerBatchDetail
