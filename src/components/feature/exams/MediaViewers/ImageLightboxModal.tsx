import { Modal } from '@/components/core/Modal'

export interface ImageLightboxModalProps {
    isOpen: boolean
    title: string
    imageUrl: string
    alt: string
    onClose: () => void
}

export function ImageLightboxModal({
    isOpen,
    title,
    imageUrl,
    alt,
    onClose,
}: ImageLightboxModalProps) {
    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title} size="xl">
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                }}
            >
                <img
                    src={imageUrl}
                    alt={alt}
                    style={{
                        maxWidth: '100%',
                        maxHeight: '72vh',
                        objectFit: 'contain',
                        borderRadius: 10,
                    }}
                />
            </div>
        </Modal>
    )
}
