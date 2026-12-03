'use client'

// React Imports
import { useEffect, useState, useMemo } from 'react'

// Next Imports
// import { useParams } from 'next/navigation'

// MUI Imports
import Card from '@mui/material/Card'
import CardHeader from '@mui/material/CardHeader'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'

import { CircularProgress } from '@mui/material'

// import { styled } from '@mui/material/styles'

import TablePagination from '@mui/material/TablePagination'
import type { TextFieldProps } from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'

// Third-party Imports
import classnames from 'classnames'

import { rankItem } from '@tanstack/match-sorter-utils'

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getFilteredRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFacetedMinMaxValues,
  getPaginationRowModel,
  getSortedRowModel
} from '@tanstack/react-table'

import type { ColumnDef, FilterFn } from '@tanstack/react-table'

// import type { RankingInfo } from '@tanstack/match-sorter-utils'

// Type Imports
import type { batches, schemes, students } from '@prisma/client'

import { toast } from 'react-toastify'

import { format } from 'date-fns'


// Component Imports
import TableFilters from './TableFilters'
import TablePaginationComponent from '@components/TablePaginationComponent'
import CustomTextField from '@core/components/mui/TextField'

// Util Imports


// Style Imports
import tableStyles from '@core/styles/table.module.css'


import type { QPType } from '@/types/qualification-pack/qpType'
import type { UsersType } from '@/types/users/usersType'
import { MenuProps, TableRowLimit } from '@/configs/customDataConfig'

// import ImportStudents from './ImportStudents'


// declare module '@tanstack/table-core' {
//   interface FilterFns {
//     fuzzy: FilterFn<unknown>
//   }
//   interface FilterMeta {
//     itemRank: RankingInfo
//   }
// }

type BatchesTypeWithAction = batches & {
  action?: string
  qualification_pack: QPType
  training_partner: UsersType
  training_center: UsersType
  scheme: schemes
  sub_scheme: schemes
  students?: students[]
  assessor: UsersType

  // role: role
}

// Styled Components
// const Icon = styled('i')({})

const fuzzyFilter: FilterFn<any> = (row, columnId, value, addMeta) => {
  // Rank the item
  const itemRank = rankItem(row.getValue(columnId), value)

  // Store the itemRank info
  addMeta({
    itemRank
  })

  // Return if the item should be filtered in/out
  return itemRank.passed
}

const DebouncedInput = ({
  value: initialValue,
  onChange,
  debounce = 500,
  ...props
}: {
  value: string | number
  onChange: (value: string | number) => void
  debounce?: number
} & Omit<TextFieldProps, 'onChange'>) => {
  // States
  const [value, setValue] = useState(initialValue)

  useEffect(() => {
    setValue(initialValue)
  }, [initialValue])

  useEffect(() => {
    const timeout = setTimeout(() => {
      onChange(value)
    }, debounce)

    return () => clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return <CustomTextField {...props} value={value} onChange={e => setValue(e.target.value)} />
}

// Vars
// const userRoleObj: UserRoleType = {
//   admin: { icon: 'tabler-crown', color: 'error' },
//   author: { icon: 'tabler-device-desktop', color: 'warning' },
//   editor: { icon: 'tabler-edit', color: 'info' },
//   'Assessor': { icon: 'tabler-chart-pie', color: 'success' },
//   subscriber: { icon: 'tabler-user', color: 'primary' }
// }
// const userRoleObj: UserRoleType = {
//   1: { icon: 'tabler-school', color: 'info' },
//   2: { icon: 'tabler-heart-handshake', color: 'warning' },
// }

// const userStatusObj: UserStatusType = {
//   1: 'success',
//   0: 'warning',
// }


// const userShowStatusObj: UserShowStatusType = {

//   1: 'Active',

//   0: 'Inactive'

// }


// Column Definitions
const canRemoveAssessor = (assessmentStart?: string | Date | null) =>
  !assessmentStart || new Date(assessmentStart).getTime() > Date.now()

const columnHelper = createColumnHelper<BatchesTypeWithAction>()

const AssignedBatchesListTable = ({ tableData, updateBatchList }: { tableData?: batches[], assessorData: UsersType[], updateBatchList: () => void }) => {

  // States
  // const [addUserOpen, setAddUserOpen] = useState(false)

  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [rowSelection, setRowSelection] = useState({})

  // const [singleBatch, setSingleBatch] = useState<BatchesTypeWithAction | null>(null);


  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [data, setData] = useState(...[tableData])
  const [globalFilter, setGlobalFilter] = useState('')

  // Hooks
  // const { lang: locale } = useParams()


  useEffect(() => {

    // Check for a notification message from localStorage or other storage
    const message = localStorage.getItem('formSubmitMessage');

    if (message) {
      toast.success(message,{
        hideProgressBar: false
      });
      localStorage.removeItem('formSubmitMessage');
    }
  }, []);


  const handleRemoveAssessor = async (batchId: any) => {

    setLoadingId(batchId)

    try {

      if (batchId) {

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/batches/${batchId}/remove-assessor`, {

          method: 'POST',

          headers: {

            'Content-Type': 'application/json'

          },

          body: JSON.stringify(data)

        });

        if (res.ok) {
          // reset();
          updateBatchList();
          toast.success('Assessor has been removed successfully!', {
            hideProgressBar: false
          });
          setLoadingId(null);
        } else {
          toast.error('Assessor not removed. Something went wrong here!', {
            hideProgressBar: false
          });
          setLoadingId(null);
        }

      }else{
        toast.error('Batch ID not found!', {
          hideProgressBar: false
        });
        setLoadingId(null);
      }

    } catch (error) {
      toast.error('Something went wrong!', {
        hideProgressBar: false
      });
      setLoadingId(null);
    }


    // setSingleBatch(batch);

    // setAssignAssessorOpen(!assignAssessorOpen);

  }


  const columns = useMemo<ColumnDef<BatchesTypeWithAction, any>[]>(
    () => [
      {
        id: 'serialNumber', // Serial number column
        header: 'S.No.',
        cell: ({ row }) => <Typography>{row.index + 1}</Typography>
      },
      columnHelper.accessor('qualification_pack.ssc.ssc_code', {
        header: () => (
          <div className='flex items-center gap-4'>
            <div className='flex flex-col'>
              <Typography color='text.primary' >
                SSC Code
              </Typography>
              <Typography variant='body2'>Job Roles</Typography>
            </div>
          </div>
        ),
        cell: ({ row }) => (
          <div className='flex items-center gap-4'>
            {/* {getAvatar({ avatar: row.original.avatar ? `/uploads/agency/users/${row.original.id}/${row.original.avatar}` : '', first_name: (row.original.first_name || '') + ' ' + (row.original.last_name || '') })} */}
            <div className='flex flex-col'>
              <Typography color='text.primary' >
                {row.original.qualification_pack.ssc.ssc_code}
              </Typography>
              <Typography variant='body2'>{row.original.qualification_pack.qualification_pack_name}</Typography>
            </div>
          </div>
        )
      }),
      columnHelper.accessor('batch_name', {
        header: 'Batch Name',
        cell: ({ row }) => (
          <Typography color='text.primary' className='font-medium'>
            {row.original.batch_name}
          </Typography>
        )
      }),
      columnHelper.accessor('assessor.first_name', {
        header: 'Assessor',
        cell: ({ row }) => (
          <Typography color='text.primary' className='font-medium'>
            {row.original.assessor.first_name} {row.original.assessor.last_name}
          </Typography>
        )
      }),
      columnHelper.accessor('assessment_start_datetime', {
        header: () => (
          <div className='flex items-center gap-4'>
            <div className='flex flex-col'>
              <Typography color='text.primary'>
                Start Date
              </Typography>
              <Typography variant='body2'>(dd-mm-yy)</Typography>
            </div>
          </div>
        ),
        cell: ({ row }) => (
          <Typography color='text.primary' className='font-medium'>
            {row.original.assessment_start_datetime && format(row.original.assessment_start_datetime, 'd-MMM-yy hh:mm a')}
          </Typography>
        )
      }),
      columnHelper.accessor('assessment_end_datetime', {
        header: () => (
          <div className='flex items-center gap-4'>
            <div className='flex flex-col'>
              <Typography color='text.primary'>
                End Date
              </Typography>
              <Typography variant='body2'>(dd-mm-yy)</Typography>
            </div>
          </div>
        ),
        cell: ({ row }) => (
          <Typography color='text.primary' className='font-medium'>
            {row.original.assessment_end_datetime && format(row.original.assessment_end_datetime, 'd-MMM-yy hh:mm a')}
          </Typography>
        )
      }),
      columnHelper.accessor('action', {
        header: 'Action',
        cell: ({row}) => canRemoveAssessor(row.original.assessment_start_datetime) ? (
          <Button
            variant='tonal'
            size='small'
            color='error'
            onClick={() => handleRemoveAssessor(row.original.id)}
            className='is-full sm:is-auto'
            disabled={loadingId === row.original.id}
          >
            {loadingId === row.original.id ? <CircularProgress size={20} color='inherit' /> : 'Unassign'}
          </Button>
        ) : null,
        enableSorting: false
      })
    ],

    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loadingId]
  )

  const table = useReactTable({
    data: data as batches[],
    columns,
    filterFns: {
      fuzzy: fuzzyFilter
    },
    state: {
      rowSelection,
      globalFilter
    },
    initialState: {
      pagination: {
        pageSize: TableRowLimit.pageSize
      }
    },
    enableRowSelection: true, //enable row selection for all rows
    // enableRowSelection: row => row.original.age > 18, // or enable row selection conditionally per row
    globalFilterFn: fuzzyFilter,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    onGlobalFilterChange: setGlobalFilter,
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getFacetedMinMaxValues: getFacetedMinMaxValues()
  })

  // if (showImportStudents) {
  //   return <ImportStudents onBack={() => {setShowImportStudents(false); updateBatchList()}} />;
  // }

  return (
    <>
      <Card>
        <CardHeader title='Filters' className='pbe-4' />
        <TableFilters setData={setData} tableData={tableData} />
        <div className='flex justify-between flex-col items-start md:flex-row md:items-center p-6 border-bs gap-4'>
          <CustomTextField
            select
            value={table.getState().pagination.pageSize}
            onChange={e => table.setPageSize(Number(e.target.value))}
            className='is-[70px]'
            SelectProps={{ MenuProps }}
          >
            {TableRowLimit && TableRowLimit.rowLimit.length > 0 && TableRowLimit.rowLimit.map((limit, index) => (
              <MenuItem key={index} value={limit}>{limit}</MenuItem>
            ))}
          </CustomTextField>
          <div className='flex flex-col sm:flex-row is-full sm:is-auto items-start sm:items-center gap-4'>
            <DebouncedInput
              value={globalFilter ?? ''}
              onChange={value => setGlobalFilter(String(value))}
              placeholder='Search Batch'
              className='is-full sm:is-auto'
            />
            <Button
              color='secondary'
              variant='tonal'
              startIcon={<i className='tabler-upload' />}
              className='is-full sm:is-auto'
            >
              Export
            </Button>
          </div>
        </div>
        <div className='overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead>
              {table.getHeaderGroups().map(headerGroup => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map(header => (
                    <th key={header.id}>
                      {header.isPlaceholder ? null : (
                        <>
                          <div
                            className={classnames({
                              'flex items-center': header.column.getIsSorted(),
                              'cursor-pointer select-none': header.column.getCanSort()
                            })}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {{
                              asc: <i className='tabler-chevron-up text-xl' />,
                              desc: <i className='tabler-chevron-down text-xl' />
                            }[header.column.getIsSorted() as 'asc' | 'desc'] ?? null}
                          </div>
                        </>
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            {table.getFilteredRowModel().rows.length === 0 ? (
              <tbody>
                <tr>
                  <td colSpan={table.getVisibleFlatColumns().length} className='text-center'>
                    No data available
                  </td>
                </tr>
              </tbody>
            ) : (
              <tbody>
                {table
                  .getRowModel()
                  .rows.slice(0, table.getState().pagination.pageSize)
                  .map(row => {
                    return (
                      <tr key={row.id} className={classnames({ selected: row.getIsSelected() })}>
                        {row.getVisibleCells().map(cell => (
                          <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                        ))}
                      </tr>
                    )
                  })}
              </tbody>
            )}
          </table>
        </div>
        <TablePagination
          component={() => <TablePaginationComponent table={table} />}
          count={table.getFilteredRowModel().rows.length}
          rowsPerPage={table.getState().pagination.pageSize}
          page={table.getState().pagination.pageIndex}
          onPageChange={(_, page) => {
            table.setPageIndex(page)
          }}
        />
      </Card>
      {/* <AssignAssessorDialog batch={singleBatch} open={assignAssessorOpen} handleClose={() => {setAssignAssessorOpen(!assignAssessorOpen); setSingleBatch(null)}} updateBatchList={updateBatchList} data={assessorData}/> */}
    </>
  )
}

export default AssignedBatchesListTable
