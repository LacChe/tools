// Strings for the to-do app. Words every app shares live in shared/i18n.js.
import { createI18n } from "../../shared/i18n.js";

const STR = {
  en: {
    title: "To-do", short: "Short-term", long: "Long-term", send: "Send", refresh: "Refresh", view: "View", newTask: "New task", empty: "Nothing to do.",
    templates: "Templates", newTemplate: "New template", name: "Name", perLine: "Tasks, one per line", cancel: "Cancel",
    use: "Use", useArm: "Tap again to replace", edit: "Edit", toggle: "Done", drag: "Drag to reorder",
    saveFail: "Could not save: {msg}",
  },
  zh: {
    title: "待办", short: "短期", long: "长期", send: "发送", refresh: "刷新", view: "视图", newTask: "新任务", empty: "没有待办事项。",
    templates: "模板", newTemplate: "新建模板", name: "名称", perLine: "任务，每行一个", cancel: "取消",
    use: "使用", useArm: "再点一次替换", edit: "编辑", toggle: "完成", drag: "拖动排序",
    saveFail: "无法保存：{msg}",
  },
};

export const { getLang, t, applyStatic } = createI18n({ strings: STR });
