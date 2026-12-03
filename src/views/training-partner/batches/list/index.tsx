'use client'

import Grid from '@mui/material/Grid'

import ReadOnlyBatchesTable from './ReadOnlyBatchesTable'

const TrainingPartnerBatchesList = ({
  tableData,
  title
}: {
  tableData?: any[]
  title?: string
}) => {
  return (
    <Grid container spacing={6}>
      <Grid item xs={12}>
        <ReadOnlyBatchesTable tableData={tableData} title={title} />
      </Grid>
    </Grid>
  )
}

export default TrainingPartnerBatchesList
