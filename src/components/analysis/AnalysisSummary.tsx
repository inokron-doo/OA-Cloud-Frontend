// Summary tab of the Analysis page: three plain cards built from GET /feed/summary.
// 1. hours per day below the low-feed threshold, 2. hours per day at or above the heat-stress THI,
// 3. eating rhythm (feed-fall rate by hour of day) with the scheduled feeding windows.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea,
} from "recharts";

import { getFeedSummary } from "../../api/feed";

const RED = "#F04438";
const ORANGE = "#F79009";
const GREEN = "#12B76A";

interface SummaryDay {
    date: string;
    empty_hours: number;
    feed_data_hours: number;
    heat_hours: number;
    climate_data_hours: number;
}

interface Summary {
    thresholds: { low_feed_percent: number; heat_stress_thi: number };
    days: SummaryDay[];
    totals: {
        empty_hours: number;
        days_with_empty: number;
        heat_hours: number;
        days_with_heat: number;
        days_with_feed_data: number;
        days_with_climate_data: number;
    };
    rhythm: { hour: number; rate_pct_per_h: number | null; data_hours: number }[];
    feedings: { name: string | null; time_start: string | null; time_end: string | null }[];
}

interface FeedingLocation {
    feeding_location_id: string;
    name: string;
}

interface AnalysisSummaryProps {
    locationId: string | null;
    locations: FeedingLocation[];
    onLocationChange: (id: string) => void;
    barnId: string | null;
}

const fmtDay = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;

const hourOf = (hhmm: string | null) => (hhmm ? Number(hhmm.slice(0, 2)) : null);

const tooltipStyle = { borderRadius: "12px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" };

function Card({ title, subtitle, badge, children }: { title: string; subtitle: string; badge?: string; children: React.ReactNode }) {
    return (
        <div className="bg-white border border-[#E5E7EB] rounded-[14px] p-6">
            <div className="flex items-start justify-between mb-4 flex-wrap gap-2">
                <div className="flex flex-col gap-1">
                    <h2 className="text-[16px] font-semibold text-[#101828]">{title}</h2>
                    <p className="text-[12px] text-[#667085]">{subtitle}</p>
                </div>
                {badge && (
                    <div className="text-[13px] font-medium text-[#667085] bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100">
                        {badge}
                    </div>
                )}
            </div>
            {children}
        </div>
    );
}

function Empty({ text }: { text: string }) {
    return (
        <div className="h-40 flex items-center justify-center text-[13px] text-[#98A2B3] border-2 border-dashed border-gray-100 rounded-xl bg-gray-50/30">
            {text}
        </div>
    );
}

function AnalysisSummary({ locationId, locations, onLocationChange, barnId }: AnalysisSummaryProps) {
    const { t } = useTranslation();
    const [days, setDays] = useState<number>(Number(localStorage.getItem("analysis_summary_days")) || 30);
    const [endDate, setEndDate] = useState<string>("");
    // The result is stored with the request it answers, so "loading" is simply "no result for this request yet".
    const [result, setResult] = useState<{ key: string; data: Summary | null; error: boolean } | null>(null);
    const requestKey = `${locationId}|${days}|${endDate}`;

    useEffect(() => {
        if (!locationId) return;
        let cancelled = false;
        getFeedSummary(locationId, days, endDate || undefined)
            .then((res: Summary) => { if (!cancelled) setResult({ key: requestKey, data: res, error: false }); })
            .catch(() => { if (!cancelled) setResult({ key: requestKey, data: null, error: true }); });
        return () => { cancelled = true; };
    }, [locationId, days, endDate, requestKey]);

    const isLoading = !!locationId && result?.key !== requestKey;
    const data = !isLoading ? result?.data ?? null : null;
    const error = !isLoading && !!result?.error;

    const handleDays = (v: number) => {
        setDays(v);
        localStorage.setItem("analysis_summary_days", String(v));
    };

    const dayRows = (data?.days || []).map((d) => ({ ...d, label: fmtDay(d.date) }));
    const rhythmRows = (data?.rhythm || []).map((r) => ({ ...r, label: String(r.hour).padStart(2, "0") }));
    const unitH = t("anaylsis.summary_unit_h");

    return (
        <div className="space-y-6">
            {/* Selection */}
            <div className="bg-white border border-[#E5E7EB] rounded-[14px] p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                    <div className="space-y-1.5">
                        <label className="text-[13px] font-medium text-[#475467]">{t("anaylsis.summary_location")}</label>
                        <select
                            value={locationId || ""}
                            onChange={(e) => onLocationChange(e.target.value)}
                            disabled={!barnId}
                            className="w-full h-11 px-4 rounded-xl border border-[#D1D5DC] bg-white text-[14.5px] text-[#101828] outline-none cursor-pointer disabled:opacity-50"
                        >
                            <option value="">{t("navbar.select_location")}</option>
                            {locations.map((loc) => (
                                <option key={loc.feeding_location_id} value={loc.feeding_location_id}>{loc.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[13px] font-medium text-[#475467]">{t("anaylsis.summary_period")}</label>
                        <select
                            value={days}
                            onChange={(e) => handleDays(Number(e.target.value))}
                            className="w-full h-11 px-4 rounded-xl border border-[#D1D5DC] bg-white text-[14.5px] text-[#101828] outline-none cursor-pointer"
                        >
                            <option value={7}>{t("anaylsis.summary_days_7")}</option>
                            <option value={30}>{t("anaylsis.summary_days_30")}</option>
                            <option value={90}>{t("anaylsis.summary_days_90")}</option>
                        </select>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[13px] font-medium text-[#475467]">{t("anaylsis.summary_end_date")}</label>
                        <input
                            type="date"
                            value={endDate}
                            max={new Date().toISOString().split("T")[0]}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full h-11 px-3 rounded-xl border border-[#D1D5DC] bg-white text-[14px] text-[#101828] outline-none"
                        />
                    </div>
                </div>
            </div>

            {!barnId || !locationId ? (
                <Empty text={!barnId ? t("anaylsis.text_7") : t("anaylsis.text_8")} />
            ) : isLoading ? (
                <Empty text={t("anaylsis.summary_loading")} />
            ) : error || !data ? (
                <Empty text={t("anaylsis.summary_error")} />
            ) : (
                <>
                    {/* 1. Empty trough */}
                    <Card
                        title={t("anaylsis.summary_empty_title")}
                        subtitle={t("anaylsis.summary_empty_sub", { pct: data.thresholds.low_feed_percent })}
                        badge={t("anaylsis.summary_empty_badge", { hours: data.totals.empty_hours, days: data.totals.days_with_empty })}
                    >
                        {data.totals.days_with_feed_data === 0 ? (
                            <Empty text={t("anaylsis.summary_no_feed_data")} />
                        ) : (
                            <div className="h-56 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={dayRows} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#F0F0F0" />
                                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#666" }} axisLine={{ stroke: "#666" }} interval="preserveStartEnd" />
                                        <YAxis tick={{ fontSize: 11, fill: "#666" }} axisLine={{ stroke: "#666" }} domain={[0, 24]} unit={unitH} />
                                        <Tooltip
                                            contentStyle={tooltipStyle}
                                            formatter={(v, _n, item) => [
                                                t("anaylsis.summary_tip_hours", { hours: v, data: (item?.payload as SummaryDay | undefined)?.feed_data_hours }),
                                                t("anaylsis.summary_empty_series"),
                                            ]}
                                        />
                                        <Bar dataKey="empty_hours" fill={RED} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </Card>

                    {/* 2. Heat stress */}
                    <Card
                        title={t("anaylsis.summary_heat_title")}
                        subtitle={t("anaylsis.summary_heat_sub", { thi: data.thresholds.heat_stress_thi })}
                        badge={data.totals.days_with_climate_data > 0
                            ? t("anaylsis.summary_heat_badge", { hours: data.totals.heat_hours, days: data.totals.days_with_heat })
                            : undefined}
                    >
                        {data.totals.days_with_climate_data === 0 ? (
                            <Empty text={t("anaylsis.summary_no_climate_data")} />
                        ) : (
                            <div className="h-56 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={dayRows} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#F0F0F0" />
                                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#666" }} axisLine={{ stroke: "#666" }} interval="preserveStartEnd" />
                                        <YAxis tick={{ fontSize: 11, fill: "#666" }} axisLine={{ stroke: "#666" }} domain={[0, 24]} unit={unitH} />
                                        <Tooltip
                                            contentStyle={tooltipStyle}
                                            formatter={(v, _n, item) => [
                                                t("anaylsis.summary_tip_hours", { hours: v, data: (item?.payload as SummaryDay | undefined)?.climate_data_hours }),
                                                t("anaylsis.summary_heat_series"),
                                            ]}
                                        />
                                        <Bar dataKey="heat_hours" fill={ORANGE} radius={[3, 3, 0, 0]} isAnimationActive={false} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </Card>

                    {/* 3. Eating rhythm */}
                    <Card title={t("anaylsis.summary_rhythm_title")} subtitle={t("anaylsis.summary_rhythm_sub")}>
                        {rhythmRows.every((r) => r.rate_pct_per_h == null) ? (
                            <Empty text={t("anaylsis.summary_no_feed_data")} />
                        ) : (
                            <>
                                <div className="h-56 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={rhythmRows} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#F0F0F0" />
                                            <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#666" }} axisLine={{ stroke: "#666" }} />
                                            <YAxis tick={{ fontSize: 11, fill: "#666" }} axisLine={{ stroke: "#666" }} unit={t("anaylsis.consumption_unit")} />
                                            {data.feedings.map((f, i) => {
                                                const a = hourOf(f.time_start);
                                                const b = hourOf(f.time_end);
                                                if (a == null) return null;
                                                return (
                                                    <ReferenceArea
                                                        key={i}
                                                        x1={String(a).padStart(2, "0")}
                                                        x2={String(b != null && b > a ? Math.min(b, 23) : a).padStart(2, "0")}
                                                        fill={GREEN}
                                                        fillOpacity={0.12}
                                                        stroke={GREEN}
                                                        strokeOpacity={0.4}
                                                        label={{ value: f.name || t("anaylsis.summary_feeding"), position: "insideTop", fontSize: 10, fill: GREEN }}
                                                    />
                                                );
                                            })}
                                            <Tooltip
                                                contentStyle={tooltipStyle}
                                                labelFormatter={(l) => `${l}:00–${l}:59`}
                                                formatter={(v) => [`${v ?? "—"} ${t("anaylsis.consumption_unit")}`, t("anaylsis.summary_rhythm_series")]}
                                            />
                                            <Bar dataKey="rate_pct_per_h" fill="#2970FF" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                                {data.feedings.length > 0 && (
                                    <p className="mt-2 text-[12px] text-[#667085]">
                                        {t("anaylsis.summary_feedings")}{" "}
                                        {data.feedings.map((f) => `${f.name || ""} ${f.time_start}–${f.time_end}`).join(", ")}
                                    </p>
                                )}
                            </>
                        )}
                    </Card>

                </>
            )}
        </div>
    );
}

export default AnalysisSummary;
