'use client'

// React Imports
import { useEffect, useState, useMemo } from 'react'

// Next Imports

// MUI Imports
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import Checkbox from '@mui/material/Checkbox'
import TablePagination from '@mui/material/TablePagination'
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
import type { ColumnDef, FilterFn, RowSelectionState } from '@tanstack/react-table'

// import type { RankingInfo } from '@tanstack/match-sorter-utils'

import type { questions } from '@prisma/client'

// Type Imports
import type { ThemeColor } from '@core/types'

// Component Imports
// import AddUserDrawer from './AddUserDrawer'
import TablePaginationComponent from '@components/TablePaginationComponent'
import CustomTextField from '@core/components/mui/TextField'

// Util Imports

// Style Imports
import tableStyles from '@core/styles/table.module.css'
import { MenuProps, TableRowLimit } from '@/configs/customDataConfig'

// declare module '@tanstack/table-core' {
//   interface FilterFns {
//     fuzzy: FilterFn<unknown>
//   }
//   interface FilterMeta {
//     itemRank: RankingInfo
//   }
// }

type QuestionPC = {
  id: number
  pc_id: string
  pc_name: string
  nos?: {
    id: number
    nos_id: string
    nos_name: string
  } | null
}

type UsersTypeWithAction = questions & {
  action?: string
  pc?: QuestionPC[]
}

const sortNaturally = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

const getUniqueNosIds = (question: UsersTypeWithAction) =>
  Array.from(new Set((question.pc || []).map(pc => pc.nos?.nos_id).filter((nosId): nosId is string => Boolean(nosId)))).sort(sortNaturally)

const getUniquePcIds = (question: UsersTypeWithAction) =>
  Array.from(new Set((question.pc || []).map(pc => pc.pc_id).filter(Boolean))).sort(sortNaturally)

const compareQuestionsByNosPc = (a: UsersTypeWithAction, b: UsersTypeWithAction) => {
  const nosCompare = sortNaturally(getUniqueNosIds(a)[0] || '', getUniqueNosIds(b)[0] || '')

  if (nosCompare !== 0) {
    return nosCompare
  }

  const pcCompare = sortNaturally(getUniquePcIds(a)[0] || '', getUniquePcIds(b)[0] || '')

  if (pcCompare !== 0) {
    return pcCompare
  }

  return a.id - b.id
}

// type UserRoleType = {
//   [key: string]: { icon: string; color: string }
// }

// type UserStatusType = {
//   [key: string]: ThemeColor
// }

type UserShowStatusType = {
  [key: string]: string
}

type UserStatusType = {
  [key: string]: ThemeColor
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

// const DebouncedInput = ({
//   value: initialValue,
//   onChange,
//   debounce = 500,
//   ...props
// }: {
//   value: string | number
//   onChange: (value: string | number) => void
//   debounce?: number
// } & Omit<TextFieldProps, 'onChange'>) => {
//   // States
//   const [value, setValue] = useState(initialValue)

//   useEffect(() => {
//     setValue(initialValue)
//   }, [initialValue])

//   useEffect(() => {
//     const timeout = setTimeout(() => {
//       onChange(value)
//     }, debounce)

//     return () => clearTimeout(timeout)
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [value])

//   return <CustomTextField {...props} value={value} onChange={e => setValue(e.target.value)} />
// }

// Vars
// const userRoleObj: UserRoleType = {
//   admin: { icon: 'tabler-crown', color: 'error' },
//   author: { icon: 'tabler-device-desktop', color: 'warning' },
//   editor: { icon: 'tabler-edit', color: 'info' },
//   maintainer: { icon: 'tabler-chart-pie', color: 'success' },
//   subscriber: { icon: 'tabler-user', color: 'primary' }
// }

// const userStatusObj: UserStatusType = {
//   active: 'success',
//   pending: 'warning',
//   inactive: 'secondary'
// }

const userShowStatusObj: UserShowStatusType = {

  E: 'Easy',
  M: 'Medium',
  H: 'Hard'

}

const userStatusObj: UserStatusType = {
  E: 'success',
  M: 'warning',
  H: 'error'
}

// Column Definitions
const columnHelper = createColumnHelper<UsersTypeWithAction>()

const TheoryQuestionListTable = ({ tableData, selectedQuestion, setSelectedQuestions, setSumOfSelectedQuestionsMarks }: { tableData?: questions[], selectedQuestion?: {}, setSelectedQuestions: any, setSumOfSelectedQuestionsMarks: any }) => {
  // States
  const [rowSelection, setRowSelection] = useState<RowSelectionState>(selectedQuestion || {})
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [data, setData] = useState(...[tableData])
  const [globalFilter, setGlobalFilter] = useState('')
  const [nosFilter, setNosFilter] = useState<string[]>([])
  const [pcFilter, setPcFilter] = useState<string[]>([])

  useEffect(()=>{
    if(tableData && tableData?.length > 0){
      setData(tableData);
    }
  }, [tableData])

  // Hooks

  useEffect(()=>{
    if(rowSelection){

      const filteredSelection = Object.entries(rowSelection).filter(([, value]) => value === true).map(([key]) => Number(key));

      setSelectedQuestions(filteredSelection);

      if(data){

        // console.log(data);

        const totalMarks = filteredSelection.reduce((sum, id) => {
          const question = data.find(q => q.id === id); // questions is an object: { [id]: { id, mark } }

          return sum + (question?.marks || 0);
        }, 0);

        setSumOfSelectedQuestionsMarks(totalMarks);
      }

    }else{
      setSelectedQuestions([]);
      setSumOfSelectedQuestionsMarks(0);
    }
  },[rowSelection, data]);


  const nosOptions = useMemo(() => {
    const options = (data || []).flatMap(question =>
      ((question as UsersTypeWithAction).pc || [])
        .map(pc => pc.nos?.nos_id)
        .filter((nosId): nosId is string => Boolean(nosId))
    )

    return Array.from(new Set(options)).sort(sortNaturally)
  }, [data])

  const pcOptions = useMemo(() => {
    const pcs = (data || []).flatMap(question => (question as UsersTypeWithAction).pc || [])

    const filteredPcs = nosFilter.length > 0
      ? pcs.filter(pc => nosFilter.includes(pc.nos?.nos_id || ''))
      : pcs

    const uniquePcs = new Map<number, QuestionPC>()

    filteredPcs.forEach(pc => {
      if (!uniquePcs.has(pc.id)) {
        uniquePcs.set(pc.id, pc)
      }
    })

    return Array.from(uniquePcs.values()).sort((a, b) => sortNaturally(a.pc_id, b.pc_id))
  }, [data, nosFilter])

  const filteredData = useMemo(() => {
    const questions = nosFilter.length === 0 && pcFilter.length === 0
      ? (data || [])
      : (data || []).filter(question =>
        ((question as UsersTypeWithAction).pc || []).some(pc => {
          const matchesNos = nosFilter.length === 0 || nosFilter.includes(pc.nos?.nos_id || '')
          const matchesPc = pcFilter.length === 0 || pcFilter.includes(pc.id.toString())

          return matchesNos && matchesPc
        })
      )

    return [...questions].sort((a, b) =>
      compareQuestionsByNosPc(a as UsersTypeWithAction, b as UsersTypeWithAction)
    )
  }, [data, nosFilter, pcFilter])

  const columns = useMemo<ColumnDef<UsersTypeWithAction, any>[]>(
    () => [
      {
        id: 'select',
        header: ({ table }) => (
          <Checkbox
            {...{
              checked: table.getIsAllRowsSelected(),
              indeterminate: table.getIsSomeRowsSelected(),
              onChange: table.getToggleAllRowsSelectedHandler()
            }}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            {...{
              checked: row.getIsSelected(),
              disabled: !row.getCanSelect(),
              indeterminate: row.getIsSomeSelected(),
              onChange: row.getToggleSelectedHandler()
            }}
          />
        )
      },
      {
        id: 'serialNumber', // Serial number column
        header: 'S. No.',
        cell: ({ row }) => <Typography color='text.primary'>{row.index + 1}</Typography>
      },

      // columnHelper.accessor('id', {
      //   header: 'ID',
      //   cell: ({ row }) => (
      //     <div className='flex items-center gap-4'>
      //       <div className='flex flex-col'>
      //         <Typography color='text.primary' className='font-medium'>
      //           {row.original.id}
      //         </Typography>
      //       </div>
      //     </div>
      //   )
      // }),

      columnHelper.accessor('status', {
        header: 'Status',
        cell: ({ row }) => (
          <div className='flex items-center gap-3'>
            <Chip
              variant='tonal'
              className='capitalize'
              label={userShowStatusObj[row.original.question_level]}
              color={userStatusObj[row.original.question_level]}
              size='small'
            />
          </div>
        )
      }),
      columnHelper.accessor('marks', {
        header: 'Marks',
        cell: ({ row }) => (
          <div className='flex items-center gap-2'>
            <Typography className='capitalize' color='text.primary'>
              {row.original.marks}
            </Typography>
          </div>
        )
      }),
      {
        id: 'nosId',
        header: 'NOS ID',
        cell: ({ row }) => {
          const nosIds = getUniqueNosIds(row.original)

          return nosIds.length > 0 ? (
            <div className='flex flex-wrap gap-1'>
              {nosIds.map(nosId => (
                <Chip key={nosId} label={nosId} color='info' size='small' variant='tonal' />
              ))}
            </div>
          ) : (
            <Typography color='text.secondary'>-</Typography>
          )
        }
      },
      {
        id: 'pcId',
        header: 'PC ID',
        cell: ({ row }) => {
          const pcIds = getUniquePcIds(row.original)

          return pcIds.length > 0 ? (
            <div className='flex flex-wrap gap-1'>
              {pcIds.map(pcId => (
                <Chip key={pcId} label={pcId} color='primary' size='small' variant='tonal' />
              ))}
            </div>
          ) : (
            <Typography color='text.secondary'>-</Typography>
          )
        }
      },
      columnHelper.accessor('question', {
        header: 'Question',
        cell: ({ row }) => (
          <div className='flex items-center gap-4'>
            <div className='flex flex-col'>
              <Typography color='text.primary' className='font-medium'>
                {row.original.question}
              </Typography>
            </div>
          </div>
        )
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const table = useReactTable({
    data: filteredData as questions[],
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
    getFacetedMinMaxValues: getFacetedMinMaxValues(),
    getRowId: row => row.id.toString()
  })

  // const getAvatar = (params: Pick<UsersType, 'avatar' | 'fullName'>) => {
  //   const { avatar, fullName } = params

  //   if (avatar) {
  //     return <CustomAvatar src={avatar} size={34} />
  //   } else {
  //     return <CustomAvatar size={34}>{getInitials(fullName as string)}</CustomAvatar>
  //   }
  // }

  return (
    <>
      {/* <Card>
        <CardHeader title='Filters' className='pbe-4' /> */}
        {/* <TableFilters setData={setData} tableData={tableData} /> */}
        <div className='flex justify-between flex-col items-start md:flex-row md:items-center p-6 border-bs gap-4'>
          <div className='flex flex-wrap items-center gap-4'>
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
            <CustomTextField
              select
              value={nosFilter}
              onChange={e => {
                const nextNosFilter = e.target.value as unknown as string[]

                setNosFilter(nextNosFilter)

                if (nextNosFilter.length > 0) {
                  const validPcIds = new Set(
                    (data || [])
                      .flatMap(question => (question as UsersTypeWithAction).pc || [])
                      .filter(pc => nextNosFilter.includes(pc.nos?.nos_id || ''))
                      .map(pc => pc.id.toString())
                  )

                  setPcFilter(previous => previous.filter(pcId => validPcIds.has(pcId)))
                }

                table.setPageIndex(0)
              }}
              label='Filter by NOS'
              className='is-[260px]'
              SelectProps={{
                MenuProps,
                multiple: true,
                renderValue: selected => (
                  <div className='flex flex-wrap gap-1'>
                    {(selected as string[]).map(nosId => (
                      <Chip key={nosId} label={nosId} size='small' />
                    ))}
                  </div>
                )
              }}
            >
              {nosOptions.map(nosId => (
                <MenuItem key={nosId} value={nosId}>{nosId}</MenuItem>
              ))}
            </CustomTextField>
            <CustomTextField
              select
              value={pcFilter}
              onChange={e => {
                setPcFilter(e.target.value as unknown as string[])
                table.setPageIndex(0)
              }}
              label='Filter by PC'
              className='is-[260px]'
              SelectProps={{
                MenuProps,
                multiple: true,
                renderValue: selected => (
                  <div className='flex flex-wrap gap-1'>
                    {(selected as string[]).map(pcId => {
                      const pc = pcOptions.find(option => option.id.toString() === pcId)

                      return (
                        <Chip key={pcId} label={pc?.pc_id || pcId} size='small' />
                      )
                    })}
                  </div>
                )
              }}
            >
              {pcOptions.map(pc => (
                <MenuItem key={pc.id} value={pc.id.toString()}>{pc.pc_id}</MenuItem>
              ))}
            </CustomTextField>
          </div>
          {/* <div className='flex flex-col sm:flex-row is-full sm:is-auto items-start sm:items-center gap-4'>
            <DebouncedInput
              value={globalFilter ?? ''}
              onChange={value => setGlobalFilter(String(value))}
              placeholder='Search User'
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
            <Button
              variant='contained'
              startIcon={<i className='tabler-plus' />}
              onClick={() => setAddUserOpen(!addUserOpen)}
              className='is-full sm:is-auto'
            >
              Add New User
            </Button>
          </div> */}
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
      {/* </Card> */}
      {/* <AddUserDrawer open={addUserOpen} handleClose={() => setAddUserOpen(!addUserOpen)} /> */}
    </>
  )
}

export default TheoryQuestionListTable
