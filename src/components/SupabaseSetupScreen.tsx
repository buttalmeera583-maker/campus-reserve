import { Database, FileCode2, KeyRound, Terminal } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function SupabaseSetupScreen() {
  return (
    <div className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8">
          <BrandLogo showSubtext />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Connect Your Supabase Project
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Campus Reserve requires a Supabase backend for authentication, PostgreSQL room booking
            rules, and real-time availability updates. Add your project credentials to start using
            the application.
          </p>

          <div className="mt-8 space-y-6">
            <div className="flex gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-800 dark:border-slate-800 dark:bg-slate-800 dark:text-teal-300">
                <Database className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  1. Run the database schema
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Open the SQL Editor in your Supabase dashboard, paste the contents of{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    supabase/schema.sql
                  </code>
                  , and run it once.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-800 dark:border-slate-800 dark:bg-slate-800 dark:text-teal-300">
                <KeyRound className="h-4 w-4" />
              </div>
              <div className="w-full">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  2. Configure environment variables
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Copy <code className="font-mono text-xs">.env.example</code> to{' '}
                  <code className="font-mono text-xs">.env</code> (or set them in your environment
                  panel) with your Project URL and anon key:
                </p>
                <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 dark:border-slate-800">
{`VITE_SUPABASE_URL="https://your-project-id.supabase.co"
VITE_SUPABASE_ANON_KEY="your-supabase-anon-key"`}
                </pre>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-800 dark:border-slate-800 dark:bg-slate-800 dark:text-teal-300">
                <FileCode2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  3. Set Auth Redirect URLs
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  In Supabase Authentication → URL Configuration, set your Site URL and add{' '}
                  <code className="font-mono text-xs">{window.location.origin}/reset-password</code>{' '}
                  to Redirect URLs.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-800 dark:border-slate-800 dark:bg-slate-800 dark:text-teal-300">
                <Terminal className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  4. Restart the dev server
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  After saving <code className="font-mono text-xs">.env</code>, restart Vite so
                  the new environment variables load. See <code className="font-mono text-xs">README.md</code>{' '}
                  for full beginner instructions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
