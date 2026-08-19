import { notFound, redirect } from "next/navigation";
import { authService } from "@/services/auth/auth.service";
import { learningService } from "@/services/learning/learning.service";
import { CourseWorkspace } from "@/features/learning/components/course-workspace";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await authService.currentSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const course = learningService.getCourseById(id);

  if (!course) {
    notFound();
  }

  return <CourseWorkspace course={course} />;
}
