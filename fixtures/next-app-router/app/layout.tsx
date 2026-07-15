import type { Metadata } from 'next';
import React from 'react';
// envicon:start
const _enviconEnv = process.env.APP_ENV || process.env.VERCEL_TARGET_ENV || process.env.VERCEL_ENV || process.env.NODE_ENV || 'development';
const _enviconIcon = _enviconEnv === 'production' || _enviconEnv === 'prod'
  ? { url: '/favicon.ico' }
  : _enviconEnv === 'preview' || _enviconEnv === 'staging' || _enviconEnv === 'test'
    ? { url: '/env-favicon-preview.png' }
    : { url: '/env-favicon-development.png' };
// envicon:end

export const metadata: Metadata = {
  title: 'Next App Router Fixture',
  description: 'A minimal Next.js App Router fixture for Envicon testing',
    icons: [{ url: _enviconIcon.url }]
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
