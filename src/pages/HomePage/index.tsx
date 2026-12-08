import { Link } from 'react-router-dom';
import HeroSection from './sections/HeroSection';
import FeatureHighlights from './sections/FeatureHighlights';
import FeaturedRooms from './sections/FeaturedRooms';
import HowItWorks from './sections/HowItWorks';
import InstagramCommunity from './sections/InstagramCommunity';
import { footerColumns } from './data';
import { BRAND_LOGO_URL } from '@/assets/brandImages';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f5f7fb] text-[#1e2a39]">
      <main>
        <HeroSection />
        <FeatureHighlights />
        <FeaturedRooms />
        <HowItWorks />
        <InstagramCommunity />
      </main>

      <section className="px-4 pb-8 pt-6 md:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-5 rounded-[24px] bg-[#1d2d3f] px-6 py-7 text-white shadow-[0_18px_50px_rgba(13,39,64,0.22)] sm:flex-row sm:items-center">
          <div>
            <p className="text-2xl font-bold tracking-[-0.04em]">Have a Room to Rent?</p>
            <p className="mt-1 text-sm text-white/80">Create a listing and manage your rooms on Rooista.</p>
          </div>
          <Link to="/owner/onboarding" className="rounded-xl bg-[#f28a3b] px-5 py-3 font-semibold text-white shadow-[0_16px_30px_rgba(242,138,59,0.35)] transition hover:bg-[#e77c2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d2d3f]">
            List your room →
          </Link>
        </div>
      </section>

      <footer className="border-t border-[#edf1f5] bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-[1.35fr_1fr_1fr] md:px-8">
          <div>
            <Link to="/" className="inline-flex items-center gap-3 transition-opacity hover:opacity-80" aria-label="Rooista home">
              <img
                src={BRAND_LOGO_URL}
                alt=""
                className="h-12 w-12 object-contain"
                loading="lazy"
                decoding="async"
              />
              <div>
                <p className="text-xl font-black text-[#1e2a39]">Rooista</p>
                <p className="text-[10px] uppercase tracking-[0.11em] text-[#7b8aa0]">Stay. Monthly.</p>
              </div>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-7 text-[#64748b]">
              Explore monthly room listings and manage your stay in one place.
            </p>
          </div>

          {footerColumns.map((col) => (
            <div key={col.title}>
              <h3 className="text-lg font-bold text-[#1e2a39]">{col.title}</h3>
              <ul className="mt-4 space-y-2 text-sm text-[#64748b]">
                {col.links.map((link) => (
                  <li key={link.href}>
                    {link.href.startsWith('#') ? (
                      <a href={link.href} className="hover:text-[#1e2a39]">{link.label}</a>
                    ) : (
                      <Link to={link.href} className="hover:text-[#1e2a39]">{link.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-[#edf1f5] py-5">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-sm text-[#64748b] md:flex-row md:px-8">
            <p>© {new Date().getFullYear()} Rooista. All rights reserved.</p>
            <p>Made with ❤️ for monthly stays</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
