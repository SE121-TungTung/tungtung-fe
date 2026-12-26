import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Modal, type ModalSize } from '@/components/core/Modal'
import { ActionDialog } from '@/components/core/ActionDialog'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import { Button } from '@/components/common/button/Button'
import { useDialog } from '@/hooks/useDialog'
import type { DialogType } from '@/context/dialog.constants'
import {
    StoryCanvas,
    StoryRow,
    StorySection,
    StoryTag,
    useStoryMode,
} from './storyHelpers'

const DIALOG_TYPES: DialogType[] = [
    'info',
    'confirm',
    'warning',
    'danger',
    'success',
]

const MODAL_SIZES: ModalSize[] = ['sm', 'md', 'lg', 'xl']

function ModalComparisonHubDemo() {
    const mode = useStoryMode()
    const dialog = useDialog()
    const [coreModalOpen, setCoreModalOpen] = useState(false)
    const [modalSize, setModalSize] = useState<ModalSize>('md')
    const [dismissible, setDismissible] = useState(true)
    const [actionType, setActionType] = useState<DialogType | null>(null)
    const [lastResult, setLastResult] = useState<string>(
        'Chưa thực hiện thao tác nào.'
    )

    const triggerHookConfirm = async () => {
        const ok = await dialog.confirm({
            title: 'Xác nhận qua useDialog()',
            message:
                'Bạn có chắc muốn xóa buổi học mẫu này không? Thao tác không thể hoàn tác.',
            type: 'danger',
        })
        setLastResult(
            ok
                ? 'useDialog().confirm -> true (Đồng ý)'
                : 'useDialog().confirm -> false (Hủy)'
        )
    }

    const triggerHookAlert = async () => {
        await dialog.alert(
            'Đã đồng bộ cấu hình hệ thống thành công.',
            'Thông báo qua useDialog()'
        )
        setLastResult('useDialog().alert đã đóng.')
    }

    return (
        <StoryCanvas
            title="System Modals & Dialogs"
            subtitle="Hệ thống đã chuẩn hóa còn 2 primitive: core/Modal (đã mở rộng size, dismissible, hideHeader, className) và core/ActionDialog (thay thế SuccessModal và PopUp cũ)."
        >
            <StorySection
                title="1. core/Modal (Unified Portal Modal)"
                description="Hỗ trợ size='sm'|'md'|'lg'|'xl', dismissible, hideHeader, className."
                tag={<StoryTag tone="info">Standard Portal</StoryTag>}
            >
                <StoryRow label="Chọn kích thước">
                    {MODAL_SIZES.map((sz) => (
                        <Button
                            key={sz}
                            size="sm"
                            variant={modalSize === sz ? 'solid' : 'outline'}
                            onClick={() => setModalSize(sz)}
                        >
                            size=&quot;{sz}&quot;
                        </Button>
                    ))}
                    <Button
                        size="sm"
                        variant={dismissible ? 'subtle' : 'solid'}
                        tone={dismissible ? 'neutral' : 'danger'}
                        onClick={() => setDismissible((v) => !v)}
                    >
                        dismissible: {String(dismissible)}
                    </Button>
                    <ButtonPrimary onClick={() => setCoreModalOpen(true)}>
                        Mở core/Modal
                    </ButtonPrimary>
                </StoryRow>
            </StorySection>

            <StorySection
                title="2. core/ActionDialog & useDialog()"
                description="Hộp thoại role='alertdialog' chuẩn 5 tone (bao gồm type='success' thay thế SuccessModal cũ)."
                tag={
                    <StoryTag tone="info">
                        Recommended for alerts/confirms
                    </StoryTag>
                }
            >
                <StoryRow label="Mở trực tiếp ActionDialog theo tone">
                    {DIALOG_TYPES.map((type) => (
                        <Button
                            key={type}
                            variant={type === 'danger' ? 'solid' : 'outline'}
                            tone={
                                type === 'danger'
                                    ? 'danger'
                                    : type === 'success'
                                      ? 'success'
                                      : 'brand'
                            }
                            onClick={() => setActionType(type)}
                        >
                            type=&quot;{type}&quot;
                        </Button>
                    ))}
                </StoryRow>
                <StoryRow label="Gọi qua hook useDialog()">
                    <ButtonPrimary onClick={triggerHookConfirm}>
                        Test useDialog().confirm()
                    </ButtonPrimary>
                    <ButtonGhost mode={mode} onClick={triggerHookAlert}>
                        Test useDialog().alert()
                    </ButtonGhost>
                    <span
                        style={{
                            fontSize: 12.5,
                            color: 'var(--color-text-secondary)',
                        }}
                    >
                        Kết quả: {lastResult}
                    </span>
                </StoryRow>
            </StorySection>

            <Modal
                isOpen={coreModalOpen}
                onClose={() => setCoreModalOpen(false)}
                size={modalSize}
                dismissible={dismissible}
                title={`core/Modal — size="${modalSize}"`}
                footer={
                    <div
                        style={{
                            display: 'flex',
                            gap: 10,
                            justifyContent: 'flex-end',
                        }}
                    >
                        <ButtonGhost
                            mode={mode}
                            onClick={() => setCoreModalOpen(false)}
                        >
                            Đóng
                        </ButtonGhost>
                        <ButtonPrimary
                            onClick={() => {
                                setLastResult(
                                    `core/Modal (${modalSize}) -> Đã lưu.`
                                )
                                setCoreModalOpen(false)
                            }}
                        >
                            Lưu thay đổi
                        </ButtonPrimary>
                    </div>
                }
            >
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
                    Modal chuẩn với React Portal, khóa cuộn body, hỗ trợ{' '}
                    <code>size</code>, <code>dismissible</code>,{' '}
                    <code>hideHeader</code>, và phím <code>Escape</code>.
                    {!dismissible && (
                        <>
                            {' '}
                            Hiện đang tắt <code>dismissible</code> — hãy nhấn
                            nút ở footer để đóng.
                        </>
                    )}
                </p>
            </Modal>

            <ActionDialog
                open={actionType !== null}
                type={actionType ?? 'info'}
                title={`ActionDialog — ${actionType ?? 'info'}`}
                message={`Thông điệp minh họa cho hộp thoại loại "${actionType ?? 'info'}". Nhấn Xác nhận hoặc Hủy để đóng.`}
                showCancel={actionType !== 'success' && actionType !== 'info'}
                onConfirm={() => {
                    setLastResult(`ActionDialog (${actionType}) -> Confirmed`)
                    setActionType(null)
                }}
                onCancel={() => {
                    setLastResult(`ActionDialog (${actionType}) -> Cancelled`)
                    setActionType(null)
                }}
            />
        </StoryCanvas>
    )
}

const meta = {
    title: 'System/Modals & Dialogs',
    component: Modal,
    args: {
        isOpen: false,
        title: 'Tiêu đề Modal',
        onClose: () => undefined,
    },
} satisfies Meta<typeof Modal>

export default meta
type Story = StoryObj<typeof meta>

export const ModalComparisonHub: Story = {
    render: () => <ModalComparisonHubDemo />,
}
