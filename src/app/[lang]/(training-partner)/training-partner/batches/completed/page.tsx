'use client'

import { useEffect, useState } from 'react'

import TrainingPartnerBatchesList from '@/views/training-partner/batches/list'
import SkeletonTable from '@/components/skeleton/SkeletonTable'

const TrainingPartnerCompletedBatches = () => {
  const [data, setBatches] = useState([])
  const [loading, setLoading] = useState(true)

  const getData = async () => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/batches?completed=true`)

    if (!res.ok) {
      throw new Error('Failed to fetch batches')
    }

    const batchData = await res.json()

    setBatches(batchData)
    setLoading(false)
  }

  useEffect(() => {
    getData()
  }, [])

  if (!loading) {
    return <TrainingPartnerBatchesList tableData={data} title='Completed Batches' />
  }

  return <SkeletonTable />
}

export default TrainingPartnerCompletedBatches
