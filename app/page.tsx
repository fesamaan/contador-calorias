import App from "@/components/App";

export default async function Page({ searchParams }: { searchParams: Promise<{ falar?: string }> }) {
  return <App startListening={(await searchParams).falar === "1"} />;
}
