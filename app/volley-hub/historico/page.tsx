import { Suspense } from "react"
import { HubHistoryView } from "@/components/volley-hub/hub-history-view"

export default function HistoricoPage() {
  return (
    <Suspense fallback={null}>
      <HubHistoryView />
    </Suspense>
  )
}
