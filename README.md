# Expenses

Use Node.js 22 LTS or newer. From this folder run:

```sh
npm install
npm run dev
```

Open http://localhost:3000 and sign in to access Home, Analytics, Add expense, Income, and Profile. Expense and income records are stored in the current browser for the signed-in account. The bundled .env.local contains the expenses project's browser URL and publishable key. If deploying later, set the same NEXT_PUBLIC_ variables in the build environment.

Run `npm run typecheck` and `npm run build` to verify the project. Next.js writes static files to out/. Add components using `npx shadcn@latest add <component>`.
