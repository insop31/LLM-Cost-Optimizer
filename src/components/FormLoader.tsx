"use client";

import dynamic from "next/dynamic";

const WorkloadForm = dynamic(() => import("./WorkloadForm"), {
  ssr: false,
    loading: () => <div className="min-h-[40rem] text-gray-700" aria-busy="true">Loading your form…</div>,
});

export default function FormLoader() {
  return <WorkloadForm />;
}