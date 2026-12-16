"use client";

import dynamic from "next/dynamic";

const WorkloadForm = dynamic(() => import("./WorkloadForm"), {
  ssr: false,
  loading: () => <p className="text-gray-700">Loading your form…</p>,
});

export default function FormLoader() {
  return <WorkloadForm />;
}