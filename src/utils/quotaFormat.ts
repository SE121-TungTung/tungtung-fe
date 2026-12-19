export function formatResetCountdown(
    resetInSeconds?: number | null
): string | null {
    if (
        resetInSeconds === null ||
        resetInSeconds === undefined ||
        !Number.isFinite(resetInSeconds) ||
        resetInSeconds <= 0
    ) {
        return null
    }
    const totalMinutes = Math.max(1, Math.floor(resetInSeconds / 60))
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    if (hours > 0 && minutes > 0) {
        return `Làm mới sau ${hours}g ${minutes}p`
    }
    if (hours > 0) {
        return `Làm mới sau ${hours}g`
    }
    return `Làm mới sau ${minutes}p`
}
