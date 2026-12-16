import FormLoader from "@/components/FormLoader";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-gray-900">
          Find out how much you overpay for LLM APIs
        </h1>
        <p className="text-gray-700">
          Describe your workload and see which cheaper models and pricing options would cut your bill.
        </p>
      </header>
      <FormLoader />
    </main>
  );
}