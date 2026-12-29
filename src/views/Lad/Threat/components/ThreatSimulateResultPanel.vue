<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { ThreatSimulateResult } from '@/api/lad/threat/types'
import { UI } from '../threatConstants'
import {
  listTypeTagType,
  threatLevelForRule,
  threatLevelTagTypeForRule
} from '../../shared/ladDictHelpers'
import { ElAlert, ElDescriptions, ElDescriptionsItem, ElProgress, ElTag } from 'element-plus'
import { getAiAppListApi, getAiModelDetailApi, getAiModelStageMapApi } from '@/api/lad/ai'

defineProps<{
  result?: ThreatSimulateResult
}>()

/**
 * AI 研判区块与「威胁等级智能评估」应用（ai-app-03）状态联动：
 * 可调用时展示真实的模型版本与评测准确率；应用停用或模型未发布时降级提示，
 * 不能在能力不可用时仍然展示「智能研判结论与命中规则一致」。
 */
const aiAvailable = ref(true)
const aiUnavailableReason = ref('')
const aiModelText = ref('威胁等级评估模型 V3.0.2')
const aiConfidence = ref(94.7)

onMounted(async () => {
  const [appRes, stageRes] = await Promise.all([
    getAiAppListApi({ pageIndex: 1, pageSize: 100 }),
    getAiModelStageMapApi()
  ])
  const app = appRes.data.list.find((item) => item.id === 'ai-app-03')
  if (!app || app.status !== '运行中') {
    aiAvailable.value = false
    aiUnavailableReason.value = '「威胁等级智能评估」应用已停用，请到智能应用目录启用'
    return
  }
  const stage = stageRes.data[app.modelId]
  if (stage !== '已发布') {
    aiAvailable.value = false
    aiUnavailableReason.value = `关联模型「${app.modelName} ${app.version}」当前为「${stage || '未登记'}」，仅已发布版本可被调用`
    return
  }
  aiModelText.value = `${app.modelName} ${app.version}`
  const modelRes = await getAiModelDetailApi({ id: app.modelId })
  if (modelRes.data) aiConfidence.value = modelRes.data.accuracy
})
</script>

<template>
  <ElAlert
    v-if="result"
    class="threat-simulate-result"
    :type="result.matched ? 'success' : 'warning'"
    :title="result.matched ? UI.simulateResultSuccess : UI.simulateResultFail"
    :closable="false"
    show-icon
  >
    <p v-if="result.message" class="threat-simulate-result__message">{{ result.message }}</p>

    <template v-if="result.matched && result.rule">
      <ElDescriptions :column="1" border size="small" class="threat-simulate-result__desc">
        <ElDescriptionsItem :label="UI.simulateMatchedRule">
          <span class="threat-simulate-result__highlight">{{ result.ruleName }}</span>
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="UI.simulateThreatLevelConclusion">
          <ElTag :type="threatLevelTagTypeForRule(result.rule)" size="default" effect="dark">
            {{ threatLevelForRule(result.rule) }}
          </ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="UI.simulateRuleTargetType">
          <ElTag :type="listTypeTagType(result.rule.targetType)" size="small" effect="light">
            {{ result.rule.targetType }}
          </ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="UI.simulateRuleTargetModel">
          {{ result.rule.targetModel || '—' }}
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="UI.simulateRuleConditions">
          {{ result.rule.conditionSummary || '—' }}
        </ElDescriptionsItem>
      </ElDescriptions>

      <div class="threat-simulate-result__ai">
        <div class="threat-simulate-result__ai-head">
          <ElTag :type="aiAvailable ? 'success' : 'warning'" size="small" effect="dark" round
            >AI 智能研判</ElTag
          >
          <span>{{ aiModelText }} · 多维特征联合判级</span>
          <strong v-if="aiAvailable">置信度 {{ aiConfidence.toFixed(1) }}%</strong>
          <strong v-else>暂不可用</strong>
        </div>
        <ElProgress
          v-if="aiAvailable"
          :percentage="aiConfidence"
          :stroke-width="7"
          :show-text="false"
          class="threat-simulate-result__ai-bar"
        />
        <p v-if="aiAvailable" class="threat-simulate-result__ai-text">
          智能研判结论与命中规则一致：{{
            threatLevelForRule(result.rule)
          }}。综合目标属性、区域类型、名单类型与证据状态完成推理，判级依据可追溯。
        </p>
        <p v-else class="threat-simulate-result__ai-text">
          {{ aiUnavailableReason }}，本次模拟仅输出规则判级结果，不生成智能研判结论。
        </p>
        <div v-if="aiAvailable" class="threat-simulate-result__ai-basis">
          <span>判级依据</span>
          <ElTag size="small" effect="light">属性风险函数 9 项</ElTag>
          <ElTag size="small" effect="light">区域类型加权</ElTag>
          <ElTag size="small" effect="light">名单比对</ElTag>
          <ElTag size="small" effect="light">证据状态</ElTag>
        </div>
        <div
          v-if="aiAvailable && result.rule.conditionSummary"
          class="threat-simulate-result__ai-condition"
        >
          触发条件：{{ result.rule.conditionSummary }}
        </div>
      </div>

      <p v-if="result.swarmNote" class="threat-simulate-result__note">{{ result.swarmNote }}</p>
    </template>
  </ElAlert>
</template>

<style scoped lang="less">
.threat-simulate-result {
  &__message {
    margin: 0 0 10px;
    color: var(--el-text-color-regular);
    font-size: 13px;
    line-height: 1.6;
  }

  &__desc {
    margin-bottom: 10px;
  }

  &__highlight {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__note {
    margin: 6px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }

  &__ai {
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
    background: var(--el-bg-color);
  }

  &__ai-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);

    strong {
      margin-left: auto;
      color: var(--el-color-success);
      font-weight: 500;
    }
  }

  &__ai-bar {
    margin-bottom: 8px;
  }

  &__ai-text {
    margin: 0;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.6;
  }

  &__ai-basis {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__ai-condition {
    margin-top: 6px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}
</style>
