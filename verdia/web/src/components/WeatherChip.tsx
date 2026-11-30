import { useTranslation } from "react-i18next";
import type { WeatherResult } from "../domain/types";
import { Icon } from "./Icon";
import { WEATHER_ICON } from "../lib/format";

export function WeatherChip({
  weather,
  hasLocation,
  loading,
  onOpen,
  units,
}: {
  weather: WeatherResult | null;
  hasLocation: boolean;
  loading: boolean;
  onOpen: () => void;
  units: "metric" | "imperial";
}) {
  const { t } = useTranslation();
  if (!hasLocation) {
    return (
      <button type="button" className="wchip wchip--empty" onClick={onOpen}>
        <Icon name="pin" size={18} />
        {t("today.setLocation")}
      </button>
    );
  }
  if (!weather) {
    return (
      <div className="wchip wchip--empty" role="status" aria-busy={loading}>
        <Icon name="cloud" size={18} />
        {loading ? t("common.loading") : t("today.weatherUnavailable")}
      </div>
    );
  }
  const today = weather.daily[0];
  const prob = today?.precipProb;
  const temp = units === "imperial" ? Math.round((weather.current.tempC * 9) / 5 + 32) : Math.round(weather.current.tempC);
  return (
    <button type="button" className="wchip" onClick={onOpen} aria-label={t("today.openForecast")}>
      <Icon name={WEATHER_ICON[weather.current.kind]} size={20} />
      <strong>{temp}°</strong>
      {prob != null && (
        <span className="wchip__rain">
          <Icon name="drop" size={13} strokeWidth={2.4} />
          {Math.round(prob)}%
        </span>
      )}
    </button>
  );
}
