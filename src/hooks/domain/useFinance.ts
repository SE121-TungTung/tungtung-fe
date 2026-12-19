import {
    useQuery,
    useMutation,
    useQueryClient,
    keepPreviousData,
} from '@tanstack/react-query'
import * as financeApi from '@/lib/finance'
import type {
    InvoiceCreate,
    PaymentCreate,
    RefundCreate,
    RefundStatusUpdate,
    ExportJobCreate,
    WalletTopUpRequest,
    WalletWithdrawRequest,
    WalletActionRequest,
} from '@/types/finance.types'

// ============================================================================
// Invoices
// ============================================================================

export const useCreateInvoice = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (payload: InvoiceCreate) =>
            financeApi.createInvoice(payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['invoices'] })
        },
    })
}

export const useMyInvoices = (page: number = 1, limit: number = 20) =>
    useQuery({
        queryKey: ['my-invoices', page, limit],
        queryFn: () => financeApi.getMyInvoices(page, limit),
        placeholderData: keepPreviousData,
    })

export const useInvoices = (
    params: {
        status?: string
        student_id?: string
        page?: number
        limit?: number
    },
    options?: { enabled?: boolean }
) =>
    useQuery({
        queryKey: ['invoices', params],
        queryFn: () => financeApi.listInvoices(params),
        placeholderData: keepPreviousData,
        ...options,
    })

export const useInvoiceDetail = (id: string | undefined) =>
    useQuery({
        queryKey: ['invoice', id],
        queryFn: () => financeApi.getInvoiceDetail(id!),
        enabled: !!id,
    })

// ============================================================================
// Payments
// ============================================================================

export const useProcessPayment = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({
            payload,
            idempotencyKey,
        }: {
            payload: PaymentCreate
            idempotencyKey: string
        }) => financeApi.processPayment(payload, idempotencyKey),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['payments'] })
            qc.invalidateQueries({ queryKey: ['my-invoices'] })
            qc.invalidateQueries({ queryKey: ['invoices'] })
        },
    })
}

export const usePaymentReceipt = (
    paymentId: string | undefined,
    options?: { enabled?: boolean }
) =>
    useQuery({
        queryKey: ['payment-receipt', paymentId],
        queryFn: () => financeApi.getPaymentReceipt(paymentId!),
        enabled: options?.enabled ?? !!paymentId,
        staleTime: 0,
    })

export const usePayments = (
    params: {
        student_id?: string
        status?: string
        page?: number
        limit?: number
    },
    options?: { enabled?: boolean }
) =>
    useQuery({
        queryKey: ['payments', params],
        queryFn: () => financeApi.listPayments(params),
        placeholderData: keepPreviousData,
        ...options,
    })

// ============================================================================
// Refunds
// ============================================================================

export const useRefunds = (
    params: {
        status?: string
        student_id?: string
        page?: number
        limit?: number
    },
    options?: { enabled?: boolean }
) =>
    useQuery({
        queryKey: ['refunds', params],
        queryFn: () => financeApi.listRefunds(params),
        placeholderData: keepPreviousData,
        ...options,
    })

export const useCalculateRefund = (enrollmentId: string | undefined) =>
    useQuery({
        queryKey: ['refund-calculation', enrollmentId],
        queryFn: () => financeApi.calculateRefund(enrollmentId!),
        enabled: !!enrollmentId,
    })

export const useCreateRefund = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (payload: RefundCreate) => financeApi.createRefund(payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['refunds'] })
        },
    })
}

export const useUpdateRefundStatus = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({
            refundId,
            payload,
        }: {
            refundId: string
            payload: RefundStatusUpdate
        }) => financeApi.updateRefundStatus(refundId, payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['refunds'] })
        },
    })
}

// ============================================================================
// Reports
// ============================================================================

export const useRevenueReport = (
    dateFrom?: string,
    dateTo?: string,
    groupByCourse?: boolean
) =>
    useQuery({
        queryKey: ['report-revenue', dateFrom, dateTo, groupByCourse],
        queryFn: () =>
            financeApi.getRevenueReport(dateFrom, dateTo, groupByCourse),
    })

export const useExpensesReport = (
    dateFrom?: string,
    dateTo?: string,
    costType?: string
) =>
    useQuery({
        queryKey: ['report-expenses', dateFrom, dateTo, costType],
        queryFn: () => financeApi.getExpensesReport(dateFrom, dateTo, costType),
    })

export const useProfitReport = (dateFrom?: string, dateTo?: string) =>
    useQuery({
        queryKey: ['report-profit', dateFrom, dateTo],
        queryFn: () => financeApi.getProfitReport(dateFrom, dateTo),
    })

export const useDebtsReport = (page: number = 1, limit: number = 20) =>
    useQuery({
        queryKey: ['report-debts', page, limit],
        queryFn: () => financeApi.getDebtReport(page, limit),
        placeholderData: keepPreviousData,
    })

export const useCreateExportJob = () =>
    useMutation({
        mutationFn: (payload: ExportJobCreate) =>
            financeApi.createExportJob(payload),
    })

export const useExportJob = (id: string | undefined) =>
    useQuery({
        queryKey: ['export-job', id],
        queryFn: () => financeApi.getExportJob(id!),
        enabled: !!id,
        refetchInterval: (query) => {
            const status = query.state.data?.status
            if (status === 'completed' || status === 'failed') return false
            return 1000
        },
    })

// ============================================================================
// Wallet Hooks
// ============================================================================

export const useMyWalletBalance = () =>
    useQuery({
        queryKey: ['wallet-balance'],
        queryFn: () => financeApi.getMyWalletBalance(),
    })

export const useMyWalletTransactions = (page: number = 1, limit: number = 15) =>
    useQuery({
        queryKey: ['wallet-transactions', page, limit],
        queryFn: () => financeApi.getMyWalletTransactions(page, limit),
        placeholderData: keepPreviousData,
    })

export const useRequestWalletTopUp = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (payload: WalletTopUpRequest) =>
            financeApi.requestWalletTopUp(payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['wallet-transactions'] })
            qc.invalidateQueries({ queryKey: ['wallet-balance'] })
        },
    })
}

export const useRequestWalletWithdrawal = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: (payload: WalletWithdrawRequest) =>
            financeApi.requestWalletWithdrawal(payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['wallet-transactions'] })
            qc.invalidateQueries({ queryKey: ['wallet-balance'] })
        },
    })
}

export const useAdminWalletTransactions = (
    params: {
        status?: string
        page?: number
        limit?: number
    },
    options?: { enabled?: boolean }
) =>
    useQuery({
        queryKey: ['admin-wallet-transactions', params],
        queryFn: () => financeApi.adminGetWalletTransactions(params),
        placeholderData: keepPreviousData,
        ...options,
    })

export const useAdminApproveWalletTransaction = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({
            txId,
            payload,
        }: {
            txId: string
            payload?: WalletActionRequest
        }) => financeApi.adminApproveWalletTransaction(txId, payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['admin-wallet-transactions'] })
            qc.invalidateQueries({ queryKey: ['wallet-balance'] })
            qc.invalidateQueries({ queryKey: ['wallet-transactions'] })
        },
    })
}

export const useAdminRejectWalletTransaction = () => {
    const qc = useQueryClient()
    return useMutation({
        mutationFn: ({
            txId,
            payload,
        }: {
            txId: string
            payload?: WalletActionRequest
        }) => financeApi.adminRejectWalletTransaction(txId, payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['admin-wallet-transactions'] })
            qc.invalidateQueries({ queryKey: ['wallet-balance'] })
            qc.invalidateQueries({ queryKey: ['wallet-transactions'] })
        },
    })
}
