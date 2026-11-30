import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Moss } from "../../components/Moss";
import { Icon } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { WeatherChip } from "../../components/WeatherChip";
import { TaskRow } from "../../components/TaskRow";
import { EmptyState, ErrorState, Skeleton, SkeletonList } from "../../components/States";
import { useTasks } from "../../hooks/useTasks";
import { useWeather } from "../../hooks/useWeather";
import { useDailyNote } from "../../hooks/useDailyNote";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { listLogs } from "../../db/repos/care";
import { careStreak } from "../../domain/streak";
import { useSettings } from "../../state/SettingsContext";
import { dueDelta, fmtDate, greetingKey, weekdayShort, WEATHER_ICON } from "../../lib/format";

export default function Today() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const tasks = useTasks();
  const weather = useWeather();
  const note = useDailyNote(tasks.data, weather.data);
  const logs = useLiveQuery(listLogs, []);
  const [forecast, setForecast] = useState(false);
  const locale = settings.locale;
  const now = new Date();
  const streak = useMemo(() => (tasks.data && logs.data ? careStreak(logs.data, tasks.data.today) : 0), [tasks.data, logs.data]);

  const dateText = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(now);
  const units = settings.units;
  const temp = (c: number) => (units === "imperial" ? Math.round((c * 9) / 5 + 32) : Math.round(c));

  const data = tasks.data;
  const hasPlants = (data?.plants.length ?? 0) > 0;

  return (
    <>
      <header className="hero">
        <div className="hero__row">
          <div className="grow">
            <p className="hero__date">{dateText}</p>
            <h1 className="hero__title">{t(`today.greeting.${greetingKey(now)}`)}</h1>
          </div>
          <Link to="/search" className="icon-btn icon-btn--filled" aria-label={t("nav.search")}>
            <Icon name="search" />
          </Link>
        </div>
        <div className="hero__row hero__row--chips">
          <WeatherChip
            weather={weather.data}
            hasLocation={weather.hasLocation}
            loading={weather.loading}
            units={units}
            onOpen={() => (weather.hasLocation && weather.data ? setForecast(true) : navigate("/settings#location"))}
          />
          {streak > 0 && (
            <span className="wchip wchip--streak" title={t("today.streak", { count: streak })}>
              <Icon name="flame" size={18} />
              <strong>{streak}</strong>
              <span className="sr-only">{t("today.streak", { count: streak })}</span>
            </span>
          )}
        </div>
      </header>

      <div className="page stack">
        {/* Moss daily note */}
        <section className="note" aria-label={t("today.mossNote")}>
          <Moss mood={note.note?.mood ?? "happy"} size={72} decorative />
          <div className="note__bubble">
            {note.loading || !tasks.data ? (
              <div className="stack" style={{ gap: 8 }} role="status" aria-label={t("common.loading")}>
                <Skeleton h={14} />
                <Skeleton h={14} w="70%" />
              </div>
            ) : (
              <>
                <p>{note.note?.note}</p>
                {note.note?.tip && <p className="note__tip">💡 {note.note.tip}</p>}
              </>
            )}
          </div>
        </section>

        {tasks.loading && !data && <SkeletonList rows={3} />}
        {tasks.error && <ErrorState onRetry={tasks.reload} />}

        {data && !hasPlants && (
          <EmptyState mood="happy" title={t("today.emptyTitle")} text={t("today.emptyText")}>
            <Link to="/scan/identify" className="btn">
              <Icon name="scan" size={20} /> {t("today.identify")}
            </Link>
            <Link to="/plant/new" className="btn btn--secondary">
              {t("today.addManually")}
            </Link>
            <Link to="/demo" className="btn btn--ghost">
              {t("today.seeExample")}
            </Link>
          </EmptyState>
        )}

        {data && hasPlants && (
          <>
            <h2 className="section-title">
              {t("today.tasksTitle")}
              {data.dueCount > 0 && <span className="tag">{data.dueCount}</span>}
            </h2>

            {data.dueCount === 0 ? (
              <div className="card allclear">
                <Moss mood="celebrating" size={96} decorative />
                <div>
                  <h3>{t("today.allDone")}</h3>
                  <p className="muted">{streak > 0 ? t("today.allDoneStreak", { count: streak }) : t("today.allDoneText")}</p>
                </div>
              </div>
            ) : (
              data.dueGroups.map((g) => (
                <section key={g.garden.id} className="stack" style={{ gap: 10 }} aria-label={g.garden.name}>
                  <h3 className="group-title">
                    <span aria-hidden="true">{g.garden.icon}</span> {g.garden.name}
                  </h3>
                  <ul className="tasklist">
                    {g.items.map((v) => (
                      <TaskRow key={v.task.id} task={v.task} plant={v.plant} today={data.today} />
                    ))}
                  </ul>
                </section>
              ))
            )}

            {data.treatments.length > 0 && (
              <>
                <h2 className="section-title">{t("today.treatments")}</h2>
                <ul className="tstrip">
                  {data.treatments.map((tv) => (
                    <li key={tv.plan.id}>
                      <Link to={`/plant/${tv.plant.id}?tab=health`} className="tcard">
                        <strong className="truncate">{tv.plant.nickname}</strong>
                        <span className="small muted truncate">{tv.plan.title}</span>
                        <div
                          className="progress"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={tv.total}
                          aria-valuenow={tv.done}
                          aria-label={t("health.treatmentProgress", { done: tv.done, total: tv.total })}
                        >
                          <span style={{ width: `${tv.total ? (tv.done / tv.total) * 100 : 0}%` }} />
                        </div>
                        <span className="small">{t("health.treatmentProgress", { done: tv.done, total: tv.total })}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {data.upcoming.length > 0 && (
              <>
                <h2 className="section-title">{t("today.comingUp")}</h2>
                <div className="stack" style={{ gap: 8 }}>
                  {data.upcoming.map((d) => {
                    const delta = dueDelta(d.date, data.today);
                    const label =
                      delta === 1
                        ? t("care.dueTomorrow")
                        : fmtDate(d.date, locale, { weekday: "long", day: "numeric", month: "short" });
                    return (
                      <details key={d.date} className="day">
                        <summary>
                          <span className="day__label">{label}</span>
                          <span className="tag">{t("today.taskCount", { count: d.items.length })}</span>
                          <Icon name="down" size={18} className="day__chev" />
                        </summary>
                        <ul className="tasklist" style={{ marginTop: 8 }}>
                          {d.items.map((v) => (
                            <TaskRow key={v.task.id} task={v.task} plant={v.plant} today={data.today} actions={false} />
                          ))}
                        </ul>
                      </details>
                    );
                  })}
                </div>
              </>
            )}

            <h2 className="section-title">{t("today.quick")}</h2>
            <div className="quick">
              <Link to="/scan/identify" className="quick__btn">
                <Icon name="scan" size={26} />
                {t("today.identify")}
              </Link>
              <Link to="/scan/diagnose" className="quick__btn">
                <Icon name="treatment" size={26} />
                {t("today.diagnose")}
              </Link>
              <Link to="/moss" className="quick__btn">
                <Icon name="chat" size={26} />
                {t("today.askMoss")}
              </Link>
            </div>
          </>
        )}
      </div>

      <Sheet open={forecast} onClose={() => setForecast(false)} title={t("today.forecastTitle")}>
        {weather.data && (
          <>
            {settings.location && (
              <p className="muted small" style={{ marginBottom: 8 }}>
                <Icon name="pin" size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> {settings.location.label}
              </p>
            )}
            <ul className="forecast">
              {weather.data.daily.map((d, i) => (
                <li key={d.date}>
                  <span className="forecast__day">{i === 0 ? t("today.todayShort") : weekdayShort(d.date, locale)}</span>
                  <Icon name={WEATHER_ICON[d.kind]} size={22} />
                  <span className="forecast__rain">
                    {d.precipProb != null ? (
                      <>
                        <Icon name="drop" size={12} strokeWidth={2.6} /> {Math.round(d.precipProb)}%
                      </>
                    ) : d.precipMm > 0 ? (
                      `${d.precipMm.toFixed(1)} mm`
                    ) : (
                      ""
                    )}
                  </span>
                  <span className="forecast__t">
                    <strong>{temp(d.tMaxC)}°</strong> <span className="muted">{temp(d.tMinC)}°</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Sheet>
    </>
  );
}
