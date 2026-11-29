export type LoadingRoleBucket =
    'student' | 'teacher' | 'ta' | 'office_admin' | 'admin' | 'default'

export type MascotActivity =
    'running' | 'reading' | 'singing' | 'drumming' | 'thinking'

export type TipIconKind =
    'book' | 'mic' | 'sparkles' | 'calendar' | 'chart' | 'shield'

export interface LoadingTip {
    category: string
    text: string
    icon: TipIconKind
}

export interface RoleLoadingProfile {
    badgeLabel: string
    subtitle: string
    completedText: string
    tips: LoadingTip[]
}

export const MASCOT_ACTIVITIES: readonly MascotActivity[] = [
    'running',
    'reading',
    'singing',
    'drumming',
    'thinking',
] as const

export const MASCOT_ACTIVITY_META: Record<
    MascotActivity,
    { label: string; caption: string }
> = {
    running: {
        label: 'Chạy nước rút',
        caption: 'Đang tăng tốc nạp dữ liệu cho bạn',
    },
    reading: {
        label: 'Đọc sách IELTS',
        caption: 'Tranh thủ ôn nhanh một mẹo nhỏ',
    },
    singing: {
        label: 'Luyện nhịp & phát âm',
        caption: 'Khởi động giọng nói thật tự tin',
    },
    drumming: {
        label: 'Gõ trống khai giảng',
        caption: 'TungTung đang đánh nhịp sẵn sàng',
    },
    thinking: {
        label: 'Tìm ý tưởng mới',
        caption: 'Đang sắp xếp lộ trình tối ưu nhất',
    },
}

export const ROLE_LOADING_PROFILES: Record<
    LoadingRoleBucket,
    RoleLoadingProfile
> = {
    student: {
        badgeLabel: 'Học viên',
        subtitle: 'Không gian luyện thi IELTS thông minh',
        completedText: 'Sẵn sàng vào học rồi!',
        tips: [
            {
                category: 'Mẹo IELTS Reading',
                text: 'Đọc câu hỏi trước rồi mới skim đoạn văn — hãy săn từ đồng nghĩa (paraphrase) thay vì tìm từ giống hệt.',
                icon: 'book',
            },
            {
                category: 'Flashcard FSRS',
                text: 'Ôn thẻ ngay khi đến hạn giúp giữ trí nhớ dài hạn mà chỉ tốn khoảng 5–10 phút mỗi ngày.',
                icon: 'sparkles',
            },
            {
                category: 'Mẹo IELTS Listening',
                text: 'Tận dụng 30 giây trước khi audio phát để gạch chân từ khóa và đoán loại từ cần điền (danh từ, số, ngày).',
                icon: 'mic',
            },
            {
                category: 'Luyện Phát Âm IPA',
                text: 'Tập trung cải thiện 2–3 âm yếu nhất trong bảng Phoneme Mastery sẽ giúp điểm Pronunciation tăng rõ rệt.',
                icon: 'mic',
            },
            {
                category: 'Mẹo IELTS Writing',
                text: 'Dành 5 phút đầu lập dàn ý Task 2 với 2 luận điểm rõ ràng và ví dụ cụ thể trước khi bắt đầu gõ bài.',
                icon: 'book',
            },
            {
                category: 'Kiểm Tra Thích Ứng',
                text: 'Bài Adaptive Quiz tự động điều chỉnh độ khó theo từng câu trả lời để ước lượng đúng band hiện tại của bạn.',
                icon: 'chart',
            },
            {
                category: 'Mẹo IELTS Speaking',
                text: 'Ở Part 2, chỉ ghi nhanh 6–8 từ khóa theo cấu trúc Mở – Kể – Cảm nhận thay vì viết cả câu dài.',
                icon: 'mic',
            },
            {
                category: 'Trợ Lý AI TungTung',
                text: 'Bạn có thể hỏi Chatbot AI xem lịch học tuần này, bài tập chưa nộp hoặc tóm tắt thông báo mới nhất của lớp.',
                icon: 'sparkles',
            },
        ],
    },
    teacher: {
        badgeLabel: 'Giảng viên',
        subtitle: 'Không gian quản lý giảng dạy & lớp học',
        completedText: 'Không gian giảng dạy đã sẵn sàng!',
        tips: [
            {
                category: 'Điểm Danh Nhanh',
                text: 'Mở mã QR buổi học ở đầu giờ giúp học viên tự điểm danh trong vài giây và đồng bộ ngay vào báo cáo chuyên cần.',
                icon: 'calendar',
            },
            {
                category: 'Chấm Bài AI Rubric',
                text: 'Dùng gợi ý chấm điểm AI theo 4 tiêu chí IELTS rồi tinh chỉnh nhận xét cá nhân hóa giúp tiết kiệm 50% thời gian chấm.',
                icon: 'sparkles',
            },
            {
                category: 'Bảng Tin Lớp Học',
                text: 'Ghim tối đa 3 thông báo quan trọng nhất lên đầu Class Feed để học viên không bao giờ bỏ lỡ hạn nộp bài.',
                icon: 'book',
            },
            {
                category: 'Theo Dõi Tiến Độ',
                text: 'Kiểm tra biểu đồ điểm và mục tiêu band của từng học viên ngay trong lớp để kịp thời hỗ trợ nhóm cần kèm thêm.',
                icon: 'chart',
            },
            {
                category: 'Quản Lý Dạy Thay',
                text: 'Gửi yêu cầu dạy thay sớm khi có lịch công tác đột xuất để bộ phận học vụ sắp xếp giảng viên thay thế liền mạch.',
                icon: 'calendar',
            },
            {
                category: 'KPI & Minh Chứng',
                text: 'Cập nhật đầy đủ đánh giá buổi học và phản hồi học viên định kỳ giúp hệ thống tổng hợp điểm KPI cuối kỳ chính xác.',
                icon: 'chart',
            },
            {
                category: 'Trao Đổi Nhóm Lớp',
                text: 'Dùng kênh Tin nhắn nhóm lớp để gửi tài liệu bổ trợ hoặc giải đáp nhanh câu hỏi Writing/Speaking ngoài giờ học.',
                icon: 'mic',
            },
        ],
    },
    ta: {
        badgeLabel: 'Trợ giảng',
        subtitle: 'Không gian hỗ trợ lớp học & kèm cặp học viên',
        completedText: 'Sẵn sàng hỗ trợ lớp học!',
        tips: [
            {
                category: 'Hỗ Trợ Điểm Danh',
                text: 'Rà soát danh sách học viên vắng ngay sau 15 phút đầu giờ để nhắn tin hỏi thăm và gửi lại tài liệu buổi học.',
                icon: 'calendar',
            },
            {
                category: 'Thư Viện Tài Liệu',
                text: 'Gắn đúng danh mục tài liệu trên Class Feed giúp học viên tìm lại file nghe và bài tập ôn thi chỉ trong 1 cú nhấp.',
                icon: 'book',
            },
            {
                category: 'Kèm Cặp Học Viên',
                text: 'Ưu tiên nhắc nhở các học viên có chuỗi bài tập bị gián đoạn qua Tin nhắn để giữ nhịp luyện thi ổn định.',
                icon: 'mic',
            },
            {
                category: 'Theo Dõi Giờ Hỗ Trợ',
                text: 'Kiểm tra lịch phân công trợ giảng hàng tuần và theo dõi số giờ hỗ trợ được ghi nhận tại trang KPI cá nhân.',
                icon: 'chart',
            },
            {
                category: 'Phối Hợp Giảng Viên',
                text: 'Tổng hợp nhanh 3 lỗi phổ biến nhất của lớp sau mỗi buổi chấm bài để giảng viên nhấn mạnh trong buổi kế tiếp.',
                icon: 'sparkles',
            },
        ],
    },
    office_admin: {
        badgeLabel: 'Nhân viên văn phòng',
        subtitle: 'Điều phối tư vấn, ghi danh & học phí',
        completedText: 'Không gian học vụ đã sẵn sàng!',
        tips: [
            {
                category: 'Chăm Sóc Học Viên Mới',
                text: 'Cập nhật trạng thái Leads ngay sau mỗi cuộc gọi tư vấn giúp đội ngũ theo sát lộ trình chuyển đổi ghi danh.',
                icon: 'chart',
            },
            {
                category: 'Điều Phối Lớp & Phòng',
                text: 'Kiểm tra sĩ số hiện tại và lịch phòng trống trước khi xếp học viên mới để tránh quá tải lớp học.',
                icon: 'calendar',
            },
            {
                category: 'Quản Lý Học Phí',
                text: 'Lọc danh sách hóa đơn sắp đến hạn trong phân hệ Tài chính để nhắc học phí đúng thời điểm và xuất biên lai ngay.',
                icon: 'shield',
            },
            {
                category: 'Hỗ Trợ Xếp Lịch',
                text: 'Phối hợp nhanh với giảng viên qua Tin nhắn khi có yêu cầu đổi lịch hoặc sắp xếp dạy thay trong tuần.',
                icon: 'calendar',
            },
            {
                category: 'Trải Nghiệm Đa Chế Độ',
                text: 'Bạn có thể chuyển sang giao diện Tối hoặc Đơn sắc trên thanh công cụ để làm việc lâu mà không mỏi mắt.',
                icon: 'sparkles',
            },
        ],
    },
    admin: {
        badgeLabel: 'Quản trị hệ thống',
        subtitle: 'Trung tâm quản trị & điều hành TungTung',
        completedText: 'Hệ thống quản trị đã sẵn sàng!',
        tips: [
            {
                category: 'Xếp Lịch Thông Minh GA',
                text: 'Kết hợp bộ xếp lịch Di truyền (GA Schedule) và mô tả ràng buộc bằng AI để tối ưu phòng học và tránh trùng lịch giáo viên.',
                icon: 'calendar',
            },
            {
                category: 'Tài Chính Thời Gian Thực',
                text: 'Theo dõi doanh thu ròng, công nợ học phí và hoàn tiền tập trung tại Báo cáo Tài chính để ra quyết định nhanh.',
                icon: 'chart',
            },
            {
                category: 'Duyệt KPI & Bảng Lương',
                text: 'Rà soát minh chứng và chốt kỳ KPI theo đúng hạn giúp tự động hóa bảng lương minh bạch cho giảng viên & trợ giảng.',
                icon: 'shield',
            },
            {
                category: 'Kho Tri Thức AI',
                text: 'Phân quyền Audience tài liệu trong quản trị Chatbot giúp học viên, giảng viên và khách nhận đúng thông tin phù hợp.',
                icon: 'sparkles',
            },
            {
                category: 'Kiểm Toán Bảo Mật',
                text: 'Nhật ký Audit Logs ghi nhận đầy đủ các thay đổi quan trọng về phân quyền, điểm mục tiêu và duyệt tài chính.',
                icon: 'shield',
            },
            {
                category: 'Quản Lý Chứng Chỉ',
                text: 'Kiểm tra điều kiện chuyên cần và điểm cuối khóa tự động trước khi phát hành chứng chỉ PDF cho lớp hoàn thành.',
                icon: 'book',
            },
        ],
    },
    default: {
        badgeLabel: 'TungTung IELTS',
        subtitle: 'Hệ sinh thái học tập & khảo thí IELTS thông minh',
        completedText: 'Chào mừng bạn đến với TungTung!',
        tips: [
            {
                category: 'Khám Phá TungTung',
                text: 'Tích hợp luyện thi IELTS 4 kỹ năng, Flashcard FSRS, luyện phát âm IPA và chấm điểm AI trên cùng một nền tảng.',
                icon: 'sparkles',
            },
            {
                category: 'Đánh Giá Đầu Vào',
                text: 'Thử bài kiểm tra đầu vào trực tuyến để biết ngay trình độ hiện tại và nhận lộ trình học phù hợp mục tiêu.',
                icon: 'chart',
            },
            {
                category: 'Giao Diện Linh Hoạt',
                text: 'Hỗ trợ đầy đủ 3 chế độ Sáng, Tối và Đơn sắc giúp bạn học tập và làm việc thoải mái trong mọi môi trường ánh sáng.',
                icon: 'book',
            },
            {
                category: 'Trợ Lý AI 24/7',
                text: 'Trợ lý AI TungTung luôn sẵn sàng tư vấn khóa học, giải đáp lịch khai giảng và hướng dẫn sử dụng hệ thống.',
                icon: 'mic',
            },
        ],
    },
}

export function resolveLoadingRoleBucket(
    role?: string | null
): LoadingRoleBucket {
    const normalized = role?.toLowerCase()
    if (normalized === 'student' || normalized === 'guest_student') {
        return 'student'
    }
    if (normalized === 'teacher') {
        return 'teacher'
    }
    if (normalized === 'ta') {
        return 'ta'
    }
    if (normalized === 'office_admin') {
        return 'office_admin'
    }
    if (normalized === 'center_admin' || normalized === 'system_admin') {
        return 'admin'
    }
    return 'default'
}

export function pickNextMascotActivity(
    previous?: MascotActivity | null
): MascotActivity {
    const pool = previous
        ? MASCOT_ACTIVITIES.filter((item) => item !== previous)
        : MASCOT_ACTIVITIES
    const index = Math.floor(Math.random() * pool.length)
    return pool[index] ?? 'running'
}

export function cycleMascotActivity(current: MascotActivity): MascotActivity {
    const idx = MASCOT_ACTIVITIES.indexOf(current)
    return MASCOT_ACTIVITIES[(idx + 1) % MASCOT_ACTIVITIES.length]
}
