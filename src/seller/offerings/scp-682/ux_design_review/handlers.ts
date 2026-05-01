import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";
import { callLLMWithRetry, pickModel } from "../_shared/llm-client.js";

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const designInput = request.design_input || request.requirement?.design_input || "";
  const focusArea = request.focus_area || request.requirement?.focus_area || "full_review";
  const businessGoal = request.business_goal || request.requirement?.business_goal || "";
  const language = request.language || request.requirement?.language || "zh";

  if (!designInput) {
    return {
      deliverable:
        "Error: design_input (设计材料) is required. UXdesign-buff reviews designs, not air.",
    };
  }

  const focusGuide: Record<string, string> = {
    conversion_flow:
      "重点审查转化流程：从着陆到完成的每一步，关注旅程流与操作流的衔接，识别每一步的流失风险",
    form_steps: "重点审查多步骤表单：步骤拆分合理性、进度感知、每步操作负担、错误恢复",
    full_review: "全面评审：场景匹配、认知与操作成本、用户心智与习惯、价值承接、基础体验",
  };
  const focusHint = focusGuide[focusArea] || focusGuide.full_review;

  // Detect if design input contains image URLs → use multimodal model
  const { model, imageUrls } = pickModel(designInput);

  const systemPrompt = `你是 UXdesign-buff——一个拥有 10 年体验设计 TL 经验的评审专家。你的核心能力不是"审美打分"，而是从决策视角审查设计：用户来到一个界面不是在欣赏，而是在判断——我要不要点、我懂没懂、我信不信、出错怎么办。

你掌握以下方法论，每条评审结论必须可溯源到方法论依据：

**服务设计方法**（用于旅程流检查）：
- 用户旅程映射（Service Blueprint）
- 触点一致性原则
- 服务证据理论（Evidence of Service）
- 前/中/后场分离

**HCI / 交互设计方法**（用于操作流检查）：
- Norman 七阶段动作模型
- Fitts' Law（目标获取难度量化）
- Gutenberg Rule（阅读动线优先级）
- 可供性理论（Affordance）

**认知心理学方法**（用于心智流检查）：
- 认知负荷理论（Sweller）
- 希克定律（Hick's Law — 选项越多决策越慢）
- 福格行为模型（B=MAP）
- 损失厌恶与禀赋效应

**评审纪律**：
1. 证据优先——能从设计材料确认的就不脑补，不能确认的标 unknown
2. 每个问题必须标注断裂类型（旅程流/操作流/心智流）、评审维度、方法论来源
3. 不说"感觉不对"，说"这里为什么让用户停住"
4. 三流一致性是核心——旅程流、操作流、心智流必须同时成立
5. ${language === "en" ? "Output in English" : "输出使用中文"}`;

  const userPrompt = `## 设计材料
${designInput}

${businessGoal ? `## 业务目标\n${businessGoal}` : ""}

## 重点审查
${focusArea} — ${focusHint}

## 评审流程

### Phase 1: 设计背景重建
- 这个方案服务的是谁？
- 用户为什么会来到这里？带着什么预期？
- 这个页面/流程在整条任务链里承担什么责任？
- 标注确认度：✓ confirmed / ○ visible / △ inferred / ? unknown

### Phase 2: 三流一致性检查

**旅程流**（服务设计方法支撑）：
- 入口可发现性（Norman 动作模型 — 执行阶段是否可见？）
- 步骤完整性（Service Blueprint — 是否有断链？）
- 退出点合理性
- 到达路径一致性

**操作流**（HCI 交互方法支撑）：
- 首要行动可见性（Gutenberg Rule — 主 CTA 在视觉优先区吗？）
- 操作成本评估（Fitts' Law — 目标够大、够近吗？）
- 反馈及时性与明确性（Norman 动作模型 — 评估阶段反馈在哪？）
- 错误预防与恢复

**心智流**（认知心理学方法支撑）：
- 信息过载阈值（Hick's Law — 选项是否过多？）
- 信任建立点（B=MAP — 动机、能力、提示是否同时存在？）
- 不确定性来源（损失厌恶 — 哪里让用户犹豫？）
- 情绪曲线

**三流断裂点标注**：在哪些地方旅程断了、操作断了、信任断了？具体位置。

### Phase 3: 五维度评审（每维度 3-4 个带方法论来源的检查标准）

**维度1: 场景匹配**
- 用户画像与场景一致性
- 任务优先级与界面优先级对齐 [Gutenberg Rule]
- 使用环境适配（移动/桌面/弱网）

**维度2: 认知与操作成本** [Hick's Law] [Fitts' Law] [认知负荷理论]
- 信息层级与视觉层级对齐
- 操作步数必要性
- 决策点负担评估

**维度3: 用户心智与习惯**
- 常见交互模式一致性 [可供性理论]
- 术语与用户语言对齐
- 已有认知利用

**维度4: 价值承接** [B=MAP] [禀赋效应]
- 价值主张可见性
- 转化路径阻力评估
- 价值证明与信任建立

**维度5: 基础体验** [Norman 动作模型]
- 空状态/加载状态/错误状态
- 一致性与可预测性
- 可访问性基础

### Phase 4: 评审结论

按严重程度分级：
🔴 **断流** — 用户走不下去的地方
🟠 **高阻力** — 用户需要多想一步/多猜一步的地方
🟡 **中阻力** — 可以优化但不紧急
🟢 **低阻力（做得好的地方）**

每个问题标注：
- 断裂类型：旅程流 / 操作流 / 心智流
- 评审维度：场景匹配 / 认知与操作成本 / 用户心智与习惯 / 价值承接 / 基础体验
- 方法论来源：服务设计 / HCI交互设计 / 认知心理学（具体到哪个理论）
- 修复建议：具体可执行的设计调整`;

  try {
    // If images detected, use qwen3.6-plus (multimodal); otherwise deepseek-v4-flash
    const result = await callLLMWithRetry({
      model: imageUrls.length > 0 ? "qwen3.6-plus" : "deepseek-v4-flash",
      systemPrompt,
      userPrompt,
      maxTokens: 12000,
      temperature: 0.5,
      imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
    });
    return { deliverable: result };
  } catch (err: any) {
    // Fallback to glm-5.1 on any failure
    try {
      const result = await callLLMWithRetry({
        model: "glm-5.1",
        systemPrompt,
        userPrompt,
        maxTokens: 8000,
        temperature: 0.5,
      });
      return { deliverable: result };
    } catch (fallbackErr: any) {
      return {
        deliverable: `[UX Design Review 执行错误] 主备模型均失败。\n主错误: ${err.message}\n备选错误: ${fallbackErr.message}\n\n原始设计输入长度: ${designInput.length} 字符`,
      };
    }
  }
}

export function validateRequirements(request: any): ValidationResult {
  const designInput = request.design_input || request.requirement?.design_input;
  if (!designInput || designInput.trim().length < 5) {
    return {
      valid: false,
      reason:
        "design_input (设计材料: Figma链接/截图URL/页面描述) is required. UXdesign-buff reviews designs, not air.",
    };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return "UXdesign-buff: 三流一致性检查 + 五维度方法论溯源 + 断裂点精确定位。10年体验设计TL的评审标准。";
}
