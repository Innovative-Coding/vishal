import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { getCurrentMonthCalendar, type CurrentMonthCalendar as CalendarData } from "@/api/propertyApi";
import { useAuth } from "@/hooks/useAuth";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthFormatter = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
const dateFormatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });

const CurrentMonthCalendar = ({ embedded = false }: { embedded?: boolean }) => {
  const auth = useAuth();
  const userId = auth?.user?.id;
  const [calendar, setCalendar] = useState<CalendarData | null>(null);
  const [visibleMonth, setVisibleMonth] = useState<{ year: number; month: number } | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [isChangingYear, setIsChangingYear] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const visibleMonthRef = useRef(visibleMonth);
  visibleMonthRef.current = visibleMonth;

  useEffect(() => {
    let active = true;
    if (auth?.isLoading) {
      return () => {
        active = false;
      };
    }
    const refreshCalendar = () => {
      const visibleYear = visibleMonthRef.current?.year;
      const calendarRequest = visibleYear
        ? getCurrentMonthCalendar(visibleYear, userId)
        : getCurrentMonthCalendar(new Date().getFullYear(), userId);
      void calendarRequest
        .then((data) => {
          if (!active) return;
          setCalendar(data);
          setError(null);
          setVisibleMonth((current) => {
            if (current) return current;
            const [year, month] = data.today.split("-").map(Number);
            return { year, month: month - 1 };
          });
        })
        .catch(() => {
          if (active) setError("Calendar is temporarily unavailable.");
        });
    };
    refreshCalendar();
    return () => {
      active = false;
    };
  }, [auth?.isLoading, retryAttempt, userId]);

  if (error) {
    return (
      <section role="alert" className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
        <span>{error}</span>
        <button
          type="button"
          onClick={() => setRetryAttempt((attempt) => attempt + 1)}
          className="font-semibold text-teal-800 underline"
        >
          Try again
        </button>
      </section>
    );
  }
  if (!calendar) {
    return <section className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" /> Loading calendar...</section>;
  }
  if (!visibleMonth) return null;

  const eventsByDate = new Map<string, CalendarData["events"]>();
  const visibleMonthStart = `${visibleMonth.year}-${String(visibleMonth.month + 1).padStart(2, "0")}-01`;
  const visibleMonthEnd = `${visibleMonth.year}-${String(visibleMonth.month + 1).padStart(2, "0")}-${String(new Date(Date.UTC(visibleMonth.year, visibleMonth.month + 1, 0)).getUTCDate()).padStart(2, "0")}`;
  for (const event of calendar.events) {
    const startDate = event.start_date < visibleMonthStart ? visibleMonthStart : event.start_date;
    const endDate = event.end_date > visibleMonthEnd ? visibleMonthEnd : event.end_date;
    if (startDate > endDate) continue;
    const start = new Date(`${startDate}T00:00:00Z`);
    const end = new Date(`${endDate}T00:00:00Z`);
    for (const date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
      const dateKey = date.toISOString().slice(0, 10);
      const dayEvents = eventsByDate.get(dateKey) ?? [];
      dayEvents.push(event);
      eventsByDate.set(dateKey, dayEvents);
    }
  }

  const firstWeekday = (new Date(Date.UTC(visibleMonth.year, visibleMonth.month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(visibleMonth.year, visibleMonth.month + 1, 0)).getUTCDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const monthCells = Array.from({ length: cellCount }, (_, index) =>
    index < firstWeekday || index >= firstWeekday + daysInMonth ? null : index - firstWeekday + 1,
  );
  const selectedEvents = selectedDate ? eventsByDate.get(selectedDate) ?? [] : [];
  const nextPaymentDate = calendar.next_payment
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${calendar.next_payment.date}T00:00:00Z`))
    : null;
  const changeMonth = async (offset: number) => {
    const nextDate = new Date(Date.UTC(visibleMonth.year, visibleMonth.month + offset, 1));
    const nextMonth = { year: nextDate.getUTCFullYear(), month: nextDate.getUTCMonth() };
    setSelectedDate(null);
    if (nextMonth.year !== calendar.year) {
      setIsChangingYear(true);
      try {
        const yearData = await getCurrentMonthCalendar(nextMonth.year, userId);
        setCalendar(yearData);
        setVisibleMonth(nextMonth);
      } catch {
        setError("Could not load that month. Please try again.");
      } finally {
        setIsChangingYear(false);
      }
      return;
    }
    setVisibleMonth(nextMonth);
  };
  const goToToday = () => {
    const [year, month] = calendar.today.split("-").map(Number);
    setVisibleMonth({ year, month: month - 1 });
    setSelectedDate(null);
  };

  return (
    <section className={embedded ? "" : "rounded-lg border border-slate-200 bg-white p-3"}>
      <div className="mb-2 flex items-center gap-2">
        <CalendarDays size={15} className="shrink-0 text-teal-700" />
        <h2 className="min-w-0 flex-1 text-sm font-bold text-slate-900">
          {monthFormatter.format(new Date(Date.UTC(visibleMonth.year, visibleMonth.month, 1)))}
        </h2>
        <button type="button" onClick={goToToday} className="rounded px-2 py-1 text-[11px] font-medium text-teal-800 hover:bg-teal-50">Today</button>
        <button type="button" onClick={() => void changeMonth(-1)} disabled={isChangingYear} aria-label="Previous month" className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50"><ChevronLeft size={15} /></button>
        <button type="button" onClick={() => void changeMonth(1)} disabled={isChangingYear} aria-label="Next month" className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50"><ChevronRight size={15} /></button>
      </div>

      {calendar.next_payment && nextPaymentDate && (
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-l-2 border-amber-500 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-950">
          <strong>Next rent payment: {nextPaymentDate}</strong>
          <span className="text-amber-800">{calendar.next_payment.label}</span>
        </div>
      )}

      <div className="grid grid-cols-7 border-l border-t border-slate-200" aria-busy={isChangingYear}>
        {weekdayLabels.map((day) => (
          <div key={day} className="border-b border-r border-slate-200 bg-slate-50 py-1 text-center text-[9px] font-semibold text-slate-500 sm:py-1.5 sm:text-[10px]">{day}</div>
        ))}
        {monthCells.map((day, index) => {
          if (!day) return <span key={`blank-${index}`} className="h-8 border-b border-r border-slate-200 bg-white sm:h-9" />;
          const dateKey = `${visibleMonth.year}-${String(visibleMonth.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const dayEvents = eventsByDate.get(dateKey) ?? [];
          const isToday = dateKey === calendar.today;
          const isSelected = dateKey === selectedDate;
          const eventTypes = [...new Set(dayEvents.map((event) => event.type))];
          const title = dayEvents.map((event) => {
            const paidTime = event.paid_at
              ? new Intl.DateTimeFormat("en-IN", {
                  timeStyle: "short",
                  timeZone: calendar.timezone,
                }).format(new Date(event.paid_at))
              : null;
            return `${event.label}${paidTime ? ` · Paid at ${paidTime}` : ""}`;
          }).join("; ");
          return (
            <button
              key={dateKey}
              type="button"
              title={title || `Select ${dateFormatter.format(new Date(`${dateKey}T00:00:00Z`))}`}
              aria-label={`${dateFormatter.format(new Date(`${dateKey}T00:00:00Z`))}${title ? `: ${title}` : ". No scheduled events."}`}
              aria-current={isToday ? "date" : undefined}
              aria-pressed={isSelected}
              onClick={() => setSelectedDate(isSelected ? null : dateKey)}
              className={`flex h-8 flex-col items-center justify-center gap-0.5 border-b border-r border-slate-200 text-[11px] transition-colors sm:h-9 ${isToday ? "font-bold text-teal-800" : "text-slate-700"} ${isSelected ? "bg-teal-50 ring-1 ring-inset ring-teal-600" : "bg-white hover:bg-slate-50"}`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-full ${isToday ? "bg-teal-700 text-white" : ""}`}>{day}</span>
              <span className="flex h-1 gap-0.5">
                {eventTypes.map((type) => <i key={type} className={`h-1 w-1 rounded-full ${type === "rent_due" ? "bg-amber-500" : type === "rent_reminder" ? "bg-orange-500" : type === "rent_paid" ? "bg-emerald-500" : "bg-sky-500"}`} />)}
              </span>
            </button>
          );
        })}
      </div>

      {selectedDate && (
        <div className="mt-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px]">
          <p className="mb-1 font-semibold text-slate-800">{dateFormatter.format(new Date(`${selectedDate}T00:00:00Z`))}</p>
          {selectedEvents.length ? selectedEvents.map((event) => {
            const paidTime = event.paid_at
              ? new Intl.DateTimeFormat("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: calendar.timezone,
                }).format(new Date(event.paid_at))
              : null;
            const eventClass = event.type === "rent_due"
              ? "text-amber-800"
              : event.type === "rent_reminder"
                ? "text-orange-800"
                : event.type === "rent_paid"
                  ? "text-emerald-800"
                  : "text-sky-800";
            return (
              <p key={event.id} className={`py-0.5 ${eventClass}`}>
                {event.label}{paidTime ? ` · Paid at ${paidTime}` : ""}
              </p>
            );
          }) : <p className="text-slate-500">No bookings or rent payments scheduled.</p>}
        </div>
      )}

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500">
        {calendar.next_payment && <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />Rent due</span>}
        {calendar.next_payment && <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-orange-500" />Rent reminder</span>}
        {calendar.events.some((event) => event.type === "rent_paid") && <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />Rent paid</span>}
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-500" />Booking</span>
        {calendar.truncated && <span className="text-amber-700">Some busy dates are omitted.</span>}
      </div>
    </section>
  );
};

export default CurrentMonthCalendar;