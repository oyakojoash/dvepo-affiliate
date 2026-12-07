This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Affiliate authentication

The Affiliate portal uses the independent `/api/affiliate-auth` endpoints through the central API client at `src/lib/api.js`, with the browser-managed HTTP-only `affiliateToken` cookie. The backend must allow the frontend origin and credentials for cross-origin cookie sessions.

For Vercel, add `NEXT_PUBLIC_API_URL` in **Project Settings → Environment Variables** for the Production environment, with the value `https://devpo-backend-production.up.railway.app`. Redeploy after changing it because Next.js embeds `NEXT_PUBLIC_` values when building. Local development defaults to `http://localhost:5000`; you can override that with `NEXT_PUBLIC_API_URL` in a root `.env.local` file.

The backend CORS allowlist currently includes the production affiliate origin `https://dvepo-affiliate.vercel.app` and allows credentialed requests. If the Vercel project uses a different custom domain, that exact origin must also be added to the backend allowlist.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
