import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, CalendarCheck2, Clock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const HERO_IMAGE = '/src/assets/images/hero_campus_hall_1796299975576.jpg';

const CAPABILITIES = [
  {
    index: '01.',
    title: 'Real-Time Room Visibility',
    description:
      'Every classroom, computer lab, seminar hall, and sports court updates immediately across active sessions whenever a booking is submitted, approved, or cancelled.',
    icon: CalendarCheck2,
  },
  {
    index: '02.',
    title: 'PostgreSQL Conflict Prevention',
    description:
      'A database exclusion constraint rejects overlapping time ranges on the same room at the exact millisecond of submission—eliminating double bookings permanently.',
    icon: ShieldCheck,
  },
  {
    index: '03.',
    title: 'Structured Approval Workflow',
    description:
      'Students and staff submit requests with purpose notes, while campus administrators review queues, attach remarks, and trigger instant status notifications.',
    icon: Building2,
  },
  {
    index: '04.',
    title: 'Unified Asia/Karachi Schedule',
    description:
      'All campus timelines, daily room calendars, and booking receipts operate strictly in Pakistan Standard Time (PKT, UTC+5) with no timezone drift.',
    icon: Clock,
  },
];

const FEATURED_SPACES = [
  {
    name: 'Main Seminar Hall',
    type: 'Seminar Hall',
    capacity: '150 seats',
    location: 'Academic Block A, Ground Floor',
  },
  {
    name: 'Computer Lab 1 & AI Lab',
    type: 'Computer Lab',
    capacity: '40–45 seats',
    location: 'CS Department, Block B',
  },
  {
    name: 'Main Auditorium',
    type: 'Auditorium',
    capacity: '400 seats',
    location: 'Central Campus Complex',
  },
  {
    name: 'Senate Conference Room',
    type: 'Meeting Room',
    capacity: '30 seats',
    location: 'Administration Block, 3rd Floor',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <Link to="/" className="whitespace-nowrap shrink-0 focus:outline-none">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#capabilities"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white"
            >
              Capabilities
            </a>
            <a
              href="#spaces"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white"
            >
              Campus Spaces
            </a>
            <a
              href="#workflow"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4 dark:hover:text-white"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-900 whitespace-nowrap shrink-0 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <span>Open Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-900 whitespace-nowrap shrink-0 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <span>Sign In</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main>
        <section className="mx-auto max-w-7xl px-6 py-12 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-teal-800 dark:text-teal-400">
                Arid University · Room &amp; Resource Scheduling
              </p>
              <h1
                className="mt-3 font-display font-bold tracking-tight text-slate-900 dark:text-white"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.1, textWrap: 'balance' }}
              >
                One conflict-free schedule for every campus room.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Replace paper registers, manual approval letters, and scattered spreadsheets.
                Students, faculty, and staff check real-time availability, reserve classrooms or
                labs in seconds, and receive instant approval updates.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {user ? (
                  <Link
                    to="/resources"
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-900 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
                  >
                    <span>Browse &amp; Book Rooms</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/signup"
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-900 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
                    >
                      <span>Create Account</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/login"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Sign In
                    </Link>
                  </>
                )}
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 pt-6 dark:border-slate-800">
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
                    0
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Double bookings permitted
                  </p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
                    8 hrs
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Max single reservation
                  </p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">
                    UTC+5
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Asia/Karachi campus time
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
                {!imgError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Modern sunlit Arid University seminar hall and academic atrium"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-teal-900 via-slate-900 to-slate-950 p-8 text-center text-white">
                    <Building2 className="h-12 w-12 text-teal-300" />
                    <p className="mt-4 font-display text-xl font-semibold">
                      Arid University Academic Spaces
                    </p>
                    <p className="mt-1 text-sm text-slate-300">
                      Classrooms · Computer Labs · Seminar Halls · Auditorium
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Section */}
        <section
          id="capabilities"
          className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50"
        >
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Built to prevent scheduling conflicts at the database layer
              </h2>
              <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
                Every booking rule is enforced by PostgreSQL constraints and row-level security,
                backed by instant real-time updates across campus users.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.index}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-semibold text-teal-800 dark:text-teal-400">
                        {cap.index}
                      </span>
                      <Icon className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
                      {cap.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {cap.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Campus Spaces Overview */}
        <section id="spaces" className="border-t border-slate-200 py-16 dark:border-slate-800">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Bookable Campus Facilities
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  Pre-configured Arid University spaces ready for real-time reservation.
                </p>
              </div>
              <Link
                to={user ? '/resources' : '/signup'}
                className="text-sm font-semibold text-teal-800 hover:underline dark:text-teal-400 whitespace-nowrap"
              >
                {user ? 'View all rooms →' : 'Sign up to check live slots →'}
              </Link>
            </div>

            <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {FEATURED_SPACES.map((space) => (
                <div
                  key={space.name}
                  className="flex flex-col justify-between gap-2 px-6 py-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="font-medium text-slate-900 dark:text-white">{space.name}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{space.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{space.location}</span>
                    </div>
                  </div>
                  <div className="font-mono text-sm font-medium text-slate-700 tabular-nums dark:text-slate-300">
                    {space.capacity}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="workflow"
          className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50"
        >
          <div className="mx-auto max-w-7xl px-6">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              How Campus Reserve Works
            </h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              <div>
                <p className="font-mono text-sm font-semibold text-teal-800 dark:text-teal-400">
                  Step 01
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Select date, time &amp; capacity
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Filter rooms by type, seating capacity, and exact time slot. Occupied rooms are
                  flagged immediately from live availability data.
                </p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-teal-800 dark:text-teal-400">
                  Step 02
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Submit booking request
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Inspect the room’s day timeline, enter your academic or event reason, and submit.
                  Overlapping requests are blocked instantaneously.
                </p>
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-teal-800 dark:text-teal-400">
                  Step 03
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Track status &amp; notifications
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Receive real-time alerts when an administrator approves or rejects your request,
                  or edit/cancel before the start time to release the slot.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-8 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 sm:flex-row sm:items-center">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Campus Reserve · Arid University Room &amp; Resource Booking System · Timezone: Asia/Karachi (PKT)
          </div>
          <div className="flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-400">
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white">
              Sign In
            </Link>
            <Link to="/signup" className="hover:text-slate-900 dark:hover:text-white">
              Sign Up
            </Link>
            <Link to="/forgot-password" className="hover:text-slate-900 dark:hover:text-white">
              Reset Password
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
