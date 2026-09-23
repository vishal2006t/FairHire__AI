import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import { authConfig } from "@/config/auth.config";

/**
 * Single source of truth for credential handling.
 * Plain passwords never leave this module and are never logged or persisted.
 */
export const passwordService = {
  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, authConfig.bcryptRounds);
  },

  async compare(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  },

  /**
   * Cryptographically strong temporary password for CEO-provisioned HR accounts.
   * Guaranteed to satisfy the platform password policy (letter + digit + symbol).
   */
  generateTemporaryPassword(length = authConfig.temporaryPasswordLength): string {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghijkmnopqrstuvwxyz";
    const digits = "23456789";
    const symbols = "!@#$%*?";
    const alphabet = upper + lower + digits + symbols;

    const bytes = randomBytes(length);
    const pick = (set: string, index: number) => set[bytes[index]! % set.length]!;

    const required = [pick(upper, 0), pick(lower, 1), pick(digits, 2), pick(symbols, 3)];
    const rest = Array.from({ length: Math.max(0, length - required.length) }, (_, i) => pick(alphabet, i + 4));

    // Fisher-Yates shuffle driven by fresh entropy so positions are unpredictable.
    const chars = [...required, ...rest];
    const shuffleBytes = randomBytes(chars.length);
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = shuffleBytes[i]! % (i + 1);
      [chars[i], chars[j]] = [chars[j]!, chars[i]!];
    }
    return chars.join("");
  },

  /** Opaque single-use token returned to the user; only its hash is stored. */
  generateToken(): { token: string; tokenHash: string } {
    const token = randomBytes(32).toString("base64url");
    return { token, tokenHash: this.hashToken(token) };
  },

  hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  },
};
