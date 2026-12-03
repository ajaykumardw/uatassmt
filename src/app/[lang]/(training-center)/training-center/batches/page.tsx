"use client"

// Component Imports
import { useEffect, useState } from 'react'

import BatchesList from '@/views/batches/list'
import SkeletonTable from '@/components/skeleton/SkeletonTable'

const TrainingCenterBatches = () => {
  const [data, setBatches] = useState([])
  const [loading, setLoading] = useState(true)

  const getData = async () => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/batches`)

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

  const updateBatchList = () => {
    getData()
  }

  if (!loading) {
    return <BatchesList tableData={data} updateBatchList={updateBatchList} />
  }

  return <SkeletonTable />
}

export default TrainingCenterBatches
