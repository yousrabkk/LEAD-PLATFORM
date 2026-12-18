"use client";

import { useEffect } from "react";
import { updateActivationDate } from "@/lib/actions";

export default function OfflineCalendarEnhancer() {
  useEffect(() => {
    const calendar = document.querySelector<HTMLElement>(".offline-calendar");
    if (!calendar) return;
    const month = new URLSearchParams(window.location.search).get("month") || new Date().toISOString().slice(0, 7);
    const first = new Date(`${month}-01T12:00:00`); const cells = Array.from(calendar.querySelectorAll<HTMLElement>(".calendar-cell:not(.blank)"));
    cells.forEach((cell, index) => {
      const date = `${month}-${String(index + 1).padStart(2, "0")}`; cell.dataset.date = date;
      cell.addEventListener("dragover", (event) => event.preventDefault());
      cell.addEventListener("drop", async (event) => { event.preventDefault(); const id = event.dataTransfer?.getData("text/offline-event"); if (!id) return; cell.classList.add("calendar-drop-target"); await updateActivationDate(id, date); window.location.reload(); });
    });
    calendar.querySelectorAll<HTMLElement>(".calendar-event").forEach((card) => { card.draggable = true; card.addEventListener("dragstart", (event) => { const id = new URL(card.getAttribute("href") || "", window.location.origin).hash.replace("#event-", ""); event.dataTransfer?.setData("text/offline-event", id); event.dataTransfer?.setData("text/plain", id); }); });
    void first;
  }, []);
  return null;
}
