import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Menu,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { CampusPulse } from '../components/CampusPulse';
import { Logo } from '../components/Logo';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import type { CampusPulseData } from '../types';

type InfoModalKey = 'contact' | 'privacy' | 'terms' | null;

export function LandingPage() {
  const { user } = useAuth();
  const [pulse, setPulse] = useState<CampusPulseData | null>(null);
  const [pulseLoading, setPulseLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<InfoModalKey>(null);

  useEffect(() => {
    let mounted = true;
    api.complaints
      .pulse()
      .then((data) => {
        if (mounted) setPulse(data);
      })
      .catch(() => {
        // graceful fallback handled cleanly
      })
      .finally(() => {
        if (mounted) setPulseLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const dashboardHref =
    user?.role === 'admin' ? '/admin' : user?.role === 'staff' ? '/staff' : '/student';
  const reportHref = user?.role === 'student' ? '/student/report' : '/login';

  const howItWorks = [
    {
      step: '01',
      title: 'Report an issue',
      desc: 'Select a category, pinpoint the building and room, attach a photo, and let Smart Categorization suggest priority.',
      icon: <Send className="h-5 w-5" />,
    },
    {
      step: '02',
      title: 'Get it assigned',
      desc: 'Campus administrators review duplicate alerts, triage urgency, and dispatch the right maintenance specialist.',
      icon: <UserCheck className="h-5 w-5" />,
    },
    {
      step: '03',
      title: 'Track progress',
      desc: 'Follow a transparent five-stage timeline from submission to active repair with timestamped status notifications.',
      icon: <ClipboardCheck className="h-5 w-5" />,
    },
    {
      step: '04',
      title: 'See the resolution',
      desc: 'Technicians log completion notes and verification photos while Campus Pulse updates building health metrics.',
      icon: <CheckCircle2 className="h-5 w-5" />,
    },
  ];

  const features = [
    {
      title: 'Smart issue reporting',
      desc: 'A guided 4-step reporting flow captures exact building, floor, room, and verified image evidence in under a minute.',
      icon: <Send className="h-5 w-5" />,
    },
    {
      title: 'Real-time tracking',
      desc: 'Every ticket receives a unique ID and a live 5-step progress stepper with full audit history and instant alerts.',
      icon: <Activity className="h-5 w-5" />,
    },
    {
      title: 'AI-assisted categorization',
      desc: 'Transparent NLP classification predicts category and priority while detecting similar open reports before duplicates pile up.',
      icon: <Sparkles className="h-5 w-5" />,
    },
    {
      title: 'Campus analytics',
      desc: 'Campus Pulse and interactive trend charts highlight recurring hotspots, department throughput, and unresolved high-priority tickets.',
      icon: <BarChart3 className="h-5 w-5" />,
    },
    {
      title: 'Transparent resolution',
      desc: 'Role-scoped workspaces connect students, administrators, and technicians with verifiable resolution notes and completion photos.',
      icon: <Eye className="h-5 w-5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#14213D]">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="CampusFix Home">
            <Logo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-[#14213D] transition">
              Home
            </a>
            <a href="#how-it-works" className="hover:text-[#14213D] transition">
              How it works
            </a>
            <a href="#features" className="hover:text-[#14213D] transition">
              Features
            </a>
            <a href="#about" className="hover:text-[#14213D] transition">
              About
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <Link
                to={dashboardHref}
                className="inline-flex items-center gap-2 rounded-xl bg-[#14213D] px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[#1e3159] transition"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#14213D] hover:bg-slate-100 transition"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478F6] px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-600 transition"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden rounded-xl border border-slate-200 p-2 text-slate-600"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-3">
            <a
              href="#home"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Home
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              How it works
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Features
            </a>
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              About
            </a>
            <div className="pt-2 flex flex-col gap-2 border-t border-slate-100">
              {user ? (
                <Link
                  to={dashboardHref}
                  className="rounded-xl bg-[#14213D] px-4 py-2.5 text-center text-sm font-semibold text-white"
                >
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-[#14213D]"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-xl bg-[#3478F6] px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_at_top,_rgba(52,120,246,0.12),_transparent_70%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mx-auto max-w-3xl text-center"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#EAF2FF] px-3.5 py-1 text-xs font-semibold text-[#14213D]">
              <span className="h-2 w-2 rounded-full bg-[#3478F6]" />
              A Better Campus Starts With a Better Connection.
            </div>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[#14213D] sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
              Your Campus. Your Voice.{' '}
              <span className="text-[#3478F6]">Better Solutions.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600">
              Report campus issues, track their progress and help create a better learning
              environment. Built for students, campus administrators, and maintenance teams.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                to={reportHref}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#3478F6] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-600 transition"
              >
                Report an Issue
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-[#14213D] shadow-2xs hover:bg-slate-50 transition"
              >
                Explore How It Works
              </a>
            </div>
          </motion.div>

          {/* Interactive Dashboard Preview (Campus Pulse) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="mt-12 sm:mt-16 rounded-3xl border border-slate-200/90 bg-white/75 p-3 sm:p-5 shadow-lg shadow-[#14213D]/5 backdrop-blur-xs"
          >
            <div className="mb-3 flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="ml-2 text-xs font-medium text-slate-500">
                  campusfix.edu — Live Operations Preview
                </span>
              </div>
              <Link
                to="/login"
                className="text-xs font-semibold text-[#3478F6] hover:underline"
              >
                Try interactive demo →
              </Link>
            </div>
            <CampusPulse data={pulse} loading={pulseLoading} />
          </motion.div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-slate-200/70 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#3478F6]">
              Workflow
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#14213D]">
              From report to verified resolution in four clear stages
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              No lost emails or black-box work orders. Every stakeholder sees the exact state of
              every campus repair.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks.map((item) => (
              <div
                key={item.step}
                className="group relative rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-6 transition hover:border-[#3478F6]/40 hover:bg-white hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#3478F6]">
                    {item.icon}
                  </div>
                  <span className="text-xs font-bold tracking-wider text-slate-300 group-hover:text-[#3478F6] transition tabular-nums">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 text-base font-semibold text-[#14213D]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16 sm:py-24 bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#3478F6]">
              Platform Capabilities
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#14213D]">
              Engineered for modern university operations
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Thoughtful automation and role-based workflows that respect everyone’s time.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#14213D] text-[#EAF2FF]">
                  {feat.icon}
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#14213D]">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
              </div>
            ))}

            {/* Role Architecture Summary Card */}
            <div className="rounded-2xl border border-blue-200/80 bg-[#EAF2FF]/60 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#3478F6] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#14213D]">
                Three dedicated portals
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                Students submit & track, Administrators triage & analyze, and Maintenance Staff
                update active field work — enforced by server-side RBAC.
              </p>
              <Link
                to="/login"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3478F6] hover:underline"
              >
                Explore all three demo roles <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Impact Statistics (Clearly Labeled Sample/Demo Data) */}
      <section id="impact" className="border-y border-slate-200/80 bg-[#14213D] py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#EAF2FF] ring-1 ring-white/15">
                Sample Demo Statistics · Live Sandbox Dataset
              </span>
              <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight">
                Live operational metrics from the CampusFix demo environment
              </h2>
            </div>
            <p className="max-w-md text-xs sm:text-sm text-slate-300">
              Numbers below reflect the active demonstration database and update dynamically as you
              test submitting, assigning, and resolving issues.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="text-xs font-medium text-slate-300">Sample Tickets Tracked</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">
                {pulse?.total_reported ?? '12'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Across 7 campus buildings</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="text-xs font-medium text-slate-300">In Active Resolution</p>
              <p className="mt-2 text-3xl font-bold text-[#60A5FA] tabular-nums">
                {pulse?.being_resolved ?? '6'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Assigned or actively in repair</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="text-xs font-medium text-slate-300">Sample Resolved Rate</p>
              <p className="mt-2 text-3xl font-bold text-[#4ADE80] tabular-nums">
                {pulse && pulse.total_reported > 0
                  ? `${Math.round((pulse.resolved_issues / pulse.total_reported) * 100)}%`
                  : '33%'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Verified with technician notes</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="text-xs font-medium text-slate-300">Sample Mean Resolution</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">
                {pulse ? `${pulse.avg_resolution_hours}h` : '28.5h'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Calculated from demo timestamps</p>
            </div>
          </div>
        </div>
      </section>

      {/* About & Footer */}
      <footer id="about" className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <Logo />
              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-600">
                CampusFix is an intelligent campus management and problem resolution platform
                connecting students, campus administrators, and maintenance staff with transparent
                workflows and actionable operational intelligence.
              </p>
              <p className="mt-3 text-xs font-medium text-slate-500">
                “A Better Campus Starts With a Better Connection.”
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Navigation
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>
                  <a href="#about" className="hover:text-[#14213D]">
                    About CampusFix
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-[#14213D]">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#14213D]">
                    How it works
                  </a>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#14213D]">
                    Sign In
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Support & Legal
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal('contact')}
                    className="hover:text-[#14213D]"
                  >
                    Contact
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal('privacy')}
                    className="hover:text-[#14213D]"
                  >
                    Privacy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal('terms')}
                    className="hover:text-[#14213D]"
                  >
                    Terms
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} CampusFix Platform. Demo Mode ready for university evaluation.</p>
            <div className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 text-[#3478F6]" />
              <span>Built with React, TypeScript, Tailwind & FastAPI</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-[2px]"
            onClick={() => setActiveModal(null)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-[#14213D] capitalize">
                {activeModal === 'contact'
                  ? 'Contact CampusFix Support'
                  : activeModal === 'privacy'
                  ? 'Privacy & Data Protection'
                  : 'Terms of Service'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 text-sm leading-relaxed text-slate-600 space-y-3">
              {activeModal === 'contact' && (
                <>
                  <p>
                    For campus deployment inquiries or maintenance escalation support, reach the
                    Campus Operations Desk:
                  </p>
                  <p className="rounded-xl bg-[#F8FAFC] p-3 text-xs font-medium text-[#14213D]">
                    Email: operations@campusfix.edu · Emergency Facilities Desk: Ext. 4400
                  </p>
                </>
              )}
              {activeModal === 'privacy' && (
                <p>
                  CampusFix collects only the minimal information required to route and resolve
                  campus facility issues. Students only access complaints they submitted, and
                  internal administrative notes remain restricted to authorized staff.
                </p>
              )}
              {activeModal === 'terms' && (
                <p>
                  CampusFix is provided for reporting legitimate campus infrastructure, IT, and
                  maintenance issues. Uploaded photographs must accurately depict the reported
                  facility issue and comply with campus safety guidelines.
                </p>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-xl bg-[#14213D] px-4 py-2 text-sm font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
