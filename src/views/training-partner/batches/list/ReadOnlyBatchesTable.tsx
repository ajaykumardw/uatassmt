'use client'

import { useEffect, useMemo, useState } from 'react'
import type { ComponentProps } from 'react'

import Card from '@mui/material/Card'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import TablePagination from '@mui/material/TablePagination'
import Typography from '@mui/material/Typography'

import classnames from 'classnames'

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable
} from '@tanstack/react-table'
import type { ColumnDef, FilterFn } from '@tanstack/react-table'

import { rankItem } from '@tanstack/match-sorter-utils'

import { format } from 'date-fns'

import TableFilters from '@/views/batches/list/TableFilters'
import TablePaginationComponent from '@components/TablePaginationComponent'
import CustomTextField from '@core/components/mui/TextField'

import { MenuProps, TableRowLimit } from '@/configs/customDataConfig'

import tableStyles from '@core/styles/table.module.css'

type BatchRow = {
  id: number
  batch_name?: string | null
  batch_size?: number | null
  total_students?: number | null
  assessment_start_datetime?: string | null
  assessment_end_datetime?: string | null
  batch_completed?: number | null
  created_by?: number | null
  qualification_pack?: {
    qualification_pack_id?: string | null
    ssc?: {
      ssc_code?: string | null
    } | null
  } | null
  training_partner?: {
    company_name?: string | null
  } | null
  training_center?: {
    user_name?: string | null
    company_name?: string | null
  } | null
  assessor?: {
    first_name?: string | null
    last_name?: string | null
  } | null
  theory_exam_set?: {
    set_name?: string | null
  } | null
  practical_exam_set?: {
    set_name?: string | null
  } | null
  viva_exam_set?: {
    set_name?: string | null
  } | null
  scheme?: {
    scheme_name?: string | null
  } | null
}

const fuzzyFilter: FilterFn<any> = (row, columnId, value, addMeta) => {
  const itemRank = rankItem(row.getValue(columnId), value)

  addMeta({ itemRank })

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
} & Omit<ComponentProps<typeof CustomTextField>, 'onChange'>) => {
  const [value, setValue] = useState(initialValue)

  useEffect(() => {
    setValue(initialValue)
  }, [initialValue])

  useEffect(() => {
    const timeout = setTimeout(() => {
      onChange(value)
    }, debounce)

    return () => clearTimeout(timeout)
  }, [value, debounce, onChange])

  return <CustomTextField {...props} value={value} onChange={event => setValue(event.target.value)} />
}

const columnHelper = createColumnHelper<BatchRow>()

const ReadOnlyBatchesTable = ({
  tableData,
  title = 'Batches'
}: {
  tableData?: BatchRow[]
  title?: string
}) => {
  const [data, setData] = useState<BatchRow[]>(tableData ?? [])
  const [globalFilter, setGlobalFilter] = useState('')

  useEffect(() => {
    setData(tableData ?? [])
  }, [tableData])

  const columns = useMemo<ColumnDef<BatchRow, any>[]>(
    () => [
      {
        id: 'serialNumber',
        header: 'S.No.',
        cell: ({ row }) => <Typography>{row.index + 1}</Typography>
      },
      columnHelper.accessor('qualification_pack.ssc.ssc_code', {
        header: 'SSC Code / QP ID',
        cell: ({ row }) => (
          <div className='flex flex-col'>
            <Typography color='text.primary'>{row.original.qualification_pack?.ssc?.ssc_code || '-'}</Typography>
            <Typography variant='body2'>{row.original.qualification_pack?.qualification_pack_id || '-'}</Typography>
          </div>
        )
      }),
      columnHelper.accessor('batch_name', {
        header: 'Batch Name',
        cell: ({ row }) => (
          <Typography color='text.primary' className='font-medium'>
            {row.original.batch_name || '-'}
          </Typography>
        )
      }),
      columnHelper.accessor('batch_size', {
        header: 'Batch Size',
        cell: ({ row }) => <Typography color='text.primary'>{row.original.batch_size ?? '-'}</Typography>
      }),
      columnHelper.accessor('total_students', {
        header: 'Students',
        cell: ({ row }) => <Typography color='text.primary'>{row.original.total_students ?? 0}</Typography>
      }),
      columnHelper.accessor('training_partner.company_name', {
        header: 'Training Partner',
        cell: ({ row }) => <Typography color='text.primary'>{row.original.training_partner?.company_name || '-'}</Typography>
      }),
      columnHelper.accessor('training_center.user_name', {
        header: 'Center',
        cell: ({ row }) => (
          <Typography color='text.primary'>
            {row.original.training_center?.company_name || row.original.training_center?.user_name || '-'}
          </Typography>
        )
      }),
      columnHelper.accessor('assessor.first_name', {
        header: 'Assessor',
        cell: ({ row }) => (
          <Typography color='text.primary'>
            {row.original.assessor
              ? `${row.original.assessor.first_name || ''} ${row.original.assessor.last_name || ''}`.trim() || '-'
              : '-'}
          </Typography>
        )
      }),
      columnHelper.accessor('theory_exam_set.set_name', {
        header: 'Theory / Practical / Viva',
        cell: ({ row }) => (
          <Typography color='text.primary'>
            {[row.original.theory_exam_set?.set_name, row.original.practical_exam_set?.set_name, row.original.viva_exam_set?.set_name]
              .filter(Boolean)
              .join(' / ') || '-'}
          </Typography>
        )
      }),
      columnHelper.accessor('assessment_start_datetime', {
        header: 'Start Date Time',
        cell: ({ row }) => (
          <Typography color='text.primary' className='font-medium'>
            {row.original.assessment_start_datetime
              ? format(new Date(row.original.assessment_start_datetime), 'd-MMM-y K:mm a')
              : '-'}
          </Typography>
        )
      }),
      columnHelper.accessor('assessment_end_datetime', {
        header: 'End Date Time',
        cell: ({ row }) => (
          <Typography color='text.primary' className='font-medium'>
            {row.original.assessment_end_datetime
              ? format(new Date(row.original.assessment_end_datetime), 'd-MMM-y K:mm a')
              : '-'}
          </Typography>
        )
      }),
      columnHelper.accessor('scheme.scheme_name', {
        header: 'Scheme',
        cell: ({ row }) => <Typography color='text.primary'>{row.original.scheme?.scheme_name || '-'}</Typography>
      }),
      columnHelper.accessor('batch_completed', {
        header: 'Status',
        cell: ({ row }) => (
          <Chip
            label={row.original.batch_completed === 1 ? 'Completed' : 'Pending'}
            color={row.original.batch_completed === 1 ? 'success' : 'warning'}
            variant='tonal'
          />
        ),
        enableSorting: false
      })
    ],
    []
  )

  const table = useReactTable({
    data,
    columns,
    filterFns: {
      fuzzy: fuzzyFilter
    },
    state: {
      globalFilter
    },
    initialState: {
      pagination: {
        pageSize: TableRowLimit.pageSize
      }
    },
    globalFilterFn: fuzzyFilter,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel()
  })

  return (
    <Card>
      <CardHeader title={title} className='pbe-4' />
      <TableFilters setData={setData} tableData={tableData as any} />
      <div className='flex justify-between flex-col items-start md:flex-row md:items-center p-6 border-bs gap-4'>
        <CustomTextField
          select
          value={table.getState().pagination.pageSize}
          onChange={event => table.setPageSize(Number(event.target.value))}
          className='is-[70px]'
          SelectProps={{ MenuProps }}
        >
          {TableRowLimit.rowLimit.map(limit => (
            <MenuItem key={limit} value={limit}>
              {limit}
            </MenuItem>
          ))}
        </CustomTextField>
        <DebouncedInput
          value={globalFilter ?? ''}
          onChange={value => setGlobalFilter(String(value))}
          placeholder='Search Batch'
          className='is-full sm:is-auto'
        />
      </div>
      <div className='overflow-x-auto'>
        <table className={tableStyles.table}>
          <thead>
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <th key={header.id}>
                    {header.isPlaceholder ? null : (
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
                .map(row => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                    ))}
                  </tr>
                ))}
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
  )
}

export default ReadOnlyBatchesTable
