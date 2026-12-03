'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'

import { toast } from 'react-toastify'

import DialogCloseButton from '@components/dialogs/DialogCloseButton'

import PermissionsDialog from './PermissionsDialog'

type TrainingCenterPermission = {
  key: string
  name: string
}

type TrainingCenter = {
  id: number
  name: string
  user_name: string | null
  email: string
  status: number
  permissions: TrainingCenterPermission[]
}

type TrainingCentersResponse = {
  trainingPartner: {
    id: number
    name: string
    permissions: TrainingCenterPermission[]
  }
  trainingCenters: TrainingCenter[]
}

type TrainingCentersDialogProps = {
  open: boolean
  onClose: () => void
  userId: number | null
}

const TrainingCentersDialog = ({ open, onClose, userId }: TrainingCentersDialogProps) => {
  const [loading, setLoading] = useState(false)
  const [trainingPartnerName, setTrainingPartnerName] = useState('')
  const [trainingPartnerPermissions, setTrainingPartnerPermissions] = useState<TrainingCenterPermission[]>([])
  const [trainingCenters, setTrainingCenters] = useState<TrainingCenter[]>([])
  const [error, setError] = useState('')
  const [permissionsUserId, setPermissionsUserId] = useState<number | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!open || !userId) return

    let isMounted = true

    setLoading(true)
    setTrainingPartnerName('')
    setTrainingPartnerPermissions([])
    setTrainingCenters([])
    setError('')

    fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/${userId}/training-centers`, { cache: 'no-store' })
      .then(async response => {
        const data = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(data?.message || 'Failed to load training centers.')
        }

        return data as TrainingCentersResponse
      })
      .then(data => {
        if (!isMounted) return

        setTrainingPartnerName(data.trainingPartner?.name || '')
        setTrainingPartnerPermissions(data.trainingPartner?.permissions || [])
        setTrainingCenters(data.trainingCenters || [])
      })
      .catch(error => {
        if (!isMounted) return

        const message = error.message || 'Failed to load training centers.'

        setError(message)
        toast.error(message)
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [open, userId, refreshKey])

  return (
    <>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth='md' sx={{ '& .MuiDialog-paper': { overflow: 'visible' } }}>
      <DialogCloseButton onClick={onClose}>
        <i className='tabler-x' />
      </DialogCloseButton>
      <DialogTitle>Training Centers</DialogTitle>
      <DialogContent>
        <div className='flex flex-col gap-4'>
          {trainingPartnerName && (
            <div className='flex flex-col gap-2'>
              <Typography color='text.secondary'>
                Training centers under <strong>{trainingPartnerName}</strong>
              </Typography>
              {!loading && (
                <div className='flex flex-wrap items-center gap-2'>
                  <Typography variant='body2' color='text.secondary'>
                    TP permissions:
                  </Typography>
                  {trainingPartnerPermissions.length ? (
                    trainingPartnerPermissions.map(permission => (
                      <Chip
                        key={permission.key}
                        size='small'
                        variant='tonal'
                        color='success'
                        label={permission.name}
                      />
                    ))
                  ) : (
                    <Typography variant='body2' color='text.secondary'>
                      None assigned by agency
                    </Typography>
                  )}
                </div>
              )}
            </div>
          )}
          {loading ? (
            <div className='flex items-center justify-center p-6'>
              <CircularProgress size={28} />
            </div>
          ) : error ? (
            <Alert severity='error'>{error}</Alert>
          ) : trainingCenters.length === 0 ? (
            <Alert severity='info'>No training centers are linked to this training partner.</Alert>
          ) : (
            <div className='flex flex-col gap-3'>
              {trainingCenters.map(trainingCenter => (
                <div key={trainingCenter.id} className='border rounded p-4 flex flex-col gap-3'>
                  <div className='flex flex-wrap items-start justify-between gap-2'>
                    <div className='flex flex-col gap-1'>
                      <Typography color='text.primary' className='font-medium'>
                        {trainingCenter.name}
                      </Typography>
                      <Typography variant='body2' color='text.secondary'>
                        {trainingCenter.email}
                        {trainingCenter.user_name ? ` • ${trainingCenter.user_name}` : ''}
                      </Typography>
                    </div>
                    <div className='flex flex-wrap items-center gap-2'>
                      <Chip
                        size='small'
                        variant='tonal'
                        color={trainingCenter.status === 1 ? 'success' : 'error'}
                        label={trainingCenter.status === 1 ? 'Active' : 'Inactive'}
                      />
                      {trainingPartnerPermissions.length > 0 && (
                        <Button
                          size='small'
                          variant='tonal'
                          startIcon={<i className='tabler-shield-lock' />}
                          onClick={() => setPermissionsUserId(trainingCenter.id)}
                        >
                          Permissions
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className='flex flex-wrap items-center gap-2'>
                    {trainingCenter.permissions.length ? (
                      trainingCenter.permissions.map(permission => (
                        <Chip
                          key={permission.key}
                          size='small'
                          variant='tonal'
                          color='primary'
                          label={permission.name}
                        />
                      ))
                    ) : (
                      <Typography variant='body2' color='text.secondary'>
                        No permissions assigned
                      </Typography>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
        <DialogActions>
          <Button onClick={onClose} variant='tonal'>
            Close
          </Button>
        </DialogActions>
      </Dialog>
      <PermissionsDialog
        open={permissionsUserId !== null}
        onClose={() => {
          setPermissionsUserId(null)
          setRefreshKey(current => current + 1)
        }}
        userId={permissionsUserId}
      />
    </>
  )
}

export default TrainingCentersDialog
