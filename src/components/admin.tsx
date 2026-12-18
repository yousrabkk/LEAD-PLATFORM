import { STATUS_LABEL, STATUS_TONE, type Status } from "@/lib/constants";

export const val = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function Flash({ msg, err }: { msg?: string; err?: string }) {
  if (!msg && !err) return null;
  return (
    <div className={"ad-flash " + (err ? "err" : "msg")} role={err ? "alert" : "status"}>
      {err || msg}
    </div>
  );
}
export function StatusChip({ s }: { s: string }) {
  return <span className={"chip " + (STATUS_TONE[s as Status] ?? "grey")}>{STATUS_LABEL[s as Status] ?? s}</span>;
}
export const fmt = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
export const fmtDay = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export function Bars({ rows, tone = "" }: { rows: { label: string; n: number; extra?: string }[]; tone?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="muted small">Nothing to show yet.</p>;
  return (
    <div className="bars">
      {rows.map((r) => (
        <div className="bar" key={r.label}>
          <span title={r.label}>{r.label}</span>
          <span className="track"><span className={"fill " + tone} style={{ width: (r.n / max) * 100 + "%" }} /></span>
          <em>{r.n}{r.extra ? <small className="muted" style={{ fontWeight: 400 }}> {r.extra}</small> : null}</em>
        </div>
      ))}
    </div>
  );
}
