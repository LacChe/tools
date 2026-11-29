// Strings for the nutrition app. Words every app shares (Home, Save, Date, ...) live in shared/i18n.js.
// Imports inside this app carry ?v=N: raise it everywhere when a file changes, or a phone can mix new and saved files.
import { createI18n } from "../../shared/i18n.js";

const STR = {
  en: {
    title: "Nutrition", day: "Day", presets: "Presets", weight: "Weight", trends: "Trends",
    goals: "Goal", goalHistory: "Goal history", protein: "Protein", fat: "Fat", carbs: "Carbs", kcal: "kcal",
    effectiveFrom: "Effective from", noGoals: "No goal set yet.", unitSystem: "Units",
    system_metric: "Metric", system_us: "US standard",
    badGoal: "Enter protein, fat and carbs as numbers from 0 to under 100,000, and a date.",
    calories: "Calories", prevDay: "Previous day", nextDay: "Next day", add: "Add", addEntry: "Add entry", editEntry: "Edit entry",
    entryName: "Name (optional)", quantity: "Quantity", unit: "Unit", unnamed: "Entry", noEntries: "Nothing logged this day.",
    markIncomplete: "Mark day incomplete", dayIncomplete: "Day marked incomplete (left out of averages)",
    setGoalPrompt: "Set a goal in settings to see percentages.",
    badMacros: "Protein, fat and carbs must be numbers from 0 to under 100,000, and at least one above 0.",
    badQty: "Quantity must be a number above 0 and under 100,000 with a unit, or both left empty.",
    name: "Name", addPreset: "Add preset", editPreset: "Edit preset", fromPreset: "Add from preset", multiplier: "Multiplier",
    searchPresets: "Search presets", noPresets: "No presets yet.", noMatch: "No match.", badName: "Enter a name.",
    badFactor: "Multiplier must be a number above 0 and under 1,000.",
    noteOptional: "Note (optional)", badWeight: "Enter a weight above 0 and under 1,000.", noWeights: "No weights logged yet.",
    trend: "Trend", lastDays: "Last {n} days",
    saveFail: "Could not save: {msg}",
    unit_g: "g", unit_kg: "kg", unit_oz: "oz", unit_lb: "lb", unit_ml: "ml", unit_l: "l",
    unit_tsp: "tsp", unit_tbsp: "tbsp", unit_cup: "cup", unit_fl_oz: "fl oz", unit_piece: "piece", unit_serving: "serving",
  },
  zh: {
    title: "营养", day: "每日", presets: "预设", weight: "体重", trends: "趋势",
    goals: "目标", goalHistory: "目标记录", protein: "蛋白质", fat: "脂肪", carbs: "碳水", kcal: "千卡",
    effectiveFrom: "生效日期", noGoals: "尚未设置目标。", unitSystem: "单位",
    system_metric: "公制", system_us: "美制",
    badGoal: "请输入蛋白质、脂肪和碳水（0 到 100,000 以内的数字）以及日期。",
    calories: "热量", prevDay: "前一天", nextDay: "后一天", add: "添加", addEntry: "添加记录", editEntry: "编辑记录",
    entryName: "名称（可选）", quantity: "数量", unit: "单位", unnamed: "记录", noEntries: "这一天还没有记录。",
    markIncomplete: "标记为不完整", dayIncomplete: "已标记为不完整（不计入平均值）",
    setGoalPrompt: "在设置中设定目标后可查看百分比。",
    badMacros: "蛋白质、脂肪和碳水须为 0 到 100,000 以内的数字，且至少一项大于 0。",
    badQty: "数量须为大于 0 且小于 100,000 的数字并选择单位，或两者都留空。",
    name: "名称", addPreset: "添加预设", editPreset: "编辑预设", fromPreset: "从预设添加", multiplier: "倍数",
    searchPresets: "搜索预设", noPresets: "还没有预设。", noMatch: "没有匹配项。", badName: "请输入名称。",
    badFactor: "倍数须为大于 0 且小于 1,000 的数字。",
    noteOptional: "备注（可选）", badWeight: "请输入大于 0 且小于 1,000 的体重。", noWeights: "还没有体重记录。",
    trend: "趋势", lastDays: "最近 {n} 天",
    saveFail: "无法保存：{msg}",
    unit_g: "克", unit_kg: "千克", unit_oz: "盎司", unit_lb: "磅", unit_ml: "毫升", unit_l: "升",
    unit_tsp: "茶匙", unit_tbsp: "汤匙", unit_cup: "杯", unit_fl_oz: "液量盎司", unit_piece: "个", unit_serving: "份",
  },
};

export const { t, getLang, applyStatic } = createI18n({ strings: STR });
