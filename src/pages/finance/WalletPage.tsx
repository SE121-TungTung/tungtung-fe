import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    useMyWalletBalance,
    useMyWalletTransactions,
} from '@/hooks/domain/useFinance'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'
import ButtonGhost from '@/components/common/button/ButtonGhost'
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
                <div className={s.header}>
                    <div>
                        <h1 className={s.title}>Ví điện tử nội bộ</h1>
                        <p className={s.subtitle}>
                            Quản lý số dư, nạp tiền thanh toán học phí và theo
                            dõi lịch sử giao dịch.
                        </p>
                    </div>

                    <div className={s.headerActions}>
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
                            <div className={s.tabControls}>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('me')}
                                    className={`${s.tabBtn} ${activeTab === 'me' ? s.tabBtnActive : ''}`}
                                >
                                    Ví của tôi
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('admin')}
                                    className={`${s.tabBtn} ${activeTab === 'admin' ? s.tabBtnActive : ''}`}
                                >
                                    Duyệt giao dịch
                                </button>
                            </div>
                        )}
                    </div>
                </div>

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
                                    <div
                                        className={s.actionTabsHeader}
                                        role="tablist"
                                    >
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={
                                                actionTab === 'topup'
                                            }
                                            className={`${s.actionTabBtn} ${actionTab === 'topup' ? s.actionTabBtnActive : ''}`}
                                            onClick={() =>
                                                setActionTab('topup')
                                            }
                                        >
                                            Nạp tiền
                                        </button>
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={
                                                actionTab === 'withdraw'
                                            }
                                            className={`${s.actionTabBtn} ${actionTab === 'withdraw' ? s.actionTabBtnActive : ''}`}
                                            onClick={() =>
                                                setActionTab('withdraw')
                                            }
                                        >
                                            Rút tiền
                                        </button>
                                    </div>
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
