import { ArrowRight, BadgeCheck, Building2, DoorOpen, Eye, Sparkles } from "lucide-react";

const processSteps = [
  { title: "KYC Verification", description: "Verify your identity and ownership details.", icon: BadgeCheck },
  { title: "Property Information", description: "Tell us where the room is located.", icon: Building2 },
  { title: "Add Room", description: "Add the room you want to rent.", icon: DoorOpen },
  { title: "Amenities & Features", description: "Show tenants what the room offers.", icon: Sparkles },
  { title: "Preview & Publish", description: "Review and publish your listing.", icon: Eye },
];

const OwnerOnboardingGuide = () => (
  <section className="rounded-lg border border-orange-100 bg-gradient-to-r from-orange-50/80 via-white to-white p-4 sm:p-5" aria-labelledby="owner-onboarding-process">
    <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
      <div className="max-w-3xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#f45b1c]">Create Your Room Listing</p>
        <h1 id="owner-onboarding-process" className="mt-1 text-xl font-bold text-[#172033]">Owner Onboarding Process</h1>
        <p className="mt-1 text-sm text-slate-600">Complete these steps to prepare and publish your room on Rooista. We’ll guide you from owner verification through your final listing review.</p>
      </div>
      <div className="rounded-md border border-white/80 bg-white/80 px-3 py-2 text-xs text-slate-600 xl:max-w-sm">
        <p className="font-semibold text-slate-800">What you’re creating</p>
        <p className="mt-1">A room listing connected to one of your properties. Each owner can have up to 5 properties, with multiple rooms in each.</p>
        <div className="mt-2 flex items-center gap-1.5 font-semibold text-slate-700" aria-label="Owner to property to room listing">
          <span>Owner</span><ArrowRight size={13} className="text-[#f45b1c]" /><span>Property</span><ArrowRight size={13} className="text-[#f45b1c]" /><span>Room listing</span>
        </div>
      </div>
    </div>
    <ol className="mt-4 grid gap-2 xl:grid-cols-5" aria-label="The five owner onboarding steps">
      {processSteps.map(({ title, description, icon: Icon }, index) => (
        <li key={title} className="relative flex min-w-0 items-start gap-2 rounded-md border border-white/90 bg-white/80 px-3 py-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[#d94e13]"><Icon size={15} /></span>
          <span className="min-w-0">
            <span className="block text-[11px] font-bold text-slate-800">{index + 1}. {title}</span>
            <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">{description}</span>
          </span>
          {index < processSteps.length - 1 && <>
            <ArrowRight aria-hidden="true" size={13} className="absolute -bottom-3 left-5 z-10 rotate-90 text-[#f45b1c] xl:hidden" />
            <ArrowRight aria-hidden="true" size={13} className="absolute -right-2 top-1/2 z-10 hidden -translate-y-1/2 text-[#f45b1c] xl:block" />
          </>}
        </li>
      ))}
    </ol>
  </section>
);

export default OwnerOnboardingGuide;