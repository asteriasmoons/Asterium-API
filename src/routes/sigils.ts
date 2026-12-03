import { Router } from "express";
import { generateSigil, SigilGenerationError } from "../services/sigilGenerationService";

const router = Router();
let active = 0;
let day = "";
let used = 0;
router.post("/", async (req, res) => {
  const intention = typeof req.body?.intention === "string" ? req.body.intention.trim() : "";
  const shape = req.body?.shape;
  if (!intention || intention.length > 500 || (shape !== "Circle" && shape !== "Square")) {
    return res.status(400).json({ error: "Enter an intention of up to 500 characters and select a shape." });
  }
  const today = new Date().toISOString().slice(0, 10);
  if (day !== today) { day = today; used = 0; }
  if (active >= 2 || used >= 100) return res.status(429).json({ error: "Sigil generation is temporarily at capacity. Try again later." });
  active++; used++;
  try {
    return res.json(await generateSigil(intention, shape));
  } catch (error) {
    if (error instanceof SigilGenerationError) return res.status(error.status).json({ error: error.message });
    return res.status(502).json({ error: "Unable to generate a sigil right now." });
  } finally { active--; }
});
export default router;
