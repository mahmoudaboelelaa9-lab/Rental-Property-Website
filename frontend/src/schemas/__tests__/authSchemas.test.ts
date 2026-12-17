import { describe, expect, it } from "vitest";
import { loginSchema, otpVerifySchema, registerSchema } from "../authSchemas";

describe("authSchemas", () => {
  describe("loginSchema", () => {
    it("accepts valid identifier and password", () => {
      const result = loginSchema.safeParse({
        identifier: "johndoe",
        password: "Password123",
      });
      expect(result.success).toBe(true);
    });

    it("rejects blank identifier or empty password", () => {
      expect(loginSchema.safeParse({ identifier: "   ", password: "abc" }).success).toBe(false);
      expect(loginSchema.safeParse({ identifier: "user", password: "" }).success).toBe(false);
    });
  });

  describe("registerSchema", () => {
    const validBase = {
      role: "Tenant" as const,
      fName: "Jane",
      lName: "Doe",
      userName: "janedoe1",
      email: "Jane.Doe@gmail.com",
      password: "Password123",
      phone: "01012345678",
      dateOfBirth: "1999-05-10",
    };

    it("accepts valid @gmail.com registration and normalizes email to lowercase", () => {
      const result = registerSchema.safeParse(validBase);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe("jane.doe@gmail.com");
      }
    });

    it("rejects non-Gmail addresses such as yahoo.com or outlook.com", () => {
      expect(registerSchema.safeParse({ ...validBase, email: "jane@yahoo.com" }).success).toBe(
        false
      );
      expect(registerSchema.safeParse({ ...validBase, email: "jane@outlook.com" }).success).toBe(
        false
      );
      expect(
        registerSchema.safeParse({ ...validBase, email: "jane@gmail.com.evil.org" }).success
      ).toBe(false);
    });

    it("enforces minimum username and password lengths", () => {
      expect(registerSchema.safeParse({ ...validBase, userName: "ab" }).success).toBe(false);
      expect(registerSchema.safeParse({ ...validBase, password: "123" }).success).toBe(false);
    });
  });

  describe("otpVerifySchema", () => {
    it("accepts exactly 6 numeric digits", () => {
      expect(otpVerifySchema.safeParse({ otpCode: "123456" }).success).toBe(true);
    });

    it("rejects shorter, longer, or alphanumeric codes", () => {
      expect(otpVerifySchema.safeParse({ otpCode: "12345" }).success).toBe(false);
      expect(otpVerifySchema.safeParse({ otpCode: "1234567" }).success).toBe(false);
      expect(otpVerifySchema.safeParse({ otpCode: "12ab56" }).success).toBe(false);
    });
  });
});
