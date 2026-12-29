<script setup lang="ts">
import { computed, onActivated, onDeactivated, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { EChartsOption } from 'echarts'
import { ElButton, ElCard, ElCol, ElDivider, ElLink, ElRow, ElSkeleton, ElTag } from 'element-plus'
import { CountTo } from '@/components/CountTo'
import { Echart } from '@/components/Echart'
import { getAiAppListApi, getAiInferenceListApi, getAiModelStageMapApi } from '@/api/lad/ai'
import type { AiAppItem, AiInferenceItem, AiModelStage } from '@/api/lad/ai'
import type { AiStage } from '@/api/lad/ai/types'
import AiAppDetailDialog from './components/AiAppDetailDialog.vue'
import AiInferenceRunDialog from './components/AiInferenceRunDialog.vue'
import { reviewTagType } from './aiConstants'

defineOptions({ name: 'LadAiCapabilityMap' })

interface StageGuide {
  stage: AiStage
  icon: string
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
    icon: 'vi-ant-design:aim-outlined',
    title: '先弄清"是什么、要去哪"',
    objective: '融合多源观测，形成统一目标身份，并提前识别异常飞行趋势。',
    trigger: '指挥控制中心出现新目标、航迹持续更新或接近防区边界时介入。',
    human: '值班人员确认目标是否有效，决定继续跟踪、补充光电观测或转入威胁评估。',
    handoff: '统一目标身份、预测航迹与意图标签，作为威胁评估的输入。',
    entryLabel: '进入指挥控制中心',
    entryPath: '/lad/data-screen-nav'
  },
  {
    stage: '评估',
    icon: 'vi-ep:data-analysis',
    title: '回答"有多危险、依据是什么"',
    objective: '综合目标属性、区域、名单、蜂群与图像证据，形成可追溯的研判结论。',
    trigger: '目标进入事件处置流程，或值班人员发起光电复核、威胁研判时介入。',
    human: '研判人员核对证据链并确认或驳回结论；被驳回的结论不得继续作为处置依据。',
    handoff: '经人工确认的威胁等级、目标类别与判级依据，进入预案匹配环节。',
    entryLabel: '打开历史事件',
    entryPath: '/lad/incident/history'
  },
  {
    stage: '处置',
    icon: 'vi-ep:guide',
    title: '给出"建议怎么做"，不代替指挥决策',
    objective: '依据威胁结论、区域条件、设备状态和历史效果，对可用预案进行排序。',
    trigger: '威胁结论经人工确认后，由指挥员在预案策略中发起智能推荐。',
    human: '指挥员选择预案并确认采用；AI 不直接下发设备指令，也不改变既有处置流程。',
    handoff: '人工采用的预案、推荐理由与确认记录进入执行和后续效果评估。',
    entryLabel: '打开预案策略',
    entryPath: '/lad/plan/index'
  },
  {
    stage: '结束',
    icon: 'vi-ep:document-checked',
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
const loading = ref(true)
const apps = ref<AiAppItem[]>([])
const inferences = ref<AiInferenceItem[]>([])
const modelStages = ref<Record<string, AiModelStage>>({})
const selectedStage = ref<AiStage>('发现')
const detailVisible = ref(false)
const runVisible = ref(false)
const activeApp = ref<AiAppItem | null>(null)
const runAppId = ref('')
/** toolbar = 自由试运行（应用可选）；app = 由能力卡片进入（应用锁定） */
const runSource = ref<'toolbar' | 'app'>('app')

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
const availableTotal = computed(() => apps.value.filter(isAvailable).length)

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

/** 对应工作台模板「指数」卡：本环节结论是否被业务采信的分布 */
const reviewChartOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: 'item' },
  legend: {
    bottom: 0,
    itemWidth: 10,
    itemHeight: 10,
    textStyle: { fontSize: 11 }
  },
  series: [
    {
      name: '本环节复核',
      type: 'pie',
      radius: ['46%', '70%'],
      center: ['50%', '42%'],
      avoidLabelOverlap: true,
      label: { show: false },
      data: [
        { value: reviewCount('待复核'), name: '待复核', itemStyle: { color: '#e6a23c' } },
        { value: reviewCount('已确认'), name: '已确认', itemStyle: { color: '#67c23a' } },
        { value: reviewCount('已驳回'), name: '已驳回', itemStyle: { color: '#f56c6c' } }
      ]
    }
  ]
}))

/** 对应工作台模板「快捷操作」区，入口统一收在一张卡内 */
const shortcuts = computed(() => [
  { label: '新建试运行', icon: 'vi-ep:caret-right', action: () => openRun() },
  {
    label: '验证完整链路',
    icon: 'vi-ep:connection',
    action: () => router.push('/lad/ai/playbooks')
  },
  { label: '研判记录', icon: 'vi-ep:tickets', action: () => openStageRecords() },
  {
    label: `待复核 ${totalPending.value}`,
    icon: 'vi-ep:bell',
    action: () => router.push({ path: '/lad/ai/inferences', query: { reviewStatus: '待复核' } })
  },
  { label: '智能应用目录', icon: 'vi-ep:menu', action: () => router.push('/lad/ai/apps') },
  { label: '算法模型资产', icon: 'vi-ep:files', action: () => router.push('/lad/ai/models') },
  { label: '测试数据集', icon: 'vi-ep:document', action: () => router.push('/lad/ai/playbooks') },
  { label: '历史事件', icon: 'vi-ep:list', action: () => router.push('/lad/incident/history') }
])

function openDetail(app: AiAppItem) {
  activeApp.value = app
  detailVisible.value = true
}

function openRun(app?: AiAppItem) {
  if (app) {
    runSource.value = 'app'
    runAppId.value = app.id
  } else {
    runSource.value = 'toolbar'
    runAppId.value = ''
  }
  runVisible.value = true
}

function openBusinessEntry() {
  if (currentGuide.value) router.push(currentGuide.value.entryPath)
}

/** 环节卡底部业务入口可直接进入对应业务页，与卡片选中动作互不影响 */
function openStageEntry(guide: StageGuide) {
  selectedStage.value = guide.stage
  router.push(guide.entryPath)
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
  loading.value = false
}

/**
 * 本页被 keep-alive 缓存（路由未设 noCache）：在应用目录启停应用、在模型资产维护版本后
 * 经菜单返回时不会重新挂载，必须靠 onActivated 重新拉取，避免「模型已下线但总览仍旧」的状态不同步。
 */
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
  <div>
    <ElCard shadow="never">
      <ElSkeleton :loading="loading" animated>
        <ElRow :gutter="20" justify="space-between">
          <ElCol :xl="12" :lg="12" :md="12" :sm="24" :xs="24">
            <div class="flex items-center">
              <div class="ai-hero-icon w-70px h-70px rounded-[50%] mr-20px">
                <Icon icon="vi-ant-design:aim-outlined" :size="30" />
              </div>
              <div>
                <div class="text-20px">AI 业务能力总览</div>
                <div class="mt-10px text-14px text-gray-500">
                  当前环节：{{ selectedStage }} · {{ currentGuide?.title }}；AI
                  给出结论，人工确认后进入处置。
                </div>
              </div>
            </div>
          </ElCol>
          <ElCol :xl="12" :lg="12" :md="12" :sm="24" :xs="24">
            <div class="flex h-70px items-center justify-end lt-sm:mt-20px">
              <div class="px-8px text-right">
                <div class="text-14px text-gray-400 mb-20px">可调用能力</div>
                <CountTo
                  class="text-20px"
                  :start-val="0"
                  :end-val="availableTotal"
                  :duration="1600"
                />
              </div>
              <ElDivider direction="vertical" />
              <div class="px-8px text-right">
                <div class="text-14px text-gray-400 mb-20px">待人工复核</div>
                <CountTo
                  class="text-20px"
                  :start-val="0"
                  :end-val="totalPending"
                  :duration="1600"
                />
              </div>
              <ElDivider direction="vertical" border-style="dashed" />
              <div class="px-8px text-right">
                <div class="text-14px text-gray-400 mb-20px">研判记录</div>
                <CountTo
                  class="text-20px"
                  :start-val="0"
                  :end-val="inferences.length"
                  :duration="1600"
                />
              </div>
            </div>
          </ElCol>
        </ElRow>
      </ElSkeleton>
    </ElCard>

    <ElRow class="mt-20px" :gutter="20" justify="space-between">
      <ElCol :xl="16" :lg="16" :md="24" :sm="24" :xs="24" class="mb-20px">
        <ElCard shadow="never">
          <template #header>
            <div class="flex justify-between">
              <span>业务环节 · AI 能力</span>
              <ElLink type="primary" :underline="false" @click="router.push('/lad/ai/apps')">
                能力登记
              </ElLink>
            </div>
          </template>
          <ElSkeleton :loading="loading" animated>
            <ElRow :gutter="12">
              <ElCol
                v-for="(guide, index) in STAGE_GUIDES"
                :key="guide.stage"
                :xl="12"
                :lg="12"
                :md="12"
                :sm="24"
                :xs="24"
                class="mb-10px"
              >
                <ElCard
                  shadow="hover"
                  class="ai-stage-card"
                  :class="{ 'ai-stage-card--active': selectedStage === guide.stage }"
                  @click="selectedStage = guide.stage"
                >
                  <div class="ai-stage-card__top">
                    <div class="flex items-center">
                      <Icon :icon="guide.icon" :size="22" class="mr-10px" />
                      <span class="text-16px">0{{ index + 1 }} {{ guide.stage }}</span>
                    </div>
                    <ElTag
                      v-if="pendingForStage(guide.stage)"
                      type="warning"
                      size="small"
                      effect="light"
                    >
                      {{ pendingForStage(guide.stage) }} 待复核
                    </ElTag>
                  </div>
                  <div class="mt-12px text-14px text-gray-400 ai-stage-card__desc">
                    {{ guide.title }}
                  </div>
                  <div class="mt-15px text-12px text-gray-400 flex justify-between">
                    <span
                      >{{ availableForStage(guide.stage) }} /
                      {{ appsForStage(guide.stage).length }} 项可调用</span
                    >
                    <ElLink
                      type="primary"
                      :underline="false"
                      class="ai-stage-card__entry"
                      @click.stop="openStageEntry(guide)"
                    >
                      {{ guide.entryLabel }}
                    </ElLink>
                  </div>
                </ElCard>
              </ElCol>
            </ElRow>
          </ElSkeleton>
        </ElCard>

        <ElCard shadow="never" class="mt-20px">
          <template #header>
            <div class="flex justify-between">
              <span>
                {{ selectedStage }}环节 · 可用能力
                <span class="text-12px text-gray-400 ml-10px">
                  {{ stageAvailable }} / {{ stageApps.length }} 项可调用
                </span>
              </span>
              <ElLink type="primary" :underline="false" @click="router.push('/lad/ai/apps')">
                应用目录
              </ElLink>
            </div>
          </template>
          <ElSkeleton :loading="loading" animated>
            <ElRow v-if="stageApps.length" :gutter="12">
              <ElCol
                v-for="app in stageApps"
                :key="app.id"
                :xl="12"
                :lg="12"
                :md="24"
                :sm="24"
                :xs="24"
                class="mb-10px"
              >
                <ElCard shadow="hover" class="ai-app-card">
                  <div class="ai-app-card__head">
                    <div>
                      <div class="text-12px text-gray-400">{{ app.appCode }}</div>
                      <div class="text-16px mt-5px">{{ app.appName }}</div>
                    </div>
                    <div class="ai-app-card__tags">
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
                  <div class="mt-12px text-12px text-gray-500">{{ app.description }}</div>
                  <div class="ai-app-contract mt-12px">
                    <div
                      ><span>需要什么</span><span>{{ app.inputContract }}</span></div
                    >
                    <div
                      ><span>提供什么</span><span>{{ app.outputConclusion }}</span></div
                    >
                  </div>
                  <div class="ai-app-card__points mt-12px">
                    <ElTag
                      v-for="point in app.capabilityPoints"
                      :key="point"
                      size="small"
                      effect="plain"
                    >
                      {{ point }}
                    </ElTag>
                  </div>
                  <div class="mt-12px text-12px text-gray-400">
                    {{ app.modelName }} · {{ app.version }} · {{ app.triggerMode }} · 累计
                    {{ app.invokeCount }} 次
                  </div>
                  <div class="ai-app-card__actions mt-12px">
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
                  <div v-if="!isAvailable(app)" class="ai-app-card__blocked mt-8px">
                    {{ unavailableReason(app) }}
                  </div>
                </ElCard>
              </ElCol>
            </ElRow>
            <div v-else class="text-14px text-gray-400 ai-empty">
              该环节暂无登记的智能应用，可到智能应用目录查看能力登记。
            </div>
          </ElSkeleton>
        </ElCard>

        <ElCard shadow="never" class="mt-20px">
          <template #header>
            <div class="flex justify-between">
              <span>本环节最近研判</span>
              <ElLink type="primary" :underline="false" @click="openStageRecords()"
                >全部记录</ElLink
              >
            </div>
          </template>
          <ElSkeleton :loading="loading" animated>
            <div v-for="(record, index) in recentRecords" :key="record.id">
              <div class="ai-recent-row" @click="openTargetRecords(record)">
                <div class="flex items-center">
                  <div class="ai-recent-avatar mr-20px">
                    <Icon icon="vi-ep:data-analysis" :size="18" />
                  </div>
                  <div>
                    <div class="text-14px">{{ record.appName }} · {{ record.targetId }}</div>
                    <div class="mt-8px text-12px text-gray-400 ai-recent-row__conclusion">
                      {{ record.conclusion }}
                    </div>
                  </div>
                </div>
                <div class="ai-recent-row__tail">
                  <span class="text-12px text-gray-400">{{ record.inferredAt }}</span>
                  <span class="text-14px">{{ record.confidence }}%</span>
                  <ElTag :type="reviewTagType(record.reviewStatus)" size="small" effect="light">
                    {{ record.reviewStatus }}
                  </ElTag>
                </div>
              </div>
              <ElDivider v-if="index < recentRecords.length - 1" />
            </div>
            <div v-if="!recentRecords.length" class="text-14px text-gray-400 ai-empty">
              本环节暂无研判记录，可从上方能力卡片发起试运行。
            </div>
          </ElSkeleton>
        </ElCard>
      </ElCol>

      <ElCol :xl="8" :lg="8" :md="24" :sm="24" :xs="24" class="mb-20px">
        <ElCard shadow="never">
          <template #header>
            <span>快捷操作</span>
          </template>
          <ElSkeleton :loading="loading" animated>
            <ElRow>
              <ElCol
                v-for="item in shortcuts"
                :key="item.label"
                :xl="12"
                :lg="12"
                :md="12"
                :sm="24"
                :xs="24"
                class="mb-10px"
              >
                <ElLink type="default" :underline="false" @click="item.action()">
                  <Icon :icon="item.icon" :size="14" class="mr-5px" />{{ item.label }}
                </ElLink>
              </ElCol>
            </ElRow>
          </ElSkeleton>
        </ElCard>

        <ElCard shadow="never" class="mt-20px">
          <template #header>
            <div class="flex justify-between">
              <span>本环节复核</span>
              <ElLink type="primary" :underline="false" @click="openStageRecords()"
                >查看记录</ElLink
              >
            </div>
          </template>
          <ElSkeleton :loading="loading" animated>
            <Echart :options="reviewChartOption" :height="200" />
            <div class="ai-review-list">
              <button type="button" @click="openStageRecords('待复核')">
                <span>待人工复核</span><strong>{{ reviewCount('待复核') }}</strong>
              </button>
              <button type="button" @click="openStageRecords('已确认')">
                <span>已确认采信</span><strong>{{ reviewCount('已确认') }}</strong>
              </button>
              <button type="button" @click="openStageRecords('已驳回')">
                <span>已驳回</span><strong>{{ reviewCount('已驳回') }}</strong>
              </button>
            </div>
            <div class="text-12px text-gray-400 mt-10px">
              共 {{ stageRecords.length }} 条研判记录，本环节待复核 {{ stagePending }} 条。
            </div>
          </ElSkeleton>
        </ElCard>

        <ElCard shadow="never" class="mt-20px">
          <template #header>
            <span>{{ selectedStage }}环节 · 使用说明</span>
          </template>
          <ElSkeleton v-if="currentGuide" :loading="loading" animated>
            <div class="text-16px">{{ currentGuide.title }}</div>
            <div class="ai-guide-list">
              <div>
                <div class="ai-guide-list__label">介入时机</div>
                <div class="text-12px text-gray-500">{{ currentGuide.trigger }}</div>
              </div>
              <div>
                <div class="ai-guide-list__label">人工责任</div>
                <div class="text-12px text-gray-500">{{ currentGuide.human }}</div>
              </div>
              <div>
                <div class="ai-guide-list__label">结果流转</div>
                <div class="text-12px text-gray-500">{{ currentGuide.handoff }}</div>
              </div>
            </div>
            <ElButton type="primary" plain class="mt-15px" @click="openBusinessEntry">
              {{ currentGuide.entryLabel }}
            </ElButton>
          </ElSkeleton>
        </ElCard>

        <ElCard shadow="never" class="mt-20px">
          <template #header>
            <span>责任边界</span>
          </template>
          <ElSkeleton :loading="loading" animated>
            <div class="ai-boundary-list">
              <div class="flex items-center">
                <Icon icon="vi-ep:cpu" :size="16" class="mr-10px" />
                <div>
                  <div class="text-14px">AI 负责</div>
                  <div class="text-12px text-gray-400">识别、预测、评估、推荐与摘要生成</div>
                </div>
              </div>
              <div class="flex items-center">
                <Icon icon="vi-ep:user" :size="16" class="mr-10px" />
                <div>
                  <div class="text-14px">人负责</div>
                  <div class="text-12px text-gray-400">确认结论、选择预案、下达处置与修订复盘</div>
                </div>
              </div>
              <div class="flex items-center">
                <Icon icon="vi-ep:folder-opened" :size="16" class="mr-10px" />
                <div>
                  <div class="text-14px">系统留存</div>
                  <div class="text-12px text-gray-400">输入摘要、证据链、研判记录与人工反馈</div>
                </div>
              </div>
            </div>
          </ElSkeleton>
        </ElCard>
      </ElCol>
    </ElRow>

    <AiAppDetailDialog v-if="detailVisible" v-model="detailVisible" :app="activeApp" />
    <AiInferenceRunDialog
      v-if="runVisible"
      v-model="runVisible"
      :source="runSource"
      :app-id="runAppId"
      @success="loadData"
    />
  </div>
</template>

<style scoped lang="less">
.ai-hero-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.ai-stage-card {
  cursor: pointer;
  transition:
    border-color 0.2s,
    background-color 0.2s;

  &--active {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    white-space: nowrap;
  }

  &__entry {
    font-size: 12px;
  }

  &__desc {
    min-height: 22px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.ai-app-card {
  &__head,
  &__tags,
  &__points,
  &__actions {
    display: flex;
  }

  &__head {
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  &__tags {
    flex-direction: column;
    align-items: flex-end;
    gap: 5px;
  }

  &__points {
    flex-wrap: wrap;
    gap: 5px;
  }

  &__actions {
    justify-content: flex-end;
    gap: 8px;
  }

  &__blocked {
    color: var(--el-color-warning);
    font-size: 12px;
    line-height: 1.5;
  }
}

.ai-app-contract {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border-radius: 6px;
  background: var(--el-fill-color-light);

  > div {
    display: grid;
    grid-template-columns: 58px minmax(0, 1fr);
    gap: 8px;
    font-size: 12px;
    line-height: 1.55;
  }

  span:first-child {
    color: var(--el-text-color-secondary);
  }

  span:last-child {
    color: var(--el-text-color-regular);
  }
}

.ai-empty {
  padding: 24px;
  text-align: center;
}

.ai-recent-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;

  &__conclusion {
    max-width: 420px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__tail {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 10px;
  }
}

.ai-recent-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 35px;
  height: 35px;
  border-radius: 50%;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.ai-review-list {
  margin-top: 10px;

  > button {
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

.ai-guide-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;

  &__label {
    margin-bottom: 4px;
    color: var(--el-text-color-primary);
    font-size: 12px;
    font-weight: 500;
  }
}

.ai-boundary-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

@media (max-width: 900px) {
  .ai-recent-row__conclusion,
  .ai-recent-row__tail > span:first-child {
    display: none;
  }
}
</style>
