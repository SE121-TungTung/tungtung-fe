import type { Decorator, Preview } from '@storybook/react-vite'
import type { Theme } from '@/stores/ui.store'
import { StoryProviders } from './StoryProviders'
import '@/styles/globals.css'

const withProviders: Decorator = (Story, context) => {
    const rawTheme = context.globals.theme
    const theme: Theme =
        rawTheme === 'dark' || rawTheme === 'monochrome' ? rawTheme : 'light'

    return (
        <StoryProviders theme={theme}>
            <Story />
        </StoryProviders>
    )
}

const preview: Preview = {
    globalTypes: {
        theme: {
            description: 'Chế độ giao diện TungTung',
            toolbar: {
                title: 'Theme',
                icon: 'mirror',
                items: [
                    { value: 'light', title: 'Light (TungTung)' },
                    { value: 'dark', title: 'Dark (Glass)' },
                    { value: 'monochrome', title: 'Monochrome' },
                ],
                dynamicTitle: true,
            },
        },
    },
    initialGlobals: {
        theme: 'light',
    },
    parameters: {
        layout: 'fullscreen',
    },
    decorators: [withProviders],
}

export default preview
