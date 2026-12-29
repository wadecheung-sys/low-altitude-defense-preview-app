<script setup lang="ts">
import { onActivated, onDeactivated, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElAlert, ElButton, ElMessage, ElProgress, ElTag } from 'element-plus'
import { ContentWrap } from '@/components/ContentWrap'
import { getAiAppListApi, getAiPlaybookListApi, runAiPlaybookApi } from '@/api/lad/ai'
import type { AiAppItem, AiPlaybookItem, AiPlaybookResult } from '@/api/lad/ai'

defineOptions({ name: 'LadAiPlaybookList' })

const router = useRouter()
const playbooks = ref<AiPlaybookItem[]>([])
const apps = ref<AiAppItem[]>([])
const runningId = ref('')
const activeStep = ref(0)
const result = ref<AiPlaybookResult | null>(null)

const appName = (id: string) => apps.value.find((item) => item.id === id)?.appName || id

const stagePath = (playbook: AiPlaybookItem) => {
  const seen: string[] = []
  playbook.steps.forEach((step) => {
    if (!seen.includes(step.stage)) seen.push(step.stage)
  })
  return seen
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function run(playbook: AiPlaybookItem) {
  if (runningId.value) return
  runningId.value = playbook.id
  activeStep.value = 0
  result.value = null
  const res = await runAiPlaybookApi({ id: playbook.id })
  const data = res.data ?? null
  for (let i = 0; i < (data?.steps.length ?? 0); i += 1) {
    await delay(420)
    activeStep.value = i + 1
  }
  result.value = data
  runningId.value = ''
  ElMessage.success(`「${playbook.name}」已完成，写入 ${data?.steps.length ?? 0} 条研判记录`)
}

async function loadData() {
  const [pbRes, appRes] = await Promise.all([
    getAiPlaybookListApi(),
    getAiAppListApi({ pageIndex: 1, pageSize: 100 })
  ])
  playbooks.value = pbRes.data
  apps.value = appRes.data.list
}

/** keep-alive 缓存页跨页返回时刷新应用列表，进度条上的应用名与启停状态保持一致 */
const wasDeactivated = ref(false)
onMounted(loadData)
onDeactivated(() => {
  wasDeactivated.value = true
})
onActivated(() => {
  if (wasDeactivated.value) loadData()
})
</script>

<template>
  <ContentWrap>
    <ElAlert
      class="ai-play-hint"
      type="info"
      :closable="false"
      title="典型场景测试数据集 · 一键串联能力闭环"
      description="每条数据集 = 一组预设输入样本（态势 / 目标 ID / 事件 ID）+ 一条链路步骤清单（智能应用 × 研判场景 × 预期输出）。一键试运行按数据集定义的环节（覆盖发现 / 评估 / 处置 / 结束）依次调用，上一环结论作为下一环的链路上下文写入证据链；每步产出结论、置信度并落到研判记录等待人工复核，是否符合预期由人工复核确认。本演示原型不实现调度器。"
      show-icon
    />

    <div class="ai-play-list">
      <div v-for="pb in playbooks" :key="pb.id" class="ai-play-card">
        <div class="ai-play-card__head">
          <ElTag size="small" effect="dark" type="primary">{{ pb.code }}</ElTag>
          <strong>{{ pb.name }}</strong>
        </div>
        <div class="ai-play-card__situation">{{ pb.situation }}</div>
        <p class="ai-play-card__desc">{{ pb.description }}</p>
        <p v-if="pb.expected" class="ai-play-card__expected">{{ pb.expected }}</p>
        <div class="ai-play-card__path">
          <template v-for="(stage, index) in stagePath(pb)" :key="stage">
            <span class="ai-play-card__stage">{{ stage }}</span>
            <span v-if="index < stagePath(pb).length - 1" class="ai-play-card__arrow">→</span>
          </template>
          <span class="ai-play-card__count">{{ pb.steps.length }} 条用例</span>
        </div>
        <div class="ai-play-card__foot">
          <span class="ai-play-card__target">目标 {{ pb.targetId }}</span>
          <ElButton type="primary" size="small" :loading="runningId === pb.id" @click="run(pb)">
            一键试运行
          </ElButton>
        </div>
        <div v-if="runningId === pb.id" class="ai-play-progress">
          <div class="ai-play-progress__text">
            正在执行第 {{ activeStep + 1 }} / {{ pb.steps.length }} 环节 ·
            {{ appName(pb.steps[activeStep]?.appId) }} · {{ pb.steps[activeStep]?.note }}
          </div>
          <ElProgress
            :percentage="Math.round((activeStep / pb.steps.length) * 100)"
            :stroke-width="8"
            :show-text="false"
          />
        </div>
      </div>
    </div>

    <section v-if="result" class="ai-play-result">
      <div class="ai-play-result__head">
        <h3>{{ result.playbookName }} · 链路研判结果</h3>
        <span
          >目标 {{ result.targetId }} · 事件 {{ result.eventId }} · 累计耗时
          {{ result.totalLatencyMs }} ms</span
        >
      </div>
      <div v-if="result.expected" class="ai-play-result__expected">{{ result.expected }}</div>
      <div class="ai-play-result__steps">
        <div v-for="(step, index) in result.steps" :key="step.inferenceId" class="ai-play-step">
          <span class="ai-play-step__dot">{{ index + 1 }}</span>
          <div class="ai-play-step__body">
            <div class="ai-play-step__head">
              <ElTag size="small" effect="light" type="primary">{{ step.stage }}环节</ElTag>
              <strong>{{ step.appName }}</strong>
              <span class="ai-play-step__latency">{{ step.latencyMs }} ms</span>
            </div>
            <div class="ai-play-step__conclusion">{{ step.conclusion }}</div>
            <div class="ai-play-step__meta">
              <ElProgress
                :percentage="step.confidence"
                :stroke-width="6"
                :show-text="false"
                class="ai-play-step__bar"
              />
              <span class="ai-play-step__confidence">置信度 {{ step.confidence }}%</span>
              <span class="ai-play-step__id">{{ step.inferenceId }}</span>
            </div>
            <div class="ai-play-step__input">输入摘要：{{ step.inputSummary }}</div>
            <div v-if="step.expected" class="ai-play-step__expected">{{ step.expected }}</div>
          </div>
        </div>
      </div>
      <ElAlert
        v-if="result.skippedSteps?.length"
        type="warning"
        :closable="false"
        show-icon
        class="ai-play-skipped"
        title="部分步骤未执行"
        :description="result.skippedSteps.join('；')"
      />
      <div class="ai-play-result__foot">
        <span
          >已写入
          {{ result.steps.length }}
          条研判记录，等待人工复核；链路上下文可在证据链中追溯，是否符合预期由人工复核确认。</span
        >
        <ElButton size="small" @click="router.push('/lad/ai/inferences')">查看研判记录</ElButton>
      </div>
    </section>
  </ContentWrap>
</template>

<style scoped lang="less">
.ai-play-hint {
  margin-bottom: 16px;
}

.ai-play-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 14px;
  margin-bottom: 22px;
}

.ai-play-card {
  padding: 14px 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;

    strong {
      color: var(--el-text-color-primary);
      font-size: 15px;
      font-weight: 500;
    }
  }

  &__situation {
    color: var(--el-color-primary);
    font-size: 13px;
  }

  &__desc {
    margin: 8px 0;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.7;
  }

  &__expected {
    margin: 0 0 8px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.7;
  }

  &__path {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    padding: 8px 0;
    border-top: 1px dashed var(--el-border-color-lighter);
  }

  &__stage {
    color: var(--el-text-color-primary);
    font-size: 12px;
  }

  &__arrow {
    color: var(--el-text-color-placeholder);
    font-size: 12px;
  }

  &__count {
    margin-left: auto;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
  }

  &__target {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-play-progress {
  margin-top: 12px;

  &__text {
    margin-bottom: 6px;
    color: var(--el-text-color-regular);
    font-size: 12px;
  }
}

.ai-play-result {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);

  &__head {
    display: flex;
    align-items: baseline;
    gap: 12px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--el-border-color-lighter);

    h3 {
      margin: 0;
      color: var(--el-text-color-primary);
      font-size: 14px;
      font-weight: 500;
    }

    span {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }
  }

  &__expected {
    margin-top: 10px;
    color: var(--el-color-primary);
    font-size: 12px;
    line-height: 1.7;
  }

  &__steps {
    margin: 14px 0;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-top: 12px;
    border-top: 1px dashed var(--el-border-color-lighter);
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-play-step {
  display: flex;
  gap: 12px;
  padding-bottom: 16px;
  position: relative;

  &:not(:last-child)::before {
    content: '';
    position: absolute;
    left: 11px;
    top: 24px;
    bottom: 0;
    width: 1px;
    background: var(--el-border-color-lighter);
  }

  &__dot {
    flex: 0 0 23px;
    width: 23px;
    height: 23px;
    border-radius: 50%;
    background: var(--el-color-primary-light-8);
    color: var(--el-color-primary);
    font-size: 12px;
    line-height: 23px;
    text-align: center;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;

    strong {
      color: var(--el-text-color-primary);
      font-size: 13px;
      font-weight: 500;
    }
  }

  &__latency {
    margin-left: auto;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__conclusion {
    margin-bottom: 8px;
    color: var(--el-text-color-primary);
    font-size: 13px;
    line-height: 1.6;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 6px;
  }

  &__bar {
    flex: 0 0 140px;
  }

  &__confidence,
  &__id {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__input {
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.6;
  }

  &__expected {
    margin-top: 4px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }
}

.ai-play-skipped {
  margin-bottom: 12px;
}
</style>
