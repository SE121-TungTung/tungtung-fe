import SystemStatCard from '@/components/common/card/StatCard'

interface StatCardProps {
    label: string
    value: string | number
    color?: string
}

export default function StatCard({ label, value, color }: StatCardProps) {
    return (
        <SystemStatCard
            variant="inset"
            size="sm"
            title={label}
            value={value}
            valueColor={color}
        />
    )
}
