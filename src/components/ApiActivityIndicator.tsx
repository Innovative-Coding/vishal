import { useEffect, useState } from "react";
import BrandLoader from "@/components/BrandLoader";

type Activity = { id: string; label: string; active: boolean };

const ApiActivityIndicator = () => {
  const [activities, setActivities] = useState<Record<string, string>>({});
  const latestActivityId = Object.keys(activities).at(-1) ?? null;
  const label = latestActivityId ? activities[latestActivityId] : undefined;

  useEffect(() => {
    const onActivity = (event: Event) => {
      const detail = (event as CustomEvent<Activity>).detail;
      if (!detail?.id) return;
      setActivities((current) => {
        if (detail.active) return { ...current, [detail.id]: detail.label };
        const next = { ...current };
        delete next[detail.id];
        return next;
      });
    };
    window.addEventListener("rooista:api-activity", onActivity);
    return () => window.removeEventListener("rooista:api-activity", onActivity);
  }, []);

  if (!latestActivityId || !label) return null;
  return <BrandLoader label={label} overlay />;
};

export default ApiActivityIndicator;
