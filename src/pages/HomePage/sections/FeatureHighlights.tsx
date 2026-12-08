const highlights = [
  { title: 'For Renters', text: 'Explore rooms for monthly stays', accent: 'bg-[#0d2740]', icon: '👥' },
  { title: 'For Owners', text: 'Create a listing for your rooms', accent: 'bg-[#f28a3b]', icon: '🏠' },
  { title: 'Room Details', text: 'Compare rent, location, and availability', accent: 'bg-[#0d2740]', icon: '🔎' },
  { title: 'Flexible Search', text: 'Filter available rooms by location and rent', accent: 'bg-[#f28a3b]', icon: '📍' },
];

export default function FeatureHighlights() {
  return (
    <section className="px-4 py-5 md:px-8">
      <div className="mx-auto grid max-w-7xl gap-5 md:grid-cols-2 xl:grid-cols-4">
        {highlights.map((item) => (
          <div key={item.title} className={`${item.accent} rounded-[24px] px-5 py-6 text-white shadow-[0_18px_36px_rgba(13,39,64,0.20)]`}>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/13 text-2xl">
              {item.icon}
            </div>
            <h3 className="text-2xl font-bold leading-tight">{item.title}</h3>
            <p className="mt-2 max-w-[220px] text-sm leading-6 text-white/85">{item.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
