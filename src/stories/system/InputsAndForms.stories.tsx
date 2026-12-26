import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import InputField from '@/components/common/input/InputField'
import { SelectField } from '@/components/common/input/SelectField'
import RichMarkdownEditor from '@/components/common/input/RichMarkdownEditor'
import { PeriodSelector } from '@/components/common/input/PeriodSelector'
import { KpiPeriodSelector } from '@/components/common/input/KpiPeriodSelector'
import PasswordStrengthIndicator from '@/components/common/password/PasswordStrengthIndicator'
import PasswordRequirements from '@/components/common/password/PasswordRequirement'
import FormCard, { FormRow } from '@/components/common/form/FormCard'
import FieldMessage from '@/components/common/typography/FieldMessage'
import { ButtonPrimary } from '@/components/common/button/ButtonPrimary'
import { ButtonGhost } from '@/components/common/button/ButtonGhost'
import type { KPIPeriod } from '@/types/kpi.types'
import {
    SeededQueryProvider,
    StoryCanvas,
    StoryIcons,
    StoryRow,
    StorySection,
    StoryTag,
    useStoryMode,
} from './storyHelpers'

const SAMPLE_OPTIONS = [
    { label: 'IELTS Intensive 6.5', value: 'ielts-65' },
    { label: 'TOEIC 750 Target', value: 'toeic-750' },
    { label: 'Business English Pro', value: 'biz-pro' },
    { label: 'General English B1', value: 'gen-b1' },
]

const MOCK_KPI_PERIODS: KPIPeriod[] = [
    {
        id: 'kpi-2026-q4',
        name: 'Quý 4 / 2026',
        period_type: 'QUARTERLY',
        start_date: '2026-10-01',
        end_date: '2026-12-31',
        is_active: true,
    },
    {
        id: 'kpi-2026-q3',
        name: 'Quý 3 / 2026',
        period_type: 'QUARTERLY',
        start_date: '2026-07-01',
        end_date: '2026-09-30',
        is_active: false,
    },
    {
        id: 'kpi-2026-q2',
        name: 'Quý 2 / 2026',
        period_type: 'QUARTERLY',
        start_date: '2026-04-01',
        end_date: '2026-06-30',
        is_active: false,
    },
]

const INITIAL_MARKDOWN = `## Ghi chú bài học

Nội dung mẫu hỗ trợ **in đậm**, *in nghiêng*, và danh sách:

- Ngữ pháp trọng tâm: Câu điều kiện loại 2
- Từ vựng chủ đề: *Environment & Sustainability*`

function InputsShowcase() {
    const mode = useStoryMode()
    const [textVal, setTextVal] = useState('')
    const [selectVal, setSelectVal] = useState('')

    return (
        <StoryCanvas
            title="System Inputs & Selects"
            subtitle="Các control nhập liệu chuẩn trong src/components/common/input/."
        >
            <StorySection title="InputField — Variants & Sizes">
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(260px, 1fr))',
                        gap: 16,
                    }}
                >
                    <InputField
                        label="Variant: glass"
                        variant="glass"
                        mode={mode}
                        placeholder="Nhập từ khóa tìm kiếm..."
                        leftIcon={StoryIcons.search}
                        value={textVal}
                        onChange={(e) => setTextVal(e.target.value)}
                    />
                    <InputField
                        label="Variant: neutral"
                        variant="neutral"
                        mode={mode}
                        placeholder="ten.hocvien@tungtung.edu.vn"
                        hint="Dùng email đã đăng ký tài khoản"
                    />
                    <InputField
                        label="Variant: soft (Error)"
                        variant="soft"
                        mode={mode}
                        defaultValue="abc"
                        error="Email không hợp lệ"
                    />
                    <InputField
                        label="Mật khẩu (toggle)"
                        type="password"
                        mode={mode}
                        enablePasswordToggle
                        defaultValue="TungTung@2026"
                    />
                    <InputField
                        label="Size: sm"
                        uiSize="sm"
                        mode={mode}
                        placeholder="Input nhỏ"
                    />
                    <InputField
                        label="Size: lg (Disabled)"
                        uiSize="lg"
                        mode={mode}
                        disabled
                        defaultValue="Trường chỉ đọc"
                    />
                </div>
                <InputField
                    label="Multiline textarea"
                    multiline
                    rows={3}
                    mode={mode}
                    placeholder="Nhập ghi chú buổi học..."
                />
            </StorySection>

            <StorySection title="SelectField — Variants & Sizes">
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns:
                            'repeat(auto-fit, minmax(240px, 1fr))',
                        gap: 16,
                    }}
                >
                    <SelectField
                        label="Khóa học (glass)"
                        variant="glass"
                        mode={mode}
                        options={SAMPLE_OPTIONS}
                        value={selectVal}
                        onChange={(e) => setSelectVal(e.target.value)}
                        placeholder="-- Chọn khóa học --"
                    />
                    <SelectField
                        label="Khóa học (neutral)"
                        variant="neutral"
                        mode={mode}
                        options={SAMPLE_OPTIONS}
                        defaultValue="ielts-65"
                    />
                    <SelectField
                        label="Khóa học (soft + error)"
                        variant="soft"
                        mode={mode}
                        options={SAMPLE_OPTIONS}
                        defaultValue=""
                        error="Vui lòng chọn khóa học"
                    />
                    <SelectField
                        label="Disabled"
                        mode={mode}
                        options={SAMPLE_OPTIONS}
                        disabled
                        defaultValue="toeic-750"
                    />
                </div>
            </StorySection>
        </StoryCanvas>
    )
}

function MarkdownEditorsDemo() {
    const mode = useStoryMode()
    const [richValue, setRichValue] = useState(INITIAL_MARKDOWN)

    return (
        <StoryCanvas
            title="Markdown Editor"
            subtitle="RichMarkdownEditor (TipTap — đang dùng qua InputField enableMarkdown). Đã gỡ bỏ MarkdownToolbar cũ không còn sử dụng."
        >
            <StorySection
                title="RichMarkdownEditor (TipTap)"
                description="Component đang hoạt động (được gọi bên trong InputField khi multiline + enableMarkdown)."
                tag={<StoryTag tone="info">Active</StoryTag>}
            >
                <RichMarkdownEditor
                    id="sb-rich-md"
                    value={richValue}
                    onChange={setRichValue}
                    mode={mode}
                    rows={6}
                    placeholder="Soạn thảo nội dung markdown..."
                />
            </StorySection>
        </StoryCanvas>
    )
}

function PeriodSelectorsDemo() {
    const [period, setPeriod] = useState('')
    const [periodAll, setPeriodAll] = useState('')
    const [kpiPeriod, setKpiPeriod] = useState('kpi-2026-q4')
    const [kpiPeriodAll, setKpiPeriodAll] = useState('')

    return (
        <SeededQueryProvider
            entries={[{ queryKey: ['kpi-periods'], data: MOCK_KPI_PERIODS }]}
        >
            <StoryCanvas
                title="Period Selectors (Overlap)"
                subtitle="Cả hai nằm trong common/input/ nhưng đều thuộc nghiệp vụ HR/KPI/Payroll và đặt tên prop không nhất quán (showAll vs allowAll)."
            >
                <StorySection
                    title="PeriodSelector vs KpiPeriodSelector"
                    description="PeriodSelector tự sinh danh sách YYYY-MM ở client; KpiPeriodSelector gọi API useKpiPeriods() ngay bên trong common/."
                    tag={
                        <StoryTag tone="warning">
                            Overlap + Domain-specific
                        </StoryTag>
                    }
                >
                    <StoryRow
                        label="PeriodSelector (Payroll — prop: showAll)"
                        align="start"
                        gap={24}
                    >
                        <PeriodSelector
                            value={period}
                            onChange={setPeriod}
                            label="Kỳ lương (mặc định)"
                        />
                        <PeriodSelector
                            value={periodAll}
                            onChange={setPeriodAll}
                            showAll
                            label="Kỳ lương (showAll=true)"
                        />
                    </StoryRow>
                    <StoryRow
                        label="KpiPeriodSelector (KPI — prop: allowAll)"
                        align="start"
                        gap={24}
                    >
                        <KpiPeriodSelector
                            value={kpiPeriod}
                            onChange={setKpiPeriod}
                            label="Kỳ KPI (mặc định)"
                        />
                        <KpiPeriodSelector
                            value={kpiPeriodAll}
                            onChange={setKpiPeriodAll}
                            allowAll
                            label="Kỳ KPI (allowAll=true)"
                        />
                    </StoryRow>
                </StorySection>
            </StoryCanvas>
        </SeededQueryProvider>
    )
}

function PasswordIndicatorsDemo() {
    const mode = useStoryMode()
    const [password, setPassword] = useState('TungTung2026')

    return (
        <StoryCanvas
            title="Password Indicators"
            subtitle="Bộ đôi kiểm tra độ mạnh mật khẩu trong common/password/ (chưa được tái sử dụng trong FirstLoginPasswordModal)."
            maxWidth={560}
        >
            <StorySection title="Interactive Password Check">
                <InputField
                    label="Mật khẩu mới"
                    type="password"
                    mode={mode}
                    enablePasswordToggle
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu để kiểm tra..."
                />
                <PasswordStrengthIndicator password={password} />
                <PasswordRequirements password={password} />
            </StorySection>
        </StoryCanvas>
    )
}

function FormCardAndMessagesDemo() {
    const mode = useStoryMode()

    return (
        <StoryCanvas
            title="FormCard & FieldMessage"
            subtitle="Khung form chuẩn (FormCard + FormRow) và thông báo trạng thái cấp trường (FieldMessage)."
            maxWidth={760}
        >
            <StorySection title="FieldMessage — All Tones & Variants">
                <StoryRow label="variant='chip'">
                    <FieldMessage tone="error" variant="chip">
                        Dữ liệu chưa hợp lệ
                    </FieldMessage>
                    <FieldMessage tone="warning" variant="chip">
                        Sắp hết hạn đăng ký
                    </FieldMessage>
                    <FieldMessage tone="success" variant="chip">
                        Đã xác minh thành công
                    </FieldMessage>
                    <FieldMessage tone="info" variant="chip">
                        Thông tin tham khảo
                    </FieldMessage>
                </StoryRow>
                <StoryRow label="variant='text'">
                    <FieldMessage tone="error" variant="text">
                        Mật khẩu không khớp
                    </FieldMessage>
                    <FieldMessage tone="warning" variant="text">
                        Nên dùng ít nhất 10 ký tự
                    </FieldMessage>
                    <FieldMessage tone="success" variant="text">
                        Tên tài khoản khả dụng
                    </FieldMessage>
                    <FieldMessage tone="info" variant="text">
                        Có thể đổi sau trong Cài đặt
                    </FieldMessage>
                </StoryRow>
            </StorySection>

            <StorySection title="FormCard & FormRow">
                <FormCard
                    actionsAlign="right"
                    onSubmit={(e) => e.preventDefault()}
                    actions={
                        <>
                            <ButtonGhost type="button" mode={mode}>
                                Hủy
                            </ButtonGhost>
                            <ButtonPrimary type="submit">
                                Lưu thông tin
                            </ButtonPrimary>
                        </>
                    }
                >
                    <FormRow>
                        <InputField
                            label="Họ và tên"
                            mode={mode}
                            defaultValue="Nguyễn Minh Anh"
                            fullWidth
                        />
                        <SelectField
                            label="Vai trò"
                            mode={mode}
                            options={[
                                { label: 'Giáo viên', value: 'teacher' },
                                { label: 'Trợ giảng', value: 'ta' },
                                { label: 'Học viên', value: 'student' },
                            ]}
                            defaultValue="teacher"
                        />
                    </FormRow>
                    <FormRow compact>
                        <InputField
                            label="Email"
                            mode={mode}
                            defaultValue="minhanh@tungtung.edu.vn"
                            fullWidth
                        />
                    </FormRow>
                </FormCard>
            </StorySection>
        </StoryCanvas>
    )
}

const meta = {
    title: 'System/Inputs & Forms',
    component: InputField,
} satisfies Meta<typeof InputField>

export default meta
type Story = StoryObj<typeof meta>

export const InputsAndSelects: Story = {
    render: () => <InputsShowcase />,
}

export const MarkdownEditors: Story = {
    render: () => <MarkdownEditorsDemo />,
}

export const PeriodSelectors: Story = {
    render: () => <PeriodSelectorsDemo />,
}

export const PasswordIndicators: Story = {
    render: () => <PasswordIndicatorsDemo />,
}

export const FormCardAndMessages: Story = {
    render: () => <FormCardAndMessagesDemo />,
}
