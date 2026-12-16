// How exercises and their metrics are named on screen, shared by the exercise views.
import { t, nameOf } from "./i18n.js";

export const METRICS = ["reps", "weight", "duration", "distance"];
export const metricName = (m) => t("m" + m[0].toUpperCase() + m.slice(1));
// An exercise that is no longer in the catalog is shown as missing.
export const exName = (e) => (e ? nameOf(e) || t("unnamed") : t("missingExercise"));
