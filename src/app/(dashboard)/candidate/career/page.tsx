import { SectionHeading } from "@/components/ui/card";
import { CareerPlanner } from "@/features/analytics/components/career-planner";

export const dynamic = "force-dynamic";

export default function CareerPage() {
  return (
    <div className="space-y-6">
      <SectionHeading
        title="Student Career Roadmap"
        description="A personalized 4-year engineering progression roadmap tailored to your detected department, academic year, and skill gaps."
      />
      <CareerPlanner />
    </div>
  );
}
