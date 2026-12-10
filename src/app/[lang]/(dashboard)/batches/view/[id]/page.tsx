'use client'

import Grid from '@mui/material/Grid'

import BatchDetailsView from '@/views/batches/view/BatchDetailsView'

const BatchViewApp = ({ params }: { params: { id: string } }) => (
  <Grid item xs={12}>
    <BatchDetailsView id={Number(params.id)} />
  </Grid>
)

export default BatchViewApp
