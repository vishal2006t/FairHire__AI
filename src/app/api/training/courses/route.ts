import { handleApiError, success } from "@/lib/api-response";
import { requireSession } from "@/middleware/auth";
import { TrainingCourse } from "@/db/mongo/models/platform.model";
import { connectMongo } from "@/db/mongo/connection";

export const dynamic = "force-dynamic";

/** GET /api/training/courses - list real ACTIVE training courses from the DB */
export async function GET() {
  try {
    await requireSession();
    // Ensure MongoDB (Mongoose) connection is established before any model queries
    await connectMongo();
    const courses = await TrainingCourse.find({ status: "ACTIVE", isDeleted: false })
      .sort({ name: 1 })
      .lean()
      .exec();
    return success(
      courses.map((course) => ({
        courseId: course._id.toString(),
        courseName: course.name || course.title,
        skillsCovered: course.skillsCovered,
        duration: course.duration,
        level: course.level,
      })),
      "Available training courses loaded",
    );
  } catch (error) {
    return handleApiError(error, "training.courses");
  }
}