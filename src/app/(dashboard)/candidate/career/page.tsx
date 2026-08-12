import { SectionHeading } from "@/components/ui/card";
import { CareerPlanner } from "@/features/analytics/components/career-planner";

export const dynamic = "force-dynamic";

export default function CareerPage() {
  return (
    <div>
      <SectionHeading title="Career intelligence" description="A phased roadmap generated from your evidenced skills and detected gaps." />
      <CareerPlanner />
    </div>
  );
}
