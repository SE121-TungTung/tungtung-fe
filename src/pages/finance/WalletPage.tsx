import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    useMyWalletBalance,
    useMyWalletTransactions,
} from '@/hooks/domain/useFinance'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import ButtonGhost from '@/components/common/button/ButtonGhost'
import { AdminPageHeader } from '@/components/common/header/AdminPageHeader'
import SegmentedControl from '@/components/common/menu/SegmentedControl'
import { WalletBalanceCard } from './components/WalletBalanceCard'
import { TopUpSection } from './components/TopUpSection'
import { WithdrawSection } from './components/WithdrawSection'
import { TransactionHistoryTable } from './components/TransactionHistoryTable'
import { AdminTransactionModerator } from './components/AdminTransactionModerator'
import s from './Wallet.module.css'

export default function WalletPage() {
    const navigate = useNavigate()
    const user = useSession((state) => state.user)
    const theme = useUIStore((state) => state.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'

    // Roles checking
    const isAdmin =
        user?.role === 'office_admin' ||
        user?.role === 'center_admin' ||
        user?.role === 'system_admin'
    const isLearner = user?.role === 'student' || user?.role === 'guest_student'

    // Local State
    const [historyPage, setHistoryPage] = useState(1)
    const [adminPage, setAdminPage] = useState(1)
    const [activeTab, setActiveTab] = useState<'me' | 'admin'>(
        isAdmin ? 'admin' : 'me'
    )
    const [adminFilterStatus, setAdminFilterStatus] =
        useState<string>('pending')
    const [actionTab, setActionTab] = useState<'topup' | 'withdraw'>('topup')

    // Fetch queries
    const { data: walletRes, isLoading: loadingWallet } = useMyWalletBalance()
    const { data: myTxRes, isLoading: loadingMyTx } = useMyWalletTransactions(
        historyPage,
        10
    )

    const balance =
        walletRes?.wallet_balance !== undefined
            ? Number(walletRes.wallet_balance)
            : 0

    return (
        <div className={s.pageShell}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                <span className={`${s.ambientOrb} ${s.orbCyan}`} />
            </div>

            <div className={s.container}>
                {/* Title block */}
                <AdminPageHeader
                    title="Ví điện tử nội bộ"
                    subtitle="Quản lý số dư, nạp tiền thanh toán học phí và theo dõi lịch sử giao dịch."
                    actions={
                        <>
                            {isLearner && (
                                <ButtonGhost
                                    mode={uiMode}
                                    onClick={() =>
                                        navigate('/student/finance/invoices')
                                    }
                                >
                                    Hóa đơn học phí
                                </ButtonGhost>
                            )}
                            {isAdmin && (
                                <SegmentedControl
                                    variant="glass"
                                    size="sm"
                                    mode={uiMode}
                                    items={[
                                        { label: 'Ví của tôi', value: 'me' },
                                        {
                                            label: 'Duyệt giao dịch',
                                            value: 'admin',
                                        },
                                    ]}
                                    value={activeTab}
                                    onChange={(val) =>
                                        setActiveTab(val as 'me' | 'admin')
                                    }
                                />
                            )}
                        </>
                    }
                />

                {activeTab === 'me' && (
                    <div className={s.mainGrid}>
                        {/* LEFT PANEL - Card and forms */}
                        <div className={s.leftCol}>
                            <WalletBalanceCard
                                user={user}
                                balance={balance}
                                isLoading={loadingWallet}
                            />

                            {isLearner && !isAdmin ? (
                                <div className={s.actionCardWrapper}>
                                    <SegmentedControl
                                        variant="glass"
                                        mode={uiMode}
                                        fullWidth
                                        items={[
                                            {
                                                label: 'Nạp tiền',
                                                value: 'topup',
                                            },
                                            {
                                                label: 'Rút tiền',
                                                value: 'withdraw',
                                            },
                                        ]}
                                        value={actionTab}
                                        onChange={(val) =>
                                            setActionTab(
                                                val as 'topup' | 'withdraw'
                                            )
                                        }
                                    />
                                    {actionTab === 'topup' ? (
                                        <TopUpSection />
                                    ) : (
                                        <WithdrawSection balance={balance} />
                                    )}
                                </div>
                            ) : (
                                !isAdmin && (
                                    <WithdrawSection balance={balance} />
                                )
                            )}
                        </div>

                        {/* RIGHT PANEL - My transaction history */}
                        <div>
                            <TransactionHistoryTable
                                transactions={myTxRes?.data}
                                isLoading={loadingMyTx}
                                currentPage={historyPage}
                                totalPages={myTxRes?.meta?.total_pages}
                                onPageChange={setHistoryPage}
                            />
                        </div>
                    </div>
                )}

                {/* ADMIN ROUTE - Approving dashboard */}
                {activeTab === 'admin' && isAdmin && (
                    <AdminTransactionModerator
                        filterStatus={adminFilterStatus}
                        page={adminPage}
                        onFilterChange={(st) => {
                            setAdminFilterStatus(st)
                            setAdminPage(1)
                        }}
                        onPageChange={setAdminPage}
                    />
                )}
            </div>
        </div>
    )
}
