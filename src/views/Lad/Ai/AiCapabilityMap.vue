<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElButton, ElTag } from 'element-plus'
import { ContentWrap } from '@/components/ContentWrap'
import { getAiAppListApi, getAiInferenceListApi, getAiModelStageMapApi } from '@/api/lad/ai'
import type { AiAppItem, AiInferenceItem, AiModelStage } from '@/api/lad/ai'
import type { AiStage } from '@/api/lad/ai/types'
import AiAppDetailDialog from './components/AiAppDetailDialog.vue'
import AiInferenceRunDialog from './components/AiInferenceRunDialog.vue'
import { reviewTagType } from './aiConstants'

defineOptions({ name: 'LadAiCapabilityMap' })

interface StageGuide {
  stage: AiStage
  title: string
  objective: string
  trigger: string
  human: string
  handoff: string
  entryLabel: string
  entryPath: string
}

/**
 * 能力总览面向业务使用，不再重复应用目录的登记与配置职责。
 * 这里只描述 AI 在事件闭环中的介入时机、产出和人工接管边界。
 */
const STAGE_GUIDES: StageGuide[] = [
  {
    stage: '发现',
    title: '先弄清“是什么、要去哪”',
    objective: '融合多源观测，形成统一目标身份，并提前识别异常飞行趋势。',
    trigger: '指挥控制中心出现新目标、航迹持续更新或接近防区边界时介入。',
    human: '值班人员确认目标是否有效，决定继续跟踪、补充光电观测或转入威胁评估。',
    handoff: '统一目标身份、预测航迹与意图标签，作为威胁评估的输入。',
    entryLabel: '进入指挥控制中心',
    entryPath: '/lad/data-screen-nav'
  },
  {
    stage: '评估',
    title: '回答“有多危险、依据是什么”',
    objective: '综合目标属性、区域、名单、蜂群与图像证据，形成可追溯的研判结论。',
    trigger: '目标进入事件处置流程，或值班人员发起光电复核、威胁研判时介入。',
    human: '研判人员核对证据链并确认或驳回结论；被驳回的结论不得继续作为处置依据。',
    handoff: '经人工确认的威胁等级、目标类别与判级依据，进入预案匹配环节。',
    entryLabel: '打开历史事件',
    entryPath: '/lad/incident/history'
  },
  {
    stage: '处置',
    title: '给出“建议怎么做”，不代替指挥决策',
    objective: '依据威胁结论、区域条件、设备状态和历史效果，对可用预案进行排序。',
    trigger: '威胁结论经人工确认后，由指挥员在预案策略中发起智能推荐。',
    human: '指挥员选择预案并确认采用；AI 不直接下发设备指令，也不改变既有处置流程。',
    handoff: '人工采用的预案、推荐理由与确认记录进入执行和后续效果评估。',
    entryLabel: '打开预案策略',
    entryPath: '/lad/plan/index'
  },
  {
    stage: '结束',
    title: '把一次事件沉淀为可复用经验',
    objective: '汇总事件过程、证据、处置回执和复核意见，生成可修订的复盘摘要。',
    trigger: '事件完成处置并进入归档阶段后，整理本次事件的过程记录。',
    human: '复盘人员修订摘要、确认处置成效和改进项，再将结论用于后续样本与预案优化。',
    handoff: '复盘结论与人工反馈回流测试数据集、模型版本迭代和预案推荐依据，形成改进闭环。',
    entryLabel: '打开历史事件',
    entryPath: '/lad/incident/history'
  }
]

const router = useRouter()
const apps = ref<AiAppItem[]>([])
const inferences = ref<AiInferenceItem[]>([])
const modelStages = ref<Record<string, AiModelStage>>({})
const selectedStage = ref<AiStage>('发现')
const detailVisible = ref(false)
const runVisible = ref(false)
const activeApp = ref<AiAppItem | null>(null)
const runAppId = ref('')

const currentGuide = computed(() => STAGE_GUIDES.find((item) => item.stage === selectedStage.value))
const stageApps = computed(() => apps.value.filter((item) => item.stage === selectedStage.value))
const stageAppIds = computed(() => new Set(stageApps.value.map((item) => item.id)))
const stageRecords = computed(() =>
  inferences.value.filter((item) => stageAppIds.value.has(item.appId))
)
const recentRecords = computed(() => stageRecords.value.slice(0, 4))
const totalPending = computed(
  () => inferences.value.filter((item) => item.reviewStatus === '待复核').length
)
const stagePending = computed(
  () => stageRecords.value.filter((item) => item.reviewStatus === '待复核').length
)
/** 能力可调用需同时满足：应用已启用，且其绑定模型处于「已发布」阶段 */
function isAvailable(app: AiAppItem) {
  return app.status === '运行中' && modelStages.value[app.modelId] === '已发布'
}

function unavailableReason(app: AiAppItem) {
  if (app.status !== '运行中') return '应用已停用，请到智能应用目录启用'
  return `关联模型当前为「${modelStages.value[app.modelId] || '未登记'}」，只有已发布版本可被调用，请到算法模型资产维护`
}

function appsForStage(stage: AiStage) {
  return apps.value.filter((item) => item.stage === stage)
}

function availableForStage(stage: AiStage) {
  return appsForStage(stage).filter(isAvailable).length
}

const stageAvailable = computed(() => stageApps.value.filter(isAvailable).length)

function pendingForStage(stage: AiStage) {
  const ids = new Set(appsForStage(stage).map((item) => item.id))
  return inferences.value.filter((item) => ids.has(item.appId) && item.reviewStatus === '待复核')
    .length
}

function reviewCount(status: AiInferenceItem['reviewStatus']) {
  return stageRecords.value.filter((item) => item.reviewStatus === status).length
}

function openDetail(app: AiAppItem) {
  activeApp.value = app
  detailVisible.value = true
}

function openRun(app: AiAppItem) {
  runAppId.value = app.id
  runVisible.value = true
}

function openBusinessEntry() {
  if (currentGuide.value) router.push(currentGuide.value.entryPath)
}

function openStageRecords(reviewStatus?: AiInferenceItem['reviewStatus']) {
  router.push({
    path: '/lad/ai/inferences',
    query: { stage: selectedStage.value, reviewStatus }
  })
}

function openAppRecords(app: AiAppItem) {
  router.push({ path: '/lad/ai/inferences', query: { appId: app.id } })
}

function openTargetRecords(record: AiInferenceItem) {
  router.push({
    path: '/lad/ai/inferences',
    query: { appId: record.appId, keyword: record.targetId }
  })
}

async function loadData() {
  const [appRes, inferenceRes, stageRes] = await Promise.all([
    getAiAppListApi({ pageIndex: 1, pageSize: 100 }),
    getAiInferenceListApi({ pageIndex: 1, pageSize: 100 }),
    getAiModelStageMapApi()
  ])
  apps.value = appRes.data.list
  inferences.value = inferenceRes.data.list
  modelStages.value = stageRes.data
}

onMounted(loadData)
</script>

<template>
  <ContentWrap>
    <section class="ai-cap-hero">
      <div>
        <span class="ai-cap-hero__eyebrow">AI CAPABILITY OVERVIEW</span>
        <h2>AI 业务能力总览</h2>
        <p> 按一次低空事件的处置流程查看 AI 在何时介入、提供什么结论，以及人在何处接管决策。 </p>
      </div>
      <div class="ai-cap-hero__actions">
        <ElButton @click="router.push('/lad/ai/playbooks')">验证完整链路</ElButton>
        <ElButton type="primary" @click="openStageRecords('待复核')">
          本环节待复核 {{ stagePending }}
        </ElButton>
      </div>
    </section>

    <div class="ai-cap-boundary">
      <div><strong>AI 负责</strong><span>识别、预测、评估、推荐与摘要生成</span></div>
      <div><strong>人负责</strong><span>确认结论、选择预案、下达处置与修订复盘</span></div>
      <div><strong>系统留存</strong><span>输入摘要、证据链、研判记录与人工反馈</span></div>
    </div>

    <nav class="ai-cap-stages" aria-label="AI 业务环节">
      <button
        v-for="(guide, index) in STAGE_GUIDES"
        :key="guide.stage"
        type="button"
        class="ai-cap-stage"
        :class="{ 'ai-cap-stage--active': selectedStage === guide.stage }"
        @click="selectedStage = guide.stage"
      >
        <span class="ai-cap-stage__index">0{{ index + 1 }}</span>
        <span class="ai-cap-stage__body">
          <span class="ai-cap-stage__title">
            {{ guide.stage }}
            <ElTag v-if="pendingForStage(guide.stage)" type="warning" size="small" effect="light">
              {{ pendingForStage(guide.stage) }} 待复核
            </ElTag>
          </span>
          <span class="ai-cap-stage__objective">{{ guide.title }}</span>
          <span class="ai-cap-stage__count">
            {{ availableForStage(guide.stage) }} /
            {{ appsForStage(guide.stage).length }} 项能力可调用
          </span>
        </span>
      </button>
    </nav>

    <div v-if="currentGuide" class="ai-cap-workspace">
      <main class="ai-cap-main">
        <div class="ai-cap-section-head">
          <div>
            <h3>{{ currentGuide.stage }}环节 · 可用能力</h3>
            <p>{{ currentGuide.objective }}</p>
          </div>
          <span>{{ stageAvailable }} / {{ stageApps.length }} 项可调用</span>
        </div>

        <div class="ai-cap-app-grid">
          <article v-for="app in stageApps" :key="app.id" class="ai-cap-app">
            <div class="ai-cap-app__head">
              <div>
                <span class="ai-cap-app__code">{{ app.appCode }}</span>
                <h4>{{ app.appName }}</h4>
              </div>
              <div class="ai-cap-app__tags">
                <ElTag :type="app.status === '运行中' ? 'success' : 'info'" effect="light">
                  {{ app.status }}
                </ElTag>
                <ElTag
                  :type="modelStages[app.modelId] === '已发布' ? 'success' : 'warning'"
                  size="small"
                  effect="light"
                >
                  模型 {{ modelStages[app.modelId] || '未登记' }}
                </ElTag>
              </div>
            </div>
            <p class="ai-cap-app__desc">{{ app.description }}</p>
            <dl class="ai-cap-app__contract">
              <div
                ><dt>需要什么</dt><dd>{{ app.inputContract }}</dd></div
              >
              <div
                ><dt>提供什么</dt><dd>{{ app.outputConclusion }}</dd></div
              >
            </dl>
            <div class="ai-cap-app__points">
              <ElTag v-for="point in app.capabilityPoints" :key="point" size="small" effect="plain">
                {{ point }}
              </ElTag>
            </div>
            <div class="ai-cap-app__meta">
              <span>{{ app.modelName }} · {{ app.version }}</span>
              <span>{{ app.triggerMode }} · 累计 {{ app.invokeCount }} 次</span>
            </div>
            <div class="ai-cap-app__actions">
              <ElButton size="small" @click="openDetail(app)">能力契约</ElButton>
              <ElButton size="small" @click="openAppRecords(app)">研判记录</ElButton>
              <ElButton
                size="small"
                type="primary"
                :disabled="!isAvailable(app)"
                @click="openRun(app)"
              >
                试运行
              </ElButton>
            </div>
            <p v-if="!isAvailable(app)" class="ai-cap-app__blocked">
              {{ unavailableReason(app) }}
            </p>
          </article>
        </div>
      </main>

      <aside class="ai-cap-guide">
        <section class="ai-cap-guide__card">
          <span class="ai-cap-guide__label">业务使用说明</span>
          <h3>{{ currentGuide.title }}</h3>
          <dl>
            <div
              ><dt>介入时机</dt><dd>{{ currentGuide.trigger }}</dd></div
            >
            <div
              ><dt>人工责任</dt><dd>{{ currentGuide.human }}</dd></div
            >
            <div
              ><dt>结果流转</dt><dd>{{ currentGuide.handoff }}</dd></div
            >
          </dl>
          <ElButton type="primary" plain @click="openBusinessEntry">
            {{ currentGuide.entryLabel }}
          </ElButton>
        </section>

        <section class="ai-cap-guide__card ai-cap-review">
          <div class="ai-cap-review__head">
            <div
              ><span class="ai-cap-guide__label">本环节复核</span><h3>结论是否被业务采信</h3></div
            >
            <strong>{{ stageRecords.length }}</strong>
          </div>
          <button type="button" @click="openStageRecords('待复核')">
            <span>待人工复核</span><strong>{{ reviewCount('待复核') }}</strong>
          </button>
          <button type="button" @click="openStageRecords('已确认')">
            <span>已确认采信</span><strong>{{ reviewCount('已确认') }}</strong>
          </button>
          <button type="button" @click="openStageRecords('已驳回')">
            <span>已驳回</span><strong>{{ reviewCount('已驳回') }}</strong>
          </button>
          <ElButton text type="primary" @click="openStageRecords()">查看本环节全部记录</ElButton>
        </section>
      </aside>
    </div>

    <section class="ai-cap-recent">
      <div class="ai-cap-section-head">
        <div><h3>本环节最近研判</h3><p>从能力产出直接进入记录与人工复核，形成业务闭环。</p></div>
        <ElButton text type="primary" @click="openStageRecords()">全部记录</ElButton>
      </div>
      <div v-if="recentRecords.length" class="ai-cap-recent__list">
        <button
          v-for="record in recentRecords"
          :key="record.id"
          type="button"
          class="ai-cap-record"
          @click="openTargetRecords(record)"
        >
          <span class="ai-cap-record__main">
            <strong>{{ record.appName }}</strong>
            <span>{{ record.targetId }} · {{ record.inferredAt }}</span>
          </span>
          <span class="ai-cap-record__conclusion">{{ record.conclusion }}</span>
          <span class="ai-cap-record__confidence">{{ record.confidence }}%</span>
          <ElTag :type="reviewTagType(record.reviewStatus)" size="small" effect="light">
            {{ record.reviewStatus }}
          </ElTag>
        </button>
      </div>
      <div v-else class="ai-cap-recent__empty"
        >本环节暂无研判记录，可从上方能力卡片发起试运行。</div
      >
    </section>

    <footer class="ai-cap-footer">
      <span>需要维护能力与版本，请进入</span>
      <ElButton text type="primary" @click="router.push('/lad/ai/apps')">智能应用目录</ElButton>
      <span>；需要维护模型版本、评测基准与生命周期，请进入</span>
      <ElButton text type="primary" @click="router.push('/lad/ai/models')">算法模型资产</ElButton>
      <span>；当前待复核总量 {{ totalPending }} 条。</span>
    </footer>

    <AiAppDetailDialog v-if="detailVisible" v-model="detailVisible" :app="activeApp" />
    <AiInferenceRunDialog
      v-if="runVisible"
      v-model="runVisible"
      source="app"
      :app-id="runAppId"
      @success="loadData"
    />
  </ContentWrap>
</template>

<style scoped lang="less">
.ai-cap-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 20px 22px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-blank);

  &__eyebrow {
    color: var(--el-color-primary);
    font-size: 11px;
    letter-spacing: 1.2px;
  }

  h2 {
    margin: 6px 0 8px;
    color: var(--el-text-color-primary);
    font-size: 22px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: var(--el-text-color-regular);
    font-size: 13px;
    line-height: 1.7;
  }

  &__actions {
    display: flex;
    flex-shrink: 0;
    gap: 8px;
  }
}

.ai-cap-boundary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  margin: 12px 0 18px;
  overflow: hidden;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-border-color-lighter);

  > div {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    background: var(--el-fill-color-light);
    font-size: 12px;
  }

  strong {
    flex-shrink: 0;
    color: var(--el-text-color-primary);
    font-weight: 500;
  }

  span {
    color: var(--el-text-color-secondary);
    line-height: 1.5;
  }
}

.ai-cap-stages {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 18px;
}

.ai-cap-stage {
  display: flex;
  gap: 12px;
  min-width: 0;
  padding: 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 0.2s,
    background-color 0.2s;

  &:hover {
    border-color: var(--el-color-primary-light-5);
  }

  &--active {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  &__index {
    color: var(--el-color-primary);
    font-size: 20px;
    font-weight: 500;
    line-height: 1.2;
  }

  &__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    gap: 5px;
  }

  &__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    color: var(--el-text-color-primary);
    font-size: 15px;
    font-weight: 600;
  }

  &__objective {
    min-height: 34px;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.45;
  }

  &__count {
    color: var(--el-text-color-secondary);
    font-size: 11px;
  }
}

.ai-cap-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 16px;
  align-items: start;
}

.ai-cap-section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;

  h3 {
    margin: 0 0 5px;
    color: var(--el-text-color-primary);
    font-size: 15px;
    font-weight: 600;
  }

  p {
    margin: 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }

  > span {
    flex-shrink: 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-cap-app-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.ai-cap-app {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  &__code {
    color: var(--el-text-color-secondary);
    font-size: 11px;
  }

  h4 {
    margin: 4px 0 0;
    color: var(--el-text-color-primary);
    font-size: 15px;
    font-weight: 600;
  }

  &__desc {
    min-height: 42px;
    margin: 10px 0;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.7;
  }

  &__contract {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0 0 12px;
    padding: 10px;
    border-radius: 6px;
    background: var(--el-fill-color-light);

    > div {
      display: grid;
      grid-template-columns: 58px minmax(0, 1fr);
      gap: 8px;
    }

    dt {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

    dd {
      margin: 0;
      color: var(--el-text-color-regular);
      font-size: 12px;
      line-height: 1.55;
    }
  }

  &__points {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-bottom: 12px;
  }

  &__meta {
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px dashed var(--el-border-color-lighter);
    color: var(--el-text-color-secondary);
    font-size: 11px;
    line-height: 1.5;
  }

  &__tags {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    margin-top: 12px;
  }

  &__blocked {
    margin: 8px 0 0;
    color: var(--el-color-warning);
    font-size: 11px;
    line-height: 1.5;
  }
}

.ai-cap-guide {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__card {
    padding: 16px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    background: var(--el-fill-color-blank);

    h3 {
      margin: 5px 0 14px;
      color: var(--el-text-color-primary);
      font-size: 15px;
      font-weight: 600;
      line-height: 1.5;
    }

    dl {
      display: flex;
      flex-direction: column;
      gap: 13px;
      margin: 0 0 16px;
    }

    dt {
      margin-bottom: 4px;
      color: var(--el-text-color-primary);
      font-size: 12px;
      font-weight: 500;
    }

    dd {
      margin: 0;
      color: var(--el-text-color-secondary);
      font-size: 12px;
      line-height: 1.65;
    }
  }

  &__label {
    color: var(--el-color-primary);
    font-size: 11px;
  }
}

.ai-cap-review {
  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;

    > strong {
      color: var(--el-text-color-primary);
      font-size: 24px;
      font-weight: 500;
    }
  }

  > button:not(.el-button) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 9px 0;
    border: 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
    background: transparent;
    color: var(--el-text-color-regular);
    cursor: pointer;
    font-size: 12px;

    strong {
      color: var(--el-text-color-primary);
      font-size: 15px;
      font-weight: 500;
    }

    &:hover {
      color: var(--el-color-primary);
    }
  }
}

.ai-cap-recent {
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid var(--el-border-color-lighter);

  &__list {
    overflow: hidden;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
  }

  &__empty {
    padding: 24px;
    border: 1px dashed var(--el-border-color);
    border-radius: 8px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    text-align: center;
  }
}

.ai-cap-record {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr) 60px 70px;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px 14px;
  border: 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-blank);
  cursor: pointer;
  text-align: left;

  &:last-child {
    border-bottom: 0;
  }

  &:hover {
    background: var(--el-fill-color-light);
  }

  &__main {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 4px;

    strong {
      overflow: hidden;
      color: var(--el-text-color-primary);
      font-size: 12px;
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    span {
      color: var(--el-text-color-secondary);
      font-size: 11px;
    }
  }

  &__conclusion {
    overflow: hidden;
    color: var(--el-text-color-regular);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__confidence {
    color: var(--el-text-color-primary);
    font-size: 13px;
    font-weight: 500;
  }
}

.ai-cap-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  margin-top: 16px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

@media (max-width: 1200px) {
  .ai-cap-workspace {
    grid-template-columns: minmax(0, 1fr);
  }

  .ai-cap-guide {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .ai-cap-hero {
    align-items: flex-start;
    flex-direction: column;
  }

  .ai-cap-boundary,
  .ai-cap-stages {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ai-cap-app-grid,
  .ai-cap-guide {
    grid-template-columns: minmax(0, 1fr);
  }

  .ai-cap-record {
    grid-template-columns: minmax(0, 1fr) 60px 70px;
  }

  .ai-cap-record__conclusion {
    display: none;
  }
}
</style>
