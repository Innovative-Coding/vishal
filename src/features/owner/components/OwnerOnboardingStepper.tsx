import { Check } from "lucide-react";

export const OWNER_ONBOARDING_STEPS = [
  ["KYC Verification", "Verify your identity and ownership details"],
  ["Property Information", "Add basic details about your property"],
  ["Add Room", "Add details of the room you want to rent"],
  ["Amenities & Features", "Add amenities and other features"],
  ["Preview & Publish", "Review all details and publish your listing"],
] as const;

type OwnerOnboardingStepperProps = {
  activeStep: number;
  onNavigate: (step: number) => void;
  canNavigateTo?: (step: number) => boolean;
  completedSteps?: readonly number[];
};

const OwnerOnboardingStepper = ({ activeStep, onNavigate, canNavigateTo, completedSteps }: OwnerOnboardingStepperProps) => (
  <aside className="rooista-surface h-fit p-2 lg:p-4">
    <h2 className="mb-2 text-xs font-bold lg:mb-5 lg:text-sm">Your progress</h2>
    <ol className="relative flex items-start justify-between lg:block lg:space-y-5" aria-label="Owner onboarding progress">
      {OWNER_ONBOARDING_STEPS.map(([title, subtitle], index) => {
        const completed = completedSteps ? completedSteps.includes(index) : index < activeStep;
        const current = index === activeStep;
        const navigable = (completed || current) && (canNavigateTo?.(index) ?? true);

        return (
          <li
            key={title}
            aria-current={current ? "step" : undefined}
            className={`relative min-w-0 flex-1 rounded-md transition-colors duration-300 ease-in-out motion-reduce:transition-none lg:flex-none ${current ? "bg-[#fff7f2] text-[#f45b1c]" : "text-slate-500"}`}
          >
            <button
              type="button"
              disabled={!navigable}
              onClick={() => onNavigate(index)}
              className="flex w-full flex-col items-center gap-1 rounded-md px-1 py-2 text-center transition-colors duration-300 ease-in-out hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent motion-reduce:transition-none lg:flex-row lg:items-start lg:gap-3 lg:px-2 lg:text-left"
            >
              <span className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-all duration-300 ease-in-out motion-reduce:transition-none ${completed ? "border-emerald-500 bg-emerald-500 text-white" : current ? "scale-105 border-[#f45b1c] bg-[#f45b1c] text-white" : "border-slate-300 bg-white"}`}>
                {completed ? <Check size={13} /> : index + 1}
              </span>
              <span className="min-w-0 lg:pt-1">
                <span className="block truncate text-[9px] font-semibold leading-3 lg:text-xs lg:leading-normal">{title}</span>
                <span className="mt-1 hidden text-[10px] leading-4 text-slate-500 lg:block">
                  {subtitle}
                </span>
              </span>
            </button>
            {index < OWNER_ONBOARDING_STEPS.length - 1 && (
              <>
                <span aria-hidden="true" className={`absolute left-[calc(50%+12px)] right-[calc(-50%+12px)] top-[19px] h-px transition-colors duration-300 ease-in-out motion-reduce:transition-none lg:hidden ${completed ? "bg-emerald-500" : "bg-slate-200"}`} />
                <span aria-hidden="true" className={`absolute bottom-[-28px] left-[19px] top-8 hidden w-px transition-colors duration-300 ease-in-out motion-reduce:transition-none lg:block ${completed ? "bg-emerald-500" : "bg-slate-200"}`} />
              </>
            )}
          </li>
        );
      })}
    </ol>
  </aside>
);

export default OwnerOnboardingStepper;