# 我丢 × PackyAPI：模型工作范围与备选方案

**文档用途**：对齐电子项目组在「对话、UGC 出图、审核、打分」上的模型分工、Packy 令牌分组与降级策略。  
**基座**：Packy 统一 OpenAI 兼容入口 `https://www.packyapi.com/v1`（Packy 控制台与模型广场为最终依据）。  
**与 PRD 对应**：UGC 投掷物形象生成、Token 消耗、审核与伤害区间见仓库根目录 `PRD.md` 第 4.4、6–7、14.2 节。

**核对基线**（与 Owner 本机 Hermes 配置对照，避免与实现脱节）：

- 主路径：`~/.hermes/config.yaml` 中 `model` + `fallback_providers` + `custom_providers`。
- 密钥：Packy 侧 `PACKY_*` 环境变量名见下文 §6；**本仓库不包含任何 sk**。

---

## 1. 总览矩阵

| 场景 | 主选 | 备选 | Packy 令牌分组（创建 key 时选对分组） |
|------|------|------|----------------------------------------|
| **产品后端：主对话**（小程序服务端自建，可与 Hermes 策略对齐） | `deepseek-v4-pro` | `glm-5`（百炼） | `deepseek-officially` → `bailian` |
| **研发侧：Hermes CLI 主对话** | `deepseek-v4-pro`（`packyApi-deepseek`） | `glm-5`（`packyApi-bailian`，见 `fallback_providers`） | 同上 |
| **UGC 投掷物：主出图** | `gpt-image-2`（OpenAI Images：`/v1/images/generations`，必要时 `/v1/images/edits`） | **Gemini 图模**（如 `gemini-2.5-flash-image`，以模型广场为准）或同模重试 / 调参 | `sora` → **`gemini`**（图模须走有渠道的 `gemini` 分组，**勿用** `gemini-officially`，无渠道会 **503**） |
| **审核（名称、描述、口号等纯文本）** | `deepseek-v4-flash` 或 `glm-5` | 另一廉价 chat 交叉抽检 | `deepseek-officially` / `bailian` |
| **打分（伤害 25–35，仅依据文案 + 规则）** | 与审核 **同一模型、单次 JSON** 即可 | 独立强模型复核（可选） | 同审核 |
| **打分（需「看图」定伤）** | 多模态 chat（如 `gemini-2.5-flash` 带图） | 带 vision 的 GPT（`GPT-officially` 分组下具体模型以广场为准） | `gemini` / `GPT-officially` |

说明：**「我丢」出图主备**由**服务端**在 Images API（Sora 分组）与 Gemini 图模 API 之间实现故障转移；**Hermes 的 `packyApi-gemini` 默认绑定的是对话模型**（见 §6），**不会自动等同于「备出图」**，除非在出图调用里显式传图模 `model`。

---

## 2. 对话类（按量 / 走量）

- **主模型**：`deepseek-v4-pro`（Packy 侧一般为按量计费；分组倍率以控制台「可用令牌分组」为准）。
- **备选（与 Hermes 一致）**：`glm-5`（`bailian` 分组）——主模型限流、故障或需临时降级时使用。
- **低成本旁路**（审核、批量打分、日志摘要等）：可选用 **`deepseek-v4-flash`**，与主对话 **分开限流/配额**，避免拖垮 Pro 主链路。

---

## 3. UGC 图像生成

- **主路径**：`sora` 分组令牌 + `gpt-image-2`，**必须**走 **Images API**（`/v1/images/generations`；微调用 `/v1/images/edits`）。**不要**用普通 `chat/completions` 冒充出图（Packy 文档对 `gpt-image-2` 有明确限制）。
- **备路径**：`gemini` 分组令牌 + 模型广场中 **当前有渠道、计费类型为图像** 的 model id（示例名 `gemini-2.5-flash-image` 以控制台为准）；建议：超时或可恢复错误后切换，并打日志便于统计。

---

## 4. 审核 + 打分（与出图分离）

- **审核**：输入用户文本；输出结构化（通过 / 拒绝 / 原因）。优先廉价 chat，提示词固定安全边界与微信小游戏合规。
- **打分（仅文案）**：可与审核合并为 **一次调用**，返回 `pass`、`damage`（25–35）、`reason`。
- **打分（看图）**：仅当产品确认「必须根据生成图定伤」时启用；与出图 API **分开计费与限流**。

---

## 5. 密钥与分组纪律

- **推荐分组与用途**：`sora`（`gpt-image-2` 出图）、`gemini`（备出图 / 多模态对话）、`deepseek-officially`（主对话 + 可承载审核/文案打分）、`bailian`（对话备）、`GPT-officially`（可选强模型 / GPT 系 vision，以广场为准）。
- **禁止**：控制台标注「无可用渠道」的分组（例如曾出现的 `gemini-officially`），否则请求可能 **503**。
- **安全**：生产密钥仅存服务端密钥管理或环境变量；**不入库、不进前端、不进 git**。

---

## 6. Hermes（CLI）— 与磁盘配置一致的事实描述

以下描述与 **`~/.hermes/config.yaml` 当前结构**一致（成员本地路径相同；**值以各人机器为准**）。

| 配置项 | 当前值（逻辑名） |
|--------|------------------|
| **主对话** | `model.provider`: `packyApi-deepseek`；`model.default`: `deepseek-v4-pro`；密钥：`key_env` → **`PACKY_DEEPSEEK_API_KEY`**（须对应 Packy **`deepseek-officially`** 分组令牌）。 |
| **回退对话** | `fallback_providers` 仅一项：`packyApi-bailian` + `glm-5`（百炼分组）；密钥 **`key_env` → `PACKY_BAILIAN_API_KEY`**（须对应 Packy **`bailian`** 分组令牌）。 |
| **`packyApi-gemini`** | `model`: **`gemini-2.5-flash`**（**对话 / 文本**用途）；密钥 **`PACKY_GEMINI_API_KEY`** → **`gemini`** 分组。**不是**默认绑定的图模 id；出图备援在「我丢」服务端单独指定图模。 |
| **`packyApi-sora`** | `model`: **`gpt-image-2`**；密钥 **`PACKY_SORA_API_KEY`** → **`sora`** 分组。供出图或兼容 OpenAI Images 的客户端使用。 |
| **`packyApi-gpt-officially`** | `model`: **`gpt-5.2`**；密钥 **`PACKY_GPT_OFFICIALLY_API_KEY`**（可选；未配置则该线路不可用）。 |

**辅助任务（易误解点）**：`config.yaml` 里 **`auxiliary.*`（vision / compression / title_generation 等）均为 `provider: auto`**。即 **标题生成、压缩摘要等**可能走 Hermes 内置的 auto 路由，**不一定**等于主对话的 `deepseek-v4-pro`。若项目组要求「全链路必须同一模型」，需在 Hermes 里逐项把 `auxiliary` 改为 `main` 或指定 `provider` + `model`（见 Hermes 官方 configuration 文档）。

成员对齐方式：复制相同的 `custom_providers` 结构；在 **`~/.hermes/.env`** 填入各人 **`PACKY_*`**（含 **`PACKY_BAILIAN_API_KEY`**）；**勿**将 sk 提交到本仓库。

---

## 7. 变更记录

| 日期 | 变更 |
|------|------|
| 2026-05-11 | 初版：对话主 `deepseek-v4-pro`、备 `glm-5`；出图主 `gpt-image-2`、备 Gemini 图模；审核/打分以廉价 chat 为主、看图打分走多模态备选。 |
| 2026-05-11 | 修订：区分「我丢服务端出图」与 Hermes `packyApi-gemini` 默认对话模型；补充 `auxiliary: auto`、总览表主出图备选列、核对基线与密钥纪律表述。 |
| 2026-05-11 | Hermes：移除 DashScope `bailian_qwen-turbo`；`packyApi-bailian` 改为 `key_env: PACKY_BAILIAN_API_KEY`。 |

---

*维护人：项目经理 Owner / 后端接口人。模型 id 与分组以 Packy 控制台为准；Hermes 变更后请同步更新 §6 表格。*
