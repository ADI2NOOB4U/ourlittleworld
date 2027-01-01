/**
 * Normalizes creator-authored Nature Mode customizations (Flora Bloom species,
 * Hold-to-Water reward tiers, and Falling-Leaf Field Notes).
 * Existing websites without `config.nature` seamlessly fall back to curated defaults.
 */

function cleanText(val, maxLen = 240) {
  return typeof val === "string" ? val.trim().slice(0, maxLen) : "";
}

export function normalizeNatureConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};

  const species = Array.isArray(src.species)
    ? src.species
        .filter((s) => s && typeof s === "object")
        .slice(0, 20)
        .map((s, idx) => ({
          id: cleanText(s.id, 64) || `custom-plant-${idx + 1}`,
          icon: cleanText(s.icon, 8) || "🌿",
          name: cleanText(s.name, 80),
          scientific: cleanText(s.scientific, 100),
          habitat: cleanText(s.habitat, 120),
          season: cleanText(s.season, 80),
          pollinator: cleanText(s.pollinator, 100),
          family: cleanText(s.family, 80),
          fact: cleanText(s.fact, 420),
        }))
        .filter((s) => Boolean(s.name))
    : [];

  const leafNotes = Array.isArray(src.leafNotes)
    ? src.leafNotes
        .filter((l) => l && typeof l === "object")
        .slice(0, 12)
        .map((l, idx) => ({
          id: cleanText(l.id, 64) || `custom-leaf-${idx + 1}`,
          icon: cleanText(l.icon, 8) || "🍃",
          color: /^#[0-9a-f]{6}$/i.test(String(l.color || "").trim()) ? String(l.color).trim() : "#69b078",
          leafName: cleanText(l.leafName, 60),
          title: cleanText(l.title, 120),
          message: cleanText(l.message, 1500),
          signoff: cleanText(l.signoff, 100),
        }))
        .filter((l) => Boolean(l.title || l.message))
    : [];

  const wateringTiers = Array.isArray(src.wateringTiers)
    ? src.wateringTiers
        .filter((t) => t && typeof t === "object")
        .slice(0, 5)
        .map((t, idx) => ({
          id: cleanText(t.id, 40) || `tier-${idx + 1}`,
          icon: cleanText(t.icon, 8) || "🌼",
          name: cleanText(t.name, 80),
          badge: cleanText(t.badge, 40),
          fact: cleanText(t.fact, 320),
        }))
    : [];

  return {
    species,
    leafNotes,
    wateringTiers,
  };
}
