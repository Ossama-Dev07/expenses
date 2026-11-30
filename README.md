# Ch7al

Use Node.js 22 LTS or newer. From this folder run:

```sh
npm install
npm run dev
```

Open http://localhost:3000 and sign in to access Home, Analytics, Add expense, Income, and Profile. Expenses, income, and profile edits are stored in Supabase for the signed-in account. Existing browser records are imported when their owner opens the tracker in that browser. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in your local and deployment environments.

Run `npm run typecheck` and `npm run build` to verify the project. Next.js writes static files to out/. Add components using `npx shadcn@latest add <component>`.
