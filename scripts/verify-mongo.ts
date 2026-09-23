/**
 * MongoDB layer integration test.
 *
 * Boots a real mongod (replica set, so transactions are available) and
 * exercises the actual schemas, plugins and repositories - not mocks.
 *
 *   npx tsx scripts/verify-mongo.ts
 */
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import { connectMongo, checkMongoConnection, disconnectMongo, withMongoTransaction } from "@/db/mongo/connection";
import { syncIndexes } from "@/db/mongo/migrations/sync-indexes";
import { CandidateProfile, Company, HrProfile, User } from "@/db/mongo/models";
import { AuditLog, AuthToken } from "@/db/mongo/models/platform.model";
import { Job } from "@/db/mongo/models/recruitment.model";
import { Resume, ResumeAnalysis } from "@/db/mongo/models/resume.model";
import { mongoAuditRepository, mongoCompanyRepository, mongoUserRepository } from "@/db/mongo/repositories";

let passed = 0;
const failures: string[] = [];

function check(label: string, condition: boolean, detail = ""): void {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures.push(label);
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

async function expectRejection(label: string, work: () => Promise<unknown>, expect: RegExp): Promise<void> {
  try {
    await work();
    check(label, false, "expected a validation error, none was thrown");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    check(label, expect.test(message), message.slice(0, 90));
  }
}

async function main(): Promise<void> {
  console.log("\nBooting mongod (replica set for transaction support)…");
  const server = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  process.env.MONGODB_URI = server.getUri("fairhire_test");

  try {
    /* ------------------------------------------------------- connection */
    console.log("\nCONNECTION");
    const connection = await connectMongo();
    check("single pooled connection established", connection.readyState === 1);
    check("same connection reused on second call", (await connectMongo()) === connection);
    const health = await checkMongoConnection();
    check("health probe reports up", health.status === "up", `${health.latencyMs}ms`);

    /* ----------------------------------------------------------- indexes */
    console.log("\nINDEXES");
    const reports = await syncIndexes();
    const total = reports.reduce((sum, report) => sum + report.indexes, 0);
    check("indexes synced across all collections", reports.length >= 12 && total >= 40, `${reports.length} collections, ${total} indexes`);

    const userIndexes = await User.collection.indexes();
    const emailIdx = userIndexes.find((index) => index.name === "users_email_idx");
    check(
      "email uniqueness is partial (ignores soft-deleted docs)",
      Boolean(emailIdx?.unique) && JSON.stringify(emailIdx?.partialFilterExpression) === JSON.stringify({ isDeleted: false }),
    );
    const ceoIdx = userIndexes.find((index) => index.name === "users_single_super_admin_idx");
    check("single-SUPER_ADMIN invariant enforced by a partial unique index", Boolean(ceoIdx?.unique));
    const tokenIdx = (await AuthToken.collection.indexes()).find((index) => index.name === "auth_tokens_ttl_idx");
    check("auth tokens self-expire via a TTL index", tokenIdx?.expireAfterSeconds === 0);
    const appIdx = (await Job.collection.indexes()).find((index) => index.name === "jobs_status_company_created_idx");
    check("compound index present for the job board query", Boolean(appIdx));

    /* -------------------------------------------------------- validation */
    console.log("\nVALIDATION");
    await expectRejection("required field rejected when missing", () => User.create({ email: "a@b.co", passwordHash: "x" }), /Full name is required/);
    await expectRejection("regex validator rejects a malformed email", () => User.create({ name: "Ann Lee", email: "not-an-email", passwordHash: "x" }), /not a valid email/);
    await expectRejection("enum validator rejects an unknown role", () => User.create({ name: "Ann Lee", email: "e@f.co", passwordHash: "x", role: "WIZARD" as never }), /not a supported role/);
    await expectRejection("length validator rejects an over-long name", () => User.create({ name: "x".repeat(200), email: "g@h.co", passwordHash: "x" }), /must not exceed 80/);
    await expectRejection("numeric bound rejects a score above 100", () => ResumeAnalysis.create({ resumeId: new mongoose.Types.ObjectId(), candidateId: "00000000-0000-0000-0000-000000000001", fairhireScore: 140 }), /cannot exceed 100/);
    await expectRejection("path traversal rejected in a file name", () => Resume.create({ candidateId: "00000000-0000-0000-0000-000000000001", fileName: "../../etc/passwd", fileType: "application/pdf" }), /path separators/);
    await expectRejection("custom cross-field rule rejects an inverted salary band", () => Job.create({ createdByUser: new mongoose.Types.ObjectId(), title: "Engineer", description: "d".repeat(50), requiredSkills: ["react"], salaryMin: 90_000, salaryMax: 40_000 }), /Minimum salary/);
    await expectRejection("employee ID format enforced", () => HrProfile.create({ userId: new mongoose.Types.ObjectId(), employeeId: "BADID", department: "TA", designation: "Recruiter" }), /HR-0001/);

    /* --------------------------------------------------- defaults + audit */
    console.log("\nGOVERNANCE COLUMNS");
    const candidate = await User.create({ name: "Priya Sharma", email: "candidate@fairhire.test", passwordHash: "$2b$12$hash", role: "CANDIDATE" });
    check("timestamps applied automatically", candidate.createdAt instanceof Date && candidate.updatedAt instanceof Date);
    check("soft-delete columns default correctly", candidate.isDeleted === false && candidate.deletedAt === null);
    check("concurrency token initialised", typeof candidate.version === "number", `starts at ${candidate.version} (Mongoose versionKey is 0-based)`);
    check("attribution columns present", "createdBy" in candidate && "updatedBy" in candidate);

    /* --------------------------------------------------------- security */
    console.log("\nSECURITY");
    const fetched = await User.findById(candidate._id).lean();
    check("password hash excluded from ordinary reads", !("passwordHash" in (fetched ?? {})));
    const withSecret = await User.findById(candidate._id).select("+passwordHash").lean();
    check("password hash retrievable only when explicitly selected", Boolean(withSecret && "passwordHash" in withSecret));
    const serialised = JSON.parse(JSON.stringify(candidate.toJSON())) as Record<string, unknown>;
    check("toJSON strips secrets and exposes id", !("passwordHash" in serialised) && typeof serialised.id === "string");

    await Resume.create({ candidateId: candidate._id.toString(), fileName: "cv.pdf", fileType: "application/pdf", rawText: "Priya Sharma, Female, 27", parsedText: "Priya Sharma", anonymizedText: "[REDACTED_NAME]" });
    const reviewerView = await Resume.findOne({ candidateId: candidate._id.toString() }).lean();
    check("resume source text hidden from a default (reviewer) read", !("rawText" in (reviewerView ?? {})) && Boolean(reviewerView?.anonymizedText));

    /* ------------------------------------------------------- soft delete */
    console.log("\nSOFT DELETE");
    await mongoUserRepository.softDelete(String(candidate._id));
    check("soft-deleted user is invisible to findByEmail (cannot authenticate)", (await mongoUserRepository.findByEmail("candidate@fairhire.test")) === null);
    check("soft-deleted user excluded from counts", (await User.countDocuments({})) === 0);
    check("soft-deleted user still retrievable with an explicit opt-in", (await mongoUserRepository.findByIdIncludingDeleted(String(candidate._id))) !== null);
    check("aggregation also excludes soft-deleted documents", (await User.aggregate([{ $count: "n" }])).length === 0);

    const reused = await User.create({ name: "Someone Else", email: "candidate@fairhire.test", passwordHash: "$2b$12$hash" });
    check("email freed for re-registration after soft delete", Boolean(reused._id));

    // Restoring now would create two live users sharing one email.
    let restoreBlocked = false;
    try {
      await mongoUserRepository.restore(String(candidate._id));
    } catch (error) {
      restoreBlocked = error instanceof Error && /now used by an active account/.test(error.message);
    }
    check("restore blocked with a clear 409 when the email was re-registered", restoreBlocked);

    await mongoUserRepository.purge(String(reused._id));
    const restored = await mongoUserRepository.restore(String(candidate._id));
    check("restore succeeds once the conflict is cleared", restored?.isDeleted === false && restored?.status === "ACTIVE");
    await mongoUserRepository.purge(String(candidate._id));

    /* --------------------------------------------- optimistic concurrency */
    console.log("\nOPTIMISTIC CONCURRENCY");
    const contended = await User.create({ name: "Race Target", email: "race@fairhire.test", passwordHash: "$2b$12$hash" });
    const initialVersion = contended.version;
    const readerA = await User.findById(contended._id).exec();
    const readerB = await User.findById(contended._id).exec();
    readerA!.set({ name: "Written By A" });
    await readerA!.save();
    const afterFirstWrite = (await User.findById(contended._id).lean())?.version;
    check("first writer wins and increments the version", afterFirstWrite === initialVersion + 1, `${initialVersion} -> ${afterFirstWrite}`);
    let conflicted = false;
    try {
      readerB!.set({ name: "Written By B" });
      await readerB!.save();
    } catch (error) {
      conflicted = error instanceof Error && /version/i.test(error.name + error.message);
    }
    check("stale second write is rejected (lost update prevented)", conflicted);
    check("assertVersion guard rejects a mismatched expected version", await (async () => {
      try {
        await mongoUserRepository.update(String(contended._id), { name: "x" }, { expectedVersion: 99 });
        return false;
      } catch {
        return true;
      }
    })());

    /* ------------------------------------------------------ transactions */
    console.log("\nTRANSACTIONS");
    const before = await User.countDocuments({});
    let rolledBack = false;
    try {
      await withMongoTransaction(async (session) => {
        const [created] = await User.create([{ name: "TX User", email: "tx@fairhire.test", passwordHash: "$2b$12$hash" }], { session, ordered: true });
        await CandidateProfile.create([{ userId: created!._id.toString() }], { session, ordered: true });
        // Force a failure after two successful writes.
        throw new Error("simulated downstream failure");
      });
    } catch {
      rolledBack = true;
    }
    check("transaction aborted on failure", rolledBack);
    check("all writes rolled back — no orphaned user", (await User.countDocuments({})) === before);
    check("all writes rolled back — no orphaned profile", (await CandidateProfile.countDocuments({ })) === 0);

    const committed = await withMongoTransaction(async (session) => {
      const [created] = await User.create([{ name: "Atomic User", email: "atomic@fairhire.test", passwordHash: "$2b$12$hash" }], { session, ordered: true });
      await CandidateProfile.create([{ userId: created!._id.toString(), professionalTitle: "Engineer" }], { session, ordered: true });
      return created!;
    });
    check("successful transaction commits every write", Boolean(committed) && (await CandidateProfile.countDocuments({})) === 1);

    /* --------------------------------------------------- audit + secrets */
    console.log("\nAUDIT TRAIL");
    const { changes } = await mongoUserRepository.update(String(committed._id), { name: "Renamed", passwordHash: "$2b$12$newhash" }, { actorId: String(committed._id) });
    await mongoAuditRepository.record({ userId: String(committed._id), action: "USER_UPDATED", collectionName: "users", documentId: String(committed._id), changes });
    const entry = (await mongoAuditRepository.recent(1))[0];
    check("audit records collection and document id", entry?.collectionName === "users" && entry?.documentId === String(committed._id));
    check("audit captures the field diff", Boolean(entry?.changes && "name" in entry.changes));
    check("password hash masked in the audit diff", JSON.stringify(entry?.changes).includes("[redacted]") && !JSON.stringify(entry?.changes).includes("newhash"));
    check("audit log is append-only (soft delete disabled)", !("isDeleted" in (entry ?? {})));

    /* ------------------------------------------------------- aggregation */
    console.log("\nQUERY OPTIMISATION");
    const company = await mongoCompanyRepository.create({ name: "Northwind Labs", slug: "northwind-labs" });
    await HrProfile.create({ userId: new mongoose.Types.ObjectId(), companyId: company._id, employeeId: "HR-0001", department: "Talent", designation: "Recruiter" });
    await Job.create({ createdByUser: committed._id, companyId: company._id, title: "Engineer", description: "d".repeat(50), requiredSkills: ["react"] });
    const stats = await mongoCompanyRepository.listWithStats();
    check("aggregation joins tenant stats in one round trip", stats[0]?.hrCount === 1 && stats[0]?.jobCount === 1);

    const page = await mongoUserRepository.list({ page: 1, limit: 1 });
    check("offset pagination returns bounded pages", page.items.length === 1 && page.limit === 1 && page.totalPages >= 1);
    check("projection omits unrequested fields", !("passwordHash" in (page.items[0] ?? {})));

    const explained = await User.find({ email: "atomic@fairhire.test" }).explain("queryPlanner");
    const plan = JSON.stringify(explained);
    check("email lookup uses the index (no collection scan)", plan.includes("IXSCAN") && !plan.includes('"stage":"COLLSCAN"'));
  } finally {
    await disconnectMongo();
    await server.stop();
  }

  console.log(`\n${failures.length === 0 ? "ALL CHECKS PASSED" : "FAILURES"} — ${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    for (const failure of failures) console.log(`  - ${failure}`);
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  console.error("\nVerification crashed:", error instanceof Error ? error.stack : error);
  process.exit(1);
});
