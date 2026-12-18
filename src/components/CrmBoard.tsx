"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { updateLeadStatus } from "@/lib/actions";
import { STATUS_LABEL, STATUS_TONE, type Status } from "@/lib/constants";
import type { Campaign, Lead, User } from "@/lib/types";

const COLUMNS: Status[] = ["NEW", "ASSIGNED", "CONTACTED", "RESPONDED", "QUALIFIED", "APPLICATION_STARTED", "APPROVED", "CONVERTED", "NOT_INTERESTED", "UNRESPONSIVE", "INVALID_DATA", "LOST"];
type CardLead = Lead & { campaignName: string; epmName: string | null; lcName: string | null; note: string | null };

export default function CrmBoard({ leads, campaigns, users }: { leads: CardLead[]; campaigns: Campaign[]; users: User[] }) {
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [items, setItems] = useState(leads);
  const [dragged, setDragged] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const move = (id: string, status: Status) => {
    setItems((all) => all.map((lead) => lead.id === id ? { ...lead, status } : lead));
    startTransition(() => { void updateLeadStatus(id, status); });
  };
  return <>
    <div className="crm-toolbar">
      <div><b>{items.length}</b> EP records <span className="muted">· Drag cards to update status</span></div>
      <div className="view-switch" aria-label="CRM view"><button className={view === "kanban" ? "active" : ""} onClick={() => setView("kanban")}>Kanban</button><button className={view === "table" ? "active" : ""} onClick={() => setView("table")}>Table</button></div>
    </div>
    {isPending && <p className="crm-saving" role="status">Saving status…</p>}
    {view === "kanban" ? <div className="kanban-board">
      {COLUMNS.map((status) => <section className="kanban-column" key={status} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (dragged) move(dragged, status); setDragged(null); }}>
        <header><span className={`status-dot ${STATUS_TONE[status]}`} /><h2>{STATUS_LABEL[status]}</h2><b>{items.filter((l) => l.status === status).length}</b></header>
        <div className="kanban-stack">
          {items.filter((l) => l.status === status).map((lead) => <article className="ep-card" draggable key={lead.id} onDragStart={() => setDragged(lead.id)}>
            <div className="ep-card-top"><span className="chip blue">{lead.ref}</span><span className="drag-handle" aria-label="Drag EP">⠿</span></div>
            <h3><Link href={`/admin/leads/${lead.id}`}>{lead.firstName} {lead.lastName}</Link></h3>
            <p className="ep-contact">{lead.email}<br />{lead.phone}</p>
            <div className="ep-meta"><span>{lead.interests.join(" · ")}</span><span>{lead.campaignName}</span></div>
            <div className="ep-assignment"><span>{lead.lcName ?? "National queue"}</span><span>{lead.epmName ?? "Unassigned EPM"}</span></div>
            {lead.followUpAt && <div className="follow-up">↗ Follow up {new Date(lead.followUpAt).toLocaleDateString("en-GB")}</div>}
          </article>)}
          {!items.some((l) => l.status === status) && <div className="kanban-empty">Drop EPs here</div>}
        </div>
      </section>)}
    </div> : <div className="ad-table-wrap"><table><thead><tr><th>EP</th><th>Contact</th><th>Product / campaign</th><th>LC / EPM</th><th>Status</th><th>Follow-up</th></tr></thead><tbody>{items.map((lead) => <tr key={lead.id}><td><Link href={`/admin/leads/${lead.id}`}><b>{lead.firstName} {lead.lastName}</b></Link><br /><span className="muted small">{lead.ref}</span></td><td className="small">{lead.email}<br />{lead.phone}</td><td>{lead.interests.join(", ")}<br /><span className="muted small">{lead.campaignName}</span></td><td>{lead.lcName ?? "National queue"}<br /><span className="muted small">{lead.epmName ?? "Unassigned"}</span></td><td><span className={`chip ${STATUS_TONE[lead.status]}`}>{STATUS_LABEL[lead.status]}</span></td><td>{lead.followUpAt ? new Date(lead.followUpAt).toLocaleDateString("en-GB") : "—"}</td></tr>)}</tbody></table></div>}
  </>;
}
