import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { HOMEPAGE_HERO_IMAGE_URL } from '@/assets/brandImages';

const featureCards = [
  { title: 'Monthly Basis', subtitle: 'Stay on your terms' },
  { title: 'Verified Rooms', subtitle: 'Safe & trusted' },
  { title: 'Easy Booking', subtitle: 'Hassle free' },
];

export default function HeroSection() {
  const navigate = useNavigate();
  const [location, setLocation] = useState('');
  const [minRent, setMinRent] = useState('');
  const [maxRent, setMaxRent] = useState('');
  const [searchError, setSearchError] = useState('');

  const searchRooms = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (minRent && maxRent && Number(minRent) > Number(maxRent)) {
      setSearchError('Minimum rent cannot be greater than maximum rent.');
      return;
    }

    const params = new URLSearchParams();
    if (location.trim()) params.set('location', location.trim());
    if (minRent) params.set('min_price', minRent);
    if (maxRent) params.set('max_price', maxRent);
    navigate(`/room-list${params.size ? `?${params.toString()}` : ''}`);
  };

  return (
    <section className="px-4 pb-10 pt-6 md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1.15fr]">
          <div>
            <div className="mb-5 inline-flex items-center rounded-full border border-[#f4a36e] bg-[#fff3ea] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f28a3b]">
              Monthly room rentals only
            </div>

            <h1 className="max-w-xl text-4xl font-black leading-[1.05] tracking-[-0.04em] text-[#1e2a39] md:text-6xl">
              Find Your Perfect Room
              <span className="mt-2 block text-[#1e2a39]">For Monthly Stay</span>
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-8 text-[#53657b]">
              Comfortable rooms. Verified owners. Flexible stays. Book a room on monthly basis and feel like home.
            </p>

            <div className="mt-7 grid max-w-xl gap-4 sm:grid-cols-3">
              {featureCards.map((item) => (
                <div key={item.title} className="rounded-2xl border border-[#e9edf2] bg-[#f8fafc] p-4 shadow-sm">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[#fffaf5] text-lg text-[#f28a3b] shadow-sm">
                    {item.title.includes('Monthly') ? '🗓️' : item.title.includes('Verified') ? '✅' : '🔓'}
                  </div>
                  <p className="text-base font-semibold text-[#1e2a39]">{item.title}</p>
                  <p className="mt-1 text-xs text-[#5d7082]">{item.subtitle}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[28px] border border-[#e9edf2] bg-[#f3eee8] shadow-[0_28px_60px_rgba(31,41,55,0.12)]">
            <img
              src={HOMEPAGE_HERO_IMAGE_URL}
              alt="Bedroom interior"
              className="h-[360px] w-full object-cover sm:h-[440px]"
              fetchPriority="high"
            />
          </div>
        </div>

        <form
          onSubmit={searchRooms}
          className="relative z-10 mx-auto mt-8 grid max-w-6xl gap-3 rounded-[22px] border border-[#edf1f5] bg-white p-4 shadow-[0_22px_60px_rgba(15,23,42,0.08)] sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]"
        >
          <label className="flex min-w-0 items-center gap-3 rounded-xl bg-[#f9fafb] px-4 py-3">
            <span aria-hidden="true" className="text-lg">📍</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#75859a]">Location</span>
              <input
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value);
                  setSearchError('');
                }}
                placeholder="City, area, or state"
                className="mt-1 w-full bg-transparent text-sm font-medium text-[#1e2a39] outline-none placeholder:font-normal placeholder:text-[#94a3b8]"
              />
            </span>
          </label>
          <label className="rounded-xl bg-[#f9fafb] px-4 py-3">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#75859a]">Min monthly rent</span>
            <input
              type="number"
              min="0"
              value={minRent}
              onChange={(event) => {
                setMinRent(event.target.value);
                setSearchError('');
              }}
              placeholder="Any"
              aria-label="Minimum monthly rent"
              className="mt-1 w-full bg-transparent text-sm font-medium text-[#1e2a39] outline-none placeholder:font-normal placeholder:text-[#94a3b8]"
            />
          </label>
          <label className="rounded-xl bg-[#f9fafb] px-4 py-3">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#75859a]">Max monthly rent</span>
            <input
              type="number"
              min="0"
              value={maxRent}
              onChange={(event) => {
                setMaxRent(event.target.value);
                setSearchError('');
              }}
              placeholder="Any"
              aria-label="Maximum monthly rent"
              className="mt-1 w-full bg-transparent text-sm font-medium text-[#1e2a39] outline-none placeholder:font-normal placeholder:text-[#94a3b8]"
            />
          </label>
          <button type="submit" className="rounded-xl bg-[#f28a3b] px-5 py-3 text-base font-semibold text-white shadow-[0_16px_30px_rgba(242,138,59,0.35)] transition hover:bg-[#e77c2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f28a3b] focus-visible:ring-offset-2 sm:col-span-2 lg:col-span-1">
            Search rooms
          </button>
          {searchError && <p role="alert" className="text-sm text-rose-700 sm:col-span-2 lg:col-span-4">{searchError}</p>}
        </form>
      </div>
    </section>
  );
}
