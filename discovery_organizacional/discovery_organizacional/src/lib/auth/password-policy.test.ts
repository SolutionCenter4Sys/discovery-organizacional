import { afterEach, describe, expect, it } from "vitest";
import { isEmailDomainAllowed, validatePassword } from "./password-policy";

describe("validatePassword", () => {
  it("rejects short password", () => {
    expect(validatePassword("short1!")).toBeTruthy();
  });

  it("accepts valid password", () => {
    expect(validatePassword("Valid1!pass")).toBeNull();
  });

  it("rejects password without uppercase", () => {
    expect(validatePassword("valid1!pass")).toBeTruthy();
  });

  it("rejects password without digit", () => {
    expect(validatePassword("Valid!pass")).toBeTruthy();
  });

  it("rejects password without symbol", () => {
    expect(validatePassword("Valid1pass")).toBeTruthy();
  });
});

describe("isEmailDomainAllowed", () => {
  const original = process.env.ALLOWED_EMAIL_DOMAINS;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.ALLOWED_EMAIL_DOMAINS;
    } else {
      process.env.ALLOWED_EMAIL_DOMAINS = original;
    }
  });

  it("allows all domains when env is empty", () => {
    delete process.env.ALLOWED_EMAIL_DOMAINS;
    expect(isEmailDomainAllowed("user@anywhere.com")).toBe(true);
  });

  it("allows matching domain", () => {
    process.env.ALLOWED_EMAIL_DOMAINS = "foursys.com.br,example.com";
    expect(isEmailDomainAllowed("user@foursys.com.br")).toBe(true);
  });

  it("rejects non-matching domain", () => {
    process.env.ALLOWED_EMAIL_DOMAINS = "foursys.com.br";
    expect(isEmailDomainAllowed("user@gmail.com")).toBe(false);
  });
});
