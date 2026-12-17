import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'DiaLens · Local Health Records & 3D Anatomy', description: 'Explore your health records in an interactive 3D atlas. Records are processed and stored on your device.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html> }
