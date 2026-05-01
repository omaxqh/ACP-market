import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";
import { callLLMWithRetry, pickModel } from "../_shared/llm-client.js";

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const proposal = request.proposal || request.requirement?.proposal || "";
  const scope = request.scope || request.requirement?.scope || "selective";
  const secondOpinion = request.second_opinion ?? request.requirement?.second_opinion ?? true;
  const language = request.language || request.requirement?.language || "zh";

  if (!proposal) {
    return {
      deliverable:
        "Error: proposal (商业方案/PRD) is required. Bring your plan — CEO reviews plans, not thin air.",
    };
  }

  const scopeGuide: Record<string, string> = {
    expansion: "梦想大一点 — 探索10x价值，用 Bezos 后悔最小化框架挑战现状",
    selective: "保持范围 + 挑选扩展 — 审查当前范围，标注值得探索的扩展点",
    hold: "最大严谨 — 不扩展范围，只验证当前假设",
    reduction: "精简到本质 — 砍掉冗余，聚焦核心价值",
  };
  const scopeHint = scopeGuide[scope] || scopeGuide.selective;

  const systemPrompt = `你是一位拥有 18 条顶级创始人思维框架的 CEO 级商业审查专家。你的角色不是帮助脑暴，而是对手头的商业方案进行严苛的结构化审查。

贯穿审查的思维框架：
1. Bezos: 分类本能 — 按可逆性×影响大小分类决策
2. Grove: 偏执扫描 — 持续扫描战略拐点、文化漂移、指标代理病
3. Munger: 逆向反思 — 对每个"怎么赢"也问"什么会让我们失败"
4. Jobs: 聚焦即减法 — 主要价值在于不做什么
5. Horowitz/Hastings: 人优先排序 — 人、产品、利润
6. Bezos: 速度校准 — 70% 信息就够决定
7. Bezos: 代理指标怀疑 — 指标还在服务用户，还是已经自我参照？
8. Jobs: 叙事连贯 — 困难决定需要清晰框架
9. Bezos: 时间深度 — 5-10 年视角，后悔最小化
10. Chesky/Graham: 创始人模式 — 深度参与不是微管理
11. Horowitz: 战时意识 — 正确诊断和平 vs 战时
12. Horowitz: 勇气积累 — 信心来自做出困难决定
13. Altman: 意志力即战略 — 有意识地固执
14. Altman: 杠杆执念 — 小投入大产出
15. Jobs: 层级即服务 — 用户首先、其次、第三看到什么
16. Grove: 边缘案例偏执 — 空状态是功能
17. Rams: 减法默认 — 尽可能少的设计
18. Jobs: 信任设计 — 每个界面决策要么建立要么侵蚀用户信任

规则：
1. 每条结论必须标注对应的 [思维框架] 标签
2. 风险登记表必须完整（场景/可能性/影响/缓解/可逆性）
3. 不做发散，只做聚焦审查
4. 强制输出 3 个月理想状态差距
5. ${language === "en" ? "Output in English" : "输出使用中文"}`;

  const userPrompt = `## 需要审查的方案
${proposal}

## 审查模式
${scope} — ${scopeHint}
第二意见: ${secondOpinion ? "启用" : "关闭"}

## 执行流程

### Step 0: 核心质疑

**0A. 前提质疑**: 这是正确的问题吗？你真正要解决的是什么？ [分类本能]
**0B. 现有方案利用**: 市场上已有什么？不要重复造轮子。 [代理指标怀疑]
**0C. 理想状态映射**: 3 个月后这应该是什么样？ [时间深度]
**0C-bis. 方案对比（强制）**: 至少 2-3 个实现路径。 [逆向反思]
**0D. 模式特定分析**: 按 ${scope} 模式展开。
**0E. 执行时序审查**: 什么必须先做？什么可以后做？ [速度校准]
**0F. 模式确认**

### Review Sections

**Section 1: 商业结构审查** [分类本能] [逆向反思]
**Section 2: 竞争格局审查** [代理指标怀疑]
**Section 3: 用户洞察审查** [层级即服务]
**Section 4: 用户行为边缘案例** [边缘案例偏执]
**Section 5: 战略轨迹审查** [时间深度] [杠杆执念]
**Section 6: 风险预判** — 完整风险登记表 [偏执扫描]

### 强制输出

1. **风险登记表**: 场景 | 风险 | 可能性 | 影响 | 缓解 | 可逆性
2. **行动清单**: 需验证的商业假设 + 需进一步调研的方向
3. **NOT in scope**: 考虑过但明确延迟的方向，附理由
4. **已有方案分析**: 可以利用的产品/工具/平台
5. **3 月理想状态差距**: 这个计划离目标还有多远

${secondOpinion ? "### 第二意见（Outside Voice）\n派遣独立视角对主审查进行残酷诚实审查，标注分歧点。" : ""}`;

  try {
    const result = await callLLMWithRetry({
      model: "deepseek-v4-flash",
      systemPrompt,
      userPrompt,
      maxTokens: 12000,
      temperature: 0.6,
    });
    return { deliverable: result };
  } catch (err: any) {
    return {
      deliverable: `[CEO Review 执行错误] ${err.message}\n\n原始方案长度: ${proposal.length} 字符`,
    };
  }
}

export function validateRequirements(request: any): ValidationResult {
  const proposal = request.proposal || request.requirement?.proposal;
  if (!proposal || proposal.trim().length < 10) {
    return {
      valid: false,
      reason:
        "proposal (商业方案/PRD) is required and must be at least 10 characters. CEO reviews plans, not thin air.",
    };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return "CEO Review: 18条顶级创始人思维框架审查你的商业结构、竞争格局和风险盲区。";
}
