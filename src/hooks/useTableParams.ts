import { useState } from 'react'

export interface TableSortState {
    field: string
    order: 'asc' | 'desc'
}

export const useTableParams = <TFilter>(
    initialFilter: TFilter,
    initialSort: TableSortState = { field: 'createdAt', order: 'desc' }
) => {
    const [page, setPage] = useState(0)
    const [pageSize, setPageSize] = useState(10)
    const [search, setSearch] = useState('')
    const [sort, setSortState] = useState<TableSortState>(initialSort)
    const [filters, setFilters] = useState<TFilter>(initialFilter)

    const handlePageChange = (newPage: number) => setPage(newPage)

    const handlePageSizeChange = (newPageSize: number) => {
        setPageSize(newPageSize)
        setPage(0)
    }

    const handleSearchChange = (value: string) => {
        setSearch(value)
        setPage(0)
    }

    const handleFilterChange = (newFilters: Partial<TFilter>) => {
        setFilters((prev) => ({ ...prev, ...newFilters }))
        setPage(0)
    }

    const handleSortChange = (nextSort: TableSortState) => {
        setSortState(nextSort)
        setPage(0)
    }

    return {
        page,
        pageSize,
        search,
        sort,
        filters,
        apiParams: {
            skip: page * pageSize,
            limit: pageSize,
            search,
            sortBy: sort.field,
            sortOrder: sort.order,
            ...filters,
        },
        // Handlers
        setPage: handlePageChange,
        setPageSize: handlePageSizeChange,
        setSearch: handleSearchChange,
        setSort: handleSortChange,
        setFilters: handleFilterChange,
    }
}
