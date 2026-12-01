const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });
dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), override: true, quiet: true });

const defaultPort = Number(process.env.PORT || 3000);

function secret(name) {
  const value = String(process.env[name] || "").trim();
  if (!value || /^(your_|replace_|change_me|example)/i.test(value)) return "";
  return value;
}

const config = {
  port: Number.isFinite(defaultPort) ? defaultPort : 3000,
  siteUrl: process.env.PUBLIC_SITE_URL || `http://localhost:${defaultPort}`,
  groqApiKey: secret("GROQ_API_KEY"),
  groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  leadNotificationEmail:
    process.env.LEAD_NOTIFICATION_EMAIL || "pridanotech@gmail.com",
  resendApiKey: secret("RESEND_API_KEY"),
  resendFromEmail:
    process.env.RESEND_FROM_EMAIL || "PridanoTech <onboarding@resend.dev>",
};

module.exports = { config, secret };
