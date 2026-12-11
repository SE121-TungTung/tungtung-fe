/**
 * Bản đồ 44 âm vị IPA -> đường dẫn video MP4 minh họa khẩu hình miệng thực tế
 * nằm trong `public/videos/ipa/<slug>.mp4`.
 */
export const IPA_VIDEO_MAP: Record<string, string> = {
    // 12 Nguyên âm đơn (Monophthongs)
    iː: '/videos/ipa/i-long.mp4',
    ɪ: '/videos/ipa/i-short.mp4',
    ʊ: '/videos/ipa/u-short.mp4',
    uː: '/videos/ipa/u-long.mp4',
    e: '/videos/ipa/e.mp4',
    ə: '/videos/ipa/schwa.mp4',
    ɜː: '/videos/ipa/er-long.mp4',
    ɔː: '/videos/ipa/o-long.mp4',
    æ: '/videos/ipa/ae.mp4',
    ʌ: '/videos/ipa/uh.mp4',
    ɑː: '/videos/ipa/a-long.mp4',
    ɒ: '/videos/ipa/o-short.mp4',

    // 8 Nguyên âm đôi (Diphthongs)
    ɪə: '/videos/ipa/ia.mp4',
    eɪ: '/videos/ipa/ei.mp4',
    ʊə: '/videos/ipa/ua.mp4',
    ɔɪ: '/videos/ipa/oi.mp4',
    əʊ: '/videos/ipa/ou.mp4',
    oʊ: '/videos/ipa/ou.mp4',
    eə: '/videos/ipa/ea.mp4',
    aɪ: '/videos/ipa/ai.mp4',
    aʊ: '/videos/ipa/au.mp4',

    // 24 Phụ âm (Consonants)
    p: '/videos/ipa/p.mp4',
    t: '/videos/ipa/t.mp4',
    tʃ: '/videos/ipa/ch.mp4',
    k: '/videos/ipa/k.mp4',
    f: '/videos/ipa/f.mp4',
    θ: '/videos/ipa/th.mp4',
    s: '/videos/ipa/s.mp4',
    ʃ: '/videos/ipa/sh.mp4',
    h: '/videos/ipa/h.mp4',
    b: '/videos/ipa/b.mp4',
    d: '/videos/ipa/d.mp4',
    dʒ: '/videos/ipa/dz.mp4',
    ɡ: '/videos/ipa/g.mp4',
    g: '/videos/ipa/g.mp4',
    v: '/videos/ipa/v.mp4',
    ð: '/videos/ipa/dh.mp4',
    z: '/videos/ipa/z.mp4',
    ʒ: '/videos/ipa/zh.mp4',
    m: '/videos/ipa/m.mp4',
    n: '/videos/ipa/n.mp4',
    ŋ: '/videos/ipa/ng.mp4',
    l: '/videos/ipa/l.mp4',
    r: '/videos/ipa/r.mp4',
    w: '/videos/ipa/w.mp4',
    j: '/videos/ipa/j.mp4',
}

export function getIpaVideoUrl(symbol?: string | null): string | undefined {
    if (!symbol) return undefined
    const cleaned = symbol.replaceAll('/', '').trim()
    return IPA_VIDEO_MAP[cleaned]
}
