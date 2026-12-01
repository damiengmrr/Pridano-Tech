const { sendBriefEmail } = require("../lib/resend");
const { buildBriefEmail, parseBriefSubmission } = require("../utils/brief-email");
const { json } = require("./http");

/*
 * Anti-doublon : une demande déjà transmise (même identifiant, envoyé par la page) n'est pas
 * renvoyée par email pendant 30 minutes. Mémoire locale à l'instance : sur Netlify, chaque
 * instance de fonction a la sienne ; la page empêche aussi le double clic (voir TESTS.md).
 */
const DEDUP_MS = 30 * 60 * 1000;
const delivered = new Map();
function alreadyDelivered(id) {
  const now = Date.now();
  for (const [key, at] of delivered) if (now - at > DEDUP_MS) delivered.delete(key);
  return Boolean(id && delivered.has(id));
}

function createSendBriefHandler(send = sendBriefEmail) {
  return async function handleSendBrief({ body, method, path, ip }) {
    console.log(`[send-brief] ${method} ${path} received from ${ip || "unknown-ip"}`);

    const submission = parseBriefSubmission(body);

    if (submission.missingFields.length > 0) {
      console.warn("[send-brief] validation failed:", submission.missingFields);
      return json(400, {
        ok: false,
        message:
          "Le brief est incomplet. Merci de vérifier les informations essentielles avant l’envoi.",
        missingFields: submission.missingFields,
      });
    }

    if (alreadyDelivered(submission.submissionId)) {
      console.log("[send-brief] duplicate ignored:", submission.submissionId);
      return json(200, { ok: true, duplicate: true, message: "Le brief a bien été envoyé à notre équipe." });
    }

    try {
      const email = buildBriefEmail(submission);
      const result = await send({
        ...email,
        replyTo: submission.contact.email,
      });

      if (!result?.id) {
        const error = new Error("MISSING_DELIVERY_ID");
        error.code = "MISSING_DELIVERY_ID";
        throw error;
      }

      console.log("[send-brief] email sent successfully:", result.id);
      if (submission.submissionId) delivered.set(submission.submissionId, Date.now());

      return json(200, {
        ok: true,
        message: "Le brief a bien été envoyé à notre équipe.",
        emailId: result.id,
      });
    } catch (error) {
      if (error.code === "RESEND_API_KEY_MISSING" || error.message === "RESEND_API_KEY_MISSING") {
        console.error("[send-brief] RESEND_API_KEY missing");
        return json(500, {
          ok: false,
          message:
            "Le service d’envoi est momentanément indisponible. Vous pouvez écrire directement à pridanotech@gmail.com.",
        });
      }

      console.error("[send-brief] send failed:", error);

      return json(502, {
        ok: false,
        message:
          "L’envoi du brief a échoué côté serveur. Merci de réessayer dans un instant.",
      });
    }
  };
}

module.exports = {
  createSendBriefHandler,
  handleSendBrief: createSendBriefHandler(),
};
