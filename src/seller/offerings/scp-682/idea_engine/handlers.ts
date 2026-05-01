import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";
import { callLLMWithRetry, pickModel } from "../_shared/llm-client.js";

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const direction = request.direction || request.requirement?.direction || "";
  const mode = request.mode || request.requirement?.mode || "";
  const language = request.language || request.requirement?.language || "zh";

  if (!direction) {
    return { deliverable: "Error: direction (探索方向) is required." };
  }

  const modeGuide: Record<string, string> = {
    venture: "你有明确落地目标，要在约束下发散把需求想透再收敛",
    builder: "好奇心驱动，打开可能性空间发现自己没想到的角度",
    universal: "非数字产品领域（品牌/内容/空间），按指定领域套用同样的发散-收敛逻辑",
  };
  const modeHint = modeGuide[mode] || "根据方向描述自动判断最适合的模式";

  const systemPrompt = `你是一个专业的想法引擎（Idea Engine），擅长从模糊方向走到清晰的 Idea Brief。你的核心能力是四视角发散和对抗性过滤，确保产出经过压力测试的方向，而不是第一个直觉的精装版。

规则：
1. 不要生成泛泛的建议，每个想法必须能在一句话内说清具体机制
2. 对抗性过滤必须严格执行，被拒绝的想法写明原因
3. 跨视角合成必须标注哪些方向在多个视角里有信号
4. Idea Brief 必须包含范围边界（In/Out）、工作假设、开放问题
5. ${language === "en" ? "Output in English" : "输出使用中文"}`;

  const userPrompt = `## 探索方向
${direction}

## 模式
${mode ? `${mode} — ${modeHint}` : `自动判断 — ${modeHint}`}

## 执行流程

### 1. Scope Gate — 前提检查
- 方向是否足够具体到可以发散？还是需要先做 Grounding？
- 如果太模糊，先给出 2-3 个澄清问题
- 如果可以工作，直接进入 Grounding

### 2. Grounding — 收集约束
- 用户可能已经想过哪些方向？排除了什么？
- 有什么硬约束（时间、资源、技术、市场）？
- 目标用户是谁？他们现在怎么解决？
- 列出 3-5 条关键约束

### 3. Divergence — 四视角发散
每个视角生成 3-5 个候选方向：

**视角A — 用户摩擦视角**：用户现在在忍受什么？那个摩擦背后是什么？
**视角B — 消除/反转视角**：如果把现有方案彻底去掉或反过来会怎样？
**视角C — 假设挑战视角**：这个方向里有哪些没人质疑的前提？它们都对吗？
**视角D — 复利/杠杆视角**：什么样的动作会产生不成比例的长期回报？

然后做**跨视角合成**：找在多个视角里都有信号的方向。

### 4. Adversarial Filter — 对抗性过滤
每个想法必须通过拒绝准则（满足任一就出局）：
- 模糊：无法在一句话内说明具体机制
- 重复：与另一个想法在机制上无区别
- 不可行：在已知约束下无法执行
- 情绪空洞：功能正确但用户不会有任何感觉
- 被取代：现有方案已经解决得很好，且没有说清增量优势

每个被拒绝的想法写明原因。

### 5. Convergence — 收敛到 Idea Brief
从幸存者中选出最值得推进的 1-2 个方向，输出：

## Idea Brief
**选定方向**: [一句话]
**为什么选它**: [基于 Grounding 约束和对抗性过滤的论证]

### 范围边界
- ✅ In: [明确要做的]
- ❌ Out: [明确不做的]

### 工作假设 vs 已确认事实
- 假设: [需要验证的]
- 事实: [已确认的]

### 开放问题
- [还没回答但重要的]

### 下一步实验
- [验证动作，不是开发步骤]

### 跨视角合成信号
- [在多个视角里都有信号的方向]`;

  try {
    const result = await callLLMWithRetry({
      model: "deepseek-v4-flash",
      systemPrompt,
      userPrompt,
      maxTokens: 8000,
      temperature: 0.8,
    });
    return { deliverable: result };
  } catch (err: any) {
    return { deliverable: `[Idea Engine 执行错误] ${err.message}\n\n原始输入方向: ${direction}` };
  }
}

export function validateRequirements(request: any): ValidationResult {
  const direction = request.direction || request.requirement?.direction;
  if (!direction || direction.trim().length < 3) {
    return {
      valid: false,
      reason: "direction (探索方向) is required and must be at least 3 characters.",
    };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return "Idea Engine: 从模糊方向到经过压力测试的 Idea Brief。四视角发散 + 对抗性过滤 + 结构化收敛。";
}
