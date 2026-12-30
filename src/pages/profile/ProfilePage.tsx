import { useState, useCallback, useEffect } from 'react'
import s from './ProfilePage.module.css'
import { useSession } from '@/stores/session.store'
import { useUIStore } from '@/stores/ui.store'

import TextType from '@/components/common/text/TextType'
import SegmentedControl from '@/components/common/menu/SegmentedControl'

import { ProfileOverview } from '@/components/feature/profile/ProfileOverview'
import { ProfileEditor } from '@/components/feature/profile/ProfileEditor'
import { getMe, updateMe } from '@/lib/users'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UserFormValues } from '@/forms/user.schema'

const tabItems = [
    { label: 'Tổng quan', value: 'overview' },
    { label: 'Cài đặt & Chỉnh sửa', value: 'edit' },
]

export default function ProfilePage() {
    const sessionState = useSession()
    const setUser = useSession((st) => st.setUser)
    const theme = useUIStore((st) => st.theme)
    const uiMode: 'light' | 'dark' = theme === 'dark' ? 'dark' : 'light'
    const queryClient = useQueryClient()

    const userRole = sessionState?.user?.role || 'student'

    const [activeTab, setActiveTab] = useState('overview')
    const [showGradientName, setShowGradientName] = useState(false)

    const handleGreetingComplete = useCallback(() => {
        setShowGradientName(true)
    }, [])

    const { data: meUser } = useQuery({
        queryKey: ['me'],
        queryFn: () => getMe(),
        enabled: !sessionState?.user,
    })
    useEffect(() => {
        if (meUser) setUser(meUser)
    }, [meUser, setUser])

    const { mutateAsync: updateMeMutate, isPending: isSaving } = useMutation({
        mutationFn: (payload: Parameters<typeof updateMe>[0]) =>
            updateMe(payload),
        onSuccess: (updated) => {
            setUser(updated)
            queryClient.invalidateQueries({ queryKey: ['me'] })
        },
    })

    const userData = sessionState?.user

    const onSubmitForm = async (
        values: UserFormValues & { avatarFile?: File | null }
    ) => {
        const targetBandValue = values.preferences?.target_band
            ? parseFloat(values.preferences.target_band)
            : undefined

        const payload = {
            first_name: values.firstName || undefined,
            last_name: values.lastName || undefined,
            phone: values.phone || undefined,
            address: values.address || undefined,
            preferences: values.preferences
                ? {
                      ...userData?.preferences,
                      target_band: targetBandValue
                          ? parseFloat(String(targetBandValue))
                          : null,
                      expected_exam_date:
                          values.preferences.expected_exam_date || null,
                  }
                : undefined,
            avatar_file: values.avatarFile ?? undefined,
        }
        await updateMeMutate(payload)
        await queryClient.invalidateQueries({ queryKey: ['users'] })
        setActiveTab('overview')
        return
    }

    return (
        <div className={s.pageWrapper}>
            <div className={s.ambientBackdrop} aria-hidden="true">
                <span className={`${s.ambientOrb} ${s.orbPrimary}`} />
                <span className={`${s.ambientOrb} ${s.orbSecondary}`} />
                <span className={`${s.ambientOrb} ${s.orbCyan}`} />
            </div>

            <main className={s.mainContent}>
                <header className={s.pageHeader}>
                    <h1 className={s.pageTitle}>
                        <TextType
                            as="span"
                            text="Hồ sơ "
                            typingSpeed={50}
                            loop={false}
                            showCursor={!showGradientName}
                            onSentenceComplete={handleGreetingComplete}
                        />
                        {showGradientName && (
                            <TextType
                                as="span"
                                className={s.gradientText}
                                text="cá nhân"
                                typingSpeed={70}
                                loop={false}
                            />
                        )}
                    </h1>

                    <div className={s.tabControls}>
                        <SegmentedControl
                            items={tabItems}
                            value={activeTab}
                            onChange={(val) => setActiveTab(val)}
                            variant="glass"
                            mode={uiMode}
                            size="md"
                        />
                    </div>
                </header>

                <div className={s.tabContent}>
                    {activeTab === 'overview' && (
                        <ProfileOverview
                            user={userData}
                            role={userRole}
                            onEditClick={() => setActiveTab('edit')}
                        />
                    )}
                    {activeTab === 'edit' && (
                        <ProfileEditor
                            user={userData}
                            isSubmitting={isSaving}
                            onSubmit={onSubmitForm}
                        />
                    )}
                </div>
            </main>
        </div>
    )
}
