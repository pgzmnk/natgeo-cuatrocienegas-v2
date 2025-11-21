'use client';

import { SliceSimulator, getSlices } from "@slicemachine/adapter-next/simulator";
import { SliceZone } from "@prismicio/react";
import { components } from "@/slices";
import { useSearchParams } from 'next/navigation';

export default function SliceSimulatorPage() {
  const searchParams = useSearchParams();
  const state = searchParams.get('state');
  const slices = state ? getSlices(state) : [];

  return (
    <SliceSimulator>
      <SliceZone slices={slices} components={components} />
    </SliceSimulator>
  );
}