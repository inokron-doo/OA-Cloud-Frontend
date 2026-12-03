import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { FiThermometer } from "react-icons/fi";
import { LuDroplets, LuGauge } from "react-icons/lu";

import { weatherHistory } from "../../api/barns";
import { useBarn } from "../../context/BarnContext";
import { parseUtc } from "../../utils/time";

type ClimateType = "temperature" | "humidity" | "thi";

// How far back to look for the barn sensor's last reading.
const LAST_READING_WINDOW_HOURS = 6;

interface Reading {
    time: number;
    temperature: number | null;
    humidity: number | null;
    thi: number | null;
}

/**
 * Compact strip with the barn sensor's last reading (same source as the solid line of
 * the climate chart in ClimateSection, but the raw last value instead of a 15-min
 * average), with the time of that reading.
 */
const ClimateNow = () => {
    const { t } = useTranslation();
    const { selectedBarn: activeBarn } = useBarn();
    const barnId = activeBarn?.barn_id || null;

    const [reading, setReading] = useState<Reading | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        const fetchLastReading = async () => {
            if (!barnId) {
                setReading(null);
                return;
            }
            try {
                setIsLoading(true);
                // Explicit window ending now: without start/end the backend anchors the window
                // to the farmer's day, which can lie in the future. 1-minute buckets = the
                // readings themselves; the newest row is the last reading.
                const end = Date.now() + 5 * 60 * 1000;
                const start = end - LAST_READING_WINDOW_HOURS * 3600 * 1000;
                const res = await weatherHistory(barnId, undefined, new Date(start).toISOString(), new Date(end).toISOString(), 1);
                const rows: any[] = res?.data || [];
                if (rows.length === 0) {
                    setReading(null);
                    return;
                }
                const last = rows.reduce((a, b) => (parseUtc(b.obs_time) > parseUtc(a.obs_time) ? b : a));
                setReading({
                    time: parseUtc(last.obs_time),
                    temperature: last.temperature ?? null,
                    humidity: last.humidity ?? null,
                    thi: last.thi ?? null,
                });
            } catch (error) {
                console.error("Barn sensor reading error:", error);
                setReading(null);
            } finally {
                setIsLoading(false);
            }
        };
        fetchLastReading();
    }, [barnId]);

    const iconMap: Record<ClimateType, any> = { temperature: FiThermometer, humidity: LuDroplets, thi: LuGauge };
    const styleMap: Record<ClimateType, any> = {
        temperature: { bg: "bg-[#FFF7ED]", border: "border-[#FFD6A7]", text: "text-[#7E2A0C]", iconColor: "text-[#F54900]" },
        humidity: { bg: "bg-[#EFF6FF]", border: "border-[#BEDBFF]", text: "text-[#1C398E]", iconColor: "text-[#155DFC]" },
        thi: { bg: "bg-[#FAF5FF]", border: "border-[#E9D4FF]", text: "text-[#59168B]", iconColor: "text-[#9810FA]" },
    };

    if (!barnId) {
        return null;
    }

    const timeLabel = reading
        ? new Date(reading.time).toLocaleString(undefined, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
        : "";
    const heading = isLoading
        ? t("dashboardPage.barn_sensor_loading", "Barn sensor …")
        : reading
            ? t("dashboardPage.barn_sensor_last", { defaultValue: "Barn sensor, last reading {{time}}", time: timeLabel })
            : t("dashboardPage.barn_sensor_none", { defaultValue: "No barn sensor reading in the last {{hours}} h", hours: LAST_READING_WINDOW_HOURS });

    const format = (type: ClimateType): string => {
        if (isLoading) return "...";
        const v = reading?.[type];
        if (v === null || v === undefined || Number.isNaN(Number(v))) return "–";
        return Number(v).toFixed(type === "humidity" ? 0 : 1);
    };

    return (
        // 3-up on every breakpoint. Mobile: compact vertical cards (icon / value /
        // label). Desktop: slim horizontal rows (icon + label … value) so they read
        // as a stat bar instead of three oversized tiles.
        <div>
        <p className="text-[12px] text-[#6A7282] mb-1.5">{heading}</p>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {(["temperature", "humidity", "thi"] as ClimateType[]).map((type) => {
                const Icon = iconMap[type];
                const s = styleMap[type];
                const value = format(type);
                const unit = value === "–" || value === "..." ? "" : type === "temperature" ? "°C" : type === "humidity" ? "%" : "";
                const label = t(`dashboardPage.cli_${type === "temperature" ? "temp" : type === "humidity" ? "hum" : "thi"}`);
                return (
                    <div
                        key={type}
                        className={`rounded-xl border p-3 sm:py-2.5 flex flex-col items-center text-center gap-1 sm:flex-row sm:items-center sm:text-left sm:gap-2.5 ${s.bg} ${s.border}`}
                    >
                        <Icon className={`order-1 ${s.iconColor}`} size={20} />
                        <span className="order-3 sm:order-2 text-[11px] sm:text-sm text-[#4A5565] truncate max-w-full">{label}</span>
                        <p className={`order-2 sm:order-3 sm:ml-auto text-lg sm:text-base font-semibold leading-tight whitespace-nowrap ${s.text}`}>
                            {value}
                            {unit && <span className="text-xs ml-0.5 font-normal opacity-80">{unit}</span>}
                        </p>
                    </div>
                );
            })}
        </div>
        </div>
    );
};

export default ClimateNow;
