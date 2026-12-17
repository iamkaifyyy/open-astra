import { z } from "zod";
import { isHttpsOrLoopbackUrl, parseTrustedClientEnv } from "./trusted-client";

// "<provider>:<owner>/<repo>" or "<provider>:<owner>/<repo>@<branch>". Only "github" is
// supported today; the provider prefix is a seam for other git hosts (GitLab, Bitbucket, a
// self-hosted server) later without changing this env var's shape or breaking existing values.
const OFFICIAL_TEMPLATES_REPO_PATTERN = /^([a-z][a-z0-9-]*):([^/\s]+)\/([^@\s]+)(?:@(\S+))?$/;
const SUPPORTED_OFFICIAL_TEMPLATES_PROVIDERS = ["github"] as const;

const asStrictBoolean = z
  .string()
  .refine((val) => val.toLowerCase() === "true" || val.toLowerCase() === "false", {
    message: 'Expected "true" or "false"',
  })
  .transform((val) => val.toLowerCase() === "true");

// What Express's `trust proxy` (proxy-addr) accepts besides booleans and hop counts.
const TRUST_PROXY_PRESETS = ["loopback", "linklocal", "uniquelocal"];
const trustProxyAddress = z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()]);

function isTrustProxyValue(value: string): boolean {
  if (/^(?:true|false|\d+)$/i.test(value)) {
    return true;
  }
  return value
    .split(",")
    .map((entry) => entry.trim())
    .every(
      (entry) => TRUST_PROXY_PRESETS.includes(entry) || trustProxyAddress.safeParse(entry).success,
    );
}

/** `KEY=""` in an env file means "not set", like an absent variable. */
const emptyAsUndefined = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), schema);

/** An optional http(s) URL; `KEY=""` counts as unset. */
const optionalHttpUrl = () => emptyAsUndefined(z.url({ protocol: /^https?$/ }).optional());

/**
 * A debug switch of an AI SDK that prints every prompt and reply to stdout. Chat content must
 * never reach the logs, so the app refuses to start while one is set. The Mistral SDK coerces
 * any non-empty value to true, so even `MISTRAL_DEBUG=false` turns it on.
 */
const chatContentDebugSwitch = (name: string) =>
  emptyAsUndefined(
    z.undefined({
      message: `${name} makes the AI SDK print chat messages to the logs; unset it`,
    }),
  );

export const envSchema = z
  .object({
    // Misc
    NODE_ENV: z.coerce.string().optional(),
    // Common
    OPEN_ASTRA_PORT: z.coerce.number().max(65535).min(0).optional().default(3000),
    OPEN_ASTRA_URL: z.url().refine(
      (s) => {
        try {
          const u = new URL(s);
          return (u.pathname === "/" || u.pathname === "") && !u.search && !u.hash;
        } catch {
          return false;
        }
      },
      { message: "OPEN_ASTRA_URL must be an origin (no path, query, or fragment)" },
    ),
    OPEN_ASTRA_PERMALINK_BASE_URL: z.url().optional(),
    OPEN_ASTRA_LOG_FORMAT: z.enum(["json", "plain"]).optional().default("plain"),
    OPEN_ASTRA_LOG_LEVEL: emptyAsUndefined(
      z.enum(["fatal", "error", "warn", "log", "debug", "verbose"]).optional().default("debug"),
    ),
    OPEN_ASTRA_TRUST_PROXY: emptyAsUndefined(
      z
        .string()
        .optional()
        .refine((value) => value === undefined || isTrustProxyValue(value), {
          message: `Expected "true", "false", a hop count, or a comma-separated list of IP addresses, CIDR ranges or ${TRUST_PROXY_PRESETS.map((preset) => `"${preset}"`).join(", ")}`,
        })
        .transform((value): boolean | number | string => {
          if (value === undefined || value.toLowerCase() === "false") {
            return false;
          }
          if (value.toLowerCase() === "true") {
            return true;
          }
          return /^\d+$/.test(value) ? Number(value) : value;
        }),
    ),
    OPEN_ASTRA_INSTANCE_BRANDING: z.coerce.string().optional(),
    OPEN_ASTRA_USAGE_MANAGEMENT_URL: optionalHttpUrl(),
    // Legal documents linked in the footer; terms or privacy also require consent at sign-up
    OPEN_ASTRA_LEGAL_PRIVACY_POLICY_URL: optionalHttpUrl(),
    OPEN_ASTRA_LEGAL_TERMS_OF_SERVICE_URL: optionalHttpUrl(),
    OPEN_ASTRA_LEGAL_IMPRINT_URL: optionalHttpUrl(),
    // MongoDB
    OPEN_ASTRA_MONGODB_URI: z.coerce.string().optional(),
    OPEN_ASTRA_MONGODB_PORT: z.coerce.number().max(65535).min(0).optional(),
    OPEN_ASTRA_MONGODB_HOST: z.coerce.string().optional(),
    OPEN_ASTRA_MONGODB_USER: z.coerce.string().optional(),
    OPEN_ASTRA_MONGODB_PASSWORD: z.coerce.string().optional(),
    OPEN_ASTRA_MONGODB_DATABASE: z.coerce.string().optional().default("management"),
    // AI
    OPEN_ASTRA_MISTRAL_API_KEY: z.coerce.string().optional(),
    MISTRAL_DEBUG: chatContentDebugSwitch("MISTRAL_DEBUG"),
    LANGCHAIN_VERBOSE: chatContentDebugSwitch("LANGCHAIN_VERBOSE"),
    // S3
    OPEN_ASTRA_S3_ENDPOINT: z.coerce.string(),
    OPEN_ASTRA_S3_PORT: z.coerce.number().max(65535).min(0),
    OPEN_ASTRA_S3_SSL: asStrictBoolean,
    OPEN_ASTRA_S3_ACCESS_KEY: z.coerce.string(),
    OPEN_ASTRA_S3_SECRET_KEY: z.coerce.string(),
    OPEN_ASTRA_S3_DEFAULT_BUCKET: z.coerce.string().optional().default("open-astra"),
    OPEN_ASTRA_S3_PROFILE_PICTURE_BUCKET: z.coerce
      .string()
      .optional()
      .default("open-astra-profile-pictures"),
    // ClamAV — full URL incl. port; unset or empty disables virus scanning of uploads
    OPEN_ASTRA_CLAMAV_URL: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.url({ protocol: /^https?$/ }).optional(),
    ),
    // Official templates — public repo templates are imported from; the default points at the
    // open-astra project's own repo, override to point at a fork/mirror or a test fixture repo.
    // Format: "<provider>:<owner>/<repo>" or "<provider>:<owner>/<repo>@<branch>"; branch
    // defaults to the repo's default branch when omitted.
    OPEN_ASTRA_OFFICIAL_TEMPLATES_REPO: z.coerce
      .string()
      .optional()
      .default("github:open-astra/passport-templates")
      .superRefine((value, ctx) => {
        const match = OFFICIAL_TEMPLATES_REPO_PATTERN.exec(value);
        if (!match) {
          ctx.addIssue({
            code: "custom",
            message:
              'OPEN_ASTRA_OFFICIAL_TEMPLATES_REPO must look like "<provider>:<owner>/<repo>" or "<provider>:<owner>/<repo>@<branch>"',
          });
          return;
        }
        const [, provider] = match;
        if (!SUPPORTED_OFFICIAL_TEMPLATES_PROVIDERS.includes(provider as "github")) {
          ctx.addIssue({
            code: "custom",
            message: `Unsupported official templates provider "${provider}"; only ${SUPPORTED_OFFICIAL_TEMPLATES_PROVIDERS.map((p) => `"${p}"`).join(", ")} is currently supported`,
          });
        }
      }),
    // Misc
    OPEN_ASTRA_BUILD_API_DOC: asStrictBoolean.optional().default(false),
    OPEN_ASTRA_JSON_LIMIT_DEFAULT: z.coerce.string().or(z.number()).optional().default("10mb"),
    OPEN_ASTRA_JSON_LIMIT_INTEGRATION: z.coerce.string().or(z.number()).optional().default("50mb"),
    // Mail
    OPEN_ASTRA_MAIL_HOST: z.coerce.string(),
    OPEN_ASTRA_MAIL_PORT: z.coerce.number().max(65535).min(0),
    OPEN_ASTRA_MAIL_USER: z.coerce.string(),
    OPEN_ASTRA_MAIL_PASSWORD: z.coerce.string(),
    OPEN_ASTRA_MAIL_SENDER_ADDRESS: z.coerce.string(),
    OPEN_ASTRA_MAIL_MAILPIT_SMTP_AUTH: z.coerce.string().optional(),
    OPEN_ASTRA_MAIL_MAILPIT_SMTP_ALLOW_INSECURE: z.coerce.string().optional(),
    // Auth
    OPEN_ASTRA_AUTH_SECRET: z.coerce.string(),
    OPEN_ASTRA_AUTH_CLOUD_ENABLED: asStrictBoolean.optional().default(false),
    OPEN_ASTRA_AUTH_CLOUD_PROVIDER: z.string().optional(),
    OPEN_ASTRA_AUTH_CLOUD_CLIENT_ID: z.string().optional(),
    OPEN_ASTRA_AUTH_CLOUD_CLIENT_SECRET: z.string().optional(),
    OPEN_ASTRA_AUTH_CLOUD_DISCOVERY_URL: z.string().optional(),
    OPEN_ASTRA_AUTH_ADMIN_USERNAME: z.string().optional(),
    OPEN_ASTRA_AUTH_ADMIN_PASSWORD: z.string().optional(),
    // OAuth Provider — open-astra as identity provider for one Trusted Client (CONTEXT.md).
    // Off by default; when on, the client variables are required and validated (see
    // superRefine), when off they are ignored. EnvService.getTrustedClient() parses them.
    OPEN_ASTRA_OAUTH_PROVIDER_ENABLED: asStrictBoolean.optional().default(false),
    OPEN_ASTRA_OAUTH_PROVIDER_CLIENT_ID: emptyAsUndefined(z.string().optional()),
    OPEN_ASTRA_OAUTH_PROVIDER_CLIENT_SECRET: emptyAsUndefined(z.string().optional()),
    OPEN_ASTRA_OAUTH_PROVIDER_REDIRECT_URIS: emptyAsUndefined(z.string().optional()),
    OPEN_ASTRA_OAUTH_PROVIDER_CLIENT_NAME: emptyAsUndefined(z.string().optional()),
    // Instance Settings
    OPEN_ASTRA_INSTANCE_SIGNUP_ENABLED: asStrictBoolean.optional(),
    OPEN_ASTRA_INSTANCE_ORGANIZATION_CREATION_ENABLED: asStrictBoolean.optional(),
    OPEN_ASTRA_INSTANCE_ORGANIZATION_CREATION_REQUIRES_VERIFIED_EMAIL: asStrictBoolean.optional(),
    // Default Caps
    OPEN_ASTRA_DEFAULT_MODEL_CREATE_CAP: z.coerce.number().min(0).optional().default(0),
    OPEN_ASTRA_DEFAULT_AI_TOKEN_QUOTA: z.coerce.number().min(0).optional().default(0),
    OPEN_ASTRA_DEFAULT_MEDIA_STORAGE_CAP: z.coerce.number().min(0).optional().default(0),
    OPEN_ASTRA_DEFAULT_ORGANIZATION_MEMBER_CAP: z.coerce.number().min(0).optional().default(0),
  })
  .superRefine((val, ctx) => {
    const hasUri = !!val.OPEN_ASTRA_MONGODB_URI;
    const hasHostPort =
      !!val.OPEN_ASTRA_MONGODB_HOST &&
      !!val.OPEN_ASTRA_MONGODB_PORT &&
      !!val.OPEN_ASTRA_MONGODB_USER &&
      !!val.OPEN_ASTRA_MONGODB_PASSWORD;
    if (!hasUri && !hasHostPort) {
      ctx.addIssue({
        code: "custom",
        message:
          "Provide either OPEN_ASTRA_MONGODB_URI or OPEN_ASTRA_MONGODB_{HOST/PORT/USER/PASSWORD}.",
        path: ["OPEN_ASTRA_MONGODB_URI"],
      });
    }
    // if open-astra cloud as auth provider is enabled, env must be prepared for it
    const isAuthCloudEnabled = !!val.OPEN_ASTRA_AUTH_CLOUD_ENABLED;
    if (isAuthCloudEnabled) {
      const hasAuthCloudProvider = !!val.OPEN_ASTRA_AUTH_CLOUD_PROVIDER;
      const hasAuthCloudClientId = !!val.OPEN_ASTRA_AUTH_CLOUD_CLIENT_ID;
      const hasAuthCloudClientSecret = !!val.OPEN_ASTRA_AUTH_CLOUD_CLIENT_SECRET;
      const hasAuthCloudDiscoveryUrl = !!val.OPEN_ASTRA_AUTH_CLOUD_DISCOVERY_URL;
      if (
        !hasAuthCloudProvider ||
        !hasAuthCloudClientId ||
        !hasAuthCloudClientSecret ||
        !hasAuthCloudDiscoveryUrl
      ) {
        ctx.addIssue({
          code: "custom",
          message:
            "OPEN_ASTRA_AUTH_CLOUD_ENABLED is set to true but not correctly configured. Please check the following env variables:",
          path: [
            "OPEN_ASTRA_AUTH_CLOUD_PROVIDER",
            "OPEN_ASTRA_AUTH_CLOUD_CLIENT_ID",
            "OPEN_ASTRA_AUTH_CLOUD_CLIENT_SECRET",
            "OPEN_ASTRA_AUTH_CLOUD_DISCOVERY_URL",
          ],
        });
      }
    }
    // an enabled OAuth Provider needs its whole Trusted Client; a disabled one ignores it
    if (val.OPEN_ASTRA_OAUTH_PROVIDER_ENABLED) {
      const trustedClient = parseTrustedClientEnv(val);
      if (!trustedClient.success) {
        for (const { path, message } of trustedClient.issues) {
          ctx.addIssue({ code: "custom", message, path });
        }
      }
      // The issuer and every OAuth endpoint derive from OPEN_ASTRA_URL. Client credentials,
      // authorization codes and tokens must not cross the network in cleartext, so the
      // origin follows the redirect-URI rule: https, http only on loopback hosts.
      // A value that is no URL at all is already reported by its field schema.
      if (URL.canParse(val.OPEN_ASTRA_URL) && !isHttpsOrLoopbackUrl(val.OPEN_ASTRA_URL)) {
        ctx.addIssue({
          code: "custom",
          message:
            "OPEN_ASTRA_OAUTH_PROVIDER_ENABLED is set to true but OPEN_ASTRA_URL is not https. The OAuth Provider's issuer derives from it; http is allowed only on loopback hosts.",
          path: ["OPEN_ASTRA_URL"],
        });
      }
    }
    const hasAuthAdminUsername = !!val.OPEN_ASTRA_AUTH_ADMIN_USERNAME;
    const hasAuthAdminPassword = !!val.OPEN_ASTRA_AUTH_ADMIN_PASSWORD;
    if (
      (hasAuthAdminUsername && !hasAuthAdminPassword) ||
      (!hasAuthAdminUsername && hasAuthAdminPassword)
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "Provide both OPEN_ASTRA_AUTH_ADMIN_USERNAME and OPEN_ASTRA_AUTH_ADMIN_PASSWORD if you provide at least one of both.",
        path: ["OPEN_ASTRA_AUTH_ADMIN_USERNAME", "OPEN_ASTRA_AUTH_ADMIN_PASSWORD"],
      });
    }
  });

export function validateEnv(env: Record<string, any>): Record<string, any> {
  const result = envSchema.safeParse(env);

  if (result.error) {
    throw new Error(`Environment is not properly configured: \n${z.prettifyError(result.error)}`);
  }

  return result.data;
}

export type Env = z.infer<typeof envSchema>;

export type NumericEnvKeys = Exclude<
  {
    [K in keyof Env]: Env[K] extends number ? K : never;
  }[keyof Env],
  undefined
>;
