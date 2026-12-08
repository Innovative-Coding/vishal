import { Instagram } from 'lucide-react';
import { Link } from 'react-router-dom';
import { instagramCommunityProfiles } from '../data';

export default function InstagramCommunity() {
  return (
    <section className="px-4 py-12 md:px-8" aria-labelledby="instagram-community-heading">
      <div className="mx-auto max-w-7xl rounded-[28px] bg-gradient-to-br from-[#fff5ec] via-white to-[#f3f6ff] p-6 sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#b54708] shadow-sm">
              <Instagram size={15} aria-hidden="true" /> Rooista community
            </p>
            <h2 id="instagram-community-heading" className="mt-4 text-3xl font-bold tracking-[-0.04em] text-[#1e2a39]">
              Real stays, shared by our community
            </h2>
            <p className="mt-2 max-w-2xl text-base leading-7 text-[#64748b]">
              Follow the stories of renters and owners who choose Rooista.
            </p>
          </div>
          <Link to="/room-list" className="rounded-xl border border-[#dae3ee] bg-white px-4 py-2.5 text-sm font-semibold text-[#1e2a39] transition hover:border-[#f28a3b] hover:text-[#b54708]">
            Explore rooms
          </Link>
        </div>

        {instagramCommunityProfiles.length ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {instagramCommunityProfiles.map((profile) => {
              const handle = profile.handle.replace(/^@/, '');
              return (
                <article key={handle} className="rounded-2xl border border-white bg-white/90 p-5 shadow-sm">
                  <a
                    href={`https://www.instagram.com/${encodeURIComponent(handle)}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 font-semibold text-[#1e2a39] hover:text-[#b54708]"
                  >
                    <Instagram size={18} aria-hidden="true" /> @{handle}
                    <span className="sr-only">(opens Instagram in a new tab)</span>
                  </a>
                  <p className="mt-3 text-sm leading-6 text-[#64748b]">{profile.caption}</p>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-[#edc8aa] bg-white/80 px-5 py-8 text-center">
            <p className="font-semibold text-[#1e2a39]">Community stories are coming soon.</p>
            <p className="mt-2 text-sm text-[#64748b]">
              We’ll feature real Instagram profiles here only with their owners’ permission.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
