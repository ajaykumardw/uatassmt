'use client'

import { useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormGroup from '@mui/material/FormGroup'
import Typography from '@mui/material/Typography'

import { toast } from 'react-toastify'

import DialogCloseButton from '@components/dialogs/DialogCloseButton'

type PermissionOption = {
  key: string
  name: string
  module: string
  description?: string | null
}

type PermissionsResponse = {
  target: {
    id: number
    name: string
    user_type: string
    role_id: number | null
  }
  available: string[]
  assigned: string[]
}

type PermissionsDialogProps = {
  open: boolean
  onClose: () => void
  userId: number | null
}

const permissionCatalog: PermissionOption[] = [
  {
    key: 'batch',
    name: 'Batch Module',
    module: 'batch',
    description: 'Manage batches and candidates'
  },
  {
    key: 'report',
    name: 'Report Module',
    module: 'report',
    description: 'View assessment reports'
  }
]

const PermissionsDialog = ({ open, onClose, userId }: PermissionsDialogProps) => {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [targetName, setTargetName] = useState('')
  const [available, setAvailable] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])

  const availableOptions = useMemo(
    () => permissionCatalog.filter(permission => available.includes(permission.key)),
    [available]
  )

  useEffect(() => {
    if (!open || !userId) return

    let isMounted = true

    setLoading(true)
    setAvailable([])
    setSelected([])
    setTargetName('')

    fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/${userId}/permissions`, { cache: 'no-store' })
      .then(async response => {
        const data = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(data?.message || 'Failed to load permissions.')
        }

        return data as PermissionsResponse
      })
      .then(data => {
        if (!isMounted) return

        setTargetName(data.target?.name || '')
        setAvailable(data.available || [])
        setSelected(data.assigned || [])
      })
      .catch(error => {
        if (!isMounted) return

        toast.error(error.message || 'Failed to load permissions.')
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [open, userId])

  const handleToggle = (permission: string) => {
    setSelected(current =>
      current.includes(permission)
        ? current.filter(item => item !== permission)
        : [...current, permission]
    )
  }

  const handleClose = () => {
    if (saving) return

    onClose()
  }

  const handleSave = async () => {
    if (!userId) return

    setSaving(true)

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/${userId}/permissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          permissions: availableOptions.map(permission => permission.key).filter(key => selected.includes(key))
        })
      })

      const data = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(data?.message || 'Failed to update permissions.')
      }

      toast.success(data?.message || 'Permissions updated successfully.')
      onClose()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update permissions.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth='sm' sx={{ '& .MuiDialog-paper': { overflow: 'visible' } }}>
      <DialogCloseButton onClick={handleClose}>
        <i className='tabler-x' />
      </DialogCloseButton>
      <DialogTitle>Assign Permissions</DialogTitle>
      <DialogContent>
        <div className='flex flex-col gap-4'>
          {targetName && (
            <Typography color='text.secondary'>
              Permissions for <strong>{targetName}</strong>
            </Typography>
          )}
          {loading ? (
            <div className='flex items-center justify-center p-6'>
              <CircularProgress size={28} />
            </div>
          ) : availableOptions.length === 0 ? (
            <Alert severity='info'>
              No permissions are available to assign. The agency must first grant module permissions to this training
              partner.
            </Alert>
          ) : (
            <FormGroup>
              {availableOptions.map(permission => (
                <FormControlLabel
                  key={permission.key}
                  control={
                    <Checkbox
                      checked={selected.includes(permission.key)}
                      onChange={() => handleToggle(permission.key)}
                    />
                  }
                  label={
                    <div className='flex flex-col'>
                      <Typography color='text.primary'>{permission.name}</Typography>
                      {permission.description && (
                        <Typography variant='body2' color='text.secondary'>
                          {permission.description}
                        </Typography>
                      )}
                    </div>
                  }
                />
              ))}
            </FormGroup>
          )}
        </div>
      </DialogContent>
      <DialogActions className='flex flex-wrap gap-4'>
        <Button onClick={handleClose} variant='tonal' disabled={saving}>
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          variant='contained'
          disabled={loading || saving || availableOptions.length === 0}
          startIcon={saving ? <CircularProgress size={18} color='inherit' /> : null}
        >
          {saving ? 'Saving...' : 'Save Permissions'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default PermissionsDialog
