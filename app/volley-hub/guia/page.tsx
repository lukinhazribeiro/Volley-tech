import type { Metadata } from "next"
import { HubGuide } from "@/components/volley-hub/hub-guide"

export const metadata: Metadata = {
  title: "Guia do app — Volley Tech",
  description: "Introdução ao Volley Tech: como o app funciona, o que cada módulo faz e como usar o Hub.",
}

export default function GuiaPage() {
  return <HubGuide />
}
